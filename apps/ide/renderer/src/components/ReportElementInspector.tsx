import type { ComponentNode } from '@webrad/project-model';
import type {
  WebReportBand,
  WebReportElement,
  WebReportRepeaterElement,
  WebReportContainerElement,
  WebReportTemplate,
} from '@webrad/runtime/report-template';
import { reportRepeaterSectionLayout } from '@webrad/runtime/report-template';
import type { ReactElement } from 'react';
import { ReportValueEditor } from './ReportValueEditor';
import { ReportTextInspector } from './ReportTextInspector';
import { ReportBarcodeInspector } from './ReportBarcode';
import {
  REPORT_BAND_LABELS,
  type ReportRepeaterSection,
  type ReportRowInsertion,
} from '@webrad/designer';
import { ReportNumberField as NumberField } from './ReportNumberField';
import { ReportRepeaterInspector } from './ReportRepeaterInspector';
import { ReportRowFields } from './ReportRowFields';
import { Icon } from './Icon';
import { ReportGroupInspector } from './ReportGroupInspector';
import { NativeColorInput } from './NativeColorInput';

interface ReportElementInspectorProps {
  readonly template: WebReportTemplate;
  readonly band?: WebReportBand;
  readonly element?: WebReportElement;
  readonly row?: WebReportContainerElement;
  readonly rowSource?: WebReportRepeaterElement['source'];
  readonly section: ReportRepeaterSection;
  readonly column: number;
  readonly components: readonly ComponentNode[];
  readonly onElementChange: (element: WebReportElement) => void;
  readonly onBandChange: (height: number) => void;
  readonly onInsertFields: (insertion: ReportRowInsertion) => void;
  readonly onInsertText: (type: 'text' | 'memo') => void;
  readonly onEditRow: (row: WebReportContainerElement, section?: ReportRepeaterSection) => void;
  readonly onExitRow: () => void;
  readonly onSectionChange: (section: ReportRepeaterSection, column: number) => void;
}

export function ReportElementInspector({
  template,
  band,
  element,
  row,
  rowSource,
  section,
  column,
  components,
  onElementChange,
  onBandChange,
  onInsertFields,
  onInsertText,
  onEditRow,
  onExitRow,
  onSectionChange,
}: ReportElementInspectorProps): ReactElement {
  const isText = element?.type === 'text' || element?.type === 'memo';
  const typeName = element?.type === 'memo' ? 'Memo' : 'Label';
  const sectionColumns =
    row?.type === 'repeater' && section !== 'row'
      ? Math.min(
          24,
          Math.max(1, Math.trunc(reportRepeaterSectionLayout(row[section]).columns) || 1),
        )
      : 1;
  const content = element !== undefined && 'value' in element && (
    <fieldset>
      <legend>Content</legend>
      <ReportValueEditor
        value={element.value}
        type={element.type}
        parameters={template.parameters}
        components={components}
        row={rowSource}
        onChange={(value) => onElementChange({ ...element, value })}
      />
    </fieldset>
  );
  return (
    <aside className="wr-report-inspector" key={element?.id ?? JSON.stringify([row?.id, section])}>
      <h3>
        {isText && element.name !== typeName && (
          <span className="wr-report-inspector-type">{typeName}</span>
        )}
        {element?.name ??
          (row !== undefined
            ? row.type === 'group'
              ? 'Group contents'
              : section === 'row'
                ? 'Row template'
                : section === 'header'
                  ? 'Header'
                  : 'Footer'
            : band === undefined
              ? 'Properties'
              : REPORT_BAND_LABELS[band.kind])}
      </h3>
      {row !== undefined && (
        <div className="wr-report-row-context">
          <span>Inside {row.name}</span>
          {row.type === 'repeater' && (
            <div className="wr-report-section-nav" role="group" aria-label="Edit Repeater section">
              {(['header', 'row', 'footer'] as const).map((part) =>
                part !== 'row' && !row[part] ? null : (
                  <button
                    key={part}
                    type="button"
                    aria-pressed={section === part}
                    aria-label={`Open Repeater ${part}`}
                    onClick={() => onSectionChange(part, part === section ? column : 0)}
                  >
                    {part === 'header' ? 'Header' : part === 'row' ? 'Row template' : 'Footer'}
                  </button>
                ),
              )}
            </div>
          )}
          {element === undefined && sectionColumns > 1 && (
            <label>
              <span>Insert into</span>
              <select
                aria-label="Report insertion column"
                value={column}
                onChange={(event) => onSectionChange(section, Number(event.currentTarget.value))}
              >
                {Array.from({ length: sectionColumns }, (_, index) => (
                  <option key={index} value={index}>
                    Column {index + 1}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" onClick={onExitRow}>
            Back to {row.type === 'group' ? 'group' : 'repeater'}
          </button>
        </div>
      )}
      {element === undefined ? (
        <>
          {row?.type === 'repeater' ? (
            <>
              {section === 'row' && (
                <ReportRowFields
                  components={components}
                  row={row}
                  source={rowSource}
                  onInsert={onInsertFields}
                />
              )}
              <fieldset>
                <legend>Insert text</legend>
                <div className="wr-report-field-grid wr-row-quick-add">
                  <button type="button" onClick={() => onInsertText('text')}>
                    <Icon name="type" /> Add Label
                  </button>
                  <button type="button" onClick={() => onInsertText('memo')}>
                    <Icon name="notepad-text" /> Add Memo
                  </button>
                </div>
                <p className="wr-report-hint">
                  Apply a format to any Label or Memo. Drag other components from the toolbox.
                </p>
              </fieldset>
            </>
          ) : row !== undefined ? (
            <p className="wr-report-hint">
              Drag components, Groups or Repeaters into this container.
            </p>
          ) : (
            band !== undefined && (
              <>
                <p className="wr-report-hint">
                  {band.kind === 'detail'
                    ? 'Place components or a Repeater using fixed records or a loaded API response.'
                    : band.kind === 'pageHeader' || band.kind === 'pageFooter'
                      ? 'This band is printed on every page.'
                      : 'This band is printed once per report.'}
                </p>
                <NumberField label="Band height (mm)" value={band.height} onChange={onBandChange} />
              </>
            )
          )}
          <p className="wr-report-hint">
            Select an element on the page or in the outline to edit its properties. Use Preview to
            check text wrapping and pagination.
          </p>
        </>
      ) : (
        <>
          {isText && (
            <>
              {content}
              <ReportTextInspector
                element={element}
                parameters={template.parameters}
                nested={row !== undefined}
                onChange={onElementChange}
              />
            </>
          )}
          {element.type === 'repeater' && (
            <ReportRepeaterInspector
              element={element}
              topLevel={row === undefined}
              parentSource={rowSource}
              components={components}
              onChange={onElementChange}
              onEdit={onEditRow}
            />
          )}
          <fieldset
            data-repeater-panel={element.type === 'repeater' ? 'size' : undefined}
            tabIndex={element.type === 'repeater' ? -1 : undefined}
          >
            <legend>Element</legend>
            <label>
              <span>Name</span>
              <input
                aria-label="Report element name"
                value={element.name}
                onChange={(event) =>
                  onElementChange({ ...element, name: event.currentTarget.value })
                }
              />
            </label>
            {row?.type === 'repeater' && section !== 'row' && (
              <label>
                <span>Column</span>
                <select
                  aria-label="Report section column"
                  value={element.column ?? 0}
                  onChange={(event) =>
                    onElementChange({ ...element, column: Number(event.currentTarget.value) })
                  }
                >
                  {Array.from({ length: sectionColumns }, (_, index) => (
                    <option key={index} value={index}>
                      Column {index + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="wr-report-field-grid">
              {(['x', 'y', 'width', 'height'] as const).map((property) => (
                <NumberField
                  key={property}
                  label={`${property[0]?.toUpperCase()}${property.slice(1)} (mm)`}
                  value={Number(element[property].toFixed(3))}
                  min={property === 'width' || property === 'height' ? 0.1 : 0}
                  onChange={(value) => onElementChange({ ...element, [property]: value })}
                />
              ))}
            </div>
          </fieldset>
          {element.type === 'barcode' && (
            <ReportBarcodeInspector element={element} onChange={onElementChange} />
          )}
          {!isText && content}
          {element.type === 'line' && (
            <fieldset>
              <legend>Line</legend>
              <label>
                <span>Orientation</span>
                <select
                  aria-label="Report line orientation"
                  value={element.orientation ?? 'horizontal'}
                  onChange={(event) =>
                    onElementChange({
                      ...element,
                      orientation: event.target.value === 'vertical' ? 'vertical' : 'horizontal',
                    })
                  }
                >
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertical</option>
                </select>
              </label>
              <label>
                <span>Color</span>
                <NativeColorInput
                  key={element.id}
                  aria-label="Report line color"
                  value={element.color}
                  onChange={(color) => onElementChange({ ...element, color })}
                />
              </label>
              <NumberField
                label="Stroke width (pt)"
                value={element.strokeWidth}
                min={0.1}
                max={20}
                onChange={(strokeWidth) => onElementChange({ ...element, strokeWidth })}
              />
            </fieldset>
          )}
          {element.type === 'image' && (
            <p className="wr-report-hint">
              Images preserve their proportions and fit inside their frame. PNG and JPEG are
              supported in PDF output.
            </p>
          )}
          {element.type === 'group' && (
            <ReportGroupInspector
              element={element}
              onChange={onElementChange}
              onEdit={() => onEditRow(element)}
            />
          )}
        </>
      )}
    </aside>
  );
}
