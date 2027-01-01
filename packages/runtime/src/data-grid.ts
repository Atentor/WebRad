import { WebApiError, type WebApiClient } from './api-client.js';
import { dataGridRequestKey, isDataGridReadMethod } from './data-grid-request.js';
import { RestGoNotConfiguredError } from './restgo.js';
import { WebComponent, type WebComponentEventHandler } from './component.js';
import { WebToggle } from './controls.js';
import {
  DataGridGraphQL,
  type DataGridGraphQLRow,
  type WebDataGridChangesEventDetail,
  type WebDataGridGraphQLConfiguration,
  type WebDataGridGraphQLEventHandler,
  type WebDataGridMutationValues,
  type WebDataGridPendingChange,
  type WebDataGridSaveChangesEventDetail,
  type WebDataGridSaveErrorEventDetail,
} from './data-grid-graphql.js';
import {
  graphQLGridTools,
  gridAction,
  openGraphQLGridEditor,
} from './data-grid-graphql-controls.js';
import {
  WEB_DATA_GRID_DEFAULT_LABELS,
  isWebDataGridLabelLanguage,
  normalizeWebDataGridEditorFieldLabels,
  normalizeWebDataGridLabels,
  resolveDataGridLabels,
  type ResolvedDataGridLabels,
  type WebDataGridLabelLanguage,
  type WebDataGridLabels,
} from './data-grid-labels.js';
import { formatDateMask, parseDateValue } from './date-value.js';
import type { WebGraphQLRow, WebGraphQLSource } from './graphql.js';
import { createWebRadIconElement, isWebRadIconName, type WebRadIconName } from './icons.js';
import { resolveDataGridColumnTrackWidths } from './visual.js';

export type {
  WebDataGridChangesEventDetail,
  WebDataGridGraphQLConfiguration,
  WebDataGridGraphQLEventHandler,
  WebDataGridMutationKind,
  WebDataGridMutationValues,
  WebDataGridPendingChange,
  WebDataGridSaveChangesEventDetail,
  WebDataGridSaveErrorEventDetail,
} from './data-grid-graphql.js';
export type {
  WebDataGridLabel,
  WebDataGridLabelLanguage,
  WebDataGridLabels,
} from './data-grid-labels.js';

export const WEB_DATA_GRID_CELL_KINDS = [
  'text',
  'datetime',
  'currency',
  'image',
  'button',
  'checkbox',
  'toggle',
] as const;
export type WebDataGridCellKind = (typeof WEB_DATA_GRID_CELL_KINDS)[number];

export const WEB_DATA_GRID_COLUMN_WIDTH_MODES = ['fixed', 'dynamic'] as const;
export type WebDataGridColumnWidthMode = (typeof WEB_DATA_GRID_COLUMN_WIDTH_MODES)[number];

export const WEB_DATA_GRID_ROW_HEIGHT_MODES = ['fixed', 'dynamic'] as const;
export type WebDataGridRowHeightMode = (typeof WEB_DATA_GRID_ROW_HEIGHT_MODES)[number];

export const WEB_DATA_GRID_HORIZONTAL_ALIGNMENTS = ['start', 'center', 'end'] as const;
export type WebDataGridHorizontalAlignment = (typeof WEB_DATA_GRID_HORIZONTAL_ALIGNMENTS)[number];

export interface WebDataGridColumn {
  readonly id: string;
  readonly header: string;
  readonly fieldPath: string;
  readonly cellKind: WebDataGridCellKind;
  /** Display mask using yyyy, MM, dd, HH, mm and ss. Defaults to dd/MM/yyyy HH:mm. */
  readonly dateFormat?: string;
  /** Currency display mask. Defaults to R$ #.##0,00. */
  readonly currencyFormat?: string;
  readonly fixedCaption: string;
  readonly buttonIcon: WebRadIconName | null;
  readonly footer: string;
  readonly widthMode: WebDataGridColumnWidthMode;
  readonly width: number;
  readonly minWidth: number;
  readonly maxWidth: number | null;
  readonly flex: number;
  readonly headerAlign: WebDataGridHorizontalAlignment;
  readonly cellAlign: WebDataGridHorizontalAlignment;
}

export interface WebDataGridConfiguration {
  readonly schemaVersion: number;
  readonly apiClientId: string | null;
  readonly operationId: string | null;
  readonly autoLoadRequest?: string;
  readonly listPath: string;
  readonly graphql?: WebDataGridGraphQLConfiguration;
  readonly labelLanguage?: WebDataGridLabelLanguage;
  readonly labels?: WebDataGridLabels;
  readonly editorFieldLabels?: Readonly<Record<string, string>>;
  readonly showSaveButton?: boolean;
  readonly columnCount: number;
  readonly showHeader: boolean;
  readonly stickyHeader: boolean;
  readonly showFooter: boolean;
  readonly stickyFooter: boolean;
  readonly rowHeightMode: WebDataGridRowHeightMode;
  readonly fixedRowHeight: number;
  readonly minRowHeight: number;
  readonly maxRowHeight: number | null;
  readonly cellPaddingHorizontal: number;
  readonly cellPaddingVertical: number;
  readonly wrapText: boolean;
  readonly stripedRows: boolean;
  readonly showHorizontalLines: boolean;
  readonly showVerticalLines: boolean;
  readonly emptyMessage: string;
  readonly columns: readonly WebDataGridColumn[];
}

/** Typed row fields with the legacy property-name/JSON Pointer call syntax. */
export type WebDataGridRowValues<TRow = unknown> = Readonly<TRow> & {
  <T = unknown>(fieldNameOrPath: string): T | undefined;
};

/** Synchronous calculation of one cell's displayed value. */
export interface WebDataGridCalcCellEventDetail<TRow = unknown> {
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly row: TRow;
  /** Original field value, or undefined for an unbound column. */
  readonly value: unknown;
  readonly getValue: WebDataGridRowValues<TRow>;
  /** Replaces the displayed value for this cell without modifying the source row. */
  readonly setValue: (value: unknown) => void;
}

export type WebDataGridCalcCellEventHandler<TSender = WebDataGrid, TRow = unknown> = (
  sender: TSender,
  event: CustomEvent<WebDataGridCalcCellEventDetail<TRow>>,
) => void;

export interface WebDataGridRowContext<TRow = unknown> {
  readonly rowIndex: number;
  readonly row: TRow;
  /** Original field value of the activated cell, or undefined without a field. */
  readonly value: unknown;
  /** Reads typed row fields directly, or calls with a property name/JSON Pointer. */
  readonly getValue: WebDataGridRowValues<TRow>;
}

const dataGridContexts = new WeakMap<HTMLElement, WebDataGridRowContext>();

/** Returns the data represented by a concrete rendered Data Grid cell or row. */
export function getDataGridRowContext(element: Element): WebDataGridRowContext | undefined {
  const row = element.closest<HTMLElement>('.wr-data-grid-body-row');
  if (!row) return undefined;
  const cell = element.closest<HTMLElement>('.wr-data-grid-cell');
  const context = cell && row.contains(cell) ? dataGridContexts.get(cell) : undefined;
  return context ?? dataGridContexts.get(row);
}

export interface WebDataGridCellEventDetail<TRow = unknown> extends WebDataGridRowContext<TRow> {
  readonly columnIndex: number;
  readonly column: WebDataGridColumn;
  /** The physical cell for the activated row and column. */
  readonly anchor: HTMLElement;
  /** Value supplied to the cell's renderer, including a calculated replacement. */
  readonly displayValue: unknown;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumberInRange(
  value: unknown,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum
    ? value
    : fallback;
}

function nullableNumberInRange(value: unknown, minimum: number, maximum: number): number | null {
  if (value === null || value === undefined) return null;
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum
    ? value
    : null;
}

function pointerTokens(pointer: string): readonly string[] {
  if (pointer.length === 0) return [];
  if (!pointer.startsWith('/')) return [];
  return pointer
    .slice(1)
    .split('/')
    .map((token) => token.replaceAll('~1', '/').replaceAll('~0', '~'));
}

function resolvePointer(value: unknown, pointer: string): unknown {
  let current = value;
  for (const token of pointerTokens(pointer)) {
    if (Array.isArray(current)) {
      const index = Number(token);
      if (!Number.isInteger(index)) return undefined;
      current = current[index];
    } else if (isRecord(current)) {
      current = current[token];
    } else {
      return undefined;
    }
  }
  return current;
}

function dataGridRowValue<T = unknown>(row: unknown, fieldNameOrPath: string): T | undefined {
  const field = fieldNameOrPath.trim();
  if (field.length === 0) return undefined;
  const value = field.startsWith('/')
    ? resolvePointer(row, field)
    : isRecord(row)
      ? row[field]
      : undefined;
  return value as T | undefined;
}

function dataGridRowValues(row: unknown): WebDataGridRowValues {
  const read = <T = unknown>(fieldNameOrPath: string): T | undefined =>
    dataGridRowValue<T>(row, fieldNameOrPath);
  return new Proxy(read, {
    get(target, property, receiver): unknown {
      // Own API fields take precedence even for names such as "name" and "length".
      if (typeof property === 'string') {
        if (isRecord(row) && Object.hasOwn(row, property)) return row[property];
        // Do not return the accessor function's own name/arity for missing row fields.
        if (property === 'name' || property === 'length') return undefined;
      }
      return Reflect.get(target, property, receiver);
    },
    set: () => false,
    defineProperty: () => false,
    deleteProperty: () => false,
  });
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  return JSON.stringify(value);
}

function cellBoolean(value: unknown): boolean {
  return value === true || value === 1 || value === 'true' || value === '1';
}

function cellDateTime(value: unknown, mask: string | undefined): string {
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string') {
    const iso = value.trim().replace(' ', 'T');
    const timestamp =
      /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?(Z|[+-]\d{2}(?::?\d{2})?)?$/.exec(iso);
    const local = timestamp?.[1];
    const zone = timestamp?.[2];
    date =
      local && zone
        ? new Date(local + (zone.length === 3 ? `${zone}:00` : zone))
        : parseDateValue(local ?? iso);
  }
  return date && Number.isFinite(date.getTime())
    ? formatDateMask(date, mask?.trim() || 'dd/MM/yyyy HH:mm')
    : cellText(value);
}

function currencyCellFormatter(mask: string | undefined): (value: unknown) => string {
  const format = mask?.trim() || 'R$ #.##0,00';
  const match =
    /^([^#0]*)(#\.##0(?:,0{1,20})?|#,##0(?:\.0{1,20})?|0(?:[.,]0{1,20})?)([^#0]*)$/.exec(format);
  const [, prefix = '', pattern, suffix = ''] = match ?? [];
  if (pattern === undefined) return cellText;

  const group = pattern.startsWith('#') ? (pattern[1] ?? '') : '';
  const decimal = /([.,])(0+)$/.exec(pattern);
  const decimalSeparator = decimal?.[1] ?? '';
  const precision = decimal?.[2]?.length ?? 0;
  const integerFormatter = new Intl.NumberFormat('en-US', { useGrouping: group !== '' });

  return (value) => {
    const text = cellText(value);
    const numeric = typeof value === 'number' && Number.isFinite(value);
    if (!numeric && typeof value !== 'string' && typeof value !== 'bigint') return text;
    // Finite numbers can stringify in scientific notation. API decimal strings
    // use a decimal point and retain their precision through rounding.
    const [coefficient = '', exponent = '0'] = numeric ? text.split('e') : [text.trim()];
    const [, sign = '', integer = '', fraction = ''] =
      /^([+-]?)(\d*)(?:\.(\d+))?$/.exec(coefficient) ?? [];
    if (!integer && !fraction) return text;

    const digits = integer + fraction;
    const scaledEnd = integer.length + Number(exponent) + precision;
    const scaledDigits = scaledEnd > 0 ? digits.slice(0, scaledEnd).padEnd(scaledEnd, '0') : '0';
    const roundUp = scaledEnd >= 0 && (digits[scaledEnd] ?? '0') >= '5';
    const scaled = BigInt(scaledDigits) + (roundUp ? 1n : 0n);
    const rounded = scaled.toString().padStart(precision + 1, '0');
    const integerEnd = rounded.length - precision;
    const formattedInteger = integerFormatter
      .format(BigInt(rounded.slice(0, integerEnd)))
      .replaceAll(',', group);
    const negative = sign === '-' && scaled !== 0n ? '-' : '';
    const formattedFraction = rounded.slice(integerEnd);
    return `${negative}${prefix}${formattedInteger}${decimalSeparator}${formattedFraction}${suffix}`;
  };
}

function normalizeAlignment(value: unknown): WebDataGridHorizontalAlignment {
  return value === 'center' || value === 'end' || value === 'start' ? value : 'start';
}

function normalizeColumn(value: unknown, index: number): WebDataGridColumn {
  const source = isRecord(value) ? value : {};
  const kind = source.cellKind;
  const minWidth = finiteNumberInRange(source.minWidth, 96, 1, 10_000);
  const rawMaxWidth = nullableNumberInRange(source.maxWidth, 1, 10_000);
  return {
    id:
      typeof source.id === 'string' && source.id.length > 0
        ? source.id
        : `column-${String(index + 1)}`,
    header: typeof source.header === 'string' ? source.header : `Column ${String(index + 1)}`,
    fieldPath: typeof source.fieldPath === 'string' ? source.fieldPath : '',
    cellKind:
      kind === 'datetime' ||
      kind === 'currency' ||
      kind === 'image' ||
      kind === 'button' ||
      kind === 'checkbox' ||
      kind === 'text' ||
      kind === 'toggle'
        ? kind
        : 'text',
    ...(typeof source.dateFormat === 'string' && { dateFormat: source.dateFormat }),
    ...(typeof source.currencyFormat === 'string' && { currencyFormat: source.currencyFormat }),
    fixedCaption: typeof source.fixedCaption === 'string' ? source.fixedCaption : '',
    buttonIcon: isWebRadIconName(source.buttonIcon) ? source.buttonIcon : null,
    footer: typeof source.footer === 'string' ? source.footer : '',
    widthMode: source.widthMode === 'fixed' ? 'fixed' : 'dynamic',
    width: finiteNumberInRange(source.width, 180, 1, 10_000),
    minWidth,
    maxWidth: rawMaxWidth !== null && rawMaxWidth >= minWidth ? rawMaxWidth : null,
    flex: finiteNumberInRange(source.flex, 1, 0.1, 100),
    headerAlign: normalizeAlignment(source.headerAlign),
    cellAlign: normalizeAlignment(source.cellAlign),
  };
}

function normalizeGraphQLConfiguration(
  value: unknown,
): WebDataGridGraphQLConfiguration | undefined {
  if (!isRecord(value)) return undefined;
  return {
    clientId: typeof value.clientId === 'string' ? value.clientId : null,
    pageSize: Math.trunc(finiteNumberInRange(value.pageSize, 20, 1, 1_000)),
    showPager: value.showPager !== false,
    crudEnabled: value.crudEnabled === true,
    autoSave: value.autoSave === true,
    insertOperationId: typeof value.insertOperationId === 'string' ? value.insertOperationId : null,
    updateOperationId: typeof value.updateOperationId === 'string' ? value.updateOperationId : null,
    deleteOperationId: typeof value.deleteOperationId === 'string' ? value.deleteOperationId : null,
  };
}

export function normalizeWebDataGridConfiguration(value: unknown): WebDataGridConfiguration {
  const source = isRecord(value) ? value : {};
  const graphql = normalizeGraphQLConfiguration(source.graphql);
  const labels = normalizeWebDataGridLabels(source.labels);
  const editorFieldLabels = normalizeWebDataGridEditorFieldLabels(source.editorFieldLabels);
  const columns = Array.isArray(source.columns)
    ? source.columns.slice(0, 50).map(normalizeColumn)
    : [];
  const normalizedColumns =
    columns.length > 0
      ? columns
      : [
          {
            id: 'column-1',
            header: 'Column 1',
            fieldPath: '',
            cellKind: 'text' as const,
            fixedCaption: '',
            buttonIcon: null,
            footer: '',
            widthMode: 'dynamic' as const,
            width: 180,
            minWidth: 96,
            maxWidth: null,
            flex: 1,
            headerAlign: 'start' as const,
            cellAlign: 'start' as const,
          },
        ];
  const minRowHeight = finiteNumberInRange(source.minRowHeight, 36, 0, 10_000);
  const rawMaxRowHeight = nullableNumberInRange(source.maxRowHeight, 1, 10_000);
  return {
    schemaVersion:
      typeof source.schemaVersion === 'number' && Number.isFinite(source.schemaVersion)
        ? source.schemaVersion
        : 2,
    apiClientId: typeof source.apiClientId === 'string' ? source.apiClientId : null,
    operationId: typeof source.operationId === 'string' ? source.operationId : null,
    ...(typeof source.autoLoadRequest === 'string'
      ? { autoLoadRequest: source.autoLoadRequest }
      : {}),
    listPath: typeof source.listPath === 'string' ? source.listPath : '',
    ...(graphql === undefined ? {} : { graphql }),
    ...(isWebDataGridLabelLanguage(source.labelLanguage)
      ? { labelLanguage: source.labelLanguage }
      : {}),
    ...(Object.keys(labels).length === 0 ? {} : { labels }),
    ...(Object.keys(editorFieldLabels).length === 0 ? {} : { editorFieldLabels }),
    showSaveButton: source.showSaveButton !== false,
    columnCount: normalizedColumns.length,
    showHeader: source.showHeader !== false,
    stickyHeader: source.stickyHeader !== false,
    showFooter: source.showFooter === true,
    stickyFooter: source.stickyFooter !== false,
    rowHeightMode: source.rowHeightMode === 'fixed' ? 'fixed' : 'dynamic',
    fixedRowHeight: finiteNumberInRange(source.fixedRowHeight, 40, 1, 10_000),
    minRowHeight,
    maxRowHeight:
      rawMaxRowHeight !== null && rawMaxRowHeight >= minRowHeight ? rawMaxRowHeight : null,
    cellPaddingHorizontal: finiteNumberInRange(source.cellPaddingHorizontal, 10, 0, 10_000),
    cellPaddingVertical: finiteNumberInRange(source.cellPaddingVertical, 8, 0, 10_000),
    wrapText: source.wrapText === true,
    stripedRows: source.stripedRows === true,
    showHorizontalLines: source.showHorizontalLines !== false,
    showVerticalLines: source.showVerticalLines === true,
    emptyMessage: typeof source.emptyMessage === 'string' ? source.emptyMessage : 'No data',
    columns: normalizedColumns,
  };
}

function gridTemplateColumns(
  columns: readonly WebDataGridColumn[],
  availableWidth: number,
): string {
  return resolveDataGridColumnTrackWidths(columns, availableWidth)
    .map((width) => `${String(width)}px`)
    .join(' ');
}

function minimumGridWidth(columns: readonly WebDataGridColumn[]): number {
  return columns.reduce(
    (total, column) => total + (column.widthMode === 'fixed' ? column.width : column.minWidth),
    0,
  );
}

function actionContentWidth(content: HTMLElement | undefined): number {
  if (content === undefined) return 0;
  const cell = content.parentElement;
  return content.offsetWidth + (cell === null ? 0 : cell.offsetWidth - cell.clientWidth);
}

function focusDataGridCell(cell: HTMLDivElement): void {
  const grid = cell.closest('[role="grid"]');
  if (grid === null) return;
  for (const candidate of grid.querySelectorAll<HTMLDivElement>(
    '.wr-data-grid-body-row > .wr-data-grid-cell:not(.wr-data-grid-empty)',
  )) {
    candidate.tabIndex = -1;
  }
  cell.tabIndex = 0;
  cell.focus();
}

function moveDataGridCellFocus(
  cell: HTMLDivElement,
  rowOffset: number,
  columnOffset: number,
): void {
  const body = cell.closest('.wr-data-grid-body');
  const currentRow = cell.parentElement;
  if (body === null || currentRow === null) return;
  const rows = Array.from(body.children).filter(
    (candidate): candidate is HTMLDivElement =>
      candidate instanceof HTMLDivElement && candidate.classList.contains('wr-data-grid-body-row'),
  );
  const rowIndex = rows.indexOf(currentRow as HTMLDivElement);
  const cells = Array.from(currentRow.children).filter(
    (candidate): candidate is HTMLDivElement =>
      candidate instanceof HTMLDivElement &&
      candidate.classList.contains('wr-data-grid-cell') &&
      !candidate.classList.contains('wr-data-grid-empty'),
  );
  const columnIndex = cells.indexOf(cell);
  const targetRow = rows[rowIndex + rowOffset];
  if (targetRow === undefined || columnIndex < 0) return;
  const targetCells = Array.from(targetRow.children).filter(
    (candidate): candidate is HTMLDivElement =>
      candidate instanceof HTMLDivElement &&
      candidate.classList.contains('wr-data-grid-cell') &&
      !candidate.classList.contains('wr-data-grid-empty'),
  );
  const target = targetCells[columnIndex + columnOffset];
  if (target !== undefined) focusDataGridCell(target);
}

function appendGridCell(
  document: Document,
  row: HTMLDivElement,
  className: string,
  role: 'columnheader' | 'gridcell',
  column: WebDataGridColumn,
  columnIndex: number,
): HTMLDivElement {
  const cell = document.createElement('div');
  cell.className = className;
  cell.setAttribute('role', role);
  cell.setAttribute('aria-colindex', String(columnIndex + 1));
  cell.dataset.webradDataGridColumn = column.id;
  cell.style.textAlign = column.cellAlign;
  row.append(cell);
  return cell;
}

interface DataGridBooleanCellInteraction {
  readonly enabled: boolean;
  readonly change: (value: boolean) => void;
}

function dataCell(
  document: Document,
  column: WebDataGridColumn,
  value: unknown,
  rowIndex: number,
  columnIndex: number,
  onCellClick: (anchor: HTMLElement) => void,
  toggles: WebToggle[],
  booleanInteraction?: DataGridBooleanCellInteraction,
): HTMLDivElement {
  const cell = document.createElement('div');
  cell.className = 'wr-data-grid-cell';
  cell.setAttribute('role', 'gridcell');
  cell.setAttribute('aria-colindex', String(columnIndex + 1));
  cell.tabIndex = rowIndex === 0 && columnIndex === 0 ? 0 : -1;
  cell.dataset.webradDataGridColumn = column.id;
  cell.style.textAlign = column.cellAlign;
  switch (column.cellKind) {
    case 'image': {
      const image = document.createElement('img');
      image.className = 'wr-data-grid-image';
      image.alt = column.header;
      image.src = cellText(value);
      cell.append(image);
      break;
    }
    case 'button': {
      const button = document.createElement('button');
      button.className = 'wr-data-grid-button';
      button.type = 'button';
      const captionText = cellText(value);
      if (captionText.length === 0) button.setAttribute('aria-label', column.header || 'Button');
      if (column.buttonIcon !== null) {
        const iconSlot = document.createElement('span');
        iconSlot.className = 'wr-data-grid-button-icon-slot';
        iconSlot.setAttribute('aria-hidden', 'true');
        const icon = createWebRadIconElement(document, column.buttonIcon);
        icon.classList.add('wr-button-icon', 'wr-data-grid-button-icon');
        icon.dataset.webradButtonIcon = '';
        iconSlot.append(icon);
        button.append(iconSlot);
      }
      if (captionText.length > 0) {
        const caption = document.createElement('span');
        caption.className = 'wr-data-grid-button-caption';
        caption.textContent = captionText;
        button.append(caption);
      }
      cell.append(button);
      break;
    }
    case 'toggle': {
      const element = document.createElement('button');
      element.className = 'wr-component wr-webtoggle wr-data-grid-toggle';
      element.setAttribute('aria-label', column.header || 'Toggle');
      for (const name of ['track', 'thumb']) {
        const part = document.createElement('span');
        part.className = 'wr-toggle-' + name;
        part.setAttribute('aria-hidden', 'true');
        element.append(part);
      }
      const toggle = new WebToggle(element);
      toggle.checked = cellBoolean(value);
      toggle.enabled = booleanInteraction?.enabled ?? false;
      toggle.tabIndex = toggle.enabled ? 0 : -1;
      toggles.push(toggle);
      if (booleanInteraction !== undefined) {
        element.addEventListener('change', () => booleanInteraction.change(toggle.checked));
      }
      cell.append(element);
      break;
    }
    case 'checkbox': {
      const control = document.createElement('label');
      control.className = 'wr-data-grid-checkbox-control';
      const checkbox = document.createElement('input');
      checkbox.className = 'wr-data-grid-checkbox';
      checkbox.type = 'checkbox';
      checkbox.checked = cellBoolean(value);
      checkbox.disabled = !(booleanInteraction?.enabled ?? false);
      if (booleanInteraction !== undefined) {
        checkbox.addEventListener('change', () => booleanInteraction.change(checkbox.checked));
      }
      checkbox.setAttribute(
        'aria-label',
        column.fixedCaption.length > 0 ? column.fixedCaption : column.header,
      );
      control.append(checkbox);
      if (column.fixedCaption.length > 0) {
        const caption = document.createElement('span');
        caption.className = 'wr-data-grid-checkbox-caption';
        caption.textContent = column.fixedCaption;
        control.append(caption);
      }
      cell.append(control);
      break;
    }
    case 'datetime':
      cell.textContent = cellDateTime(value, column.dateFormat);
      break;
    case 'text':
    case 'currency':
      cell.textContent = cellText(value);
      break;
  }
  cell.addEventListener('focus', () => focusDataGridCell(cell));
  cell.addEventListener('click', (event) => {
    if (event.target === cell) focusDataGridCell(cell);
    onCellClick(cell);
  });
  cell.addEventListener('keydown', (event) => {
    if (event.target !== cell) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onCellClick(cell);
      return;
    }
    const movement: readonly [number, number] | undefined =
      event.key === 'ArrowLeft'
        ? [0, -1]
        : event.key === 'ArrowRight'
          ? [0, 1]
          : event.key === 'ArrowUp'
            ? [-1, 0]
            : event.key === 'ArrowDown'
              ? [1, 0]
              : undefined;
    if (movement === undefined) return;
    event.preventDefault();
    moveDataGridCellFocus(cell, movement[0], movement[1]);
  });
  return cell;
}

function applyGridLayout(
  content: HTMLDivElement,
  configuration: WebDataGridConfiguration,
  availableWidth: number,
  actionWidth: number | undefined,
): void {
  const tracks = gridTemplateColumns(configuration.columns, availableWidth - (actionWidth ?? 0));
  content.style.setProperty(
    '--wr-data-grid-columns',
    actionWidth === undefined ? tracks : `${tracks} ${String(actionWidth)}px`,
  );
  content.style.setProperty(
    '--wr-data-grid-min-width',
    `${String(minimumGridWidth(configuration.columns) + (actionWidth ?? 0))}px`,
  );
  content.style.setProperty(
    '--wr-data-grid-fixed-row-height',
    `${String(configuration.fixedRowHeight)}px`,
  );
  content.style.setProperty(
    '--wr-data-grid-min-row-height',
    `${String(configuration.minRowHeight)}px`,
  );
  content.style.setProperty(
    '--wr-data-grid-max-row-height',
    configuration.maxRowHeight === null ? 'none' : `${String(configuration.maxRowHeight)}px`,
  );
  content.style.setProperty(
    '--wr-data-grid-cell-padding-x',
    `${String(configuration.cellPaddingHorizontal)}px`,
  );
  content.style.setProperty(
    '--wr-data-grid-cell-padding-y',
    `${String(configuration.cellPaddingVertical)}px`,
  );
  content.style.setProperty(
    '--wr-data-grid-config-horizontal-line-width',
    configuration.showHorizontalLines ? '1px' : '0px',
  );
  content.style.setProperty(
    '--wr-data-grid-config-vertical-line-width',
    configuration.showVerticalLines ? '1px' : '0px',
  );
  content.dataset.webradRowHeightMode = configuration.rowHeightMode;
  content.dataset.webradWrapText = String(configuration.wrapText);
}

/**
 * Projects a WebApiClient result or manages a GraphQL query and its cursor pages.
 * GraphQL mutations are staged locally until the application calls SaveChanges.
 */
export class WebDataGrid extends WebComponent<HTMLDivElement> {
  #toggles: WebToggle[] = [];
  #configuration: WebDataGridConfiguration = normalizeWebDataGridConfiguration(undefined);
  #apiClient: WebApiClient | null = null;
  #graphQLClient: WebGraphQLSource | null = null;
  #unsubscribe: (() => void) | null = null;
  #autoLoadApiClient = true;
  #autoLoadedKey: string | null = null;
  #resizeObserver: ResizeObserver | null = null;
  #renderGeneration = 0;
  #disposed = false;
  #graphql = new DataGridGraphQL(
    () => this.#render(),
    (name, detail) => {
      this.emit(name, detail);
    },
  );
  #graphqlEditor: { readonly dialog: HTMLDialogElement; readonly generation: number } | null = null;
  #labels: ResolvedDataGridLabels = WEB_DATA_GRID_DEFAULT_LABELS;

  public constructor(element: HTMLElement) {
    if (!(element instanceof HTMLDivElement)) {
      throw new TypeError('WebDataGrid requires a div element.');
    }
    super(element);
  }

  public get configuration(): WebDataGridConfiguration {
    return this.#configuration;
  }

  public set configuration(value: WebDataGridConfiguration) {
    this.#configuration = normalizeWebDataGridConfiguration(value);
    this.#labels = resolveDataGridLabels(this.#configuration);
    this.#bindDataSource();
  }

  /** Persisted project-model property name exposed to authored page code. */
  public get dataGridConfig(): WebDataGridConfiguration {
    return this.configuration;
  }

  public set dataGridConfig(value: WebDataGridConfiguration) {
    this.configuration = value;
  }

  /** Controls automatic loading of the bound API Client operation or GraphQL query. */
  public get autoLoad(): boolean {
    return this.#autoLoadApiClient;
  }

  public set autoLoad(value: boolean) {
    this.#autoLoadApiClient = value;
    this.#graphql.autoLoad = value;
    this.#autoLoadApiOperation();
  }

  public set onCalcCell(handler: WebDataGridCalcCellEventHandler<this> | null) {
    this.bindEvent(
      'OnCalcCell',
      handler === null
        ? null
        : (sender, event) => handler(sender, event as CustomEvent<WebDataGridCalcCellEventDetail>),
    );
  }

  public bindApiClient(apiClient: WebApiClient | null): void {
    this.#apiClient = apiClient;
    this.#bindDataSource();
  }

  public bindGraphQLClient(client: WebGraphQLSource | null): void {
    this.#graphQLClient = client;
    this.#bindDataSource();
  }

  #bindDataSource(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    const { apiClientId, operationId, graphql } = this.#configuration;
    const client = this.#apiClient?.id === apiClientId ? this.#apiClient : null;
    this.#graphql.configure(
      graphql === undefined ? undefined : { ...graphql, sourceId: graphql.clientId, operationId },
    );
    const graphQLSource =
      graphql !== undefined && this.#graphQLClient?.id === graphql.clientId
        ? this.#graphQLClient
        : null;
    this.#graphql.bind(graphQLSource);
    if (graphql === undefined && client !== null) {
      this.#unsubscribe = client.subscribe(() => this.#render());
    }
    this.#render();
    this.#autoLoadApiOperation();
  }

  #boundApiOperation(): {
    readonly client: WebApiClient;
    readonly name: string;
    readonly id: string;
    readonly autoLoadAllowed: boolean;
  } | null {
    const { apiClientId, operationId, graphql } = this.#configuration;
    const client = this.#apiClient;
    if (graphql !== undefined || client === null || client.id !== apiClientId) return null;
    const operations = client.operations;
    const operation = operations.find((candidate) => candidate.id === operationId);
    // execute() resolves by name. Only approve the operation it will actually run.
    if (!operation || operations.find(({ name }) => name === operation.name) !== operation) {
      return null;
    }
    let autoLoadAllowed = isDataGridReadMethod(operation.method);
    if (!autoLoadAllowed && this.#configuration.autoLoadRequest !== undefined) {
      try {
        autoLoadAllowed =
          this.#configuration.autoLoadRequest ===
          dataGridRequestKey(
            client.id,
            client.baseUrl,
            client.apiClientConfig.connection,
            operation,
          );
      } catch (error) {
        if (!(error instanceof RestGoNotConfiguredError)) throw error;
      }
    }
    return { client, name: operation.name, id: operation.id, autoLoadAllowed };
  }

  /**
   * Runs the bound API Client operation once per binding when it has not produced a result yet.
   * Deferred one microtask so that every property and binding of the page is applied first.
   */
  #autoLoadApiOperation(): void {
    if (this.#disposed || !this.#autoLoadApiClient) return;
    const bound = this.#boundApiOperation();
    if (!bound?.autoLoadAllowed) return;
    const key = `${bound.client.id}:${bound.id}`;
    if (this.#autoLoadedKey === key) return;
    this.#autoLoadedKey = key;
    queueMicrotask(() => {
      if (this.#disposed || !this.#autoLoadApiClient) return;
      const current = this.#boundApiOperation();
      if (!current?.autoLoadAllowed || `${current.client.id}:${current.id}` !== key) return;
      if (current.client.getOperationState(current.name).status !== 'idle') return;
      // The client publishes the error state and its OnError event before rejecting.
      current.client.execute(current.name).catch(() => undefined);
    });
  }

  public get pendingChanges(): readonly WebDataGridPendingChange[] {
    return this.#graphql.pendingChanges;
  }

  public Refresh(variables?: WebDataGridMutationValues): Promise<void> {
    const bound = this.#boundApiOperation();
    if (bound !== null) return bound.client.execute(bound.name).then(() => undefined);
    return this.#graphql.refresh(variables);
  }

  public NextPage(): Promise<void> {
    return this.#graphql.nextPage();
  }

  public PreviousPage(): Promise<void> {
    return this.#graphql.previousPage();
  }

  public Insert(values: WebDataGridMutationValues): void {
    this.#graphql.stage('insert', null, values);
  }

  public Update(row: object, values: WebDataGridMutationValues): void {
    if (!isRecord(row)) throw new TypeError('Select a GraphQL record to update.');
    this.#graphql.stage('update', row as WebGraphQLRow, values);
  }

  public Delete(row: object): void {
    if (!isRecord(row)) throw new TypeError('Select a GraphQL record to delete.');
    this.#graphql.stage('delete', row as WebGraphQLRow, {});
  }

  public CancelChanges(): void {
    this.#graphql.cancelChanges();
  }

  public SaveChanges(): Promise<void> {
    return this.#graphql.saveChanges();
  }

  public set onChangesChanged(
    handler: WebDataGridGraphQLEventHandler<this, WebDataGridChangesEventDetail> | null,
  ) {
    this.#bindGraphQLEvent('OnChangesChanged', handler);
  }

  public set onSaveChanges(
    handler: WebDataGridGraphQLEventHandler<this, WebDataGridSaveChangesEventDetail> | null,
  ) {
    this.#bindGraphQLEvent('OnSaveChanges', handler);
  }

  public set onSaveError(
    handler: WebDataGridGraphQLEventHandler<this, WebDataGridSaveErrorEventDetail> | null,
  ) {
    this.#bindGraphQLEvent('OnSaveError', handler);
  }

  #bindGraphQLEvent<TDetail>(
    eventName: string,
    handler: WebDataGridGraphQLEventHandler<this, TDetail> | null,
  ): void {
    this.bindEvent(
      eventName,
      handler === null ? null : (sender, event) => handler(sender, event as CustomEvent<TDetail>),
    );
  }

  public override bindEvent(
    eventName: string,
    handler: WebComponentEventHandler<this> | null,
  ): () => void {
    const unbind = super.bindEvent(eventName, handler);
    if (eventName !== 'OnCalcCell') return unbind;
    this.#scheduleRender();
    return () => {
      unbind();
      this.#scheduleRender();
    };
  }

  #scheduleRender(): void {
    const generation = this.#renderGeneration;
    // Generated handlers are bound during construction; wait until authored
    // page/reusable fields have initialized, and avoid repeating a newer render.
    queueMicrotask(() => {
      if (!this.#disposed && generation === this.#renderGeneration) this.#render();
    });
  }

  #rows(): readonly unknown[] {
    const { apiClientId, operationId, listPath } = this.#configuration;
    if (this.#apiClient === null || apiClientId === null || operationId === null) return [];
    if (this.#apiClient.id !== apiClientId) return [];
    const operation = this.#apiClient.operations.find((candidate) => candidate.id === operationId);
    if (operation === undefined) return [];
    return this.#apiClient.getList<unknown>(operation.name, listPath);
  }

  #restoreGridAction(action: string, preventScroll = true): void {
    const candidates = [...this.element.querySelectorAll<HTMLElement>('[data-webrad-grid-action]')];
    const control = candidates.find((candidate) => candidate.dataset.webradGridAction === action);
    if (control instanceof HTMLButtonElement && control.disabled) {
      candidates
        .find((candidate) => candidate.dataset.webradGridAction === 'page-summary')
        ?.focus({ preventScroll });
      return;
    }
    control?.focus({ preventScroll });
  }

  #openGraphQLGridEditor(
    kind: 'insert' | 'update',
    action: string,
    record?: DataGridGraphQLRow,
  ): void {
    if (this.#graphqlEditor !== null) return;
    const document = this.element.ownerDocument;
    const dialog = openGraphQLGridEditor(
      document,
      this.#graphql,
      kind,
      record?.original ?? null,
      record?.draft ?? null,
      {
        labels: this.#labels,
        fieldLabels: this.#configuration.editorFieldLabels ?? {},
      },
      () => {
        if (this.#graphqlEditor?.dialog !== dialog) return;
        this.#graphqlEditor = null;
        if (!this.#disposed) this.#restoreGridAction(action, false);
      },
    );
    if (dialog !== null) this.#graphqlEditor = { dialog, generation: this.#graphql.generation };
  }

  #graphQLRowActions(
    document: Document,
    record: DataGridGraphQLRow,
    rowIndex: number,
  ): { readonly cell: HTMLDivElement; readonly actions: HTMLDivElement } {
    const cell = document.createElement('div');
    cell.className = 'wr-data-grid-cell wr-data-grid-graphql-row-actions';
    cell.setAttribute('role', 'gridcell');
    cell.setAttribute('aria-colindex', String(this.#configuration.columnCount + 1));
    const actions = document.createElement('div');
    actions.className = 'wr-data-grid-graphql-action-group';
    cell.append(actions);
    const draft = record.draft;
    const labels = this.#labels;
    const suffix = String(rowIndex + 1);
    if (draft !== null) {
      const state = document.createElement('span');
      state.dataset.state = draft.outcome === 'uncertain' ? 'review' : draft.kind;
      state.className = 'wr-data-grid-graphql-draft';
      state.textContent =
        draft.outcome === 'uncertain'
          ? labels.review
          : draft.kind === 'delete'
            ? labels.deletePending
            : labels.draft;
      cell.append(state);
      if (!this.#graphql.autoSave) {
        actions.append(
          gridAction(
            document,
            'undo',
            labels.undo,
            () => this.#graphql.cancelChanges(draft.id),
            this.#graphql.saving,
            suffix,
          ),
        );
      }
    }
    const kind = record.original === null ? 'insert' : 'update';
    if (
      draft?.kind !== 'delete' &&
      draft?.outcome !== 'uncertain' &&
      this.#graphql.mutation(kind, record.original) !== undefined
    ) {
      actions.append(
        gridAction(
          document,
          'edit',
          labels.edit,
          () => this.#openGraphQLGridEditor(kind, `edit-${suffix}`, record),
          this.#graphql.saving,
          suffix,
        ),
      );
    }
    if (
      draft?.kind !== 'delete' &&
      draft?.outcome !== 'uncertain' &&
      record.original !== null &&
      this.#graphql.mutation('delete', record.original) !== undefined
    ) {
      const original = record.original;
      actions.append(
        gridAction(
          document,
          'delete',
          labels.delete,
          () => {
            try {
              this.Delete(original);
            } catch (reason: unknown) {
              this.#graphql.showDraftError(reason);
            }
          },
          this.#graphql.saving,
          suffix,
        ),
      );
    }
    return { cell, actions };
  }

  #graphQLBooleanCellInteraction(
    record: DataGridGraphQLRow,
    column: WebDataGridColumn,
    rowIndex: number,
  ): DataGridBooleanCellInteraction {
    const kind = record.original === null ? 'insert' : 'update';
    const operation = this.#graphql.mutation(kind, record.original);
    const parameter = operation?.parameters.find(
      (candidate) =>
        candidate.kind === 'boolean' &&
        candidate.source.role === 'input' &&
        candidate.source.fieldPath === column.fieldPath,
    );
    const enabled =
      !this.#graphql.saving &&
      record.draft?.kind !== 'delete' &&
      record.draft?.outcome !== 'uncertain' &&
      parameter !== undefined;
    return {
      enabled,
      change: (value) => {
        if (!enabled || parameter === undefined) return;
        try {
          this.#graphql.stage(kind, record.original, { [parameter.name]: value }, record.draft?.id);
        } catch (reason: unknown) {
          this.#graphql.showDraftError(reason);
          return;
        }
        const renderedRow = this.element
          .querySelectorAll<HTMLDivElement>('.wr-data-grid-body-row')
          .item(rowIndex);
        const renderedCell = [...(renderedRow?.children ?? [])].find(
          (candidate) =>
            candidate instanceof HTMLElement &&
            candidate.dataset.webradDataGridColumn === column.id,
        );
        const control = renderedCell?.querySelector<HTMLElement>(
          '.wr-data-grid-checkbox, .wr-data-grid-toggle',
        );
        control?.focus({ preventScroll: true });
        // The edit replaces the original click target before the event can
        // reach the page. Let anchored menus use the newly rendered control.
        control?.dispatchEvent(new Event('webrad:grid-boolean-anchor', { bubbles: true }));
      },
    };
  }

  #render(): void {
    if (this.#disposed) return;
    this.#renderGeneration += 1;
    for (const toggle of this.#toggles) toggle.dispose();
    this.#toggles = [];
    this.#resizeObserver?.disconnect();
    this.#resizeObserver = null;
    const document = this.element.ownerDocument;
    const previousScroll = this.element.querySelector(':scope > .wr-data-grid-scroll');
    const scrollLeft = previousScroll?.scrollLeft;
    const scrollTop = previousScroll?.scrollTop;
    const target = document.activeElement;
    const action =
      target instanceof HTMLElement && this.element.contains(target)
        ? target.dataset.webradGridAction
        : undefined;
    const configuration = this.#configuration;
    const graphql = this.#graphql.enabled;
    const api = this.#boundApiOperation();
    const apiState = api?.client.getOperationState(api.name);
    const requestError =
      apiState?.status === 'error'
        ? this.#labels.loadError +
          (apiState.error instanceof WebApiError ? ` (HTTP ${String(apiState.error.status)})` : '')
        : undefined;
    const loading = graphql && this.#graphql.loading;
    const rowActions = graphql && this.#graphql.hasRowActions;
    const columnCount = configuration.columnCount + Number(rowActions);
    if (
      this.#graphqlEditor !== null &&
      this.#graphqlEditor.generation !== this.#graphql.generation
    ) {
      this.#graphqlEditor.dialog.close();
      this.#graphqlEditor = null;
    }
    this.element.toggleAttribute('data-webrad-grid-graphql', graphql);
    const scroll = document.createElement('div');
    scroll.className = 'wr-data-grid-scroll';
    scroll.setAttribute('role', 'grid');
    scroll.setAttribute(
      'aria-label',
      this.element.getAttribute('aria-label') ?? (this.name || 'Data Grid'),
    );
    scroll.setAttribute('aria-colcount', String(columnCount));
    if (graphql) scroll.setAttribute('aria-busy', String(loading));
    const content = document.createElement('div');
    content.className = [
      'wr-data-grid-content',
      configuration.stripedRows ? 'wr-data-grid-striped' : '',
      configuration.showHorizontalLines
        ? 'wr-data-grid-horizontal-lines'
        : 'wr-data-grid-no-horizontal-lines',
      configuration.showVerticalLines ? 'wr-data-grid-vertical-lines' : '',
      configuration.showFooter ? 'wr-data-grid-has-footer' : '',
    ]
      .filter((className) => className.length > 0)
      .join(' ');
    let actionsCaption: HTMLSpanElement | undefined;
    if (configuration.showHeader) {
      const header = document.createElement('div');
      header.className = [
        'wr-data-grid-row',
        'wr-data-grid-header-row',
        configuration.stickyHeader ? 'wr-data-grid-sticky-header' : '',
      ]
        .filter((className) => className.length > 0)
        .join(' ');
      header.setAttribute('role', 'row');
      header.setAttribute('aria-rowindex', '1');
      for (const [columnIndex, column] of configuration.columns.entries()) {
        const cell = appendGridCell(
          document,
          header,
          'wr-data-grid-cell wr-data-grid-header-cell',
          'columnheader',
          column,
          columnIndex,
        );
        cell.style.textAlign = column.headerAlign;
        cell.textContent = column.header;
      }
      if (rowActions) {
        const cell = document.createElement('div');
        cell.className =
          'wr-data-grid-cell wr-data-grid-header-cell wr-data-grid-graphql-actions-header';
        cell.setAttribute('role', 'columnheader');
        cell.setAttribute('aria-colindex', String(columnCount));
        actionsCaption = document.createElement('span');
        actionsCaption.className = 'wr-data-grid-graphql-actions-caption';
        actionsCaption.textContent = this.#labels.actions;
        actionsCaption.title = this.#labels.actions;
        cell.append(actionsCaption);
        header.append(cell);
      }
      content.append(header);
    }

    const body = document.createElement('div');
    body.className = 'wr-data-grid-body';
    body.setAttribute('role', 'rowgroup');
    const graphQLRows = graphql ? this.#graphql.rows : [];
    const rows = graphql ? graphQLRows.map((record) => record.value) : this.#rows();
    const headerRowCount = configuration.showHeader ? 1 : 0;
    const bodyRowCount = Math.max(1, rows.length);
    scroll.setAttribute(
      'aria-rowcount',
      String(headerRowCount + bodyRowCount + (configuration.showFooter ? 1 : 0)),
    );
    const currencyFormatters = configuration.columns.map((column) =>
      column.cellKind === 'currency' ? currencyCellFormatter(column.currencyFormat) : undefined,
    );
    let widestActions: HTMLDivElement | undefined;
    for (const [rowIndex, rowValue] of rows.entries()) {
      const row = document.createElement('div');
      row.className = 'wr-data-grid-row wr-data-grid-body-row';
      row.setAttribute('role', 'row');
      row.setAttribute('aria-rowindex', String(rowIndex + headerRowCount + 1));
      const graphQLRow = graphQLRows[rowIndex];
      if (graphQLRow?.draft !== null && graphQLRow?.draft !== undefined) {
        row.dataset.webradGridDraft = graphQLRow.draft.kind;
      }
      const getValue = dataGridRowValues(rowValue);
      const rowContext = { rowIndex, row: rowValue, getValue };
      dataGridContexts.set(row, { ...rowContext, value: undefined });
      for (const [columnIndex, column] of configuration.columns.entries()) {
        const value = dataGridRowValue(rowValue, column.fieldPath);
        let displayValue = value;
        let replaced = false;
        let calculating = true;
        this.emit('OnCalcCell', {
          rowIndex,
          columnIndex,
          row: rowValue,
          value,
          getValue,
          setValue: (nextValue: unknown): void => {
            if (!calculating) return;
            displayValue = nextValue;
            replaced = true;
          },
        } satisfies WebDataGridCalcCellEventDetail);
        calculating = false;
        if (!replaced && column.cellKind === 'button' && column.fixedCaption.length > 0) {
          displayValue = column.fixedCaption;
        }
        const booleanInteraction =
          graphQLRow !== undefined &&
          (column.cellKind === 'checkbox' || column.cellKind === 'toggle')
            ? this.#graphQLBooleanCellInteraction(graphQLRow, column, rowIndex)
            : undefined;
        const cellContext = { ...rowContext, value };
        const cell = dataCell(
          document,
          column,
          currencyFormatters[columnIndex]?.(displayValue) ?? displayValue,
          rowIndex,
          columnIndex,
          (anchor) => {
            this.emit('OnCellClick', {
              ...cellContext,
              anchor,
              columnIndex,
              column,
              displayValue,
            } satisfies WebDataGridCellEventDetail);
          },
          this.#toggles,
          booleanInteraction,
        );
        dataGridContexts.set(cell, cellContext);
        row.append(cell);
      }
      if (rowActions && graphQLRow !== undefined) {
        const { cell, actions } = this.#graphQLRowActions(document, graphQLRow, rowIndex);
        if (actions.childElementCount > (widestActions?.childElementCount ?? 0)) {
          widestActions = actions;
        }
        row.append(cell);
      }
      body.append(row);
    }
    if (rows.length === 0) {
      const row = document.createElement('div');
      row.className = 'wr-data-grid-row wr-data-grid-body-row';
      row.setAttribute('role', 'row');
      row.setAttribute('aria-rowindex', String(headerRowCount + 1));
      const cell = document.createElement('div');
      cell.className = 'wr-data-grid-cell wr-data-grid-empty';
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-colindex', '1');
      cell.setAttribute('aria-colspan', String(columnCount));
      cell.style.gridColumn = `1 / span ${String(columnCount)}`;
      if (requestError !== undefined) {
        const alert = document.createElement('span');
        alert.setAttribute('role', 'alert');
        alert.textContent = requestError;
        cell.append(alert);
      } else if (apiState?.status === 'loading') {
        cell.textContent = this.#labels.loadingRecords;
      } else if (apiState?.status === 'idle' && !api?.autoLoadAllowed) {
        cell.textContent = this.#labels.manualLoad;
      } else if (graphql && !this.#graphql.authenticated) {
        cell.textContent = this.#labels.signIn;
      } else if (graphql && this.#graphql.queryError !== undefined) {
        cell.textContent = this.#labels.loadError;
      } else {
        cell.textContent = configuration.emptyMessage;
      }
      row.append(cell);
      body.append(row);
    }
    content.append(body);

    if (configuration.showFooter) {
      const footer = document.createElement('div');
      footer.className = [
        'wr-data-grid-row',
        'wr-data-grid-footer-row',
        configuration.stickyFooter ? 'wr-data-grid-sticky-footer' : '',
      ]
        .filter((className) => className.length > 0)
        .join(' ');
      footer.setAttribute('role', 'row');
      footer.setAttribute('aria-rowindex', String(headerRowCount + bodyRowCount + 1));
      for (const [columnIndex, column] of configuration.columns.entries()) {
        const cell = appendGridCell(
          document,
          footer,
          'wr-data-grid-cell wr-data-grid-footer-cell',
          'gridcell',
          column,
          columnIndex,
        );
        cell.textContent = column.footer;
      }
      if (rowActions) {
        const cell = document.createElement('div');
        cell.className =
          'wr-data-grid-cell wr-data-grid-footer-cell wr-data-grid-graphql-actions-footer';
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-colindex', String(columnCount));
        footer.append(cell);
      }
      content.append(footer);
    }

    scroll.append(content);
    if (graphql) {
      const { toolbar, pager } = graphQLGridTools(
        document,
        this.#graphql,
        this.#labels,
        configuration.showSaveButton === true,
        () => this.#openGraphQLGridEditor('insert', 'insert'),
      );
      this.element.replaceChildren(toolbar, scroll);
      if (pager !== null) this.element.append(pager);
      if (loading) {
        const status = document.createElement('span');
        status.className = 'wr-data-grid-graphql-status wr-data-grid-graphql-loading';
        status.dataset.state = 'loading';
        status.setAttribute('role', 'status');
        status.textContent = this.#labels.loading;
        this.element.append(status);
      }
    } else {
      this.element.replaceChildren(scroll);
      if (requestError !== undefined && rows.length > 0) {
        const alert = document.createElement('div');
        alert.className = 'wr-data-grid-graphql-status';
        alert.dataset.state = 'error';
        alert.setAttribute('role', 'alert');
        alert.textContent = requestError;
        scroll.prepend(alert);
        scroll.scrollTop = 0;
      }
    }
    const updateColumnTracks = (): void => {
      const actionWidth = rowActions
        ? Math.max(actionContentWidth(actionsCaption), actionContentWidth(widestActions))
        : undefined;
      applyGridLayout(content, configuration, scroll.clientWidth, actionWidth);
    };
    updateColumnTracks();
    if (scrollLeft !== undefined) scroll.scrollLeft = scrollLeft;
    if (loading && scrollTop !== undefined) scroll.scrollTop = scrollTop;
    if (action !== undefined) this.#restoreGridAction(action);
    if (typeof ResizeObserver !== 'undefined') {
      this.#resizeObserver = new ResizeObserver(updateColumnTracks);
      this.#resizeObserver.observe(scroll);
      if (actionsCaption !== undefined) this.#resizeObserver.observe(actionsCaption);
      if (widestActions !== undefined) this.#resizeObserver.observe(widestActions);
    }
  }

  public override dispose(): void {
    this.#disposed = true;
    this.#graphqlEditor?.dialog.close();
    this.#graphqlEditor = null;
    this.#graphql.dispose();
    for (const toggle of this.#toggles) toggle.dispose();
    this.#toggles = [];
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    this.#resizeObserver?.disconnect();
    this.#resizeObserver = null;
    super.dispose();
  }
}
