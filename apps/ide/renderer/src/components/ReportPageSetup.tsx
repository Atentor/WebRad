import { reportPaperSize, type WebReportTemplate } from '@webrad/runtime/report-template';
import type { ReactElement } from 'react';
import { ReportNumberField } from './ReportNumberField';

export function ReportPageSetup({
  template,
  onChange,
}: {
  readonly template: WebReportTemplate;
  readonly onChange: (template: WebReportTemplate) => void;
}): ReactElement {
  const { width, height } = reportPaperSize(template);
  const { top, right, bottom, left } = template.paper.margins;
  const innerWidth = width - left - right;
  const innerHeight = height - top - bottom;
  const printable = innerWidth >= 10 && innerHeight >= 10;
  return (
    <div className="wr-report-page-setup">
      <figure className="wr-report-paper-diagram">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Printable area">
          <rect width={width} height={height} fill="white" />
          {printable && (
            <rect
              x={left}
              y={top}
              width={innerWidth}
              height={innerHeight}
              stroke="currentColor"
              strokeDasharray="3 2"
              fill="currentColor"
              fillOpacity=".09"
            />
          )}
        </svg>
        <figcaption>
          {printable
            ? `Printable area · ${+innerWidth.toFixed(2)} × ${+innerHeight.toFixed(2)} mm`
            : 'Reduce the margins to leave a printable area.'}
        </figcaption>
      </figure>
      <h3>Page setup</h3>
      <p>Paper size, orientation and margins apply to PDF preview and download.</p>
      <div className="wr-report-page-fields">
        <label>
          <span>Paper</span>
          <select
            aria-label="Report paper size"
            value={template.paper.size}
            onChange={(event) =>
              onChange({
                ...template,
                paper: {
                  ...template.paper,
                  size: event.currentTarget.value === 'Letter' ? 'Letter' : 'A4',
                },
              })
            }
          >
            <option value="A4">A4 · 210 × 297 mm</option>
            <option value="Letter">Letter · 215.9 × 279.4 mm</option>
          </select>
        </label>
        <label>
          <span>Orientation</span>
          <select
            aria-label="Report orientation"
            value={template.paper.orientation}
            onChange={(event) =>
              onChange({
                ...template,
                paper: {
                  ...template.paper,
                  orientation: event.currentTarget.value === 'landscape' ? 'landscape' : 'portrait',
                },
              })
            }
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </label>
      </div>
      <fieldset>
        <legend>Margins (mm)</legend>
        <div className="wr-report-page-fields">
          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <ReportNumberField
              key={side}
              label={`${side[0]?.toUpperCase()}${side.slice(1)}`}
              ariaLabel={`Report ${side} margin`}
              max={200}
              step={0.5}
              value={template.paper.margins[side]}
              onChange={(value) =>
                onChange({
                  ...template,
                  paper: {
                    ...template.paper,
                    margins: { ...template.paper.margins, [side]: value },
                  },
                })
              }
            />
          ))}
        </div>
      </fieldset>
      <p className="wr-report-hint">
        Element positions are relative to their band, inside the page margins. All geometry uses
        millimetres.
      </p>
    </div>
  );
}
