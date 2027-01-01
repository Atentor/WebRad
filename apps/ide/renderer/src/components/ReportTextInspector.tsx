import type { ReactElement } from 'react';
import type {
  WebReportMemoElement,
  WebReportParameter,
  WebReportTextElement,
} from '@webrad/runtime/report-template';
import { Icon } from './Icon';
import { NativeColorInput } from './NativeColorInput';
import { ReportLabelFormat } from './ReportLabelFormat';
import { ReportNumberField } from './ReportNumberField';
import './report-text-inspector.css';

type TextElement = WebReportTextElement | WebReportMemoElement;

interface TextInspectorProps {
  readonly element: TextElement;
  readonly parameters: readonly WebReportParameter[];
  readonly nested: boolean;
  readonly onChange: (element: TextElement) => void;
}

export function ReportTextInspector({
  element,
  parameters,
  nested,
  onChange,
}: TextInspectorProps): ReactElement {
  return (
    <>
      <ReportLabelFormat element={element} parameters={parameters} onChange={onChange} />
      {element.type === 'memo' && (
        <fieldset className="wr-report-memo-flow">
          <legend>Text flow</legend>
          <label className="wr-report-checkbox">
            <input
              type="checkbox"
              aria-label="Report memo auto grow"
              checked={element.autoGrow}
              onChange={(event) => onChange({ ...element, autoGrow: event.currentTarget.checked })}
            />
            <span>Grow automatically</span>
          </label>
          <p className="wr-report-hint">
            {!element.autoGrow
              ? 'The text must fit the height you set.'
              : nested
                ? 'The container grows with the text and must fit on one page.'
                : 'Height sets the minimum. Longer text moves the elements below it down.'}
          </p>
        </fieldset>
      )}
      <fieldset>
        <legend>Typography</legend>
        <div className="wr-report-field-grid">
          <ReportNumberField
            label="Font size (pt)"
            value={element.fontSize}
            min={4}
            max={144}
            onChange={(fontSize) => onChange({ ...element, fontSize })}
          />
          <label>
            <span>Color</span>
            <NativeColorInput
              aria-label="Report text color"
              value={element.color}
              onChange={(color) => onChange({ ...element, color })}
            />
          </label>
        </div>
        <div className="wr-report-type-actions">
          <button
            type="button"
            aria-pressed={element.bold}
            onClick={() => onChange({ ...element, bold: !element.bold })}
          >
            <strong>Bold</strong>
          </button>
          <div role="group" aria-label="Report text alignment">
            {(['left', 'center', 'right'] as const).map((align) => (
              <button
                key={align}
                type="button"
                title={`Align text ${align}`}
                aria-label={`Align text ${align}`}
                aria-pressed={element.align === align}
                onClick={() => {
                  if (element.align !== align) onChange({ ...element, align });
                }}
              >
                <Icon name={`align-${align}`} />
              </button>
            ))}
          </div>
        </div>
      </fieldset>
    </>
  );
}
