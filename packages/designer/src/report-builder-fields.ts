import {
  reportRepeaterColumnWidth,
  reportRepeaterLayout,
  reportRepeaterSectionLayout,
  reportRepeaterTemplateHeight,
  type WebReportElement,
  type WebReportLabelFormat,
  type WebReportMemoElement,
  type WebReportRepeaterElement,
  type WebReportTextElement,
} from '@webrad/runtime/report-template';
import type { reportRowFields } from './report-builder-data.js';

export type ReportRowField = ReturnType<typeof reportRowFields>[number] & {
  readonly format?: WebReportLabelFormat;
};

export interface ReportRowInsertion {
  readonly fields: readonly ReportRowField[];
  readonly type: 'text' | 'memo';
  readonly headings: boolean;
}

export function reportHeadingLayoutMatches(row: WebReportRepeaterElement): boolean {
  const header = reportRepeaterSectionLayout(row.header);
  const layout = reportRepeaterLayout(row);
  return (
    header.columns === 1 ||
    (header.columns === layout.columns && header.columnGap === layout.columnGap)
  );
}

export function reportRowInsertionError(
  row: WebReportRepeaterElement,
  count: number,
  headings: boolean,
): string | null {
  const { columns, columnGap } = reportRepeaterLayout(row);
  const width = reportRepeaterColumnWidth(row);
  if (
    !Number.isInteger(columns) ||
    columns < 1 ||
    columns > 24 ||
    columnGap < 0 ||
    !Number.isFinite(width) ||
    width < 0.1
  )
    return 'Correct the record columns and gap before inserting fields.';
  if (headings && !reportHeadingLayoutMatches(row))
    return 'Use one header column or match the record columns and gap.';
  if (
    count + row.children.length > 500 ||
    (headings && count * columns + (row.header?.elements.length ?? 0) > 500)
  )
    return 'Each section can contain up to 500 elements. Select fewer fields.';
  if (count > 0 && width / count < 6)
    return 'Select fewer fields or widen the record to allow 6 mm per field.';
  return null;
}

function nextLine(items: readonly WebReportElement[], height: number): number {
  if (!items.length) return Math.max(1, (height - 6) / 2);
  return (
    1 +
    Math.max(
      ...items.map(
        (item) =>
          item.y + (item.type === 'repeater' ? reportRepeaterTemplateHeight(item) : item.height),
      ),
    )
  );
}

/** Append a strip of bound fields, keeping all previously authored elements and their IDs. */
export function insertReportRowFields(
  row: WebReportRepeaterElement,
  { fields, type, headings }: ReportRowInsertion,
): WebReportRepeaterElement {
  if (!fields.length || reportRowInsertionError(row, fields.length, headings)) return row;
  const columnWidth = reportRepeaterColumnWidth(row);
  const slot = columnWidth / fields.length;
  const y = nextLine(row.children, row.height);
  const items = fields.map((field, index): WebReportTextElement | WebReportMemoElement => {
    const name =
      field.path.split('/').at(-1)?.replaceAll('~1', '/').replaceAll('~0', '~').trim() ||
      field.label;
    const numeric =
      field.type === 'number' ||
      field.type === 'integer' ||
      ['currency', 'number', 'percent'].includes(field.format?.kind ?? '');
    return {
      id: crypto.randomUUID(),
      name,
      ...(type === 'memo' ? { type, autoGrow: true } : { type }),
      x: index * slot + 1,
      y,
      width: slot - 2,
      height: 6,
      fontSize: 10,
      color: '#1e293b',
      bold: false,
      align: numeric ? 'right' : 'left',
      value: { kind: 'row', path: field.path },
      ...(field.format ? { format: field.format } : {}),
    };
  });
  const next = {
    ...row,
    height: Math.max(row.height, y + 7),
    children: [...row.children, ...items],
  };
  if (!headings) return next;
  const { columns, columnGap } = reportRepeaterLayout(row);
  const header = row.header ?? { columns, columnGap, height: 8, elements: [] };
  const shared = (header.columns ?? 1) === 1;
  const top = nextLine(header.elements, header.height);
  const labels = Array.from({ length: columns }, (_, column) =>
    items.map((item): WebReportMemoElement => ({
      type: 'memo',
      autoGrow: true,
      id: crypto.randomUUID(),
      name: `${item.name} heading`,
      value: { kind: 'static', value: item.name },
      ...(shared ? {} : { column }),
      x: item.x + (shared ? column * (columnWidth + columnGap) : 0),
      y: top,
      width: item.width,
      height: 6,
      color: '#334155',
      fontSize: 9,
      bold: true,
      align: item.align,
    })),
  ).flat();
  return {
    ...next,
    header: {
      ...header,
      height: Math.max(header.height, top + 7),
      elements: [...header.elements, ...labels],
    },
  };
}
