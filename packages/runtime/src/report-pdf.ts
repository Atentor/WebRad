import {
  PDFDocument,
  StandardFonts,
  rgb,
  drawSvgPath,
  PDFOperator,
  PDFOperatorNames,
  type PDFImage,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import { reportBarcodeSvg } from './report-barcode.js';
import { formatReportLabel } from './report-format.js';
import {
  reportPaperSize,
  reportGroupAppearance,
  resolveReportPointer,
  type WebReportBandKind,
  type WebReportBarcodeElement,
  type WebReportMemoElement,
  type WebReportTextElement,
  type WebReportTemplate,
  type WebReportValueSource,
} from './report-template.js';
import {
  reportBandBlocks,
  repeaterPages,
  splitReportBlock,
  type ReportBlock,
  type ReportDataSnapshot,
  type ReportPlacement as Placement,
} from './report-pdf-layout.js';
export type { ReportDataSnapshot, ReportPlacement } from './report-pdf-layout.js';

const PT = 72 / 25.4;
export interface ReportPdfOutput {
  readonly blob: Blob;
  readonly pageCount: number;
}
export interface ReportPagePlacement extends Placement {
  readonly value?: string;
  readonly lines?: readonly string[];
}

function checkAbort(signal?: AbortSignal): void {
  signal?.throwIfAborted();
}
function valueOf(
  source: WebReportValueSource,
  data: ReportDataSnapshot,
  row: unknown,
  pageNumber: number,
  pageCount: number,
): unknown {
  switch (source.kind) {
    case 'static':
      return source.value;
    case 'parameter':
      return data.parameters[source.name];
    case 'field':
      return resolveReportPointer(
        data.operation(source.apiClientId, source.operationId),
        source.path,
      );
    case 'row':
      return resolveReportPointer(row, source.path);
    case 'system':
      return source.value === 'pageNumber' ? pageNumber : pageCount;
  }
}
function display(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  throw new TypeError(
    'Report fields must resolve to text, a number or a boolean. Select a concrete field.',
  );
}
function parseColor(value: string): ReturnType<typeof rgb> {
  return rgb(
    Number.parseInt(value.slice(1, 3), 16) / 255,
    Number.parseInt(value.slice(3, 5), 16) / 255,
    Number.parseInt(value.slice(5, 7), 16) / 255,
  );
}
function roundedRectanglePath(width: number, height: number, radius: number): string {
  const r = Math.min(radius, width / 2, height / 2);
  const k = r * 0.5522847498307936;
  return `M ${r} 0 L ${width - r} 0 C ${width - r + k} 0 ${width} ${r - k} ${width} ${r}
    L ${width} ${height - r} C ${width} ${height - r + k} ${width - r + k} ${height} ${width - r} ${height}
    L ${r} ${height} C ${r - k} ${height} 0 ${height - r + k} 0 ${height - r}
    L 0 ${r} C 0 ${r - k} ${r - k} 0 ${r} 0 Z`;
}
function linesFor(value: string, font: PDFFont, size: number, width: number): readonly string[] {
  const lines: string[] = [];
  for (const paragraph of value.replace(/\r\n?/gu, '\n').replace(/\t/gu, '    ').split('\n')) {
    let current = '';
    for (const token of paragraph.split(/(\s+)/u)) {
      if (!token) continue;
      if (font.widthOfTextAtSize(current + token, size) <= width) {
        current += token;
        continue;
      }
      if (current.trim()) {
        lines.push(current.trimEnd());
        current = '';
      }
      for (const character of token.trimStart()) {
        if (font.widthOfTextAtSize(character, size) > width)
          throw new RangeError('Text element is narrower than a single character.');
        if (font.widthOfTextAtSize(current + character, size) > width) {
          lines.push(current);
          current = '';
        }
        current += character;
      }
    }
    if (current.length || !paragraph.trim()) lines.push(current.trimEnd());
  }
  return lines;
}
async function imageFor(
  document: PDFDocument,
  value: string,
  signal?: AbortSignal,
): Promise<PDFImage> {
  const url = new URL(value, globalThis.location?.href ?? 'https://localhost/');
  if (!['https:', 'http:', 'data:', 'blob:'].includes(url.protocol))
    throw new TypeError('Report images must use HTTP, HTTPS, data or blob URLs.');
  const limit = 20 * 1024 * 1024;
  let bytes: Uint8Array;
  // Embedded project assets are already local. Avoid a fetch of a data URL in the IDE.
  const embedded = /^data:image\/(?:png|jpe?g);base64,/iu.exec(value);
  if (embedded) {
    const payload = value.slice(embedded[0].length);
    if (payload.length > Math.ceil(limit / 3) * 4)
      throw new RangeError('Report images must be smaller than 20 MiB.');
    bytes = Uint8Array.from(atob(payload), (character) => character.charCodeAt(0));
  } else {
    const response = await fetch(url.href, signal ? { signal } : {});
    if (!response.ok) throw new Error(`Could not load report image (${String(response.status)}).`);
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  if (bytes.length > limit) throw new RangeError('Report images must be smaller than 20 MiB.');
  checkAbort(signal);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return document.embedPng(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return document.embedJpg(bytes);
  throw new TypeError('Report images must be PNG or JPEG.');
}

function drawBarcode(
  page: PDFPage,
  element: WebReportBarcodeElement,
  value: string,
  left: number,
  top: number,
): void {
  const svg = reportBarcodeSvg(element, value);
  const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/u.exec(svg);
  if (!box || /<clipPath| transform=/u.test(svg))
    throw new Error(`Unsupported barcode drawing for ${element.name}.`);
  const width = Number(box[1]);
  const height = Number(box[2]);
  const scale = Math.min((element.width * PT) / width, (element.height * PT) / height);
  const x = left + (element.width * PT - width * scale) / 2;
  const y = top - (element.height * PT - height * scale) / 2;
  const ink = parseColor(element.color);
  let painted = false;
  // bwip-js emits strokes for bars and filled outlines for modules and glyphs.
  for (const [tag, path] of svg.matchAll(/<path\b[^>]*? d="([^"]+)"[^>]*>/gu)) {
    if (!path) continue;
    const stroke = Number(/stroke-width="([\d.]+)"/u.exec(tag)?.[1] ?? 0);
    const operators = drawSvgPath(path, {
      x,
      y,
      scale,
      borderWidth: stroke,
      color: stroke ? undefined : ink,
      borderColor: stroke ? ink : undefined,
    });
    // Preserve holes inside matrix symbols, including QR finder patterns.
    const evenOdd = tag.includes('fill-rule="evenodd"');
    if (evenOdd) {
      for (let index = operators.length - 1; index >= 0; index--) {
        if (operators[index]?.toString() !== PDFOperatorNames.FillNonZero) continue;
        operators[index] = PDFOperator.of(PDFOperatorNames.FillEvenOdd);
        break;
      }
    }
    for (let offset = 0; offset < operators.length; offset += 4096)
      page.pushOperators(...operators.slice(offset, offset + 4096));
    painted = true;
  }
  if (!painted) throw new Error(`Empty barcode drawing for ${element.name}.`);
}

async function reportFonts(document: PDFDocument) {
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  return { regular, bold };
}

/** Resolve and wrap once with the same font metrics used to paint the PDF. */
function preparePages(
  template: WebReportTemplate,
  data: ReportDataSnapshot,
  fonts: { regular: PDFFont; bold: PDFFont },
  signal?: AbortSignal,
): readonly (readonly ReportPagePlacement[])[] {
  checkAbort(signal);
  const paper = reportPaperSize(template);
  const margins = template.paper.margins;
  const wrap = (element: WebReportTextElement | WebReportMemoElement, value: string) => {
    if (!value) return [];
    try {
      const font = element.bold ? fonts.bold : fonts.regular;
      return linesFor(value, font, element.fontSize, element.width * PT);
    } catch (cause) {
      throw new Error(
        `Cannot render text "${element.name}". The PDF font supports Western European text. Check the field width and characters.`,
        { cause },
      );
    }
  };
  const blocksFor = (kind: WebReportBandKind): readonly ReportBlock[] => {
    const band = template.bands.find((item) => item.kind === kind);
    if (!band) return [];
    return reportBandBlocks(band, data, (element, row) => {
      checkAbort(signal);
      // Reserve enough space for any system value up to the page limit.
      const value = formatReportLabel(
        valueOf(element.value, data, row, 10_000, 10_000),
        element.format,
      );
      return { lines: wrap(element, value), lineHeight: (element.fontSize * 1.2) / PT };
    });
  };
  const header = blocksFor('pageHeader');
  const footer = blocksFor('pageFooter');
  const bodyTop = margins.top + header.reduce((sum, block) => sum + block.height, 0);
  const bodyBottom =
    paper.height - margins.bottom - footer.reduce((sum, block) => sum + block.height, 0);
  const bodyHeight = bodyBottom - bodyTop;
  if (bodyHeight < 10 - 0.001)
    throw new RangeError('Expanded page header and footer leave less than 10 mm of content.');
  const pages: Placement[][] = [[]];
  let cursor = bodyTop;
  const nextPage = (): void => {
    if (pages.length >= 10_000) throw new RangeError('A report supports at most 10,000 pages.');
    pages.push([]);
    cursor = bodyTop;
  };
  const position = (block: ReportBlock, top: number): Placement[] =>
    block.elements.map((item) => ({ ...item, x: margins.left + item.x, y: top + item.y }));
  const place = (block: ReportBlock): void => {
    const current = pages[pages.length - 1]!;
    for (const item of position(block, cursor)) current.push(item);
    cursor += block.height;
  };
  for (const kind of ['title', 'detail', 'summary'] as const) {
    const blocks = blocksFor(kind);
    for (let index = 0; index < blocks.length;) {
      checkAbort(signal);
      let block = blocks[index++]!;
      if (block.repeater) {
        const start = index - 1;
        while (blocks[index]?.repeater === block.repeater) index++;
        const parts = blocks.slice(start, index);
        for (const page of repeaterPages(block.repeater, parts, bodyBottom - cursor, bodyHeight)) {
          if (page.breakBefore) nextPage();
          for (const part of page.blocks) place(part);
        }
        continue;
      }
      // Empty band tails may consume remaining space but should not add blank pages.
      if (!block.elements.length && block.height <= bodyHeight + 0.001) {
        cursor = Math.min(bodyBottom, cursor + block.height);
        continue;
      }
      while (cursor + block.height > bodyBottom + 0.001) {
        const split = splitReportBlock(block, bodyBottom - cursor);
        if (split) {
          place(split[0]);
          block = split[1];
          if (block.height === 0) break;
        } else if (cursor === bodyTop) {
          throw new RangeError(
            `The ${kind} band, group or repeater row is taller than the printable content area. Reduce its height.`,
          );
        }
        nextPage();
      }
      place(block);
    }
  }
  const fixed = (blocks: readonly ReportBlock[], top: number) => {
    let offset = top;
    return blocks.flatMap((block) => {
      const items = position(block, offset);
      offset += block.height;
      return items;
    });
  };
  const above = fixed(header, margins.top);
  const below = fixed(footer, bodyBottom);
  return pages.map((items, pageIndex) =>
    [...above, ...items, ...below].map(({ memo, ...placement }): ReportPagePlacement => {
      checkAbort(signal);
      const { element, row } = placement;
      if (!('value' in element)) return placement;
      if (memo) {
        const lines = memo.start ? memo.lines.slice(memo.start) : memo.lines;
        return { ...placement, lines, value: lines.join('\n') };
      }
      const raw = valueOf(element.value, data, row, pageIndex + 1, pages.length);
      if (element.type !== 'text' && element.type !== 'memo')
        return { ...placement, value: display(raw) };
      const value = formatReportLabel(raw, element.format);
      const lines = wrap(element, value);
      if (lines.length * element.fontSize * 1.2 > element.height * PT + 0.01)
        throw new RangeError(
          `${element.type === 'memo' ? 'Memo' : 'Label'} "${element.name}" does not fit its height. Increase the element height or reduce its font size.`,
        );
      return { ...placement, value, lines };
    }),
  );
}

/** Absolute millimetre coordinates, including the repeated page header and footer. */
export async function layoutReportPages(
  template: WebReportTemplate,
  data: ReportDataSnapshot,
  signal?: AbortSignal,
): Promise<readonly (readonly ReportPagePlacement[])[]> {
  checkAbort(signal);
  return preparePages(template, data, await reportFonts(await PDFDocument.create()), signal);
}

/** Produces a real paginated PDF without DOM, presentation or API execution. */
export async function generateReportPdf(
  template: WebReportTemplate,
  data: ReportDataSnapshot,
  signal?: AbortSignal,
  resolveImage?: (source: string) => string,
): Promise<ReportPdfOutput> {
  checkAbort(signal);
  const paper = reportPaperSize(template);
  const document = await PDFDocument.create();
  document.setTitle(template.name);
  document.setProducer('WebRad ReportBuilder');
  const fonts = await reportFonts(document);
  const pages = preparePages(template, data, fonts, signal);
  const images = new Map<string, Promise<PDFImage>>();
  for (const placements of pages) {
    checkAbort(signal);
    const page = document.addPage([paper.width * PT, paper.height * PT]);
    for (const { element, x, y, value = '', lines = [] } of placements) {
      checkAbort(signal);
      if (element.type === 'group') {
        const paint = reportGroupAppearance(element);
        if (paint.backgroundColor === null && paint.borderWidth === 0) continue;
        const stroke = Math.min(paint.borderWidth, element.width, element.height);
        const inset = stroke / 2;
        page.drawSvgPath(
          roundedRectanglePath(
            (element.width - stroke) * PT,
            (element.height - stroke) * PT,
            Math.max(0, paint.borderRadius - inset) * PT,
          ),
          {
            x: (x + inset) * PT,
            y: (paper.height - y - inset) * PT,
            ...(paint.backgroundColor === null ? {} : { color: parseColor(paint.backgroundColor) }),
            borderColor: parseColor(paint.borderColor),
            borderWidth: stroke * PT,
            ...(paint.borderStyle === 'dashed' ? { borderDashArray: [2 * PT, PT] } : {}),
          },
        );
        continue;
      }
      if (element.type === 'frame') {
        const paint = element.appearance;
        if (paint.backgroundColor !== null)
          page.drawRectangle({
            x: x * PT,
            y: (paper.height - y - element.height) * PT,
            width: element.width * PT,
            height: element.height * PT,
            color: parseColor(paint.backgroundColor),
          });
        const line = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          width: number,
          color: string,
          dashed = false,
        ): void => {
          if (width === 0) return;
          page.drawLine({
            start: { x: x1 * PT, y: (paper.height - y1) * PT },
            end: { x: x2 * PT, y: (paper.height - y2) * PT },
            thickness: width * PT,
            color: parseColor(color),
            ...(dashed ? { dashArray: [2 * PT, PT] } : {}),
          });
        };
        const border = (x1: number, y1: number, x2: number, y2: number): void =>
          line(
            x1,
            y1,
            x2,
            y2,
            paint.borderWidth,
            paint.borderColor,
            paint.borderStyle === 'dashed',
          );
        const inset = paint.borderWidth / 2;
        if (element.top) border(x, y + inset, x + element.width, y + inset);
        else if (element.rowLine && paint.rowLines)
          line(x, y, x + element.width, y, paint.lineWidth, paint.lineColor);
        if (element.bottom)
          border(x, y + element.height - inset, x + element.width, y + element.height - inset);
        const verticalEnd = y + element.height + (element.gapAfter ?? 0);
        border(x + inset, y, x + inset, verticalEnd);
        border(x + element.width - inset, y, x + element.width - inset, verticalEnd);
        if (paint.columnLines)
          for (let column = 1; column < element.columns; column++) {
            const columnWidth =
              (element.width - (element.columns - 1) * element.columnGap) / element.columns;
            const left = x + column * columnWidth + (column - 0.5) * element.columnGap;
            line(left, y, left, verticalEnd, paint.lineWidth, paint.lineColor);
          }
        continue;
      }
      if (element.type === 'line') {
        const vertical = element.orientation === 'vertical';
        const left = x + (vertical ? element.width / 2 : 0);
        const top = paper.height - y - (vertical ? 0 : element.height / 2);
        page.drawLine({
          start: { x: left * PT, y: top * PT },
          end: {
            x: (vertical ? left : left + element.width) * PT,
            y: (vertical ? top - element.height : top) * PT,
          },
          color: parseColor(element.color),
          thickness: element.strokeWidth,
        });
        continue;
      }
      if (element.type === 'text' || element.type === 'memo') {
        const font = element.bold ? fonts.bold : fonts.regular;
        const lineHeight = element.fontSize * 1.2;
        for (const [lineIndex, line] of lines.entries()) {
          const lineWidth = font.widthOfTextAtSize(line, element.fontSize);
          const offset =
            element.align === 'center'
              ? (element.width * PT - lineWidth) / 2
              : element.align === 'right'
                ? element.width * PT - lineWidth
                : 0;
          page.drawText(line, {
            x: x * PT + offset,
            y: (paper.height - y) * PT - element.fontSize - lineIndex * lineHeight,
            font,
            size: element.fontSize,
            color: parseColor(element.color),
          });
        }
      } else if (element.type === 'barcode') {
        drawBarcode(page, element, value, x * PT, (paper.height - y) * PT);
      } else if (value) {
        let pending = images.get(value);
        if (!pending) {
          pending = imageFor(document, resolveImage?.(value) ?? value, signal);
          images.set(value, pending);
        }
        const image = await pending;
        const size = image.scaleToFit(element.width * PT, element.height * PT);
        page.drawImage(image, {
          x: x * PT + (element.width * PT - size.width) / 2,
          y: (paper.height - y - element.height) * PT + (element.height * PT - size.height) / 2,
          width: size.width,
          height: size.height,
        });
      }
    }
  }
  checkAbort(signal);
  const bytes = await document.save();
  checkAbort(signal);
  return {
    blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
    pageCount: pages.length,
  };
}
