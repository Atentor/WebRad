import type { ComponentNode } from '@webrad/project-model';
import { reportApiSource, type ReportRepeaterSection } from '@webrad/designer';
import {
  reportRepeaterColumnWidth,
  type WebReportRepeaterElement,
} from '@webrad/runtime/report-template';
import { useRef, type ReactElement } from 'react';
import { Icon } from './Icon';
import { ReportApiBinding } from './ReportApiBinding';
import { ReportNumberField } from './ReportNumberField';
import { ReportRepeaterLayout } from './ReportRepeaterLayout';
import { ReportRepeaterStyle } from './ReportRepeaterStyle';
import './report-repeater-inspector.css';

type Source = WebReportRepeaterElement['source'];
type Scope = NonNullable<Source['scope']>;

interface Props {
  readonly element: WebReportRepeaterElement;
  readonly topLevel: boolean;
  readonly parentSource?: Source;
  readonly components: readonly ComponentNode[];
  readonly onChange: (element: WebReportRepeaterElement) => void;
  readonly onEdit: (element: WebReportRepeaterElement, section?: ReportRepeaterSection) => void;
}

function RecordSource({
  element,
  parentSource,
  components,
  onChange,
}: Pick<Props, 'element' | 'parentSource' | 'components' | 'onChange'>): ReactElement {
  const { source } = element;
  const scope = source.scope ?? 'api';
  const saved = useRef<Partial<Record<Scope, Source>>>({});
  const parent = parentSource?.scope === 'fixed' ? undefined : parentSource;
  const lists = parent
    ? reportApiSource(components, parent.apiClientId, parent.operationId, parent.listPath).rowLists
    : [];
  const api =
    scope === 'api'
      ? reportApiSource(components, source.apiClientId, source.operationId, source.listPath)
      : undefined;
  const selectedList = lists.find((list) => list.path === source.listPath);
  const chooseScope = (next: Scope): void => {
    saved.current[scope] = source;
    const empty = { apiClientId: '', operationId: '', listPath: '' };
    const initial: Source =
      next === 'fixed'
        ? { ...empty, scope: 'fixed', count: 3 }
        : next === 'row'
          ? { ...empty, scope: 'row', listPath: lists[0]?.path ?? '' }
          : empty;
    onChange({ ...element, source: saved.current[next] ?? initial });
  };
  const ready =
    scope === 'fixed'
      ? Number.isInteger(source.count) && (source.count ?? 0) > 0 && (source.count ?? 0) <= 100_000
      : scope === 'row'
        ? !!selectedList
        : api?.listExists;
  return (
    <fieldset data-repeater-panel="data" tabIndex={-1}>
      <legend>Repeated records</legend>
      <div className="wr-repeat-source">
        <label>
          <span>List source</span>
          <select
            aria-label="Report repeater list source"
            value={scope}
            onChange={(event) => chooseScope(event.currentTarget.value as Scope)}
          >
            <option value="api">API response</option>
            {parent && <option value="row">Parent row list</option>}
            {!parent && scope === 'row' && (
              <option value="row" disabled>
                Parent list unavailable
              </option>
            )}
            <option value="fixed">Fixed count</option>
          </select>
        </label>
        {scope === 'fixed' ? (
          <>
            <ReportNumberField
              label="Record count"
              value={source.count ?? 3}
              min={1}
              step={1}
              max={100_000}
              onChange={(count) => onChange({ ...element, source: { ...source, count } })}
            />
            <p className="wr-report-hint">
              Choose Record number for a sequence starting at 1. No API Client is needed.
            </p>
          </>
        ) : scope === 'row' ? (
          <>
            <label>
              <span>Parent row list</span>
              <select
                aria-label="Report parent row list"
                value={selectedList?.path ?? '__missing__'}
                onChange={(event) =>
                  onChange({
                    ...element,
                    source: { ...source, listPath: event.currentTarget.value },
                  })
                }
              >
                <option value="__missing__" disabled>
                  Choose a parent row list
                </option>
                {lists.map((list) => (
                  <option key={list.path} value={list.path}>
                    {list.label}
                  </option>
                ))}
              </select>
            </label>
            {!lists.length && (
              <p className="wr-report-hint">
                The parent schema has no nested lists. Choose another source.
              </p>
            )}
          </>
        ) : (
          <ReportApiBinding
            value={{ ...source, path: source.listPath }}
            list
            components={components}
            onChange={(next) =>
              onChange({
                ...element,
                source: {
                  apiClientId: next.apiClientId,
                  operationId: next.operationId,
                  listPath: next.path,
                },
              })
            }
          />
        )}
      </div>
      {!ready && (
        <p className="wr-repeat-guidance">
          <Icon name="circle-alert" />
          {scope === 'fixed'
            ? 'Enter a whole number from 1 to 100,000.'
            : api?.clients.length === 0
              ? 'Add an API Client or use Fixed count to design numbered records.'
              : 'Select a list to bind row fields.'}
        </p>
      )}
    </fieldset>
  );
}

const links = [
  ['data', 'Data', 'database'],
  ['layout', 'Rows', 'rows-3'],
  ['sections', 'Sections', 'panel-top'],
  ['style', 'Style', 'palette'],
  ['size', 'Size', 'ruler'],
] as const;

export function ReportRepeaterInspector({
  element,
  topLevel,
  parentSource,
  components,
  onChange,
  onEdit,
}: Props): ReactElement {
  const panel = useRef<HTMLDivElement>(null);
  const width = reportRepeaterColumnWidth(element);
  const cellSize =
    width >= 0.1 - 1e-10 && Number.isFinite(width)
      ? `${Number(width.toFixed(2))} × ${Number(element.height.toFixed(2))} mm`
      : 'Check column width';
  return (
    <div className="wr-repeat-inspector" ref={panel}>
      <div className="wr-repeat-links" role="group" aria-label="Repeater properties">
        {links.map(([target, label, icon]) => (
          <button
            key={target}
            type="button"
            aria-label={`Go to Repeater ${label}`}
            onClick={() => {
              const section = panel.current
                ?.closest('.wr-report-inspector')
                ?.querySelector<HTMLElement>(`[data-repeater-panel="${target}"]`);
              section?.focus({ preventScroll: true });
              section?.scrollIntoView?.({ block: 'start' });
            }}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
      <div className="wr-repeat-edit">
        <span title="Size of each record before content expansion">{cellSize}</span>
        <button type="button" onClick={() => onEdit(element, 'row')}>
          <Icon name="pencil" />
          Edit row template
        </button>
      </div>
      <RecordSource
        element={element}
        parentSource={parentSource}
        components={components}
        onChange={onChange}
      />
      <ReportRepeaterLayout
        element={element}
        topLevel={topLevel}
        onChange={onChange}
        onEdit={onEdit}
      />
      <ReportRepeaterStyle element={element} onChange={onChange} />
    </div>
  );
}
