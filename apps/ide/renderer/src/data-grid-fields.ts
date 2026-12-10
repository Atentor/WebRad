import {
  createDefaultDataGridConfiguration,
  type ApiClientFieldType,
  type DataGridColumn,
} from '@webrad/project-model';

/** One scalar field of a response-list item, addressed relative to that item. */
export interface GridFieldChoice {
  readonly path: string;
  readonly label: string;
  readonly fieldType?: ApiClientFieldType;
}

export const MAX_DATA_GRID_COLUMNS = 50;

function pathWords(path: string): readonly string[] {
  return path
    .split('/')
    .filter((part) => part.length > 0)
    .map((part) => part.replace(/~1/gu, '/').replace(/~0/gu, '~'))
    .flatMap((part) =>
      part
        .replace(/([a-z0-9])([A-Z])/gu, '$1 $2')
        .split(/[\s_-]+/u)
        .filter((word) => word.length > 0),
    );
}

function titleCase(words: readonly string[]): string {
  if (words.length === 0) return 'Value';
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

/** Turns a JSON Pointer such as `/dob/firstName` into a readable header ("Dob First Name"). */
export function humanizeFieldPath(path: string): string {
  return titleCase(pathWords(path));
}

/** The last segment of a JSON Pointer as a header ("First Name"). */
function leafHeader(path: string): string {
  const segment =
    path
      .split('/')
      .filter((part) => part.length > 0)
      .at(-1) ?? '';
  return titleCase(pathWords(`/${segment}`));
}

/**
 * Header for one field: its own name, as in the Delphi/Lazarus fields editor. The full path is
 * used only when another field would get the same header.
 */
function headerFor(
  field: GridFieldChoice,
  fields: readonly GridFieldChoice[],
  taken: ReadonlySet<string>,
): string {
  const leaf = leafHeader(field.path);
  const clashes =
    taken.has(leaf) || fields.some((other) => other !== field && leafHeader(other.path) === leaf);
  return clashes ? humanizeFieldPath(field.path) : leaf;
}

function isPlaceholderColumn(column: DataGridColumn): boolean {
  return (
    column.fieldPath.length === 0 &&
    column.cellKind === 'text' &&
    /^Column \d+$/u.test(column.header)
  );
}

/**
 * Builds the column list for "Add all fields", like the Delphi/Lazarus fields editor: every
 * response field gets a bound column. Untouched placeholder columns are replaced; columns the
 * author already configured are kept and only missing fields are appended.
 */
export function columnsFromFields(
  fields: readonly GridFieldChoice[],
  existing: readonly DataGridColumn[],
  createId: () => string,
): readonly DataGridColumn[] {
  const template = createDefaultDataGridConfiguration().columns[0];
  if (template === undefined) throw new Error('A default Data Grid must include one column.');
  // A text column bound to a field the response no longer has would always render empty.
  const available = new Set(fields.map((field) => field.path));
  const current = existing.filter(
    (column) =>
      column.fieldPath.length === 0 ||
      column.cellKind !== 'text' ||
      available.has(column.fieldPath),
  );
  const kept = current.every(isPlaceholderColumn) ? [] : current;
  const bound = new Set(kept.map((column) => column.fieldPath).filter((path) => path.length > 0));
  const takenHeaders = new Set(kept.map((column) => column.header));
  const added: DataGridColumn[] = [];
  for (const field of fields) {
    if (bound.has(field.path)) continue;
    if (kept.length + added.length >= MAX_DATA_GRID_COLUMNS) break;
    bound.add(field.path);
    const isDate = field.fieldType === 'date' || field.fieldType === 'datetime';
    added.push({
      ...template,
      id: createId(),
      header: headerFor(field, fields, takenHeaders),
      fieldPath: field.path,
      cellKind: isDate ? 'datetime' : 'text',
      ...(field.fieldType === 'number' || field.fieldType === 'integer'
        ? { cellAlign: 'end' as const, headerAlign: 'end' as const }
        : {}),
    });
  }
  const columns = [...kept, ...added];
  return columns.length === 0 ? existing : columns;
}
