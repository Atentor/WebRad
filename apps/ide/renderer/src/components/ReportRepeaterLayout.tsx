import {
  resizeReportRepeaterLayout,
  resizeReportRepeaterSectionColumns,
  resizeReportSectionWidth,
  type ReportRepeaterSection,
} from '@webrad/designer';
import {
  reportRepeaterLayout,
  reportRepeaterSectionLayout,
  type WebReportRepeaterElement,
  type WebReportRepeaterSection,
} from '@webrad/runtime/report-template';
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { Icon } from './Icon';
import { NativeColorInput } from './NativeColorInput';
import { ReportNumberField } from './ReportNumberField';

type Section = 'header' | 'footer';
interface Props {
  readonly element: WebReportRepeaterElement;
  readonly topLevel: boolean;
  readonly onChange: (element: WebReportRepeaterElement) => void;
  readonly onEdit: (element: WebReportRepeaterElement, section: ReportRepeaterSection) => void;
}

function ColumnFields({
  element,
  onChange,
  section,
}: Pick<Props, 'element' | 'onChange'> & { readonly section?: Section }): ReactElement {
  const row = reportRepeaterLayout(element);
  const dimensions = section ? reportRepeaterSectionLayout(element[section]) : row;
  const { columns, columnGap } = dimensions;
  const lastValid = useRef({ columns, columnGap });
  useLayoutEffect(() => {
    if (
      Number.isInteger(columns) &&
      columns >= 1 &&
      columns <= 24 &&
      columnGap >= 0 &&
      columnGap <= 100 &&
      (element.width - (columns - 1) * columnGap) / columns >= 0.1 - 1e-10
    )
      lastValid.current = { columns, columnGap };
  }, [columns, columnGap, element.width]);

  // Invalid dimensions leave the cells untouched. Correcting them must resize
  // from their last valid geometry to keep independent columns intact.
  const baseline = (): WebReportRepeaterElement =>
    section
      ? { ...element, [section]: { ...element[section], ...lastValid.current } }
      : { ...element, layout: { ...row, ...lastValid.current } };
  return (
    <>
      {(['columns', 'columnGap'] as const).map((key) => {
        const label = key === 'columns' ? 'Columns' : 'Column gap (mm)';
        return (
          <ReportNumberField
            key={key}
            label={label}
            ariaLabel={`Report ${section ? section + ' ' : ''}${label.toLowerCase()}`}
            value={dimensions[key]}
            min={key === 'columns' ? 1 : 0}
            max={key === 'columns' ? 24 : 100}
            step={key === 'columns' ? 1 : 'any'}
            onChange={(value) => {
              const start = baseline();
              const next = { columns, columnGap, [key]: value };
              onChange(
                section
                  ? resizeReportRepeaterSectionColumns(start, section, next)
                  : resizeReportRepeaterLayout(start, { ...row, ...next }),
              );
            }}
          />
        );
      })}
    </>
  );
}

function SectionEditor({
  kind,
  element,
  onChange,
  onEdit,
  topLevel,
}: Props & { readonly kind: Section }): ReactElement {
  const title = kind === 'header' ? 'Header' : 'Footer';
  const section = element[kind];
  const row = reportRepeaterLayout(element);
  const [removed, setRemoved] = useState<{
    section: WebReportRepeaterSection;
    width: number;
    repeat?: boolean;
  } | null>(null);
  const toggle = (): void => {
    if (section) {
      setRemoved({ section, width: element.width, repeat: row.repeatHeader });
      const { [kind]: previous, ...next } = element;
      void previous;
      if (kind === 'header' && row.repeatHeader !== undefined) {
        const { repeatHeader, ...layout } = row;
        void repeatHeader;
        onChange({ ...next, layout });
      } else onChange(next);
      return;
    }
    const restored = removed
      ? resizeReportSectionWidth(removed.section, removed.width, element.width)
      : { height: 8, elements: [] };
    onChange({
      ...element,
      [kind]: restored,
      ...(kind === 'header' && removed?.repeat !== undefined
        ? { layout: { ...row, repeatHeader: removed.repeat } }
        : {}),
    });
    setRemoved(null);
  };
  const change = (next: WebReportRepeaterSection): void => onChange({ ...element, [kind]: next });
  return (
    <div className="wr-repeat-section">
      <div className="wr-repeat-edit">
        <label className="wr-report-checkbox">
          <input
            type="checkbox"
            aria-label={`Report repeater ${kind}`}
            checked={!!section}
            onChange={toggle}
          />
          <span>{title}</span>
        </label>
        {section ? (
          <button type="button" onClick={() => onEdit(element, kind)}>
            <Icon name="pencil" />
            Edit {kind}
          </button>
        ) : removed && removed.section.elements.length > 0 ? (
          <button type="button" onClick={toggle}>
            Restore {kind}
          </button>
        ) : (
          <span>{kind === 'header' ? 'Before records' : 'After records'}</span>
        )}
      </div>
      {section && (
        <>
          <div className="wr-report-field-grid">
            <ColumnFields element={element} section={kind} onChange={onChange} />
            <ReportNumberField
              label={`${title} height (mm)`}
              min={0.1}
              value={section.height}
              onChange={(height) => change({ ...section, height })}
            />
            <label>
              <span>Background</span>
              <select
                aria-label={`Report repeater ${kind} background`}
                value={
                  section.backgroundColor === undefined
                    ? 'inherit'
                    : section.backgroundColor === null
                      ? 'transparent'
                      : 'custom'
                }
                onChange={(event) => {
                  const { backgroundColor, ...inherited } = section;
                  const choice = event.currentTarget.value;
                  if (choice === 'inherit') change(inherited);
                  else
                    change({
                      ...section,
                      backgroundColor:
                        choice === 'transparent' ? null : (backgroundColor ?? '#e2e8f0'),
                    });
                }}
              >
                <option value="inherit">Inherit</option>
                <option value="transparent">Transparent</option>
                <option value="custom">Custom</option>
              </select>
            </label>
          </div>
          {section.backgroundColor && (
            <label className="wr-repeat-tint">
              <span>{title} color</span>
              <NativeColorInput
                aria-label={`Report repeater ${kind} background color`}
                value={section.backgroundColor}
                onChange={(backgroundColor) => change({ ...section, backgroundColor })}
              />
            </label>
          )}
          {kind === 'header' && topLevel && (
            <label className="wr-report-checkbox">
              <input
                type="checkbox"
                aria-label="Report repeater repeat header"
                checked={row.repeatHeader ?? false}
                onChange={(event) =>
                  onChange({
                    ...element,
                    layout: { ...row, repeatHeader: event.currentTarget.checked },
                  })
                }
              />
              <span>Repeat header on each page</span>
            </label>
          )}
        </>
      )}
    </div>
  );
}

export function ReportRepeaterLayout(props: Props): ReactElement {
  const { element, onChange } = props;
  const layout = reportRepeaterLayout(element);
  return (
    <>
      <fieldset data-repeater-panel="layout" tabIndex={-1}>
        <legend>Rows and columns</legend>
        <label className="wr-report-checkbox">
          <input
            type="checkbox"
            aria-label="Report repeater responsive"
            checked={layout.responsive ?? false}
            onChange={(event) =>
              onChange({
                ...element,
                layout: { ...layout, responsive: event.currentTarget.checked },
              })
            }
          />
          <span>Scale content with available width</span>
        </label>
        <div className="wr-report-field-grid">
          <ColumnFields element={element} onChange={onChange} />
          <ReportNumberField
            label="Rows per block"
            value={layout.rows}
            step={1}
            max={100000}
            onChange={(rows) => onChange({ ...element, layout: { ...layout, rows } })}
          />
          <ReportNumberField
            label="Row gap (mm)"
            value={element.gap}
            max={100}
            onChange={(gap) => onChange({ ...element, gap })}
          />
        </div>
        <label>
          <span>Fill order</span>
          <select
            aria-label="Report fill order"
            value={layout.fill}
            onChange={(event) =>
              onChange({
                ...element,
                layout: {
                  ...layout,
                  fill: event.currentTarget.value === 'columns' ? 'columns' : 'rows',
                },
              })
            }
          >
            <option value="rows">Across rows</option>
            <option value="columns">Down columns</option>
          </select>
        </label>
        <p className="wr-report-hint">
          {layout.rows > 0
            ? `Up to ${layout.rows * layout.columns} records per block. `
            : 'Zero rows puts all records in one block. '}
          Each column uses the same row template.
        </p>
      </fieldset>
      <fieldset data-repeater-panel="sections" tabIndex={-1}>
        <legend>Header and footer</legend>
        <SectionEditor {...props} kind="header" />
        <SectionEditor {...props} kind="footer" />
      </fieldset>
    </>
  );
}
