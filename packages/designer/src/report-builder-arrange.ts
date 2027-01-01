import {
  reportRepeaterTemplateHeight,
  type WebReportElement,
  type WebReportTemplate,
} from '@webrad/runtime/report-template';
import { REPORT_GRID_SIZE_MM } from './report-builder-grid.js';
import { resizeReportFrame } from './report-builder-resize.js';
import {
  editReportElement,
  reportContentWidth,
  reportSelectedElement,
} from './report-builder-model.js';
import { reportContainer, type ReportSelection } from './report-builder-tree.js';

export type ReportAlignment =
  'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' | 'fill' | 'fillHeight';

function frameHeight(item: WebReportElement): number {
  return item.type === 'repeater' ? reportRepeaterTemplateHeight(item) : item.height;
}

function expands(item: WebReportElement): boolean {
  return item.type === 'repeater' || (item.type === 'group' && item.children.some(expands));
}

/** Keep keyboard insertions visible when space is free. Explicit drops use the pointer instead. */
export function placeReportElement(
  template: WebReportTemplate,
  selection: ReportSelection,
  item: WebReportElement,
  snap: boolean,
): WebReportElement {
  const container = reportContainer(template, selection);
  const width = container.width ?? reportContentWidth(template);
  if (!Number.isFinite(width) || width < 0.1) return item;
  const height = container.height ?? 0;
  const reserveRow = expands(item);
  const boxes = container.elements
    .map((child) => ({
      left: child.x,
      right: child.x + child.width,
      top: child.y,
      bottom: child.y + frameHeight(child),
      row: reserveRow || expands(child),
    }))
    .sort((a, b) => a.left - b.left);
  const next = (edge: number): number =>
    snap ? Math.ceil((edge - 0.0001) / REPORT_GRID_SIZE_MM) * REPORT_GRID_SIZE_MM : edge;
  const candidates = new Set([0, ...boxes.map((box) => next(box.bottom))]);
  for (const y of [...candidates].sort((a, b) => a - b)) {
    const bottom = y + frameHeight(item);
    if (bottom > height + 0.0001) break;
    let x = 0;
    for (const box of boxes) {
      if (box.top >= bottom - 0.0001 || box.bottom <= y + 0.0001) continue;
      if (box.row) {
        x = width;
        break;
      }
      if (box.left < x + item.width - 0.0001) x = Math.max(x, next(box.right));
    }
    if (x + item.width <= width + 0.0001) return { ...item, x, y };
  }
  // A duplicate Repeater cannot share a vertical span with other band content.
  // Reserve a fresh line when the current row or section has no remaining slot.
  if (container.parent?.type === 'repeater' || reserveRow || boxes.some((box) => box.row))
    return { ...item, x: 0, y: Math.max(...candidates) };
  return item;
}

/** Align to the active local frame, including a specific header/footer column. */
export function alignReportElement(
  template: WebReportTemplate,
  selection: ReportSelection,
  alignment: ReportAlignment,
): WebReportTemplate {
  const item = reportSelectedElement(template, selection);
  if (!item) return template;
  const container = reportContainer(template, selection);
  const width = container.width ?? reportContentWidth(template);
  if (!Number.isFinite(width) || width < 0.1) return template;
  const height = frameHeight(item);
  if (alignment === 'fillHeight') {
    // Repeater header and footer keep their own heights.
    const available = (container.height ?? 0) - (height - item.height);
    if (available < 0.1 || (item.y === 0 && Math.abs(available - item.height) < 1e-9))
      return template;
    return editReportElement(template, selection, () =>
      resizeReportFrame(item, { ...item, y: 0, height: available }),
    );
  }
  const dx = Math.max(0, width - item.width);
  const dy = Math.max(0, (container.height ?? 0) - height);
  const positions = {
    left: { x: 0 },
    center: { x: dx / 2 },
    right: { x: dx },
    top: { y: 0 },
    middle: { y: dy / 2 },
    bottom: { y: dy },
    fill: { x: 0, width },
  };
  const next = { ...item, ...positions[alignment] };
  if (next.x === item.x && next.y === item.y && next.width === item.width) return template;
  return editReportElement(template, selection, () => resizeReportFrame(item, next));
}
