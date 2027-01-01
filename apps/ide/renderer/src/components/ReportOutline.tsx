import { Icon } from './Icon';
import { REPORT_BAND_LABELS, reportOrderedBands, type ReportSelection } from '@webrad/designer';
import {
  reportElementChildren,
  type WebReportElement,
  type WebReportTemplate,
} from '@webrad/runtime/report-template';
import { useState, type ReactElement } from 'react';
import { reportTools } from './report-tools';

interface Props {
  readonly template: WebReportTemplate;
  readonly selection: ReportSelection;
  readonly onSelect: (selection: ReportSelection) => void;
}

function fieldHint(element: WebReportElement): string {
  if (element.type === 'repeater')
    return element.source.scope === 'fixed'
      ? `${element.source.count} fixed records`
      : element.source.listPath;
  if (!('value' in element)) return '';
  const { value } = element;
  if (value.kind === 'row' || value.kind === 'field') return value.path;
  return value.kind === 'parameter' ? value.name : '';
}

export function ReportOutline({ template, selection, onSelect: select }: Props): ReactElement {
  const [search, setSearch] = useState('');
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const filter = search.trim().toLowerCase();
  const visible = new Set<string>();
  function include(element: WebReportElement, showAll: boolean): boolean {
    const match =
      showAll ||
      [element.name, reportTools[element.type].title, fieldHint(element)].some((term) =>
        term.toLowerCase().includes(filter),
      );
    let found = match;
    for (const child of reportElementChildren(element)) if (include(child, match)) found = true;
    if (found) visible.add(element.id);
    return found;
  }
  const bands = reportOrderedBands(template).filter((band) => {
    if (!filter) return true;
    const match = REPORT_BAND_LABELS[band.kind].toLowerCase().includes(filter);
    let found = match;
    for (const item of band.elements) if (include(item, match)) found = true;
    return found;
  });
  const onSelect = (target: ReportSelection): void => {
    select(target);
    const id = target.elementId ?? target.parentId;
    const canvas = document.querySelector('.wr-report-canvas-scroll');
    const node =
      id === undefined
        ? [...(canvas?.querySelectorAll('[data-report-band]') ?? [])].find(
            (item) => item.getAttribute('data-report-band') === target.bandId,
          )
        : [...(canvas?.querySelectorAll('[data-report-element-id]') ?? [])].find(
            (item) => item.getAttribute('data-report-element-id') === id,
          );
    node?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  };
  const disclosure = (id: string, name: string, empty = false): ReactElement => (
    <button
      type="button"
      className="wr-report-fold"
      aria-label={`Toggle ${name}`}
      aria-expanded={!!filter || !folded.has(id)}
      disabled={!!filter || empty}
      onClick={() => {
        const next = new Set(folded);
        if (!next.delete(id)) next.add(id);
        setFolded(next);
      }}
    >
      <Icon name={!filter && folded.has(id) ? 'chevron-right' : 'chevron-down'} />
    </button>
  );
  const elements = (
    items: readonly WebReportElement[],
    target: ReportSelection,
    depth: number,
  ): ReactElement[] =>
    items
      .filter((item) => !filter || visible.has(item.id))
      .map((element) => {
        const selected = selection.elementId === element.id;
        const branch = element.type === 'repeater' || element.type === 'group';
        const expanded = !!filter || !folded.has(element.id);
        const format =
          element.type === 'text' || element.type === 'memo' ? element.format?.kind : undefined;
        const hint = [element.name, fieldHint(element), format].filter(Boolean).join(' · ');
        return (
          <div key={element.id}>
            <div className="wr-report-outline-heading" style={{ paddingLeft: depth * 12 }}>
              {branch &&
                disclosure(
                  element.id,
                  element.name,
                  element.type === 'group' && !element.children.length,
                )}
              <button
                type="button"
                className={`wr-report-outline-element${selected ? ' is-selected' : ''}`}
                title={hint}
                style={{ paddingLeft: branch ? 3 : 23 }}
                onClick={() =>
                  onSelect({
                    ...target,
                    elementId: element.id,
                    ...(target.section === undefined || target.section === 'row'
                      ? {}
                      : { column: element.column ?? 0 }),
                  })
                }
              >
                <span>
                  <Icon name={reportTools[element.type].icon} />
                </span>
                <span className="wr-report-outline-name">{element.name}</span>
                {format && <small aria-hidden="true">{format}</small>}
              </button>
            </div>
            {expanded &&
              element.type === 'group' &&
              elements(
                element.children,
                { bandId: target.bandId, elementId: null, parentId: element.id },
                depth + 1,
              )}
            {expanded &&
              element.type === 'repeater' &&
              (['header', 'row', 'footer'] as const).map((kind) => {
                if (kind !== 'row' && element[kind] === undefined) return null;
                const children = kind === 'row' ? element.children : element[kind]!.elements;
                const destination: ReportSelection = {
                  bandId: target.bandId,
                  elementId: null,
                  parentId: element.id,
                  section: kind,
                };
                return (
                  <div key={kind}>
                    <button
                      type="button"
                      className={`wr-report-outline-section${selection.elementId === null && selection.parentId === element.id && selection.section === kind ? ' is-selected' : ''}`}
                      style={{ paddingLeft: 34 + depth * 12 }}
                      onClick={() => onSelect(destination)}
                    >
                      <Icon
                        name={
                          kind === 'header'
                            ? 'panel-top'
                            : kind === 'footer'
                              ? 'panel-bottom'
                              : 'rows-3'
                        }
                      />
                      {kind === 'header' ? 'Header' : kind === 'footer' ? 'Footer' : 'Row template'}
                      <small aria-hidden="true">{children.length}</small>
                    </button>
                    {elements(children, destination, depth + 2)}
                  </div>
                );
              })}
          </div>
        );
      });
  return (
    <div className="wr-report-outline">
      <label className="wr-report-search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Filter report outline"
          placeholder="Find by name, type or field"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
            if (event.key === 'Escape' && search) {
              event.stopPropagation();
              setSearch('');
            }
          }}
        />
      </label>
      {bands.length === 0 && <p className="wr-report-hint">No matching components.</p>}
      {bands.map((band) => (
        <div key={band.id}>
          <div className="wr-report-outline-heading">
            {disclosure(band.id, REPORT_BAND_LABELS[band.kind], !band.elements.length)}
            <button
              type="button"
              className={`wr-report-outline-band${selection.bandId === band.id && selection.elementId === null && selection.parentId === undefined ? ' is-selected' : ''}`}
              onClick={() => onSelect({ bandId: band.id, elementId: null })}
            >
              {REPORT_BAND_LABELS[band.kind]}
              <span>{band.elements.length}</span>
            </button>
          </div>
          {(filter || !folded.has(band.id)) &&
            elements(band.elements, { bandId: band.id, elementId: null }, 0)}
        </div>
      ))}
    </div>
  );
}
