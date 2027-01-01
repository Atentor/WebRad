import { toSVG } from '@bwip-js/browser';
import {
  reportBarcodeFormats,
  type WebReportBarcodeElement,
  type WebReportBarcodeFormat,
} from './report-template.js';

export function linearBarcode(format: WebReportBarcodeFormat): boolean {
  return !['qrcode', 'datamatrix', 'gs1datamatrix', 'pdf417', 'azteccode'].includes(format);
}

/** Only locally generated SVG is consumed by the report renderer. */
export function reportBarcodeSvg(element: WebReportBarcodeElement, text: string): string {
  try {
    if (!text) throw new Error('Provide a non-empty value.');
    if (text.length > (linearBarcode(element.format) ? 256 : 8000))
      throw new Error('Value exceeds the report barcode length limit.');
    const options = {
      bcid: element.format,
      text,
      scale: 3,
      padding: element.padding,
      barcolor: element.color.slice(1),
      textcolor: element.color.slice(1),
      ...(linearBarcode(element.format)
        ? {
            height: element.barHeight,
            includetext: element.showText,
            textsize: element.textSize,
          }
        : {}),
      ...(element.format === 'qrcode' ? { eclevel: element.errorCorrection } : {}),
    };
    return toSVG(options);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${element.name} (${reportBarcodeFormats[element.format]}): ${message}`, {
      cause: error,
    });
  }
}
