import type { ComponentNode } from '@webrad/project-model';
import {
  createDefaultReportTemplate,
  parseReportTemplate,
  serializeReportTemplate,
  type WebReportElement,
  type WebReportTemplate,
} from '@webrad/runtime/report-template';
import { useEffect, useId, useMemo, useRef, useState, type ReactElement } from 'react';
import { useChangedDraft, useDraftClose } from './useDraftClose';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { useShortcuts } from '../shortcuts';
import { ReportCanvas, REPORT_COMPONENT_DRAG_TYPE } from './ReportCanvas';
import { ReportElementInspector } from './ReportElementInspector';
import { ReportPageSetup } from './ReportPageSetup';
import { ReportParametersEditor } from './ReportParametersEditor';
import { ReportOutline } from './ReportOutline';
import { ReportPrintPreview } from './ReportPrintPreview';
import { ReportArrangeTools } from './ReportTools';
import { reportTools } from './report-tools';
import {
  alignReportElement,
  createReportElement,
  duplicateReportElement,
  editReportElement,
  fitReportContainers,
  fitReportPageWidth,
  resizeReportFrame,
  insertReportElement,
  insertReportRowFields,
  placeReportElement,
  reportBindingError,
  reportContentWidth,
  reportContainer,
  reportElementSelection,
  reportOwnerSelection,
  reportRowSource,
  reportApiSource,
  reportSelectedElement,
  resolveReportSelection,
  snapReportCoordinate,
  type ReportSelection,
} from '@webrad/designer';
import { useRowConfigurationDialog } from './useRowConfigurationDialog';
import './report-builder.css';

interface ReportBuilderDialogProps {
  readonly component: ComponentNode;
  readonly availableComponents: readonly ComponentNode[];
  readonly onClose: () => void;
  readonly onSave: (template: WebReportTemplate) => void;
}

const MAX_TEMPLATE_BYTES = 5_000_000;
type ReportEditorTab = 'design' | 'preview' | 'parameters' | 'page';
interface ReportHistory {
  readonly past: readonly WebReportTemplate[];
  readonly present: WebReportTemplate;
  readonly future: readonly WebReportTemplate[];
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
function initialTemplate(value: unknown): {
  readonly template: WebReportTemplate;
  readonly error: string | null;
} {
  if (value === undefined) return { template: createDefaultReportTemplate(), error: null };
  try {
    return { template: parseReportTemplate(value), error: null };
  } catch (error) {
    return {
      template: createDefaultReportTemplate(),
      error: `The saved template could not be opened: ${message(error)} Import a valid template to replace it.`,
    };
  }
}

export function ReportBuilderDialog({
  component,
  availableComponents,
  onClose,
  onSave,
}: ReportBuilderDialogProps): ReactElement {
  const shortcuts = useShortcuts();
  const titleId = useId();
  const [initial] = useState(() => initialTemplate(component.props.reportTemplate));
  const [history, setHistory] = useState<ReportHistory>(() => ({
    past: [],
    present: initial.template,
    future: [],
  }));
  const draft = history.present;
  const [requestedSelection, setSelection] = useState<ReportSelection>(() => ({
    bandId: draft.bands.find((band) => band.kind === 'detail')?.id ?? draft.bands[0]?.id ?? '',
    elementId: null,
  }));
  const [tab, setTab] = useState<ReportEditorTab>('design');
  const [zoom, setZoom] = useState(0);
  const [snap, setSnap] = useState(true);
  const [rulers, setRulers] = useState(true);
  const [sample, setSample] = useState<string | null>(null);
  const [paletteType, setPaletteType] = useState<WebReportElement['type'] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ioError, setIoError] = useState<string | null>(initial.error);
  const [importUrl, setImportUrl] = useState('');
  const [urlOpen, setUrlOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importController = useRef<AbortController | null>(null);
  useEffect(() => () => importController.current?.abort(), []);
  const close = (): void => {
    importController.current?.abort();
    onClose();
  };
  const { requestClose, confirmation } = useDraftClose(useChangedDraft(draft), close);
  const { dialogRef, handleKeyDown } = useRowConfigurationDialog(() =>
    urlOpen ? setUrlOpen(false) : requestClose(),
  );
  const change = (next: WebReportTemplate, remember = true): void =>
    setHistory((current) => ({
      past: remember ? [...current.past.slice(-49), current.present] : current.past,
      present: next,
      future: [],
    }));
  const undo = (): void =>
    setHistory((current) => {
      const previous = current.past.at(-1);
      return previous === undefined
        ? current
        : {
            past: current.past.slice(0, -1),
            present: previous,
            future: [current.present, ...current.future],
          };
    });
  const redo = (): void =>
    setHistory((current) => {
      const next = current.future[0];
      return next === undefined
        ? current
        : {
            past: [...current.past, current.present],
            present: next,
            future: current.future.slice(1),
          };
    });
  const selection = resolveReportSelection(draft, requestedSelection);
  const band = draft.bands.find((item) => item.id === selection.bandId);
  const element = reportSelectedElement(draft, selection);
  const row = reportContainer(draft, selection).parent;
  const rowSource = reportRowSource(draft, selection);
  // Keep the proof and its current page stable when only the zoom or selection changes.
  const { parsed, validationError } = useMemo(() => {
    try {
      const parsed = parseReportTemplate(draft);
      return { parsed, validationError: reportBindingError(parsed, availableComponents) };
    } catch (error) {
      return { parsed: null, validationError: message(error) };
    }
  }, [draft, availableComponents]);
  const error = ioError ?? validationError;
  const insert = (target: ReportSelection, item: WebReportElement): void => {
    const edited = insertReportElement(draft, target, item);
    change(fitReportContainers(edited, target));
    setSelection({ ...target, elementId: item.id });
    setIoError(null);
  };
  const add = (
    type: WebReportElement['type'],
    target: ReportSelection,
    x?: number,
    y?: number,
  ): void => {
    const container = reportContainer(draft, target);
    const { band, parent: row } = container;
    if (
      band === undefined ||
      (target.parentId !== undefined && row === undefined) ||
      (type === 'repeater' && (band.kind === 'pageHeader' || band.kind === 'pageFooter'))
    )
      return;
    const height = container.height ?? 0;
    if (height < 0.1) {
      setIoError('Increase the selected band height before adding an element.');
      return;
    }
    const width = container.width ?? reportContentWidth(draft);
    if (!Number.isFinite(width) || width < 0.1 - 1e-10) {
      setIoError('Correct the width, columns and gap before adding an element.');
      return;
    }
    let created = createReportElement(type, width, height);
    const parentSource = reportRowSource(draft, target);
    if (
      created.type === 'repeater' &&
      !availableComponents.some((item) => item.type === 'WebApiClient')
    ) {
      created = { ...created, source: { ...created.source, scope: 'fixed', count: 3 } };
    }
    if (created.type === 'repeater' && parentSource && parentSource.scope !== 'fixed') {
      const lists = reportApiSource(
        availableComponents,
        parentSource.apiClientId,
        parentSource.operationId,
        parentSource.listPath,
      ).rowLists;
      if (lists[0] !== undefined)
        created = {
          ...created,
          source: { apiClientId: '', operationId: '', scope: 'row', listPath: lists[0].path },
        };
    }
    const next =
      x === undefined || y === undefined
        ? placeReportElement(draft, target, created, snap)
        : {
            ...created,
            x: snapReportCoordinate(x, width - created.width, 0, snap),
            y: snapReportCoordinate(y, height - created.height, 0, snap),
          };
    insert(target, next);
    setPaletteType(null);
  };
  const remove = (): void => {
    if (tab !== 'design' || element === undefined) return;
    change(editReportElement(draft, selection, () => null));
    setSelection({ ...selection, elementId: null });
  };
  const duplicate = (): void => {
    if (tab !== 'design' || element === undefined) return;
    const next = placeReportElement(draft, selection, duplicateReportElement(element), snap);
    insert(selection, next);
  };
  const importText = (text: string, origin: string): void => {
    if (new TextEncoder().encode(text).length > MAX_TEMPLATE_BYTES)
      throw new Error('Template exceeds the 5 MB limit.');
    const next = parseReportTemplate(text);
    setSample(null);
    change(next);
    setSelection({
      bandId: next.bands.find((item) => item.kind === 'detail')?.id ?? next.bands[0]?.id ?? '',
      elementId: null,
    });
    setIoError(null);
    setNotice(`Imported ${origin}. Review the API bindings before saving.`);
    setTab('design');
  };
  const loadUrl = async (): Promise<void> => {
    let url: URL;
    try {
      url = new URL(importUrl);
      if (url.protocol !== 'https:' && url.protocol !== 'http:')
        throw new Error('Use an HTTP or HTTPS template URL.');
    } catch (failure) {
      setIoError(message(failure));
      return;
    }
    const controller = new AbortController();
    importController.current?.abort();
    importController.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    setLoading(true);
    setIoError(null);
    try {
      const response = await fetch(url.href, { signal: controller.signal });
      if (!response.ok)
        throw new Error(`Template request failed (HTTP ${String(response.status)}).`);
      const length = Number(response.headers.get('content-length'));
      if (Number.isFinite(length) && length > MAX_TEMPLATE_BYTES)
        throw new Error('Template exceeds the 5 MB limit.');
      importText(await response.text(), url.hostname);
      setUrlOpen(false);
    } catch (failure) {
      setIoError(
        controller.signal.aborted
          ? 'Template loading was canceled or timed out.'
          : `Could not load the template: ${message(failure)} The server must allow browser requests (CORS).`,
      );
    } finally {
      window.clearTimeout(timeout);
      if (importController.current === controller) {
        importController.current = null;
        setLoading(false);
      }
    }
  };
  const exportTemplate = (): void => {
    try {
      const url = URL.createObjectURL(
        new Blob([serializeReportTemplate(draft)], { type: 'application/json' }),
      );
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${draft.name.replace(/[\\/:*?"<>|]/gu, '-').trim() || 'report'}.report.json`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
      setNotice('Template exported as versioned JSON.');
      setIoError(null);
    } catch (failure) {
      setIoError(message(failure));
    }
  };
  const select = (target: ReportSelection): void => {
    setSelection(target);
    setTab('design');
  };
  return createPortal(
    <div
      className="wr-modal-backdrop wr-report-backdrop"
      role="presentation"
      onKeyDown={(event) => {
        handleKeyDown(event);
        if (event.defaultPrevented) return;
        const target = event.target;
        const editing =
          target instanceof HTMLElement &&
          (target.matches('input,textarea,select') || target.isContentEditable);
        if (editing) return;
        const command = shortcuts.match(event.nativeEvent);
        if (command === 'edit.undo') {
          event.preventDefault();
          undo();
        } else if (command === 'edit.redo' || command === 'edit.redoAlternate') {
          event.preventDefault();
          redo();
        } else if (command === 'edit.delete' || command === 'edit.reportDelete') {
          event.preventDefault();
          remove();
        } else if (command === 'edit.duplicate') {
          event.preventDefault();
          duplicate();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="wr-modal wr-report-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <form
          className="wr-report-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (parsed !== null && validationError === null && !loading) onSave(parsed);
          }}
        >
          <header className="wr-modal-header">
            <div className="wr-report-title" title={`Report Builder · ${component.name}`}>
              <Icon name="page" />
              <div>
                <h2 id={titleId} aria-label="Report template">
                  Report Builder
                </h2>
                <span title={component.name}>{component.name}</span>
              </div>
            </div>
            <label className="wr-report-name">
              <span>Template name</span>
              <input
                aria-label="Report template name"
                value={draft.name}
                onChange={(event) => {
                  setIoError(null);
                  change({ ...draft, name: event.currentTarget.value });
                }}
              />
            </label>
            <div className="wr-report-toolbar">
              <div role="tablist" aria-label="Report editor views">
                {(['design', 'preview', 'parameters', 'page'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    title={
                      {
                        design: 'Design',
                        preview: 'Preview',
                        parameters: 'Parameters',
                        page: 'Page setup',
                      }[value]
                    }
                    data-report-view={value}
                    aria-selected={tab === value}
                    onClick={() => setTab(value)}
                  >
                    <Icon
                      name={
                        (
                          {
                            design: 'layout-template',
                            preview: 'eye',
                            parameters: 'braces',
                            page: 'settings-2',
                          } as const
                        )[value]
                      }
                    />
                    {
                      {
                        design: 'Design',
                        preview: 'Preview',
                        parameters: `Parameters (${draft.parameters.length})`,
                        page: 'Page setup',
                      }[value]
                    }
                  </button>
                ))}
              </div>
              <div className="wr-report-edit-actions" role="group" aria-label="Edit report">
                <button
                  type="button"
                  aria-label="Undo report edit"
                  title={shortcuts.title('Undo', 'edit.undo')}
                  disabled={history.past.length === 0}
                  onClick={undo}
                >
                  <Icon name="undo-2" />
                </button>
                <button
                  type="button"
                  aria-label="Redo report edit"
                  title={shortcuts.title(
                    'Redo',
                    shortcuts.map['edit.redoAlternate'] ? 'edit.redoAlternate' : 'edit.redo',
                  )}
                  disabled={history.future.length === 0}
                  onClick={redo}
                >
                  <Icon name="redo-2" />
                </button>
                <button
                  type="button"
                  aria-label="Duplicate"
                  disabled={tab !== 'design' || element === undefined}
                  title={shortcuts.title('Duplicate', 'edit.duplicate')}
                  onClick={duplicate}
                >
                  <Icon name="copy" />
                </button>
                <button
                  type="button"
                  aria-label="Delete"
                  disabled={tab !== 'design' || element === undefined}
                  title={shortcuts.title('Delete', 'edit.delete')}
                  onClick={remove}
                >
                  <Icon name="delete" />
                </button>
              </div>
              <div className="wr-report-file-actions" role="group" aria-label="Import and export">
                <button
                  type="button"
                  aria-label="Import JSON"
                  title="Import JSON"
                  onClick={() => fileRef.current?.click()}
                >
                  <Icon name="file-up" />
                  <span>Import JSON</span>
                </button>
                <button
                  type="button"
                  aria-label="Import URL"
                  title="Import URL"
                  aria-expanded={urlOpen}
                  onClick={() => setUrlOpen(!urlOpen)}
                >
                  <Icon name="link" />
                  <span>Import URL</span>
                </button>
                <button
                  type="button"
                  aria-label="Export JSON"
                  title="Export JSON"
                  disabled={parsed === null}
                  onClick={exportTemplate}
                >
                  <Icon name="file-down" />
                  <span>Export JSON</span>
                </button>
              </div>
              <label className="wr-report-zoom">
                <span>Zoom</span>
                <select
                  aria-label="Report canvas zoom"
                  disabled={tab === 'parameters' || tab === 'page'}
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.currentTarget.value))}
                >
                  <option value="0">Fit width</option>
                  <option value="0.5">50%</option>
                  <option value="0.75">75%</option>
                  <option value="1">100%</option>
                  <option value="1.25">125%</option>
                  <option value="1.5">150%</option>
                  <option value="2">200%</option>
                </select>
              </label>
            </div>
            <div className="wr-report-header-actions">
              <button type="button" onClick={requestClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="wr-report-save"
                aria-label="Save template"
                title="Apply this template to the project. Use Save Project to write to disk."
                disabled={parsed === null || validationError !== null || loading}
              >
                <Icon name="save" />
                <span>Save template</span>
              </button>
              <button
                type="button"
                className="wr-modal-close"
                aria-label="Close Report Builder"
                title="Close Report Builder (Esc)"
                onClick={requestClose}
              >
                <Icon name="close" />
              </button>
            </div>
          </header>
          <input
            ref={fileRef}
            className="wr-report-file-input"
            type="file"
            accept="application/json,.json"
            aria-label="Import report template file"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file === undefined) return;
              if (file.size > MAX_TEMPLATE_BYTES) {
                setIoError('Template exceeds the 5 MB limit.');
                return;
              }
              void file
                .text()
                .then((text) => importText(text, file.name))
                .catch((failure: unknown) =>
                  setIoError(`Could not import template: ${message(failure)}`),
                );
            }}
          />
          {urlOpen && (
            <div className="wr-report-url-import">
              <label>
                <span>Template URL</span>
                <input
                  type="url"
                  aria-label="Report template URL"
                  value={importUrl}
                  placeholder="https://example.com/report.json"
                  onChange={(event) => setImportUrl(event.currentTarget.value)}
                />
              </label>
              <button
                type="button"
                disabled={loading || importUrl.trim() === ''}
                onClick={() => void loadUrl()}
              >
                {loading ? 'Loading…' : 'Load template'}
              </button>
            </div>
          )}
          {tab === 'preview' ? (
            validationError || parsed === null ? (
              <div className="wr-report-preview-blocked">
                <Icon name="circle-alert" />
                <h3>Review the report before previewing</h3>
                <p>{validationError}</p>
                <button type="button" onClick={() => setTab('design')}>
                  Back to design
                </button>
              </div>
            ) : (
              <ReportPrintPreview
                template={parsed}
                components={availableComponents}
                zoom={zoom}
                sample={sample}
                onSample={setSample}
              />
            )
          ) : tab === 'parameters' ? (
            <ReportParametersEditor template={draft} onChange={change} />
          ) : tab === 'page' ? (
            <ReportPageSetup
              template={draft}
              onChange={(next) => change(fitReportPageWidth(draft, next, history.past))}
            />
          ) : (
            <div className="wr-report-workspace">
              <aside className="wr-report-toolbox">
                <h3>Components</h3>
                <div className="wr-report-palette">
                  {(Object.keys(reportTools) as WebReportElement['type'][]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      aria-label={`Add report ${reportTools[type].title.toLowerCase()}`}
                      title={reportTools[type].description}
                      onClick={(event) => {
                        if (event.detail === 0) add(type, selection);
                      }}
                      onDoubleClick={() => add(type, selection)}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'copy';
                        event.dataTransfer.setData(REPORT_COMPONENT_DRAG_TYPE, type);
                        setPaletteType(type);
                      }}
                      onDragEnd={() => setPaletteType(null)}
                    >
                      <Icon name={reportTools[type].icon} />
                      <span>{reportTools[type].title}</span>
                    </button>
                  ))}
                </div>
                <p className="wr-report-hint">Drag to place · Double-click or Enter to insert</p>
                <h3>Report outline</h3>
                <ReportOutline template={draft} selection={selection} onSelect={select} />
              </aside>
              <main className="wr-report-main">
                <ReportArrangeTools
                  active={element !== undefined}
                  snap={snap}
                  rulers={rulers}
                  onRulers={() => setRulers(!rulers)}
                  onSnap={() => setSnap(!snap)}
                  onAlign={(alignment) => {
                    const next = alignReportElement(draft, selection, alignment);
                    if (next !== draft) change(next);
                  }}
                />
                <ReportCanvas
                  template={draft}
                  selection={selection}
                  zoom={zoom}
                  snap={snap}
                  rulers={rulers}
                  paletteType={paletteType}
                  onInsert={add}
                  onSelect={select}
                  onChange={change}
                />
              </main>
              <ReportElementInspector
                template={draft}
                band={band}
                element={element}
                row={row}
                rowSource={rowSource}
                section={selection.section ?? 'row'}
                column={selection.column ?? 0}
                onSectionChange={(section, column) => {
                  if (row?.type !== 'repeater') return;
                  const owner = reportOwnerSelection(draft, selection);
                  select({
                    bandId: selection.bandId,
                    elementId: null,
                    parentId: row.id,
                    section,
                    column,
                    canvasPath:
                      owner.canvasPath === undefined
                        ? undefined
                        : owner.canvasPath + JSON.stringify([row.id, section, column]),
                  });
                }}
                components={availableComponents}
                onInsertText={(type) => add(type, selection)}
                onInsertFields={(insertion) => {
                  if (row?.type !== 'repeater' || selection.section !== 'row') return;
                  const owner = reportElementSelection(draft, selection.bandId, row.id);
                  const next = insertReportRowFields(row, insertion);
                  const first = next.children[row.children.length];
                  if (!owner || !first) return;
                  const edited = editReportElement(draft, owner, () => next);
                  change(fitReportContainers(edited, owner));
                  setIoError(null);
                  setSelection({ ...selection, elementId: first.id });
                }}
                onElementChange={(next) => {
                  setIoError(null);
                  if (next.column !== element?.column)
                    setSelection({ ...selection, column: next.column, canvasPath: undefined });
                  const edited = editReportElement(draft, selection, (previous) => {
                    if (
                      next.type !== 'line' ||
                      element?.type !== 'line' ||
                      next.orientation === element.orientation
                    )
                      return resizeReportFrame(previous, next);
                    const container = reportContainer(draft, selection);
                    return {
                      ...next,
                      width: Math.max(
                        0.1,
                        Math.min(
                          next.height,
                          (container.width ?? reportContentWidth(draft)) - next.x,
                        ),
                      ),
                      height: Math.max(0.1, Math.min(next.width, (container.height ?? 0) - next.y)),
                    };
                  });
                  change(
                    next.type === 'repeater' || next.type === 'group'
                      ? fitReportContainers(edited, selection)
                      : edited,
                  );
                }}
                onBandChange={(height) => {
                  setIoError(null);
                  change({
                    ...draft,
                    bands: draft.bands.map((item) =>
                      item.id === selection.bandId ? { ...item, height } : item,
                    ),
                  });
                }}
                onEditRow={(next, section = 'row') =>
                  select({
                    bandId: selection.bandId,
                    elementId: null,
                    parentId: next.id,
                    ...(next.type === 'repeater' ? { section, column: 0 } : {}),
                    canvasPath:
                      selection.canvasPath === undefined
                        ? undefined
                        : selection.canvasPath +
                          JSON.stringify(
                            next.type === 'repeater' ? [next.id, section, 0] : [next.id, 'group'],
                          ),
                  })
                }
                onExitRow={() => select(reportOwnerSelection(draft, selection))}
              />
            </div>
          )}
          <footer className="wr-report-status">
            {error !== null ? (
              <p role="alert">{error}</p>
            ) : (
              <p role="status">
                {element && tab === 'design'
                  ? `${element.name}  ·  X ${+element.x.toFixed(2)}   Y ${+element.y.toFixed(2)}  ·  ${+element.width.toFixed(2)} × ${+element.height.toFixed(2)} mm`
                  : (notice ??
                    'Save template applies your edits. Use Save Project to write them to disk.')}
              </p>
            )}
            <span>
              PDF · {draft.paper.size} · {draft.bands.length} bands
            </span>
          </footer>
        </form>
        {confirmation}
      </section>
    </div>,
    document.body,
  );
}
