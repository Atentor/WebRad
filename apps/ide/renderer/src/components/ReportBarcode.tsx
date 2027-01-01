import { memo, type ReactElement } from 'react';
import { linearBarcode, reportBarcodeSvg } from '@webrad/runtime/report-barcode';
import {
  reportBarcodeFormats,
  type WebReportBarcodeElement,
  type WebReportBarcodeFormat,
} from '@webrad/runtime/report-template';
import { NativeColorInput } from './NativeColorInput';
import { ReportNumberField } from './ReportNumberField';

const samples: Record<WebReportBarcodeFormat, string> = {
  code128: '123456789012',
  code39: 'ABC123',
  code93: 'ABC123',
  ean13: '4006381333931',
  ean8: '96385074',
  upca: '036000291452',
  upce: '04252614',
  interleaved2of5: '12345678',
  itf14: '10012345000017',
  'gs1-128': '(01)09501101530003',
  gs1datamatrix: '(01)09501101530003',
  qrcode: 'https://example.com',
  datamatrix: 'ABC123',
  pdf417: 'ABC123',
  azteccode: 'ABC123',
};

function preview(element: WebReportBarcodeElement) {
  const text = element.value.kind === 'static' ? element.value.value : samples[element.format];
  try {
    return {
      src:
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(reportBarcodeSvg(element, text)),
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

export const ReportBarcodePreview = memo(function ReportBarcodePreview({
  element,
}: {
  readonly element: WebReportBarcodeElement;
}): ReactElement {
  const result = preview(element);
  if (!result.src)
    return (
      <span className="wr-report-image-value" title={result.error}>
        Invalid BarCode
      </span>
    );
  return (
    <>
      <img src={result.src} alt={reportBarcodeFormats[element.format]} draggable={false} />
      {element.value.kind !== 'static' && <span className="wr-report-barcode-sample">Sample</span>}
    </>
  );
});

export function ReportBarcodeInspector({
  element,
  onChange,
}: {
  readonly element: WebReportBarcodeElement;
  readonly onChange: (element: WebReportBarcodeElement) => void;
}): ReactElement {
  const { error } = preview(element);
  return (
    <fieldset>
      <legend>BarCode</legend>
      <label>
        <span>Format</span>
        <select
          aria-label="Report barcode format"
          value={element.format}
          onChange={(event) =>
            onChange({ ...element, format: event.target.value as WebReportBarcodeFormat })
          }
        >
          {Object.entries(reportBarcodeFormats).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {element.value.kind === 'static' ? (
        <button
          type="button"
          onClick={() =>
            onChange({
              ...element,
              value: { kind: 'static', value: samples[element.format] },
            })
          }
        >
          Use example · {samples[element.format]}
        </button>
      ) : (
        <p className="wr-report-hint">Sample only. The PDF uses the bound value.</p>
      )}
      {error && (
        <p role="alert" className="wr-report-error">
          {error}
        </p>
      )}
      {element.format === 'qrcode' && (
        <label>
          <span>Error correction</span>
          <select
            aria-label="Report QR error correction"
            value={element.errorCorrection}
            onChange={(event) =>
              onChange({
                ...element,
                errorCorrection: event.target.value as WebReportBarcodeElement['errorCorrection'],
              })
            }
          >
            <option value="L">L · 7%</option>
            <option value="M">M · 15%</option>
            <option value="Q">Q · 25%</option>
            <option value="H">H · 30%</option>
          </select>
        </label>
      )}
      {linearBarcode(element.format) && (
        <>
          <ReportNumberField
            label="Bar height (mm)"
            min={1}
            max={100}
            value={element.barHeight}
            onChange={(barHeight) => onChange({ ...element, barHeight })}
          />
          <label className="wr-report-checkbox">
            <input
              type="checkbox"
              checked={element.showText}
              onChange={(event) => onChange({ ...element, showText: event.target.checked })}
            />
            <span>Show readable text</span>
          </label>
          {element.showText && (
            <ReportNumberField
              label="Text size (pt)"
              min={4}
              max={36}
              value={element.textSize}
              onChange={(textSize) => onChange({ ...element, textSize })}
            />
          )}
        </>
      )}
      <ReportNumberField
        label="Padding (pt)"
        min={0}
        max={50}
        value={element.padding}
        onChange={(padding) => onChange({ ...element, padding })}
      />
      <label>
        <span>Ink</span>
        <NativeColorInput
          aria-label="Barcode ink"
          value={element.color}
          onChange={(color) => onChange({ ...element, color })}
        />
      </label>
    </fieldset>
  );
}
