import {
  reportRepeaterAppearance,
  reportRepeaterColumnWidth,
  reportRepeaterLayout,
  reportRepeaterTemplateHeight,
  reportRepeaterSectionLayout,
  reportElementChildren,
  resolveReportPointer,
  type WebReportBand,
  type WebReportElement,
  type WebReportLeafElement,
  type WebReportGroupElement,
  type WebReportParameterValue,
  type WebReportRepeaterAppearance,
  type WebReportRepeaterElement,
} from './report-template.js';

export interface ReportDataSnapshot {
  readonly parameters: Readonly<Record<string, WebReportParameterValue>>;
  readonly operation: (apiClientId: string, operationId: string) => unknown;
}
export interface ReportFrame {
  readonly type: 'frame';
  readonly width: number;
  readonly height: number;
  /** Continue vertical rules through the gap without extending the row fill. */
  readonly gapAfter?: number;
  readonly appearance: WebReportRepeaterAppearance;
  readonly top: boolean;
  readonly bottom: boolean;
  readonly rowLine: boolean;
  readonly columns: number;
  readonly columnGap: number;
}
export interface ReportPlacement {
  readonly element: WebReportLeafElement | WebReportGroupElement | ReportFrame;
  readonly x: number;
  readonly y: number;
  readonly row: unknown;
  /** Wrapped once using the PDF font. Continuations share the array until paginated. */
  readonly memo?: {
    readonly lines: readonly string[];
    readonly lineHeight: number;
    readonly start: number;
  };
}
export interface ReportBlock {
  readonly height: number;
  readonly elements: readonly ReportPlacement[];
  readonly allowMemoBreaks?: boolean;
  /** Consecutive blocks from one top-level repeater share a pagination context. */
  readonly repeater?: WebReportRepeaterElement;
}

type MeasureMemo = (
  element: Extract<WebReportLeafElement, { type: 'memo' }>,
  row: unknown,
) => { readonly lines: readonly string[]; readonly lineHeight: number };

/** Stack nested blocks without passing an entire record list as function arguments. */
function appendPlacements(
  target: ReportPlacement[],
  blocks: readonly ReportBlock[],
  x: number,
  y = 0,
): number {
  let height = 0;
  for (const block of blocks) {
    for (const item of block.elements)
      target.push({ ...item, x: x + item.x, y: y + height + item.y });
    height += block.height;
  }
  return height;
}

/** Complete records remain indivisible, including their expanded nested groups. */
export function reportBandBlocks(
  band: WebReportBand,
  data: ReportDataSnapshot,
  measureMemo?: MeasureMemo,
): readonly ReportBlock[] {
  let recordCount = 0;
  const expands = (element: WebReportElement): boolean =>
    element.type === 'repeater' || reportElementChildren(element).some(expands);
  const container = (
    elements: readonly WebReportElement[],
    height: number,
    row: unknown,
    depth: number,
  ): ReportBlock[] => {
    if (depth > 16) throw new RangeError('Report container nesting exceeds 16 levels.');
    const leaves = elements.filter((element) => !expands(element));
    const flowing = elements.filter(expands).sort((a, b) => a.y - b.y);
    const blocks: ReportBlock[] = [];
    let cursor = 0;
    const staticBlock = (end: number): void => {
      const items = leaves.filter(
        (element) => element.y >= cursor - 0.001 && element.y < end - 0.001,
      );
      if (items.some((element) => element.y + element.height > end + 0.001))
        throw new RangeError(
          'Report elements cannot cross the beginning or end of a repeater row.',
        );
      if (end <= cursor) return;
      // Resolve in vertical order but preserve the original painting order. Side-by-side
      // fields share the largest preceding displacement instead of adding both heights.
      const growth: { bottom: number; shift: number }[] = [];
      const placed: ReportPlacement[][] = [];
      const ordered = items.map((element, index) => ({ element, index }));
      const flowingMemo = items.some((item) => item.type === 'memo' && item.autoGrow);
      if (flowingMemo || items.some((item) => item.type === 'group'))
        ordered.sort((a, b) => a.element.y - b.element.y);
      let extra = 0;
      for (const { element, index } of ordered) {
        if (element.type === 'repeater') continue;
        let shift = 0;
        for (const previous of growth)
          if (previous.bottom <= element.y + 0.001) shift = Math.max(shift, previous.shift);
        const x = element.x;
        const y = element.y - cursor + shift;
        let actual = element.height;
        if (element.type === 'group') {
          const children = container(element.children, element.height, row, depth + 1);
          const content: ReportPlacement[] = [];
          actual = Math.max(actual, appendPlacements(content, children, x, y));
          placed[index] = [{ element: { ...element, height: actual }, x, y, row }, ...content];
        } else if (element.type === 'memo' && element.autoGrow && measureMemo) {
          const measured = measureMemo(element, row);
          actual = Math.max(actual, measured.lines.length * measured.lineHeight);
          placed[index] = [
            {
              element: { ...element, height: actual },
              x,
              y,
              row,
              // The final page number and total are unknown until after pagination.
              ...(element.value.kind === 'system' ? {} : { memo: { ...measured, start: 0 } }),
            },
          ];
        } else placed[index] = [{ element, x, y, row }];
        if (actual > element.height) {
          const displacement = shift + actual - element.height;
          growth.push({ bottom: element.y + element.height, shift: displacement });
          extra = Math.max(extra, displacement);
        }
      }
      blocks.push({
        height: end - cursor + extra,
        elements: placed.flat(),
        ...(depth === 0 && (flowingMemo || extra > 0) ? { allowMemoBreaks: true } : {}),
      });
      cursor = end;
    };
    for (const element of flowing) {
      if (element.y < cursor - 0.001)
        throw new RangeError('Report expanded containers cannot overlap.');
      staticBlock(element.y);
      const templateHeight =
        element.type === 'repeater' ? reportRepeaterTemplateHeight(element) : element.height;
      if (
        leaves.some(
          (leaf) =>
            leaf.y < element.y + templateHeight - 0.001 && leaf.y + leaf.height > element.y + 0.001,
        )
      )
        throw new RangeError(
          'Place ordinary elements above or below the repeater. Put row elements inside it.',
        );
      if (element.type === 'group') {
        const content = container(element.children, element.height, row, depth + 1);
        const placements: ReportPlacement[] = [];
        const groupHeight = Math.max(
          element.height,
          appendPlacements(placements, content, element.x),
        );
        blocks.push({
          height: groupHeight,
          elements: [
            { element: { ...element, height: groupHeight }, x: element.x, y: 0, row },
            ...placements,
          ],
        });
        cursor = element.y + templateHeight;
        continue;
      }
      if (element.type !== 'repeater') continue;
      const repeater = element;
      const source = repeater.source;
      const values =
        source.scope === 'fixed'
          ? []
          : resolveReportPointer(
              source.scope === 'row' ? row : data.operation(source.apiClientId, source.operationId),
              source.listPath,
            );
      if (!Array.isArray(values))
        throw new TypeError(
          `Repeater "${repeater.name}" must point to an array in its ${repeater.source.scope === 'row' ? 'parent record' : 'already loaded ApiClient response'}.`,
        );
      const length = source.scope === 'fixed' ? (source.count ?? 0) : values.length;
      recordCount += length;
      if (recordCount > 100_000)
        throw new RangeError('A report band supports at most 100,000 expanded records.');
      const layout = reportRepeaterLayout(repeater);
      const appearance = reportRepeaterAppearance(repeater);
      const columnWidth = reportRepeaterColumnWidth(repeater);
      const paging = depth === 0 ? { repeater } : {};
      const frame = (
        height: number,
        top: boolean,
        bottom: boolean,
        rowLine: boolean,
        columns = 1,
        columnGap = layout.columnGap,
        backgroundColor = appearance.backgroundColor,
        gapAfter = 0,
      ): ReportPlacement => ({
        element: {
          type: 'frame',
          width: repeater.width,
          height,
          ...(gapAfter ? { gapAfter } : {}),
          appearance: {
            ...appearance,
            backgroundColor,
            borderWidth: Math.min(appearance.borderWidth, height, repeater.width),
            lineWidth: Math.min(appearance.lineWidth, height, repeater.width / columns),
          },
          top,
          bottom,
          rowLine,
          columns,
          columnGap,
        },
        x: repeater.x,
        y: 0,
        row,
      });
      const appendSection = (
        section: WebReportRepeaterElement['header'],
        top: boolean,
        bottom: boolean,
      ): void => {
        if (section === undefined) return;
        const sectionLayout = reportRepeaterSectionLayout(section);
        const width =
          (repeater.width - (sectionLayout.columns - 1) * sectionLayout.columnGap) /
          sectionLayout.columns;
        const placements: ReportPlacement[] = [];
        let height = section.height;
        for (let column = 0; column < sectionLayout.columns; column++) {
          const content = container(
            section.elements.filter((element) => (element.column ?? 0) === column),
            section.height,
            row,
            depth + 1,
          );
          const x = repeater.x + column * (width + sectionLayout.columnGap);
          height = Math.max(height, appendPlacements(placements, content, x));
        }
        blocks.push({
          ...paging,
          height,
          elements: [
            frame(
              height,
              top,
              bottom,
              !top,
              sectionLayout.columns,
              sectionLayout.columnGap,
              section.backgroundColor,
            ),
            ...placements,
          ],
        });
      };
      appendSection(repeater.header, true, length === 0 && repeater.footer === undefined);
      const rowsPerBlock = layout.rows || Math.max(1, Math.ceil(length / layout.columns));
      const blockSize = rowsPerBlock * layout.columns;
      let renderedRow = 0;
      for (let start = 0; start < length; start += blockSize) {
        const count = Math.min(blockSize, length - start);
        const rowCount = Math.ceil(count / layout.columns);
        for (let r = 0; r < rowCount; r++) {
          let height = repeater.height;
          const placements: ReportPlacement[] = [];
          for (let c = 0; c < layout.columns; c++) {
            const index =
              start + (layout.fill === 'columns' ? c * rowCount + r : r * layout.columns + c);
            if (index >= start + count) continue;
            const content = container(
              repeater.children,
              repeater.height,
              source.scope === 'fixed' ? index + 1 : (values[index] as unknown),
              depth + 1,
            );
            const x = repeater.x + c * (columnWidth + layout.columnGap);
            height = Math.max(height, appendPlacements(placements, content, x));
          }
          const last = start + count === length && r === rowCount - 1;
          const gapAfter = last ? 0 : repeater.gap;
          blocks.push({
            ...paging,
            height: height + gapAfter,
            elements: [
              frame(
                height,
                renderedRow === 0 && repeater.header === undefined,
                last && repeater.footer === undefined,
                renderedRow > 0 || repeater.header !== undefined,
                layout.columns,
                layout.columnGap,
                renderedRow % 2 === 1 ? appearance.alternateBackgroundColor : undefined,
                gapAfter,
              ),
              ...placements,
            ],
          });
          renderedRow++;
        }
      }
      appendSection(repeater.footer, length === 0 && repeater.header === undefined, true);
      cursor = repeater.y + templateHeight;
    }
    staticBlock(height);
    return blocks;
  };
  return container(band.elements, band.height, undefined, 0);
}

/** The first placement is the outer frame; nested frames retain their own edges. */
function pageRow(block: ReportBlock, top: boolean, bottom: boolean): ReportBlock {
  const first = block.elements[0];
  if (first?.element.type !== 'frame') throw new Error('Missing repeater row frame.');
  const frame = first.element;
  if (frame.top === top && frame.bottom === bottom) return block;
  const elements = block.elements.slice();
  elements[0] = {
    ...first,
    element: {
      ...frame,
      top,
      bottom,
      rowLine: !top,
      gapAfter: bottom ? 0 : (frame.gapAfter ?? 0),
    },
  };
  return { ...block, height: bottom ? frame.height : block.height, elements };
}

/**
 * Page a single top-level repeater. Reserve the first row with its header and the
 * last row with its footer. Count a gap only when the next row fits on this page.
 */
export function* repeaterPages(
  repeater: WebReportRepeaterElement,
  blocks: readonly ReportBlock[],
  remaining: number,
  pageHeight: number,
): Generator<{ breakBefore: boolean; blocks: readonly ReportBlock[] }> {
  const header = repeater.header ? blocks[0] : undefined;
  const footer = repeater.footer ? blocks.at(-1) : undefined;
  const first = header ? 1 : 0;
  const end = blocks.length - (footer ? 1 : 0);
  const footerHeight = footer?.height ?? 0;
  const rowHeight = (index: number): number =>
    blocks[index]!.height - (index + 1 < end ? repeater.gap : 0);
  let index = first;
  // Empty sources may still have a header and/or footer.
  do {
    const continuation = index !== first;
    const pageHeader = !continuation || repeater.layout?.repeatHeader ? header : undefined;
    const headerHeight = pageHeader?.height ?? 0;
    const minimum =
      headerHeight + (index < end ? rowHeight(index) : 0) + (index + 1 >= end ? footerHeight : 0);
    if (minimum > pageHeight + 0.001) {
      const part =
        index < end ? `row ${String(index - first + 1)} with its sections` : 'its sections';
      throw new RangeError(
        `Repeater "${repeater.name}" cannot fit ${part} on a page. Reduce row or section heights.`,
      );
    }
    const breakBefore = continuation || minimum > remaining + 0.001;
    const limit = breakBefore ? pageHeight : remaining;
    const start = index;
    let used = headerHeight;
    while (index < end) {
      const added = rowHeight(index) + (index === start ? 0 : repeater.gap);
      const reserved = index + 1 === end ? footerHeight : 0;
      if (used + added + reserved > limit + 0.001) break;
      used += added;
      index++;
    }
    const page: ReportBlock[] = [];
    if (pageHeader) page.push(pageHeader);
    const pageFooter = index === end ? footer : undefined;
    for (let i = start; i < index; i++)
      page.push(pageRow(blocks[i]!, i === start && !pageHeader, i + 1 === index && !pageFooter));
    if (pageFooter) page.push(pageFooter);
    yield { breakBefore, blocks: page };
  } while (index < end);
}

/** Break flowing text only at complete lines, leaving groups and records together. */
export function splitReportBlock(
  block: ReportBlock,
  available: number,
): readonly [ReportBlock, ReportBlock] | undefined {
  if (!block.allowMemoBreaks || available < 0.001) return undefined;
  let cut = available;
  // Do not bisect an image, label, or group (including all of its nested content).
  const obstacles = block.elements.filter((item) => !item.memo).sort((a, b) => b.y - a.y);
  for (const item of obstacles) {
    if (item.y < cut && item.y + item.element.height > cut + 0.001) cut = item.y;
  }
  if (cut < 0.001) return undefined;
  let advance = cut;
  const before: ReportPlacement[] = [];
  const after: ReportPlacement[] = [];
  for (const item of block.elements) {
    const { memo, element, y } = item;
    if (y >= cut - 0.001) {
      after.push(item);
    } else if (!memo || element.type !== 'memo' || y + element.height <= cut + 0.001) {
      before.push(item);
    } else {
      const count = Math.floor((cut - y + 0.001) / memo.lineHeight);
      const next = Math.min(memo.lines.length, memo.start + count);
      if (next > memo.start)
        before.push({
          ...item,
          element: { ...element, height: cut - y },
          memo: { ...memo, lines: memo.lines.slice(memo.start, next), start: 0 },
        });
      if (next < memo.lines.length) {
        const consumed = count * memo.lineHeight;
        // Different columns may use different line heights. The least advanced
        // column determines how far subsequent fields can safely move up.
        advance = Math.min(advance, y + consumed);
        after.push({
          ...item,
          y: 0,
          element: { ...element, height: element.height - consumed },
          memo: { ...memo, start: next },
        });
      }
    }
  }
  if (advance < 0.001 || !before.length) return undefined;
  return [
    { elements: before, height: cut },
    {
      elements: after.map((item) => ({ ...item, y: Math.max(0, item.y - advance) })),
      height: after.length === 0 ? 0 : block.height - advance,
      allowMemoBreaks: true,
    },
  ];
}
