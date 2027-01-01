import {
  reportPaperSize,
  reportRepeaterLayout,
  reportRepeaterSectionLayout,
  reportRepeaterTemplateHeight,
  type WebReportElement,
  type WebReportRepeaterElement,
  type WebReportRepeaterLayout,
  type WebReportRepeaterSection,
  type WebReportTemplate,
} from '@webrad/runtime/report-template';

type Grid = Pick<WebReportRepeaterLayout, 'columns' | 'columnGap'>;
type Items = readonly WebReportElement[];
const minimum = 0.1;
// Match the template parser at floating-point boundaries such as (1 - 0.8) / 2.
const smallestCell = minimum - 1e-10;

function validGrid({ columns, columnGap }: Grid): boolean {
  return (
    Number.isInteger(columns) && columns >= 1 && columns <= 24 && columnGap >= 0 && columnGap <= 100
  );
}

function cellWidth(width: number, { columns, columnGap }: Grid): number {
  return (width - (columns - 1) * columnGap) / columns;
}

/** Keep valid frames while typing through intermediate column counts and gaps. */
function scaleGrid(items: Items, before: number, after: number): Items {
  if (
    !Number.isFinite(before) ||
    !Number.isFinite(after) ||
    before < smallestCell ||
    after < smallestCell ||
    before === after
  )
    return items;
  return items.map((child) => scaleFrame(child, before, after));
}

function rightEdge(items: Items): number {
  return items.reduce((edge, child) => Math.max(edge, child.x + child.width), minimum);
}

function bottomEdge(items: Items): number {
  return items.reduce((edge, child) => {
    const height = child.type === 'repeater' ? reportRepeaterTemplateHeight(child) : child.height;
    return Math.max(edge, child.y + height);
  }, minimum);
}

// A nested grid needs at least one legal frame per column, even at zero gap.
function minimumWidth(item: WebReportElement): number {
  if (item.type === 'group') return minimumCell(item.children);
  if (item.type !== 'repeater') return minimum;
  return Math.max(
    minimumGrid(reportRepeaterLayout(item), item.children),
    minimumGrid(reportRepeaterSectionLayout(item.header), item.header?.elements ?? []),
    minimumGrid(reportRepeaterSectionLayout(item.footer), item.footer?.elements ?? []),
  );
}

function minimumCell(items: Items): number {
  return items.reduce((width, item) => Math.max(width, minimumWidth(item)), minimum);
}

function minimumGrid(grid: Grid, items: Items, fixed = false): number {
  if (!validGrid(grid)) return minimum;
  return fixed
    ? rightEdge(items) * grid.columns + (grid.columns - 1) * grid.columnGap
    : minimumCell(items) * grid.columns;
}

/** Gaps remain physical millimetres unless shrinking them is required for valid cells. */
function fittingGap(grid: Grid, items: Items, width: number): number {
  if (grid.columns === 1) return grid.columnGap;
  const maximum = (width - minimumGrid(grid, items)) / (grid.columns - 1);
  if (grid.columnGap <= maximum) return grid.columnGap;
  return Math.max(0, Math.floor(maximum * 10000) / 10000);
}

export function resizeReportSectionWidth(
  section: WebReportRepeaterSection,
  previousWidth: number,
  width: number,
): WebReportRepeaterSection {
  const grid = reportRepeaterSectionLayout(section);
  if (previousWidth === width || !validGrid(grid)) return section;
  const gap = fittingGap(grid, section.elements, width);
  return {
    ...section,
    ...(gap === grid.columnGap ? {} : { columnGap: gap }),
    elements: scaleGrid(
      section.elements,
      cellWidth(previousWidth, grid),
      cellWidth(width, { ...grid, columnGap: gap }),
    ),
  };
}

function fitRepeaterWidth(
  item: WebReportRepeaterElement,
  previousWidth: number,
): WebReportRepeaterElement {
  const grid = reportRepeaterLayout(item);
  if (!validGrid(grid) || previousWidth === item.width) return item;
  const gap = fittingGap(grid, item.children, item.width);
  return {
    ...item,
    ...(gap === grid.columnGap ? {} : { layout: { ...grid, columnGap: gap } }),
    children: scaleGrid(
      item.children,
      cellWidth(previousWidth, grid),
      cellWidth(item.width, { ...grid, columnGap: gap }),
    ),
    ...(item.header && {
      header: resizeReportSectionWidth(item.header, previousWidth, item.width),
    }),
    ...(item.footer && {
      footer: resizeReportSectionWidth(item.footer, previousWidth, item.width),
    }),
  };
}

function scaleFrame(item: WebReportElement, before: number, after: number): WebReportElement {
  const ratio = after / before;
  const width = Math.max(minimumWidth(item), item.width >= before ? after : item.width * ratio);
  const x = Math.max(0, Math.min(after - width, item.x * ratio));
  if (item.type === 'group')
    return { ...item, x, width, children: scaleGrid(item.children, item.width, width) };
  if (item.type === 'repeater') return fitRepeaterWidth({ ...item, x, width }, item.width);
  return { ...item, x, width };
}

function responsive(item: WebReportElement): boolean {
  return item.type === 'repeater' && item.layout?.responsive === true;
}

/** Only opted-in repeaters follow a change in printable or owning Group width. */
function resizeOwned(items: Items, before: number, after: number): Items {
  if (before === after || before < minimum || after < minimum) return items;
  return items.map((item) => (responsive(item) ? scaleFrame(item, before, after) : item));
}

export function fitReportPageWidth(
  previous: WebReportTemplate,
  next: WebReportTemplate,
  past: readonly WebReportTemplate[] = [],
): WebReportTemplate {
  function printable(template: WebReportTemplate): number | undefined {
    const { left, right } = template.paper.margins;
    const width = reportPaperSize(template).width - left - right;
    if (left >= 0 && left <= 200 && right >= 0 && right <= 200 && width >= 10) return width;
    return undefined;
  }
  const after = printable(next);
  if (after === undefined) return next;
  // An invalid margin draft left the frames at their last printable width.
  let before = printable(previous);
  for (let i = past.length - 1; before === undefined && i >= 0; i--) {
    const saved = past[i];
    if (saved) before = printable(saved);
  }
  if (before === undefined || before === after) return next;
  return {
    ...next,
    bands: next.bands.map((band) => ({
      ...band,
      elements: resizeOwned(band.elements, before, after),
    })),
  };
}

/** Shared by drag, inspector and alignment. Layout edits already resize their own cells. */
export function resizeReportFrame(
  previous: WebReportElement,
  next: WebReportElement,
): WebReportElement {
  if (next.type === 'group' && previous.type === 'group') {
    const width = next.children.reduce(
      (limit, child) =>
        Math.max(limit, responsive(child) ? minimumWidth(child) : child.x + child.width),
      Math.max(next.width, minimum),
    );
    return {
      ...next,
      width,
      height: Math.max(next.height, bottomEdge(next.children)),
      children: resizeOwned(next.children, previous.width, width),
    };
  }
  if (previous.type !== 'repeater' || next.type !== 'repeater') return next;
  const section = (part: WebReportRepeaterSection): WebReportRepeaterSection => ({
    ...part,
    height: Math.max(part.height, bottomEdge(part.elements)),
  });
  const item = {
    ...next,
    height: Math.max(next.height, bottomEdge(next.children)),
    ...(next.header && { header: section(next.header) }),
    ...(next.footer && { footer: section(next.footer) }),
  };
  if (previous.width === next.width) return item;
  if (responsive(next)) {
    const width = Math.max(next.width, minimumWidth(next));
    return fitRepeaterWidth({ ...item, width }, previous.width);
  }
  const width = Math.max(
    next.width,
    minimumGrid(reportRepeaterLayout(item), item.children, true),
    minimumGrid(reportRepeaterSectionLayout(item.header), item.header?.elements ?? [], true),
    minimumGrid(reportRepeaterSectionLayout(item.footer), item.footer?.elements ?? [], true),
  );
  return { ...item, width };
}

/** Changing column count or spacing preserves relative positions within the authored cell. */
export function resizeReportRepeaterLayout(
  element: WebReportRepeaterElement,
  layout: WebReportRepeaterLayout,
): WebReportRepeaterElement {
  const before = reportRepeaterLayout(element);
  if (!validGrid(before) || !validGrid(layout)) return { ...element, layout };
  return {
    ...element,
    layout,
    children: scaleGrid(
      element.children,
      cellWidth(element.width, before),
      cellWidth(element.width, layout),
    ),
  };
}

export function resizeReportRepeaterSectionColumns(
  element: WebReportRepeaterElement,
  kind: 'header' | 'footer',
  layout: Grid,
): WebReportRepeaterElement {
  const part = element[kind];
  if (!part) return element;
  const before = reportRepeaterSectionLayout(part);
  const oldWidth = cellWidth(element.width, before);
  const newWidth = cellWidth(element.width, layout);
  const next = { ...part, ...layout };
  if (
    !validGrid(before) ||
    !validGrid(layout) ||
    oldWidth < smallestCell ||
    newWidth < smallestCell
  )
    return { ...element, [kind]: next };
  const elements = scaleGrid(part.elements, oldWidth, newWidth).map((item) => {
    const column = item.column ?? 0;
    if (column < layout.columns) return item;
    return {
      ...item,
      y: item.y + Math.floor(column / layout.columns) * part.height,
      column: column % layout.columns,
    };
  });
  const height = Math.max(part.height, bottomEdge(elements));
  return { ...element, [kind]: { ...next, height, elements } };
}
