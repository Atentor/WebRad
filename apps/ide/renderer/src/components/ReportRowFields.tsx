import { useMemo, useState, type ReactElement } from 'react';
import {
  reportHeadingLayoutMatches,
  reportRowFields,
  reportRowInsertionError,
  type ReportRowInsertion,
} from '@webrad/designer';
import type { ComponentNode } from '@webrad/project-model';
import type {
  WebReportLabelFormat,
  WebReportRepeaterElement,
} from '@webrad/runtime/report-template';
import { ReportFormatOptions } from './ReportLabelFormat';
import { reportDisplayFormat } from './report-display-format';
import { Icon } from './Icon';
import './report-row-fields.css';

interface Props {
  readonly components: readonly ComponentNode[];
  readonly row: WebReportRepeaterElement;
  readonly source?: WebReportRepeaterElement['source'];
  readonly onInsert: (insertion: ReportRowInsertion) => void;
}

type Format = WebReportLabelFormat['kind'] | 'plain';

export function ReportRowFields({ components, row, source, onInsert }: Props): ReactElement {
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<ReadonlyMap<string, Format>>(new Map());
  const [type, setType] = useState<ReportRowInsertion['type']>('text');
  const [headings, setHeadings] = useState(false);
  const fields = useMemo(
    () => (source ? reportRowFields(components, source) : []),
    [components, source],
  );
  if (!fields.length) {
    return (
      <p className="wr-report-hint">
        Choose a response list with fields or Fixed count in the Repeater to insert bound values.
      </p>
    );
  }
  const query = search.trim().toLowerCase();
  const visible = fields.filter((field) => field.label.toLowerCase().includes(query));
  const canAddHeadings = reportHeadingLayoutMatches(row);
  const addHeadings = canAddHeadings && headings;
  const selected = fields.flatMap((field) => {
    const kind = chosen.get(field.path);
    return kind
      ? [{ ...field, ...(kind === 'plain' ? {} : { format: reportDisplayFormat(kind) }) }]
      : [];
  });
  const issue = reportRowInsertionError(row, selected.length, addHeadings);
  return (
    <fieldset className="wr-row-fields">
      <legend>Insert row fields</legend>
      <p className="wr-report-hint">
        Choose fields and their formats. Each field becomes an editable component.
      </p>
      {fields.length > 4 && (
        <input
          type="search"
          placeholder="Filter fields"
          aria-label="Filter row fields"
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
      )}
      <div className="wr-row-choices">
        {visible.length === 0 && <p className="wr-report-hint">No fields match this filter.</p>}
        {visible.map((field) => {
          const kind = chosen.get(field.path);
          return (
            <div key={field.path} className="wr-row-choice">
              <label className="wr-report-checkbox">
                <input
                  type="checkbox"
                  aria-label={`Insert ${field.label}`}
                  checked={!!kind}
                  onChange={(event) => {
                    const next = new Map(chosen);
                    if (event.currentTarget.checked) next.set(field.path, 'plain');
                    else next.delete(field.path);
                    setChosen(next);
                  }}
                />
                <span title={field.label}>{field.label}</span>
              </label>
              {kind ? (
                <select
                  aria-label={`Format ${field.label}`}
                  value={kind}
                  onChange={(event) =>
                    setChosen(new Map(chosen).set(field.path, event.currentTarget.value as Format))
                  }
                >
                  <ReportFormatOptions />
                </select>
              ) : (
                <small>{field.type}</small>
              )}
            </div>
          );
        })}
      </div>
      <label>
        <span>Component</span>
        <select
          aria-label="Report row field component"
          value={type}
          onChange={(event) => setType(event.currentTarget.value === 'memo' ? 'memo' : 'text')}
        >
          <option value="text">Label · fixed height</option>
          <option value="memo">Memo · grow automatically</option>
        </select>
      </label>
      <label className="wr-report-checkbox">
        <input
          type="checkbox"
          checked={addHeadings}
          disabled={!canAddHeadings}
          onChange={(event) => setHeadings(event.currentTarget.checked)}
        />
        <span>Add matching column headings</span>
      </label>
      {!canAddHeadings && (
        <p className="wr-report-hint">Use one header column or match the record columns and gap.</p>
      )}
      {issue && (
        <p className="wr-report-hint" role="status">
          {issue}
        </p>
      )}
      <button
        type="button"
        className="wr-row-insert"
        aria-label="Insert row fields"
        disabled={!!issue || selected.length === 0}
        onClick={() => onInsert({ fields: selected, type, headings: addHeadings })}
      >
        <Icon name="plus" />
        Insert {selected.length || ''} {selected.length === 1 ? 'field' : 'fields'}
      </button>
    </fieldset>
  );
}
