import { WebToggle } from './controls.js';
import { graphQLChoiceEditor } from './data-grid-editor-choices.js';
import type {
  DataGridGraphQL,
  WebDataGridMutationKind,
  WebDataGridPendingChange,
} from './data-grid-graphql.js';
import { formatDataGridLabel, type ResolvedDataGridLabels } from './data-grid-labels.js';
import { coerceGraphQLEditorChoiceValue } from './graphql-editor-choice.js';
import { createLucideIconElement, type LucideIconName } from './icon.js';
import type { WebGraphQLParameter, WebGraphQLRow, WebGraphQLValue } from './graphql.js';

const actionIcons = {
  insert: 'plus',
  edit: 'pencil',
  delete: 'trash',
  undo: 'undo',
  save: 'save',
  discard: 'x',
  retry: 'refresh-cw',
  previous: 'chevron-left',
  next: 'chevron-right',
  'cancel-editor': 'x',
  apply: 'check',
} as const satisfies Record<string, LucideIconName>;

function createGridAction(
  document: Document,
  action: keyof typeof actionIcons,
  label: string,
  row?: string,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'wr-data-grid-graphql-action';
  button.type = 'button';
  button.dir = 'auto';
  button.dataset.webradGridAction = row === undefined ? action : `${action}-${row}`;
  button.dataset.kind = action;
  if (action === 'insert' || action === 'edit') button.setAttribute('aria-haspopup', 'dialog');
  button.append(createLucideIconElement(document, actionIcons[action]));
  if (row === undefined) {
    button.append(label);
  } else {
    button.classList.add('wr-data-grid-graphql-icon-only');
    button.setAttribute('aria-label', label);
    button.title = label;
    const caption = document.createElement('span');
    caption.className = 'wr-data-grid-graphql-action-label';
    caption.textContent = label;
    button.append(caption);
  }
  return button;
}

export function gridAction(
  document: Document,
  action: keyof typeof actionIcons,
  label: string,
  run: () => void,
  disabled = false,
  row?: string,
): HTMLButtonElement {
  const button = createGridAction(document, action, label, row);
  button.disabled = disabled;
  button.addEventListener('click', run);
  return button;
}

function errorText(grid: DataGridGraphQL, labels: ResolvedDataGridLabels): string {
  const error = grid.saveError ?? grid.queryError;
  if (error === undefined) return '';
  const uncertain = grid.hasUncertainChanges;
  return uncertain ? `${error.message} ${labels.uncertainSave}` : error.message;
}

export function graphQLGridTools(
  document: Document,
  grid: DataGridGraphQL,
  labels: ResolvedDataGridLabels,
  showSaveButton: boolean,
  openInsert: () => void,
): { readonly toolbar: HTMLDivElement; readonly pager: HTMLElement | null } {
  const tools = document.createElement('div');
  tools.className = 'wr-data-grid-graphql-tools';
  if (grid.mutation('insert') !== undefined) {
    tools.append(gridAction(document, 'insert', labels.addRow, openInsert, grid.saving));
  }
  if (grid.hasChanges && !grid.autoSave) {
    if (showSaveButton) {
      tools.append(
        gridAction(
          document,
          'save',
          labels.save,
          () => {
            void grid.saveChanges().catch(() => {
              // The controller records the error in the toolbar and emits OnSaveError.
            });
          },
          grid.saving,
        ),
      );
    }
    tools.append(
      gridAction(document, 'discard', labels.discard, () => grid.cancelChanges(), grid.saving),
    );
  }
  const status = document.createElement('span');
  status.className = 'wr-data-grid-graphql-status';
  status.setAttribute('role', 'status');
  const error = errorText(grid, labels);
  const state = grid.saving ? 'saving' : error ? 'error' : grid.hasChanges ? 'draft' : 'idle';
  status.dataset.state = state;
  status.textContent = {
    error,
    saving: labels.saving,
    draft: labels.unsaved,
    idle: '',
  }[state];
  tools.append(status);
  if (grid.queryError !== undefined) {
    tools.append(
      gridAction(
        document,
        'retry',
        labels.retry,
        () => {
          void grid.retryPage();
        },
        grid.loading,
      ),
    );
  }
  tools.hidden = tools.children.length === 1 && status.textContent === '';
  if (!grid.showPager) return { toolbar: tools, pager: null };

  const pagination = document.createElement('nav');
  pagination.className = 'wr-data-grid-graphql-pager';
  pagination.setAttribute('aria-label', labels.pagination);
  const previous = gridAction(
    document,
    'previous',
    labels.previous,
    () => {
      void grid.previousPage();
    },
    !grid.canGoBack,
  );
  const next = gridAction(
    document,
    'next',
    labels.next,
    () => {
      void grid.nextPage();
    },
    !grid.canGoForward,
  );
  const summary = document.createElement('span');
  summary.className = 'wr-data-grid-graphql-page';
  summary.dataset.webradGridAction = 'page-summary';
  summary.tabIndex = -1;
  summary.setAttribute('aria-live', 'polite');
  const total = grid.totalCount;
  const pageNumber = grid.pageNumber;
  summary.textContent =
    (pageNumber === null
      ? labels.cursorSummary
      : formatDataGridLabel(labels.pageSummary, 'page', pageNumber)) +
    (total === null ? '' : ` · ${formatDataGridLabel(labels.totalSummary, 'total', total)}`);
  const pageSize = document.createElement('select');
  pageSize.setAttribute('aria-label', labels.rowsPerPage);
  pageSize.dataset.webradGridAction = 'page-size';
  const sizes = new Set([
    grid.pageSize,
    grid.defaultPageSize,
    grid.maxPageSize,
    ...[5, 10, 20, 50, 100].filter((size) => size <= grid.maxPageSize),
  ]);
  for (const size of [...sizes].sort((a, b) => a - b)) {
    const option = document.createElement('option');
    option.value = String(size);
    option.textContent = formatDataGridLabel(labels.pageSizeOption, 'size', size);
    pageSize.append(option);
  }
  pageSize.value = String(grid.pageSize);
  pageSize.addEventListener('change', () => {
    void grid.setPageSize(Number(pageSize.value));
  });
  pagination.append(previous, summary, next, pageSize);
  return { toolbar: tools, pager: pagination };
}

function valueLabel(
  parameter: WebGraphQLParameter,
  fieldLabels: Readonly<Record<string, string>>,
): string {
  const path = parameter.source.fieldPath;
  if (Object.hasOwn(fieldLabels, path)) return fieldLabels[path] ?? parameter.name;
  const field = path.split('/').at(-1);
  return field === undefined || field === ''
    ? parameter.name
    : field.replaceAll('~1', '/').replaceAll('~0', '~');
}

function usesJsonEditor(parameter: WebGraphQLParameter): boolean {
  return parameter.type.startsWith('[') || parameter.kind === 'json';
}

function isBigFloat(parameter: WebGraphQLParameter): boolean {
  return parameter.type === 'BigFloat' || parameter.type === 'BigFloat!';
}

function readInput(
  parameter: WebGraphQLParameter,
  value: string,
  label: string,
  labels: ResolvedDataGridLabels,
): WebGraphQLValue {
  if (usesJsonEditor(parameter)) {
    if (value === '') return null;
    try {
      const parsed = JSON.parse(value) as WebGraphQLValue;
      if (parameter.type.startsWith('[') && parsed !== null && !Array.isArray(parsed)) {
        throw new TypeError('Expected a list.');
      }
      return parsed;
    } catch {
      const template = parameter.type.startsWith('[') ? labels.invalidList : labels.invalidJson;
      throw new Error(formatDataGridLabel(template, 'field', label));
    }
  }
  if (parameter.enumValues.length > 0) return value === '' ? null : value;
  if (isBigFloat(parameter)) {
    const text = value.trim();
    if (text === '') return null;
    if (/^(?:NaN|[+-]?Infinity)$/iu.test(text)) return text;
    const decimal = coerceGraphQLEditorChoiceValue(parameter, text.replace(',', '.'));
    if (decimal === undefined)
      throw new Error(formatDataGridLabel(labels.invalidNumber, 'field', label));
    return decimal;
  }
  if (value.length === 0 && parameter.kind !== 'string') return null;
  if (parameter.kind === 'string') return value;
  switch (parameter.kind) {
    case 'number':
    case 'integer': {
      const number = Number(value);
      if (
        !Number.isFinite(number) ||
        (parameter.kind === 'integer' && !Number.isSafeInteger(number))
      ) {
        const template =
          parameter.kind === 'integer' ? labels.invalidInteger : labels.invalidNumber;
        throw new Error(formatDataGridLabel(template, 'field', label));
      }
      return number;
    }
    default:
      throw new TypeError(formatDataGridLabel(labels.unsupportedInput, 'field', label));
  }
}

type EditorFieldControl =
  HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement;

interface EditorFieldBinding {
  readonly control: EditorFieldControl;
  readonly content: HTMLElement;
  readonly nullAction?: HTMLButtonElement;
  readonly accessory?: HTMLElement;
  readonly dispose?: () => void;
  readonly read: () => WebGraphQLValue;
}

function booleanEditor(
  document: Document,
  parameter: WebGraphQLParameter,
  current: WebGraphQLValue | undefined,
  text: string,
  labels: ResolvedDataGridLabels,
): EditorFieldBinding {
  const button = document.createElement('button');
  button.className = 'wr-webtoggle wr-data-grid-graphql-editor-toggle';
  button.setAttribute('aria-label', text);
  for (const name of ['track', 'thumb']) {
    const part = document.createElement('span');
    part.className = `wr-toggle-${name}`;
    part.setAttribute('aria-hidden', 'true');
    button.append(part);
  }
  const toggle = new WebToggle(button);
  const content = document.createElement('span');
  content.className = 'wr-data-grid-graphql-editor-boolean';
  const state = document.createElement('span');
  state.className = 'wr-data-grid-graphql-editor-boolean-state';
  state.setAttribute('aria-hidden', 'true');
  content.append(button, state);
  const nullAction =
    parameter.required || parameter.type.endsWith('!')
      ? undefined
      : document.createElement('button');
  if (nullAction !== undefined) {
    nullAction.type = 'button';
    nullAction.className = 'wr-data-grid-graphql-editor-null';
    nullAction.textContent = labels.noValue;
    nullAction.setAttribute('aria-label', `${text}: ${labels.noValue}`);
  }
  let value = typeof current === 'boolean' || current === null ? current : undefined;
  const sync = (): void => {
    const hasValue = typeof value === 'boolean';
    toggle.checked = value === true;
    const booleanLabel = value ? labels.trueValue : labels.falseValue;
    state.textContent = hasValue
      ? booleanLabel
      : value === null && nullAction !== undefined
        ? ''
        : labels.noValue;
    if (!hasValue) button.setAttribute('aria-description', labels.noValue);
    else button.removeAttribute('aria-description');
    nullAction?.setAttribute('aria-pressed', String(value === null));
  };
  button.addEventListener('change', () => {
    value = toggle.checked;
    sync();
  });
  nullAction?.addEventListener('click', () => {
    value = null;
    // The switch's listener also handles native activation, so notify the editor via input.
    sync();
    button.dispatchEvent(new Event('input', { bubbles: true }));
  });
  sync();
  return {
    control: button,
    content,
    nullAction,
    read: () => value ?? null,
    dispose: () => toggle.dispose(),
  };
}

function temporalInputType(
  parameter: WebGraphQLParameter,
): 'date' | 'datetime-local' | 'time' | undefined {
  if (parameter.kind !== 'string') return undefined;
  switch (parameter.type.replace(/!$/u, '')) {
    case 'Date':
      return 'date';
    case 'Datetime':
    case 'DateTime':
      return 'datetime-local';
    case 'Time':
      return 'time';
    default:
      return undefined;
  }
}

const temporalValuePattern =
  /^(?<local>(?:\d{4,}-\d{2}-\d{2}[T ])?\d{2}:\d{2}(?::\d{2})?)(?<fraction>\.\d+)?(?<offset>Z|[+-]\d{2}(?::?\d{2})?(?::?\d{2})?)?$/iu;

function temporalReader(input: HTMLInputElement, current: string): () => string | null {
  if (input.type === 'date') {
    input.value = current;
    return () => input.value || null;
  }
  const parts = temporalValuePattern.exec(current)?.groups;
  const local = parts?.local?.replace(/[t ]/iu, 'T');
  const preciseFraction = parts?.fraction ?? '';
  const offset = parts?.offset ?? '';
  // Native inputs represent wall-clock time with up to three fractional digits.
  input.step = '0.001';
  input.value = local === undefined ? current : `${local}${preciseFraction.slice(0, 4)}`;
  const initialValue = input.value;
  const milliseconds = (value: string): string => (value.split('.')[1] ?? '').padEnd(3, '0');
  return () => {
    const value = input.value;
    if (value === '') return null;
    if (value === initialValue) return current;
    if (preciseFraction.length <= 4 || milliseconds(value) !== milliseconds(initialValue))
      return `${value}${offset}`;
    const clock = value.split('.')[0] ?? value;
    const seconds = /:\d{2}:\d{2}$/u.test(clock) ? '' : ':00';
    return `${clock}${seconds}${preciseFraction}${offset}`;
  };
}

function editorField(
  document: Document,
  parameter: WebGraphQLParameter,
  current: WebGraphQLValue | undefined,
  text: string,
  labels: ResolvedDataGridLabels,
): EditorFieldBinding {
  const bind = (
    control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
    read = () => readInput(parameter, control.value, text, labels),
  ): EditorFieldBinding => ({ control, content: control, read });
  if (usesJsonEditor(parameter)) {
    const area = document.createElement('textarea');
    area.value = current === undefined ? '' : JSON.stringify(current, null, 2);
    area.placeholder = parameter.type.startsWith('[') ? '[]' : '';
    area.required = parameter.required;
    return bind(area);
  }
  if (parameter.enumValues.length > 0) {
    const select = document.createElement('select');
    for (const value of ['', ...parameter.enumValues]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent =
        value === '' ? (parameter.required ? labels.selectValue : labels.noValue) : value;
      select.append(option);
    }
    select.value = current === null || current === undefined ? '' : String(current);
    select.required = parameter.required;
    return bind(select);
  }
  if (parameter.kind === 'boolean')
    return booleanEditor(document, parameter, current, text, labels);
  const input = document.createElement('input');
  const temporal = temporalInputType(parameter);
  if (temporal !== undefined) {
    input.type = temporal;
    input.required = parameter.required;
    const initial = typeof current === 'string' ? current : '';
    const read = temporalReader(input, initial);
    if (initial === '' || input.value !== '') return bind(input, read);
    // Keep PostgreSQL literals such as infinity editable as written.
    input.type = 'text';
    input.value = initial;
    return bind(input, () => input.value || null);
  }
  input.type = parameter.kind === 'number' || parameter.kind === 'integer' ? 'number' : 'text';
  input.step = parameter.kind === 'integer' ? '1' : 'any';
  input.value = current === null || current === undefined ? '' : String(current);
  input.required = parameter.required && parameter.kind !== 'string';
  if (isBigFloat(parameter)) {
    input.inputMode = 'decimal';
    input.required = parameter.required || parameter.type.endsWith('!');
  }
  return bind(input);
}

export function openGraphQLGridEditor(
  document: Document,
  grid: DataGridGraphQL,
  kind: Extract<WebDataGridMutationKind, 'insert' | 'update'>,
  row: WebGraphQLRow | null,
  draft: WebDataGridPendingChange | null,
  options: {
    readonly labels: ResolvedDataGridLabels;
    readonly fieldLabels: Readonly<Record<string, string>>;
  },
  closed: () => void,
): HTMLDialogElement | null {
  const operation = grid.mutation(kind, row);
  if (operation === undefined || grid.saving) return null;
  const dialog = document.createElement('dialog');
  dialog.className = 'wr-data-grid-graphql-editor';
  const { labels } = options;
  const fieldLabels = { ...operation.fieldLabels, ...options.fieldLabels };
  const title = kind === 'insert' ? labels.addRecord : labels.editRecord;
  dialog.setAttribute('aria-label', title);
  const form = document.createElement('form');
  const heading = document.createElement('h2');
  heading.textContent = title;
  const header = document.createElement('header');
  header.className = 'wr-data-grid-graphql-editor-header';
  const icon = createLucideIconElement(document, kind === 'insert' ? 'plus' : 'pencil');
  header.append(icon, heading);
  const body = document.createElement('div');
  body.className = 'wr-data-grid-graphql-editor-fields';
  const choiceRequests = new AbortController();
  const feedback = document.createElement('p');
  feedback.setAttribute('role', 'alert');
  let invalidControl: EditorFieldControl | null = null;
  form.append(header, body);
  const fields = operation.parameters.flatMap((parameter) => {
    if (parameter.source.role !== 'input') return [];
    const current = grid.inputValue(operation, parameter, row, draft);
    const label = document.createElement('label');
    const caption = document.createElement('span');
    const text = valueLabel(parameter, fieldLabels);
    caption.textContent = text;
    const path = parameter.source.fieldPath;
    const choice = operation.editorChoices?.[path];
    const binding: EditorFieldBinding =
      choice === undefined
        ? editorField(document, parameter, current, text, labels)
        : graphQLChoiceEditor(document, {
            choice,
            parameter,
            current,
            labels,
            signal: choiceRequests.signal,
            loadPage: (operationId, after) =>
              grid.loadEditorChoicePage(operationId, after, choiceRequests.signal),
          });
    const { control, content, nullAction, accessory } = binding;
    control.dataset.webradGridInput = parameter.name;
    const field = { parameter, current, ...binding, changed: false };
    const changed = (): void => {
      field.changed = true;
      control.removeAttribute('aria-invalid');
      if (invalidControl === null || invalidControl === control) {
        invalidControl = null;
        feedback.textContent = '';
      }
    };
    control.addEventListener('input', changed);
    control.addEventListener('change', changed);
    label.append(caption, content);
    if (control instanceof HTMLButtonElement || accessory !== undefined) {
      const wrapper = document.createElement('div');
      if (control instanceof HTMLButtonElement) {
        wrapper.className = 'wr-data-grid-graphql-editor-boolean-field';
      }
      wrapper.append(label);
      if (nullAction !== undefined) wrapper.append(nullAction);
      if (accessory !== undefined) wrapper.append(accessory);
      body.append(wrapper);
    } else {
      body.append(label);
    }
    return [field];
  });
  const firstField = fields[0];
  if (firstField !== undefined) firstField.control.autofocus = true;
  const footer = document.createElement('footer');
  footer.className = 'wr-data-grid-graphql-editor-footer';
  const actions = document.createElement('div');
  actions.className = 'wr-data-grid-graphql-editor-actions';
  const cancel = gridAction(document, 'cancel-editor', labels.cancel, () => dialog.close());
  const apply = createGridAction(document, 'apply', labels.apply);
  apply.type = 'submit';
  actions.append(cancel, apply);
  footer.append(feedback, actions);
  form.append(footer);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      const values = Object.fromEntries(
        fields.flatMap(({ parameter, current, control, read, changed }) => {
          if (!changed) return [];
          try {
            const value = read();
            if (kind === 'update' && Object.is(current, value)) return [];
            return [[parameter.name, value]] as const;
          } catch (reason: unknown) {
            invalidControl?.removeAttribute('aria-invalid');
            invalidControl = control;
            control.setAttribute('aria-invalid', 'true');
            control.focus();
            throw reason;
          }
        }),
      );
      if (kind === 'insert' || Object.keys(values).length > 0)
        grid.stage(kind, row, values, draft?.id);
      dialog.close();
    } catch (reason: unknown) {
      feedback.textContent = reason instanceof Error ? reason.message : String(reason);
    }
  });
  dialog.addEventListener(
    'close',
    () => {
      choiceRequests.abort();
      for (const field of fields) field.dispose?.();
      dialog.remove();
      closed();
    },
    { once: true },
  );
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
