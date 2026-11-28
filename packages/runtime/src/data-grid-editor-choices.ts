import { comboBoxItemScalar, comboBoxItemText } from './combo-box-data.js';
import type { ResolvedDataGridLabels } from './data-grid-labels.js';
import { coerceGraphQLEditorChoiceValue } from './graphql-editor-choice.js';
import type {
  WebGraphQLEditorChoice,
  WebGraphQLPage,
  WebGraphQLParameter,
  WebGraphQLValue,
} from './graphql.js';

interface ChoiceEditorOptions {
  readonly choice: WebGraphQLEditorChoice;
  readonly parameter: WebGraphQLParameter;
  readonly current: WebGraphQLValue | undefined;
  readonly labels: ResolvedDataGridLabels;
  readonly signal: AbortSignal;
  readonly loadPage: (operationId: string, after: string | null) => Promise<WebGraphQLPage>;
}

export function graphQLChoiceEditor(document: Document, options: ChoiceEditorOptions) {
  const { choice, parameter, current, labels, signal, loadPage } = options;
  const control = document.createElement('select');
  control.required = parameter.required || parameter.type.endsWith('!');
  const makeOption = (key: string, label: string): HTMLOptionElement => {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = label;
    control.append(option);
    return option;
  };
  makeOption('', control.required ? labels.selectValue : labels.noValue);
  const keys = new Map<string, string | number>();
  let retained: HTMLOptionElement | undefined;
  if ((typeof current === 'string' && current !== '') || typeof current === 'number') {
    const value = coerceGraphQLEditorChoiceValue(parameter, current) ?? current;
    const key = String(value);
    retained = makeOption(key, String(current));
    keys.set(key, value);
    control.value = key;
  }
  let available = 0;
  const addOption = (raw: string | number, label: string): void => {
    const value = coerceGraphQLEditorChoiceValue(parameter, raw);
    if (value === undefined) return;
    const key = String(value);
    if (retained?.value === key) {
      const selection = control.value;
      retained.textContent = label || key;
      control.append(retained);
      control.value = selection;
      retained = undefined;
    } else {
      if (keys.has(key)) return;
      makeOption(key, label || key);
    }
    keys.set(key, value);
    available += 1;
  };
  const binding = {
    control,
    content: control,
    read: () => keys.get(control.value) ?? null,
  };
  if (choice.source === 'static') {
    for (const { value, label } of choice.items) addOption(value, label);
    return binding;
  }

  const accessory = document.createElement('div');
  accessory.className = 'wr-data-grid-graphql-choice-status';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const action = document.createElement('button');
  action.className = 'wr-data-grid-graphql-action wr-data-grid-graphql-choice-action';
  action.type = 'button';
  action.hidden = true;
  accessory.append(status, action);
  let pending = false;
  let after: string | null = null;
  const previousCursors = new Set<string>();
  const load = async (): Promise<void> => {
    if (pending || signal.aborted) return;
    pending = true;
    action.disabled = true;
    control.setAttribute('aria-busy', 'true');
    status.textContent = labels.loading;
    try {
      const { rows, pageInfo } = await loadPage(choice.operationId, after);
      if (signal.aborted) return;
      const next = pageInfo.hasNextPage ? pageInfo.endCursor : null;
      if (pageInfo.hasNextPage && (!next || previousCursors.has(next))) {
        throw new Error('The choices query did not advance its cursor.');
      }
      for (const row of rows) {
        const key = comboBoxItemScalar(row, choice.keyField);
        if (typeof key !== 'string' && typeof key !== 'number') continue;
        addOption(key, comboBoxItemText(row, choice.displayField) ?? '');
      }
      if (next !== null) previousCursors.add(next);
      after = next;
      action.hidden = next === null;
      action.textContent = labels.loadMoreChoices;
      status.textContent = available === 0 && next === null ? labels.noChoices : '';
    } catch {
      if (signal.aborted) return;
      status.textContent = labels.choiceLoadError;
      action.textContent = labels.retry;
      action.hidden = false;
    } finally {
      pending = false;
      action.disabled = false;
      control.removeAttribute('aria-busy');
    }
  };
  action.addEventListener('click', () => void load());
  void load();
  return { ...binding, accessory };
}
