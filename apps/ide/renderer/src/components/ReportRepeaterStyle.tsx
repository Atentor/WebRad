import { useRef, type ReactElement } from 'react';
import {
  reportRepeaterAppearance,
  type WebReportRepeaterAppearance,
  type WebReportRepeaterElement,
} from '@webrad/runtime/report-template';
import { NativeColorInput } from './NativeColorInput';
import { ReportNumberField } from './ReportNumberField';

interface Props {
  readonly element: WebReportRepeaterElement;
  readonly onChange: (element: WebReportRepeaterElement) => void;
}

const minimal: WebReportRepeaterAppearance = {
  backgroundColor: null,
  borderColor: '#94a3b8',
  borderStyle: 'solid',
  borderWidth: 0,
  rowLines: false,
  columnLines: false,
  lineColor: '#cbd5e1',
  lineWidth: 0.2,
};
const presets = {
  Minimal: minimal,
  Striped: { ...minimal, alternateBackgroundColor: '#e2e8f0' },
  Grid: { ...minimal, borderWidth: 0.25, rowLines: true, columnLines: true },
};

function StyleSwatch({ paint }: { readonly paint: WebReportRepeaterAppearance }): ReactElement {
  return (
    <svg viewBox="0 0 72 30" aria-hidden="true">
      <rect width="72" height="30" fill={paint.backgroundColor ?? '#ffffff'} />
      <rect y="10" width="72" height="10" fill={paint.alternateBackgroundColor ?? 'none'} />
      <g stroke="#64748b" strokeWidth="1.5">
        {[5, 15, 25].map((y) => (
          <path key={y} d={`M4 ${y} h22 M36 ${y} h9 M58 ${y} h10`} />
        ))}
      </g>
      <g stroke={paint.lineColor}>
        {paint.rowLines && <path d="M0 10 H72 M0 20 H72" />}
        {paint.columnLines && <path d="M32 0 V30 M52 0 V30" />}
      </g>
      {paint.borderWidth > 0 && (
        <rect x="0.5" y="0.5" width="71" height="29" fill="none" stroke={paint.borderColor} />
      )}
    </svg>
  );
}

export function ReportRepeaterStyle({ element, onChange }: Props): ReactElement {
  const paint = reportRepeaterAppearance(element);
  const lastColor = useRef({ base: '#f1f5f9', alternate: '#e2e8f0' });
  const update = (changes: Partial<WebReportRepeaterAppearance>): void =>
    onChange({ ...element, appearance: { ...paint, ...changes } });
  const alternate = paint.alternateBackgroundColor !== undefined;
  return (
    <fieldset data-repeater-panel="style" tabIndex={-1}>
      <legend>Appearance</legend>
      <div className="wr-repeat-presets" role="group" aria-label="Repeater style presets">
        {Object.entries(presets).map(([name, preset]) => (
          <button
            key={name}
            type="button"
            aria-label={`Apply ${name} style`}
            title={`Apply ${name} row colors and borders`}
            onClick={() => onChange({ ...element, appearance: { ...preset } })}
          >
            <StyleSwatch paint={preset} />
            {name}
          </button>
        ))}
      </div>
      <div className="wr-repeat-tint">
        <label className="wr-report-checkbox">
          <input
            type="checkbox"
            aria-label="Report repeater background"
            checked={paint.backgroundColor !== null}
            onChange={(event) => {
              if (paint.backgroundColor) lastColor.current.base = paint.backgroundColor;
              update({
                backgroundColor: event.currentTarget.checked ? lastColor.current.base : null,
              });
            }}
          />
          <span>Background</span>
        </label>
        <NativeColorInput
          aria-label="Report repeater background color"
          disabled={paint.backgroundColor === null}
          value={paint.backgroundColor ?? '#ffffff'}
          onChange={(backgroundColor) => update({ backgroundColor })}
        />
      </div>
      <div className="wr-repeat-tint">
        <label className="wr-report-checkbox">
          <input
            type="checkbox"
            aria-label="Report repeater alternate background"
            checked={alternate}
            onChange={(event) => {
              if (event.currentTarget.checked) {
                update({ alternateBackgroundColor: lastColor.current.alternate });
              } else {
                const { alternateBackgroundColor, ...appearance } = paint;
                if (alternateBackgroundColor)
                  lastColor.current.alternate = alternateBackgroundColor;
                onChange({ ...element, appearance });
              }
            }}
          />
          <span>Alternate rows</span>
        </label>
        <NativeColorInput
          aria-label="Report repeater alternate background color"
          disabled={!alternate || paint.alternateBackgroundColor === null}
          value={paint.alternateBackgroundColor ?? '#ffffff'}
          onChange={(alternateBackgroundColor) => update({ alternateBackgroundColor })}
        />
      </div>
      {alternate && (
        <label className="wr-report-checkbox">
          <input
            type="checkbox"
            checked={paint.alternateBackgroundColor === null}
            onChange={(event) => {
              if (paint.alternateBackgroundColor)
                lastColor.current.alternate = paint.alternateBackgroundColor;
              update({
                alternateBackgroundColor: event.currentTarget.checked
                  ? null
                  : lastColor.current.alternate,
              });
            }}
          />
          <span>Transparent alternate rows</span>
        </label>
      )}
      <div className="wr-report-field-grid">
        <label>
          <span>Border color</span>
          <NativeColorInput
            aria-label="Report repeater border color"
            value={paint.borderColor}
            onChange={(borderColor) => update({ borderColor })}
          />
        </label>
        <ReportNumberField
          label="Border width (mm)"
          value={paint.borderWidth}
          max={10}
          onChange={(borderWidth) => update({ borderWidth })}
        />
        <label>
          <span>Divider color</span>
          <NativeColorInput
            aria-label="Report repeater divider color"
            value={paint.lineColor}
            onChange={(lineColor) => update({ lineColor })}
          />
        </label>
        <ReportNumberField
          label="Divider width (mm)"
          value={paint.lineWidth}
          min={0.01}
          max={10}
          onChange={(lineWidth) => update({ lineWidth })}
        />
      </div>
      <label>
        <span>Border style</span>
        <select
          aria-label="Report repeater border style"
          value={paint.borderStyle}
          onChange={(event) =>
            update({ borderStyle: event.currentTarget.value === 'dashed' ? 'dashed' : 'solid' })
          }
        >
          <option value="solid">Solid</option>
          <option value="dashed">Dashed</option>
        </select>
      </label>
      <div className="wr-report-field-grid">
        {(['rowLines', 'columnLines'] as const).map((key) => (
          <label className="wr-report-checkbox" key={key}>
            <input
              type="checkbox"
              aria-label={`Report repeater ${key}`}
              checked={paint[key]}
              onChange={(event) => update({ [key]: event.currentTarget.checked })}
            />
            <span>{key === 'rowLines' ? 'Row dividers' : 'Column dividers'}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
