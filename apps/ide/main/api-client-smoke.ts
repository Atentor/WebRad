import { promises as fs } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import path from 'node:path';

import { componentRegistry } from '@webrad/component-registry';
import { compileProjectToMemory } from './compiler-service';
import {
  createDefaultApiClientConfiguration,
  createProject,
  DEFAULT_REST_GO_PROJECT_SETTINGS,
  normalizeApiClientConfiguration,
} from '@webrad/project-model';
import { BrowserWindow } from 'electron';

import { publishPreviewHtml, revokePreview } from './preview-server';
import { resizeSmokeViewport } from './smoke-viewport';
import { capturePresentedSmokePage } from './smoke-capture';
import type { RestGoAdminEndpoint } from '../shared/restgo-admin';
import { loadProjectFiles } from './project-files';
import { confirmInspectorDrafts } from './smoke-inspector-drafts';

interface ApiClientDesignerSmokeOptions {
  readonly projectPath: string;
  readonly log: (message: string) => void;
  readonly screenshotPath?: string;
}

async function ready(window: BrowserWindow, expression: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  let lastResult: unknown;
  while (Date.now() < deadline) {
    lastResult = await window.webContents.executeJavaScript(expression, true);
    if (lastResult === true) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const evidence: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const workspace = document.querySelector('.wr-restgo-workspace');
      const configuration = document.querySelector('.wr-restgo-runtime-settings');
      const enabled = configuration?.querySelector('input[type="checkbox"]');
      const instance = configuration?.querySelector('input[type="url"]');
      const development = document.querySelector('.wr-restgo-development-login');
      const fieldset = development?.querySelector('fieldset');
      const graphQLClient = document.querySelector('.wr-graphql-client-dialog[open]');
      return {
        viewport: { width: innerWidth, height: innerHeight },
        dialog: document.querySelector('.wr-api-client-dialog') !== null,
        method: document.querySelector('[aria-label="Method"]')?.value,
        notes: [...document.querySelectorAll('.wr-api-client-dialog [role="note"], .wr-api-client-dialog [role="alert"]')].map(note => note.textContent),
        buttons: [...document.querySelectorAll('.wr-api-client-dialog button')].map(button => ({ label: button.getAttribute('aria-label'), text: button.textContent?.trim(), disabled: button.matches(':disabled') })),
        focused: document.activeElement?.getAttribute('aria-label'),
        documentFocused: document.hasFocus(),
        sql: [...document.querySelectorAll('.wr-restgo-sql-input .view-line')].map(line => line.textContent),
        graphQLClient: graphQLClient && {
          search: graphQLClient.querySelector('[aria-label="Search GraphQL endpoints"]')?.value,
          status: graphQLClient.querySelector('[aria-label="GraphQL endpoint status"]')?.value,
          endpoints: [...graphQLClient.querySelectorAll('input[type="checkbox"]')].map(
            ({ value, checked, disabled }) => ({ value, checked, disabled }),
          ),
        },
        restGo: {
          mounted: workspace !== null,
          hidden: workspace !== null && workspace.closest('[hidden]') !== null,
          busy: workspace?.getAttribute('aria-busy'),
          applicationEnabled: enabled?.checked,
          instanceUrl: instance?.value,
          toggleDisabled: enabled?.matches(':disabled'),
          applyDisabled: configuration?.querySelector('button[type="submit"]')?.matches(':disabled'),
          configurationApplied: configuration?.textContent.includes('Up to date'),
          projectedInstance: document.querySelector('.wr-restgo-sidebar-instance small')?.textContent,
          projectedEnabled: document.querySelector('.wr-restgo-sidebar-instance .wr-restgo-dot')?.classList.contains('is-active'),
          alerts: [...document.querySelectorAll('.wr-restgo-workspace [role="alert"], .wr-error-boundary')].map(element => element.textContent),
          developmentPresent: development !== null,
          developmentBusy: development?.getAttribute('aria-busy'),
          developmentFieldsetPresent: fieldset !== null && fieldset !== undefined,
          developmentDisabled: fieldset?.matches(':disabled'),
          developmentConnected: development !== null && development.querySelector('[role="status"]') !== null,
        },
      };
    })()`,
    true,
  );
  throw new Error(
    `API Client smoke timed out: ${JSON.stringify({ expression, lastResult, evidence })}`,
  );
}

async function click(window: BrowserWindow, selector: string): Promise<void> {
  await ready(
    window,
    `(() => {
    const control = document.querySelector(${JSON.stringify(selector)});
    if (!(control instanceof HTMLElement) || control.matches(':disabled')) return false;
    control.click();
    return true;
  })()`,
  );
}

async function setControl(window: BrowserWindow, selector: string, value: string): Promise<void> {
  await ready(
    window,
    `(() => {
    const control = document.querySelector(${JSON.stringify(selector)});
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) || control.matches(':disabled') || control.readOnly) return false;
    const prototype = control instanceof HTMLInputElement ? HTMLInputElement.prototype
      : control instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(control, ${JSON.stringify(value)});
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`,
  );
  await ready(
    window,
    `document.querySelector(${JSON.stringify(selector)})?.value === ${JSON.stringify(value)}`,
  );
}

async function clickText(
  window: BrowserWindow,
  text: string,
  scope = '.wr-api-client-dialog',
): Promise<void> {
  await ready(
    window,
    `(() => {
    const control = Array.from(document.querySelectorAll(${JSON.stringify(`${scope} button, ${scope} summary`)}))
      .find((candidate) => candidate.getAttribute('aria-label') === ${JSON.stringify(text)} || candidate.textContent.trim() === ${JSON.stringify(text)} ||
        (candidate.getAttribute('role') === 'tab' && candidate.textContent.trim().replace(/ \\(\\d+\\)$/, '') === ${JSON.stringify(text)}));
    if (!(control instanceof HTMLElement) || control.matches(':disabled')) return false;
    control.click();
    return true;
  })()`,
  );
}

async function capture(window: BrowserWindow, screenshotPath: string): Promise<void> {
  await window.webContents.executeJavaScript(
    'new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
    true,
  );
  await new Promise((resolve) => setTimeout(resolve, 600));
  await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
  await fs.writeFile(screenshotPath, (await window.webContents.capturePage()).toPNG());
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
  const content = Buffer.concat(chunks).toString('utf8');
  return content.length === 0 ? null : (JSON.parse(content) as unknown);
}

function graphQLSmokeSchema(): object {
  const ref = (kind: string, name: string | null, ofType?: object) => ({
    kind,
    name,
    ...(ofType ? { ofType } : {}),
  });
  const scalar = (name: string) => ref('SCALAR', name);
  const object = (name: string) => ref('OBJECT', name);
  const input = (name: string) => ref('INPUT_OBJECT', name);
  const list = (type: object) => ref('LIST', null, type);
  const nonNull = (type: object) => ref('NON_NULL', null, type);
  const field = (name: string, type: object, args: readonly object[] = []) => ({
    name,
    type,
    args,
  });
  const argument = (name: string, type: object) => ({ name, type, defaultValue: null });
  const objectType = (name: string, fields: readonly object[]) => ({
    kind: 'OBJECT',
    name,
    description: null,
    fields,
  });
  const inputType = (name: string, inputFields: readonly object[]) => ({
    kind: 'INPUT_OBJECT',
    name,
    description: null,
    inputFields,
  });
  return {
    data: {
      __schema: {
        queryType: { name: 'Query' },
        mutationType: { name: 'Mutation' },
        types: [
          scalar('Int'),
          scalar('String'),
          scalar('Boolean'),
          scalar('Cursor'),
          objectType('Query', [
            field('customersCollection', object('customersConnection'), [
              argument('first', scalar('Int')),
              argument('after', scalar('Cursor')),
              argument('filter', input('customersFilter')),
              argument('orderBy', list(input('customersOrderBy'))),
            ]),
            field('customerTiersCollection', object('customerTiersConnection'), [
              argument('first', scalar('Int')),
              argument('after', scalar('Cursor')),
            ]),
          ]),
          objectType('Mutation', [
            field('insertIntocustomersCollection', object('customersInsertResponse'), [
              argument('objects', nonNull(list(nonNull(input('customersInsertInput'))))),
            ]),
          ]),
          objectType('customersInsertResponse', [
            field('affectedCount', scalar('Int')),
            field('records', list(object('customers'))),
          ]),
          inputType('customersInsertInput', [argument('name', nonNull(scalar('String')))]),
          objectType('customersConnection', [
            field('edges', list(object('customersEdge'))),
            field('pageInfo', object('PageInfo')),
          ]),
          objectType('customersEdge', [field('node', object('customers'))]),
          objectType('customers', [
            field('id', scalar('Int')),
            field('name', scalar('String')),
            field('customerTiers', object('customerTiers')),
            field('customerTiersCollection', object('customerTiersConnection')),
            ...Array.from({ length: 12 }, (_, index) =>
              field(`attribute${index + 1}`, scalar('String')),
            ),
          ]),
          objectType('customerTiersConnection', [
            field('edges', list(object('customerTiersEdge'))),
            field('pageInfo', object('PageInfo')),
          ]),
          objectType('customerTiersEdge', [field('node', object('customerTiers'))]),
          objectType('customerTiers', [
            field('id', scalar('Int')),
            field('name', scalar('String')),
          ]),
          objectType('PageInfo', [
            field('hasNextPage', scalar('Boolean')),
            field('endCursor', scalar('Cursor')),
          ]),
          inputType('customersFilter', [
            argument('id', input('IntFilter')),
            argument('and', list(input('customersFilter'))),
            argument('or', list(input('customersFilter'))),
          ]),
          inputType('IntFilter', [argument('eq', scalar('Int')), argument('neq', scalar('Int'))]),
          inputType('customersOrderBy', [argument('id', ref('ENUM', 'OrderByDirection'))]),
          {
            kind: 'ENUM',
            name: 'OrderByDirection',
            enumValues: [{ name: 'AscNullsFirst' }, { name: 'DescNullsLast' }],
          },
        ],
      },
    },
  };
}

async function exerciseRestGoGraphQL(
  window: BrowserWindow,
  projectPath: string,
  evidencePath: string,
): Promise<void> {
  const workspace = '.wr-restgo-graphql-workspace';
  const tabs = `${workspace} .wr-restgo-graphql-tabs`;
  const openTab = (name: string) => clickText(window, name, tabs);
  await click(window, '.wr-restgo-sidebar nav button:nth-child(4)');
  await click(window, `${workspace} [aria-label="New GraphQL endpoint"]`);
  await setControl(window, '[aria-label="GraphQL table"]', 'customers');
  const endpointName = '[aria-label="GraphQL endpoint name"]';
  await ready(
    window,
    `document.querySelector(${JSON.stringify(endpointName)})?.value === 'customers'`,
  );
  await setControl(window, endpointName, 'Smoke Customers');
  await click(window, `${workspace} [aria-label="Enable Query"]`);
  await window.webContents.executeJavaScript(`(() => {
    const overview = document.querySelector('${tabs} [aria-selected="true"]');
    overview.focus();
    overview.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  })()`);
  await ready(
    window,
    `document.activeElement?.textContent.trim() === 'Query' &&
      document.activeElement?.getAttribute('aria-selected') === 'true' &&
      document.querySelector('${workspace} [aria-label="GraphQL table"]') === null &&
      document.querySelector('${workspace} .wr-restgo-graphql-empty-fields')?.textContent === 'No conditions added.'`,
  );
  await clickText(window, 'Add condition', workspace);
  const operator = `${workspace} .wr-restgo-graphql-filter-row select:has(option[value="neq"])`;
  await ready(
    window,
    `document.querySelector(${JSON.stringify(operator)})?.selectedOptions[0]?.text === '='`,
  );
  await setControl(window, operator, 'neq');
  await setControl(
    window,
    `${workspace} .wr-restgo-graphql-parameters input:not([type])`,
    'customerId',
  );
  const requiredFilter = `${workspace} .wr-restgo-graphql-filter-row .wr-restgo-graphql-check input`;
  await click(window, requiredFilter);
  await click(window, `${workspace} [aria-label="Select name"]`);
  const treeCollectionToggle = `${workspace} .wr-restgo-graphql-tree-toolbar-filters input[type="checkbox"]`;
  const treeCollectionRow = `${workspace} [role="treeitem"][aria-label="customerTiersCollection Collection 1:N"]`;
  await ready(
    window,
    `(() => {
      const toggle = document.querySelector(${JSON.stringify(treeCollectionToggle)});
      const relationship = document.querySelector('${workspace} [role="treeitem"][aria-label="customerTiers Relationship"]');
      return toggle?.checked === false && relationship?.getAttribute('aria-expanded') === 'false';
    })()`,
  );
  await click(window, treeCollectionToggle);
  await ready(window, `document.querySelector(${JSON.stringify(treeCollectionRow)}) !== null`);
  await click(window, treeCollectionToggle);
  await ready(window, `document.querySelector(${JSON.stringify(treeCollectionRow)}) === null`);
  await clickText(window, 'Add sort field', workspace);
  const sortDirection = `${workspace} .wr-restgo-graphql-sort-row select:has(option[value="DescNullsLast"])`;
  await setControl(window, sortDirection, 'DescNullsLast');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(sortDirection)})?.selectedOptions[0]?.text === 'Descending · nulls last'`,
  );
  await openTab('Field labels');
  const labelSearch = `${workspace} [aria-label="Search field labels"]`;
  await setControl(window, labelSearch, 'name');
  await ready(
    window,
    `document.querySelector('[aria-label="Display name for name"]') !== null &&
      document.querySelector('[aria-label="Display name for id"]') === null`,
  );
  await setControl(window, '[aria-label="Display name for name"]', 'Customer name');
  await openTab('Overview');
  await click(window, `${workspace} [aria-label="Enable Insert"]`);
  await ready(
    window,
    `document.querySelector('${workspace} [aria-label="Enable Delete"]')?.disabled === true`,
  );
  const comboBox = `${workspace} input[aria-label="Combo Box for name"]`;
  const optionLabel = `${workspace} input[aria-label="Combo Box option 1 label"]`;
  const optionValue = `${workspace} input[aria-label="Combo Box option 1 value"]`;
  await openTab('Insert');
  await ready(
    window,
    `[...document.querySelectorAll('${workspace} .wr-restgo-graphql-setting h3')]
      .map(heading => heading.textContent).join(',') === 'Fields to write,Return fields'`,
  );
  await click(window, comboBox);
  await setControl(window, optionLabel, 'Guest account');
  await setControl(window, optionValue, 'guest');
  await openTab('Query');
  await clickText(window, 'Save endpoint', workspace);
  await ready(
    window,
    `document.querySelector('body > .wr-restgo-notice[role="status"]')?.textContent.includes('GraphQL endpoint applied') === true`,
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(window, `document.querySelector('[data-project-save-state="Saved"]') !== null`);
  const { project } = await loadProjectFiles(projectPath);
  const actions = project.settings.graphQLOperations?.filter(
    ({ database, runtime }) => database === 'demo' && runtime.table === 'customers',
  );
  const query = actions?.find(({ name }) => name === 'Smoke_Customers_query');
  const insert = actions?.find(({ name }) => name === 'Smoke_Customers_insert');
  const nameChoice = insert?.runtime.editorChoices?.['/name'];
  if (
    actions?.length !== 2 ||
    !actions.every(({ endpointName }) => endpointName === 'Smoke Customers') ||
    !actions.every(({ runtime }) => runtime.fieldLabels?.['/name'] === 'Customer name') ||
    query?.spec.rootField !== 'customersCollection' ||
    !query.spec.conditions.items.some(
      (item) =>
        'parameter' in item &&
        item.parameter === 'customerId' &&
        item.operator === 'neq' &&
        !item.required,
    ) ||
    !query.spec.selectionPaths.includes('id') ||
    !query.spec.selectionPaths.includes('name') ||
    !query.spec.orderBy.some(
      ({ field, direction }) => field === 'id' && direction === 'DescNullsLast',
    ) ||
    insert?.spec.rootField !== 'insertIntocustomersCollection' ||
    !insert.spec.inputs.some((item) => item.parameter === 'name' && item.required) ||
    nameChoice?.source !== 'static' ||
    nameChoice.items.length !== 1 ||
    nameChoice.items[0]?.label !== 'Guest account' ||
    nameChoice.items[0]?.value !== 'guest'
  ) {
    throw new Error(
      'The endpoint save did not persist its name and both GraphQL action contracts.',
    );
  }
  await clickText(window, 'Close', workspace);
  await click(window, `${workspace} .wr-restgo-endpoint-list-item`);
  await ready(
    window,
    `document.querySelectorAll('${workspace} .wr-restgo-endpoint-list-item').length === 1
    && document.querySelector(${JSON.stringify(endpointName)})?.value === 'Smoke Customers'
    && document.querySelector('${workspace} [aria-label="Enable Query"]')?.checked === true
    && document.querySelector('${workspace} [aria-label="Enable Insert"]')?.checked === true`,
  );
  await openTab('Field labels');
  await ready(
    window,
    `document.querySelector('[aria-label="Display name for name"]')?.value === 'Customer name'
    && document.querySelector('[aria-label="Display name for id"]')?.placeholder === 'id'`,
  );
  await openTab('Query');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(requiredFilter)})?.checked === false
    && document.querySelector(${JSON.stringify(operator)})?.selectedOptions[0]?.text === '<>'
    && document.querySelector(${JSON.stringify(sortDirection)})?.value === 'DescNullsLast'`,
  );
  await openTab('Insert');
  await ready(window, `document.querySelector(${JSON.stringify(comboBox)})?.checked === true`);
  await click(window, `${workspace} button[aria-label="Configure Combo Box for name"]`);
  await ready(
    window,
    `document.querySelector(${JSON.stringify(optionLabel)})?.value === 'Guest account' &&
    document.querySelector(${JSON.stringify(optionValue)})?.value === 'guest'`,
  );
  const optionsSource = `${workspace} .wr-restgo-graphql-choice-source select`;
  const lookupMappings = `${workspace} .wr-restgo-graphql-choice-mappings`;
  const lookupQuery = `${lookupMappings} label:nth-of-type(1) select`;
  const displayField = `${lookupMappings} label:nth-of-type(2) select`;
  const keyField = `${lookupMappings} label:nth-of-type(3) select`;
  const queryOption = `graphql:${query.id}`;
  await setControl(window, optionsSource, 'graphql');
  await ready(
    window,
    `(() => {
      const options = document.querySelector(${JSON.stringify(lookupQuery)})?.options;
      return [...(options ?? [])].some(option => option.value === ${JSON.stringify(queryOption)} &&
        option.textContent.includes('Smoke Customers') && !option.disabled);
    })()`,
  );
  await setControl(window, lookupQuery, queryOption);
  await setControl(window, displayField, '/name');
  await setControl(window, keyField, '/id');
  await clickText(window, 'Save endpoint', workspace);
  await ready(
    window,
    `document.querySelector('body > .wr-restgo-notice[role="status"]')?.textContent.includes('GraphQL endpoint applied') === true`,
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(window, `document.querySelector('[data-project-save-state="Saved"]') !== null`);
  const { project: projectWithLookup } = await loadProjectFiles(projectPath);
  const savedChoices = projectWithLookup.settings.graphQLOperations?.find(
    ({ id }) => id === insert.id,
  )?.runtime.editorChoices?.['/name'];
  if (
    savedChoices?.source !== 'graphql' ||
    savedChoices.operationId !== query.id ||
    savedChoices.displayField !== '/name' ||
    savedChoices.keyField !== '/id'
  ) {
    throw new Error('The Insert ComboBox did not persist its own endpoint query, label, and key.');
  }
  await clickText(window, 'Close', workspace);
  await click(window, `${workspace} .wr-restgo-endpoint-list-item`);
  await openTab('Insert');
  await click(window, `${workspace} button[aria-label="Configure Combo Box for name"]`);
  await ready(
    window,
    `document.querySelector(${JSON.stringify(optionsSource)})?.value === 'graphql' &&
    document.querySelector(${JSON.stringify(lookupQuery)})?.value === ${JSON.stringify(queryOption)} &&
    document.querySelector(${JSON.stringify(displayField)})?.value === '/name' &&
    document.querySelector(${JSON.stringify(keyField)})?.value === '/id'`,
  );
  await openTab('Query');
  const nestedGroup = `${workspace} .wr-restgo-graphql-condition-group.is-nested`;
  await clickText(window, 'Add condition group', workspace);
  await clickText(window, 'Add condition', nestedGroup);
  const [originalWidth, originalHeight] = window.getContentSize();
  const [minimumWidth, minimumHeight] = window.getMinimumSize();
  if (
    originalWidth === undefined ||
    originalHeight === undefined ||
    minimumWidth === undefined ||
    minimumHeight === undefined
  ) {
    throw new Error('RestGO GraphQL editor smoke could not read window dimensions.');
  }
  try {
    window.setMinimumSize(1, 1);
    for (const [width, height, screenshotPath] of [
      [1440, 900, evidencePath],
      [
        900,
        800,
        path.join(path.dirname(evidencePath), `${path.basename(evidencePath, '.png')}-narrow.png`),
      ],
    ] as const) {
      await resizeSmokeViewport(window, { width, height });
      await ready(
        window,
        `(() => {
    const content = document.querySelector('${workspace} .wr-restgo-endpoint-content');
    const editor = content?.querySelector('.wr-restgo-graphql-editor');
    const panel = editor?.querySelector('[role="tabpanel"]');
    const header = editor?.querySelector('.wr-restgo-graphql-editor-header');
    const footer = editor?.querySelector('.wr-restgo-graphql-editor-footer');
    const currentTab = header?.querySelector('[role="tab"][aria-selected="true"]');
    const settings = editor?.querySelector('.wr-restgo-graphql-settings');
    const endpointName = content?.parentElement?.querySelector('.wr-restgo-endpoint-list-item span:first-child > strong');
    const endpointNameGroup = endpointName?.parentElement;
    const tree = settings?.querySelector('.wr-restgo-graphql-tree');
    const treeToolbar = tree?.querySelector('.wr-restgo-graphql-tree-toolbar');
    const treeView = tree?.querySelector('.wr-restgo-graphql-tree-view');
    const relationshipToggle = treeView?.querySelector('.wr-restgo-graphql-tree-toggle');
    const treeSearch = treeToolbar?.querySelector('[placeholder="Search fields..."]');
    const selectedCount = treeToolbar?.querySelector('.wr-restgo-graphql-tree-count');
    const selectedField = treeView?.querySelector('[aria-label="Select name"]');
    const fieldType = selectedField?.closest('.wr-restgo-graphql-tree-row')
      ?.querySelector('.wr-restgo-graphql-tree-type');
    const treeRows = [...(treeView?.querySelectorAll('.wr-restgo-graphql-tree-row') ?? [])];
    const rows = [...(settings?.querySelectorAll('.wr-restgo-graphql-setting h3') ?? [])];
    const pageSize = settings?.querySelector('.wr-restgo-graphql-page-size');
    const returnFields = settings?.querySelector('.wr-restgo-graphql-return-fields');
    const resultOptions = settings?.querySelector('.wr-restgo-graphql-result-options');
    const rule = settings?.querySelector('.wr-restgo-graphql-filter-row');
    const field = rule?.querySelector('select');
    const parameter = rule?.querySelector('.wr-restgo-graphql-parameters input');
    const nested = settings?.querySelector('.wr-restgo-graphql-condition-group.is-nested');
    const nestedField = nested?.querySelector('.wr-restgo-graphql-filter-row select');
    if (!content || !editor || !panel || !header || !footer || !currentTab ||
      !settings || !endpointName || !endpointNameGroup || !tree || !treeToolbar || !treeView ||
      !treeSearch || !selectedCount || !selectedField || !fieldType || !relationshipToggle ||
      !pageSize || !returnFields ||
      !resultOptions || !rule || !field ||
      !parameter || !nested || !nestedField) return false;
    const controls = editor.querySelectorAll('input:not([type="checkbox"]), select, .wr-restgo-graphql-group-actions > button');
    const uniformControlHeight = [...controls].every((control) =>
      Math.abs(control.getBoundingClientRect().height - 30) < 0.5,
    );
    const filterTop = field.getBoundingClientRect().top;
    const parameterTop = parameter.getBoundingClientRect().top;
    const alignedFilter = ${width} === 1440
      ? Math.abs(filterTop - parameterTop) < 1
      : parameterTop >= field.getBoundingClientRect().bottom;
    const continuousSurface = [settings, rule, nested].every(
      (element) => getComputedStyle(element).backgroundColor === 'rgba(0, 0, 0, 0)',
    );
    const compactTree = treeRows.length > 0 && treeRows.every((row) => {
      const height = row.getBoundingClientRect().height;
      return height >= 22 && height <= 36;
    });
    const treeControlsVisible = treeSearch.getAttribute('aria-label') === 'Search fields' &&
      [...treeToolbar.querySelectorAll('button')].some((button) => button.textContent?.includes('Expand All')) &&
      [...treeToolbar.querySelectorAll('button')].some((button) => button.textContent?.includes('Collapse All')) &&
      treeToolbar.textContent?.includes('Show collections (1:N)') &&
      selectedCount.textContent?.includes('field') && selectedCount.textContent?.includes('selected');
    const treeVisualsPresent = Boolean(
      treeView.querySelector('.wr-restgo-graphql-tree-kind.is-field') &&
      treeView.querySelector('.wr-restgo-graphql-tree-kind.is-relationship') &&
      !treeView.querySelector('.wr-restgo-graphql-tree-root, .wr-restgo-graphql-tree-row.is-root-row') &&
      treeView.querySelector('[role="treeitem"][aria-label="customerTiers Relationship"][aria-expanded="false"]') &&
      fieldType.textContent?.trim(),
    );
    const activeFieldRow = selectedField.closest('.wr-restgo-graphql-tree-row');
    const fieldTypeAligned = activeFieldRow?.classList.contains('is-selected') &&
      Math.abs(activeFieldRow.getBoundingClientRect().right - fieldType.getBoundingClientRect().right) <= 8;
    const treeToolbarContained = treeToolbar.scrollWidth <= treeToolbar.clientWidth + 1;
    const endpointNameStyle = getComputedStyle(endpointName);
    const readableEndpointName = getComputedStyle(endpointNameGroup).flexDirection === 'column' &&
      endpointNameStyle.whiteSpace === 'nowrap' &&
      endpointNameStyle.overflowWrap === 'normal' &&
      endpointNameStyle.textOverflow === 'ellipsis';
    const nestedStyle = getComputedStyle(nested);
    const indentedGroup = nestedStyle.borderInlineStartWidth === '1px' &&
      nestedStyle.borderBlockStartWidth === '0px' &&
      nestedField.getBoundingClientRect().left > field.getBoundingClientRect().left;
    const panelBounds = panel.getBoundingClientRect();
    const footerBounds = footer.getBoundingClientRect();
    const scrollTop = panel.scrollTop;
    const needsScroll = panel.scrollHeight > panel.clientHeight + 1;
    panel.scrollTop = panel.scrollHeight;
    const panelNavigation = currentTab.textContent.trim() === 'Query' &&
      panel.getAttribute('aria-labelledby') === currentTab.id &&
      panelBounds.top >= header.getBoundingClientRect().bottom - 1 &&
      panelBounds.bottom <= footerBounds.top + 1 &&
      footerBounds.bottom <= content.getBoundingClientRect().bottom + 1 &&
      footer.getBoundingClientRect().top === footerBounds.top &&
      (!needsScroll || panel.scrollTop > 0) &&
      panel.scrollWidth <= panel.clientWidth + 1;
    panel.scrollTop = scrollTop;
    const alignedPagination = settings.clientWidth < 360 ||
      pageSize.querySelector('input').getBoundingClientRect().left >= pageSize.querySelector('span').getBoundingClientRect().right;
    const returnBounds = returnFields.getBoundingClientRect();
    const resultBounds = resultOptions.getBoundingClientRect();
    const resultLayout = settings.clientWidth >= 840
      ? resultBounds.left >= returnBounds.right && Math.abs(resultBounds.top - returnBounds.top) < 1
      : resultBounds.top >= returnBounds.bottom;
    const fullPanelWidth = Math.abs(panel.clientWidth - settings.clientWidth -
      parseFloat(getComputedStyle(panel).paddingLeft) -
      parseFloat(getComputedStyle(panel).paddingRight)) <= 2;
    const treeUsesPanelScroll = treeView.clientHeight > 360 &&
      treeView.scrollHeight <= treeView.clientHeight + 1 &&
      relationshipToggle.getBoundingClientRect().width <= 17;
    return uniformControlHeight && continuousSurface && compactTree && treeControlsVisible &&
      treeVisualsPresent && fieldTypeAligned && treeToolbarContained && readableEndpointName && indentedGroup &&
      alignedFilter && panelNavigation && alignedPagination && resultLayout &&
      fullPanelWidth && treeUsesPanelScroll &&
      nested.querySelector('.wr-restgo-graphql-match select')?.value === 'or' &&
      rows.map(row => row.textContent).join(',') === 'Conditions,Return fields,Sort order,Pagination' &&
      content.scrollWidth <= content.clientWidth + 1 && settings.scrollWidth <= settings.clientWidth + 1;
  })()`,
      );
      const screenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 5_000,
        'RestGO GraphQL editor',
      );
      await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
      await fs.writeFile(screenshotPath, screenshot.toPNG());
    }
  } finally {
    try {
      await resizeSmokeViewport(window, { width: originalWidth, height: originalHeight });
    } finally {
      window.setMinimumSize(minimumWidth, minimumHeight);
    }
  }
  await click(window, `${nestedGroup} [aria-label="Remove condition group"]`);
  await ready(
    window,
    `document.querySelector('${nestedGroup}') === null &&
    document.querySelector('${workspace} button[type="submit"]')?.matches(':disabled') === true`,
  );
  await click(window, `${workspace} [aria-label="New GraphQL endpoint"]`);
  await setControl(window, '[aria-label="GraphQL table"]', 'customerTiers');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(endpointName)})?.value === 'customerTiers'`,
  );
  await setControl(window, endpointName, 'Smoke Tiers');
  await click(window, `${workspace} [aria-label="Enable Query"]`);
  await openTab('Query');
  await click(window, `${workspace} [aria-label="Select name"]`);
  await clickText(window, 'Save endpoint', workspace);
  await ready(
    window,
    `document.querySelectorAll('${workspace} .wr-restgo-endpoint-list-item').length === 2 &&
      document.querySelector('body > .wr-restgo-notice[role="status"]')?.textContent.includes('GraphQL endpoint applied') === true`,
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(window, `document.querySelector('[data-project-save-state="Saved"]') !== null`);
}

async function exerciseGraphQLBindings(
  window: BrowserWindow,
  projectPath: string,
  evidencePath: string,
): Promise<void> {
  const { project } = await loadProjectFiles(projectPath);
  const page = project.pages.find(({ name }) => name === 'index');
  const query = project.settings.graphQLOperations?.find(
    ({ name }) => name === 'Smoke_Customers_query',
  );
  const tierQuery = project.settings.graphQLOperations?.find(
    ({ name }) => name === 'Smoke_Tiers_query',
  );
  const client = page?.components.find(
    (component) =>
      component.type === 'WebApiClient' &&
      normalizeApiClientConfiguration(component.props.apiClientConfig).connection ===
        'restgo-session',
  );
  if (
    page === undefined ||
    query === undefined ||
    tierQuery === undefined ||
    client === undefined
  ) {
    throw new Error(
      'The GraphQL binding smoke requires both saved queries and a RestGo API Client.',
    );
  }

  await click(window, 'button[aria-label="Project Explorer"]');
  await ready(
    window,
    `document.querySelector('.wr-restgo-workspace')?.closest('[hidden]') !== null`,
  );
  await click(window, 'button[aria-label="Design"]');
  await click(window, 'button[role="tab"][aria-label="Properties"]');
  await setControl(window, 'input[aria-label="Search components"]', '');
  await ready(
    window,
    `(() => {
      const captions = [...document.querySelectorAll('.wr-palette-item-caption')].map((node) => node.textContent?.trim());
      return captions.includes('API Client') && captions.includes('GraphQL Client');
    })()`,
  );
  const insert = async (caption: string): Promise<string> => {
    await click(window, 'button[role="tab"][aria-label="Builder"]');
    await click(
      window,
      `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`,
    );
    await ready(
      window,
      `(() => {
        const caption = [...document.querySelectorAll('.wr-palette-item-caption')]
          .find((node) => node.textContent?.trim() === ${JSON.stringify(caption)});
        const item = caption?.closest('.wr-palette-item');
        if (!(item instanceof HTMLElement)) return false;
        item.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        return true;
      })()`,
    );
    await ready(
      window,
      `(() => {
        const id = document.querySelector('.wr-inspector-selection')?.getAttribute('title');
        return !!id && !${JSON.stringify(page.components.map(({ id }) => id))}.includes(id);
      })()`,
    );
    const componentId: unknown = await window.webContents.executeJavaScript(
      `document.querySelector('.wr-inspector-selection')?.getAttribute('title')`,
      true,
    );
    if (typeof componentId !== 'string' || page.components.some(({ id }) => id === componentId)) {
      throw new Error(`${caption} was not inserted from the palette.`);
    }
    return componentId;
  };
  const graphQLClientId = await insert('GraphQL Client');
  const nonvisualTab = '#wr-sidebar-tab-nonvisual';
  const nonvisualSearch = 'input[aria-label="Search nonvisual components"]';
  const graphQLClientName = 'A0NonvisualSearch';
  await click(window, 'button[role="tab"][aria-label="Properties"]');
  const nameField: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const control = [...document.querySelectorAll('.wr-object-inspector label')]
        .find((label) => label.textContent.trim() === 'Name')?.control;
      return control ? '#' + CSS.escape(control.id) : null;
    })()`,
    true,
  );
  if (typeof nameField !== 'string') throw new Error('Missing GraphQL Client name field.');
  await setControl(window, nameField, graphQLClientName);
  await confirmInspectorDrafts(window);
  await ready(
    window,
    `document.querySelector('.wr-inspector-selection strong')?.textContent === ${JSON.stringify(graphQLClientName)}`,
  );
  await click(window, nonvisualTab);
  const sortedNonvisualNames = `(() => {
      const items = [...document.querySelectorAll('.wr-nonvisual-item')];
      const graphQL = items.findIndex(item => item.dataset.nonvisualComponentId === ${JSON.stringify(graphQLClientId)});
      const api = items.findIndex(item => item.dataset.nonvisualComponentId === ${JSON.stringify(client.id)});
      const names = items.map(item => item.querySelector('strong').textContent.trim());
      return graphQL >= 0 && graphQL < api && names.every((name, index) => index === 0 ||
        names[index - 1].localeCompare(name, undefined, { sensitivity: 'base', numeric: true }) <= 0);
    })()`;
  await ready(window, sortedNonvisualNames);
  await setControl(window, nonvisualSearch, ' a0NONVISUAL ');
  await ready(
    window,
    `document.querySelectorAll('.wr-nonvisual-item').length === 1 &&
      document.querySelector('.wr-nonvisual-item')?.dataset.nonvisualComponentId === ${JSON.stringify(graphQLClientId)}`,
  );
  await setControl(window, nonvisualSearch, 'graphQL client A0');
  await ready(
    window,
    `document.querySelectorAll('.wr-nonvisual-item').length === 1 &&
      document.querySelector('.wr-nonvisual-item')?.dataset.nonvisualComponentId === ${JSON.stringify(graphQLClientId)} &&
      document.querySelector('.wr-nonvisual-components .wr-sidebar-match-count')?.textContent.startsWith('1/')`,
  );
  await window.webContents.executeJavaScript(
    `(() => {
      const search = document.querySelector(${JSON.stringify(nonvisualSearch)});
      search.focus();
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    })()`,
    true,
  );
  await ready(
    window,
    `document.activeElement?.dataset.nonvisualComponentId === ${JSON.stringify(graphQLClientId)} &&
      document.activeElement.getAttribute('aria-pressed') === 'true'`,
  );
  await setControl(window, nonvisualSearch, 'no matching smoke component');
  await ready(
    window,
    `document.querySelectorAll('.wr-nonvisual-item').length === 0 &&
      document.querySelector('.wr-nonvisual-components [role="status"]')?.textContent.trim() === 'No matching components.'`,
  );
  await click(window, 'button[aria-label="Clear nonvisual component search"]');
  await ready(window, sortedNonvisualNames);
  await click(window, `button[aria-label="Edit properties of ${graphQLClientName}"]`);
  await ready(
    window,
    `document.activeElement?.getAttribute('aria-label') === 'Properties' &&
      document.activeElement.getAttribute('aria-selected') === 'true' &&
      document.querySelector('.wr-inspector-selection')?.title === ${JSON.stringify(graphQLClientId)} &&
      !!document.querySelector('button[aria-label="Configure GraphQL Client"]')`,
  );
  const dataGridId = await insert('Data Grid');
  const graphQLClientTree = `[role="treeitem"][data-component-id=${JSON.stringify(graphQLClientId)}]`;
  const dataGridTree = `[role="treeitem"][data-component-id=${JSON.stringify(dataGridId)}]`;
  const graphQLDialog = '.wr-graphql-client-dialog[open]';
  const graphQLImport = `${graphQLDialog} input[type="checkbox"][value="demo:customers"]`;
  const graphQLTierImport = `${graphQLDialog} input[type="checkbox"][value="demo:customerTiers"]`;
  const graphQLSearch = `${graphQLDialog} [aria-label="Search GraphQL endpoints"]`;
  const graphQLStatus = `${graphQLDialog} [aria-label="GraphQL endpoint status"]`;
  const graphQLClear = `${graphQLDialog} .wr-graphql-client-clear`;
  const graphQLSource = '[aria-label="Data Grid GraphQL Client"]';
  const graphQLSave = `${graphQLDialog} button[type="submit"]`;
  const configureGraphQLClient = 'button[aria-label="Configure GraphQL Client"]';
  const closeGraphQLClient = 'button[aria-label="Close GraphQL Client"]';
  const customerValue = `graphql:${query.id}`;
  const tierValue = `graphql:${tierQuery.id}`;
  const hasBothEndpointOptions = (selector: string): string =>
    `(() => {
      const options = [...(document.querySelector(${JSON.stringify(selector)})?.options ?? [])];
      return options.length === 3 && options.some(option => option.value === ${JSON.stringify(customerValue)}) &&
        options.some(option => option.value === ${JSON.stringify(tierValue)});
    })()`;
  for (const control of [
    {
      caption: 'Data Grid',
      label: 'Data Grid',
      fields: [['Dynamic field for Data Grid column 1', '/name']],
    },
    {
      caption: 'Combo Box',
      label: 'Combo Box',
      fields: [
        ['Combo Box display field', '/name'],
        ['Combo Box key field', '/id'],
      ],
    },
  ] as const) {
    const isDataGrid = control.label === 'Data Grid';
    const componentId = isDataGrid ? dataGridId : await insert(control.caption);
    const configure = `button[aria-label="Configure ${control.label}"]`;
    const close = `button[aria-label="Close ${control.label} configuration"]`;
    const source = isDataGrid ? graphQLSource : '[aria-label="Combo Box data source"]';
    const operation = isDataGrid
      ? '[aria-label="Data Grid GraphQL endpoint"]'
      : '[aria-label="Combo Box operation"]';
    const value = isDataGrid ? customerValue : tierValue;
    await click(window, configure);
    const treeItem = `[role="treeitem"][data-component-id=${JSON.stringify(componentId)}]`;
    const sourceType = '[aria-label="Data Grid data source"]';
    const dataSourceTab = '[data-grid-tab="source"]';
    const columnsTab = '[data-grid-tab="columns"]';
    const endpoint = '[aria-label="Data Grid operation"]';
    const responseList = '[aria-label="Data Grid response list"]';
    if (isDataGrid) {
      const restSource = '[aria-label="Data Grid API Client"]';
      const gridDialog = '.wr-data-grid-configuration-dialog';
      const approval = '.wr-grid-request-approval input';
      await clickText(window, 'Create API Client', gridDialog);
      await setControl(window, '[aria-label="Base URL"]', project.settings.restGo.baseUrl);
      await setControl(window, '[aria-label="Path"]', '/grid-discovery-smoke');
      window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
      window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
      await click(window, '.wr-draft-confirmation button:first-child');
      await ready(
        window,
        `document.querySelector('[aria-label="Path"]')?.value === '/grid-discovery-smoke'`,
      );
      await setControl(window, '[aria-label="Method"]', 'POST');
      await clickText(window, 'Save API Client');
      await ready(
        window,
        `document.querySelector('${approval}')?.checked === false &&
          document.querySelector('.wr-grid-source-target')?.textContent.includes('POST') &&
          document.querySelector('.wr-grid-source-target')?.textContent.includes('/grid-discovery-smoke')`,
      );
      await clickText(window, 'Fetch fields from endpoint', gridDialog);
      await ready(
        window,
        `document.querySelector('.wr-grid-request-confirmation')?.textContent.includes('Send POST once')`,
      );
      await clickText(window, 'Cancel request', gridDialog);
      await clickText(window, 'Import JSON', gridDialog);
      await setControl(
        window,
        '[aria-label="Data Grid JSON sample"]',
        '{"items":[{"name":"Ada"}]}',
      );
      await clickText(window, 'Use JSON fields', gridDialog);
      await clickText(window, 'Use saved fields', gridDialog);
      await ready(
        window,
        `document.querySelector('${responseList}')?.value === '/items' &&
          document.querySelector('${approval}')?.checked === false`,
      );
      await click(window, approval);
      await ready(window, `document.querySelector('${approval}')?.checked === true`);
      await clickText(window, 'Configure API Client', gridDialog);
      await setControl(window, '[aria-label="Method"]', 'PATCH');
      await clickText(window, 'Save API Client');
      await ready(
        window,
        `document.querySelector('.wr-grid-source-target')?.textContent.includes('PATCH') &&
          document.querySelector('${approval}')?.checked === false`,
      );
      await setControl(window, restSource, client.id);
      await ready(
        window,
        `document.querySelector(${JSON.stringify(sourceType)})?.value === 'api-client' &&
          [...document.querySelector(${JSON.stringify(sourceType)}).options].map((option) => option.value).join(',') === 'api-client,graphql-client' &&
          document.querySelector(${JSON.stringify(responseList)}) instanceof HTMLSelectElement &&
          ![...document.querySelector(${JSON.stringify(endpoint)}).options].some((option) => option.value.startsWith('graphql:'))`,
      );
      await setControl(window, sourceType, 'graphql-client');
      await setControl(window, graphQLSource, graphQLClientId);
      await ready(
        window,
        `document.querySelector(${JSON.stringify(responseList)}) === null &&
          document.querySelector(${JSON.stringify(operation)})?.options.length === 1`,
      );
      await click(window, close);
      await click(window, '.wr-draft-confirmation button:last-child');
      await click(window, graphQLClientTree);
      await click(window, configureGraphQLClient);
      await setControl(window, graphQLSearch, 'DEMO SMOKE CUSTOMERS INSERT');
      await ready(
        window,
        `document.querySelector(${JSON.stringify(graphQLImport)})?.checked === false &&
          document.querySelectorAll('${graphQLDialog} input[type="checkbox"]').length === 1 &&
          document.querySelector(${JSON.stringify(graphQLImport)})?.closest('label')
            ?.textContent.includes('Query, Insert')`,
      );
      await setControl(window, graphQLStatus, 'active');
      await ready(
        window,
        `document.querySelector('${graphQLDialog} [role="status"]')?.textContent === 'No matching endpoints.'`,
      );
      await setControl(window, graphQLStatus, 'inactive');
      await click(window, graphQLImport);
      await ready(window, `document.querySelector(${JSON.stringify(graphQLImport)}) === null`);
      await setControl(window, graphQLStatus, 'active');
      await ready(
        window,
        `document.querySelector(${JSON.stringify(graphQLImport)})?.checked === true`,
      );
      await setControl(window, graphQLSearch, '');
      await setControl(window, graphQLStatus, 'inactive');
      await ready(
        window,
        `document.querySelector(${JSON.stringify(graphQLImport)}) === null &&
          document.querySelector(${JSON.stringify(graphQLClear)})?.disabled === false`,
      );
      const backdropFilter: unknown = await window.webContents.executeJavaScript(
        `getComputedStyle(document.querySelector(${JSON.stringify(graphQLDialog)}), '::backdrop').backdropFilter`,
        true,
      );
      if (backdropFilter !== 'none') {
        throw new Error('GraphQL Client dialog backdrop must render without blur.');
      }
      await click(window, graphQLSave);
      await ready(window, `document.querySelector(${JSON.stringify(graphQLDialog)}) === null`);

      await click(window, '#wr-sidebar-tab-nonvisual');
      const clientButton = `.wr-nonvisual-item[data-nonvisual-component-id=${JSON.stringify(client.id)}]`;
      await ready(
        window,
        `(() => {
          const button = document.querySelector(${JSON.stringify(clientButton)});
          if (!(button instanceof HTMLElement)) return false;
          button.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          return true;
        })()`,
      );
      await ready(
        window,
        `document.querySelector('.wr-api-client-dialog')?.textContent.includes('GraphQL') === false`,
      );
      await click(window, 'button[aria-label="Close API Client tester"]');
      await ready(window, `document.querySelector('.wr-api-client-dialog') === null`);
      await click(window, '#wr-view-tab-design');
      await click(window, treeItem);
      await click(window, 'button[role="tab"][aria-label="Properties"]');
      await click(window, configure);
      await setControl(window, sourceType, 'graphql-client');
    }
    await setControl(window, source, graphQLClientId);
    if (isDataGrid) {
      await ready(
        window,
        `document.querySelector(${JSON.stringify(operation)})?.options.length === 2 &&
          document.querySelector(${JSON.stringify(operation)})?.value === ${JSON.stringify(value)} &&
          document.querySelector(${JSON.stringify(operation)})?.selectedOptions[0]?.text === 'Smoke Customers'`,
      );
      await click(window, 'input[aria-label="Enable record editing"]');
      await ready(
        window,
        `document.querySelector('.wr-data-grid-graphql-actions [aria-label="Insert"]')?.checked === true &&
          document.querySelector('.wr-data-grid-graphql-actions [aria-label="Update"]')?.disabled === true &&
          document.querySelector('.wr-data-grid-graphql-actions [aria-label="Delete"]')?.disabled === true`,
      );
      await click(window, columnsTab);
    } else {
      await ready(window, hasBothEndpointOptions(operation));
      await setControl(window, operation, value);
    }
    for (const [label, field] of control.fields) {
      await setControl(window, `[aria-label=${JSON.stringify(label)}]`, field);
    }
    await click(window, '.wr-data-grid-configuration-actions button.primary');
    await ready(window, `document.querySelector(${JSON.stringify(operation)}) === null`);
    await click(window, configure);
    await ready(
      window,
      `document.querySelector(${JSON.stringify(source)})?.value === ${JSON.stringify(graphQLClientId)} &&
        document.querySelector(${JSON.stringify(operation)})?.value === ${JSON.stringify(value)}`,
    );
    if (isDataGrid) {
      const columnField =
        '[role="tabpanel"]:not([hidden]) [aria-label="Dynamic field for Data Grid column 1"]';
      await ready(
        window,
        `document.querySelector(${JSON.stringify(sourceType)})?.value === 'graphql-client' &&
          document.querySelector('.wr-data-grid-graphql-actions [aria-label="Insert"]')?.checked === true`,
      );
      await click(window, columnsTab);
      await ready(
        window,
        `document.querySelector(${JSON.stringify(columnField)})?.value === '/name'`,
      );
      await click(window, dataSourceTab);
      await setControl(window, sourceType, 'api-client');
      await ready(
        window,
        `document.querySelector(${JSON.stringify(endpoint)})?.value === '' &&
          document.querySelector(${JSON.stringify(responseList)})?.disabled === true`,
      );
      await click(window, columnsTab);
      await ready(window, `document.querySelector(${JSON.stringify(columnField)})?.value === ''`);
    }
    await click(window, close);
    if (isDataGrid) await click(window, '.wr-draft-confirmation button:last-child');
    await click(window, graphQLClientTree);
    await click(window, configureGraphQLClient);
    await setControl(window, graphQLStatus, 'active');
    await setControl(window, graphQLSearch, 'customers');
    await ready(
      window,
      `(() => {
        const checkbox = document.querySelector(${JSON.stringify(graphQLImport)});
        const detail = checkbox?.closest('label')?.querySelector('.wr-graphql-client-operation-detail');
        return checkbox?.checked === true && checkbox.disabled === true &&
          document.querySelector(${JSON.stringify(graphQLClear)})?.disabled === true &&
          detail?.textContent.includes('Query, Insert · demo/customers · Used by');
      })()`,
    );
    if (isDataGrid) {
      await ready(
        window,
        `(() => {
          const dialog = document.querySelector(${JSON.stringify(graphQLDialog)});
          const header = dialog.querySelector('.wr-modal-header').getBoundingClientRect();
          const search = dialog.querySelector('input[type="search"]').getBoundingClientRect();
          const status = dialog.querySelector('select').getBoundingClientRect();
          const list = dialog.querySelector('.wr-graphql-client-operations').getBoundingClientRect();
          const row = dialog.querySelector('.wr-graphql-client-operations label').getBoundingClientRect();
          const name = dialog.querySelector('.wr-graphql-client-operation-name').getBoundingClientRect();
          const detail = dialog.querySelector('.wr-graphql-client-operation-detail').getBoundingClientRect();
          const footer = dialog.querySelector('.wr-modal-actions').getBoundingClientRect();
          const save = dialog.querySelector('button[type="submit"]').getBoundingClientRect();
          const bounds = dialog.getBoundingClientRect();
          return Math.abs(header.left - bounds.left) <= 1 &&
            Math.abs(header.right - bounds.right) <= 1 &&
            Math.abs(footer.left - header.left) <= 1 &&
            Math.abs(footer.right - header.right) <= 1 &&
            Math.abs(search.top - status.top) <= 1 && Math.abs(search.height - status.height) <= 1 &&
            Math.abs(search.left - list.left) <= 1 && Math.abs(status.right - list.right) <= 1 &&
            row.height <= 36 && name.right <= detail.left &&
            Math.abs(name.top + name.height / 2 - detail.top - detail.height / 2) <= 1 &&
            list.bottom <= footer.top && save.bottom <= bounds.bottom && bounds.bottom <= innerHeight &&
            dialog.scrollWidth <= dialog.clientWidth + 1;
        })()`,
      );
      await capture(window, evidencePath);
      await setControl(window, graphQLSearch, 'tiers');
      await setControl(window, graphQLStatus, 'inactive');
      await ready(
        window,
        `document.querySelector(${JSON.stringify(graphQLTierImport)})?.checked === false &&
          document.querySelector(${JSON.stringify(graphQLTierImport)})?.disabled === false`,
      );
      await click(window, graphQLTierImport);
      await ready(window, `document.querySelector(${JSON.stringify(graphQLTierImport)}) === null`);
      await setControl(window, graphQLSearch, '');
      await setControl(window, graphQLStatus, 'active');
      await ready(
        window,
        `document.querySelector(${JSON.stringify(graphQLImport)})?.checked === true &&
          document.querySelector(${JSON.stringify(graphQLImport)})?.disabled === true &&
          document.querySelector(${JSON.stringify(graphQLTierImport)})?.checked === true`,
      );
      await click(window, graphQLSave);
      await ready(window, `document.querySelector(${JSON.stringify(graphQLDialog)}) === null`);
      await window.webContents.send('webrad:menu-command', 'file.save');
      await ready(window, `document.querySelector('[data-project-save-state="Saved"]') !== null`);
      const { project: savedProject } = await loadProjectFiles(projectPath);
      const savedClient = savedProject.pages
        .find(({ id }) => id === page.id)
        ?.components.find(({ id }) => id === graphQLClientId);
      const settings = savedClient?.props.graphQLOperationIds;
      const attached =
        typeof settings === 'object' && settings !== null
          ? Reflect.get(settings, 'endpoints')
          : null;
      if (
        !Array.isArray(attached) ||
        attached.length !== 2 ||
        !attached.includes('demo:customers') ||
        !attached.includes('demo:customerTiers')
      ) {
        throw new Error(`GraphQL Client did not save both endpoints: ${JSON.stringify(settings)}`);
      }
      await click(window, treeItem);
      await click(window, configure);
      await ready(
        window,
        `${hasBothEndpointOptions(operation)} &&
          document.querySelector(${JSON.stringify(operation)})?.value === ${JSON.stringify(customerValue)} &&
          document.querySelector('.wr-data-grid-graphql-actions [aria-label="Insert"]')?.checked === true`,
      );
      await setControl(window, operation, tierValue);
      await click(window, 'input[aria-label="Enable record editing"]');
      await ready(
        window,
        `document.querySelector('.wr-data-grid-graphql-actions [aria-label="Insert"]')?.disabled === true`,
      );
      await click(window, close);
      await click(window, '.wr-draft-confirmation button:last-child');
    } else {
      await setControl(window, graphQLSearch, '');
      await ready(
        window,
        `document.querySelector(${JSON.stringify(graphQLImport)})?.checked === true &&
          document.querySelector(${JSON.stringify(graphQLImport)})?.disabled === true &&
          document.querySelector(${JSON.stringify(graphQLTierImport)})?.checked === true &&
          document.querySelector(${JSON.stringify(graphQLTierImport)})?.disabled === true`,
      );
      await click(window, closeGraphQLClient);
      await click(window, treeItem);
      await window.webContents.send('webrad:menu-command', 'edit.delete');
      await ready(window, `document.querySelector(${JSON.stringify(treeItem)}) === null`);
    }
  }
  await click(window, graphQLClientTree);
  await click(window, configureGraphQLClient);
  await ready(
    window,
    `document.querySelector(${JSON.stringify(graphQLImport)})?.checked === true &&
      document.querySelector(${JSON.stringify(graphQLImport)})?.disabled === true &&
      document.querySelector(${JSON.stringify(graphQLTierImport)})?.checked === true &&
      document.querySelector(${JSON.stringify(graphQLTierImport)})?.disabled === false`,
  );
  await click(window, graphQLTierImport);
  await click(window, graphQLSave);
  await ready(window, `document.querySelector(${JSON.stringify(graphQLDialog)}) === null`);
  await click(window, configureGraphQLClient);
  await ready(
    window,
    `document.querySelector(${JSON.stringify(graphQLImport)})?.checked === true &&
      document.querySelector(${JSON.stringify(graphQLImport)})?.disabled === true &&
      document.querySelector(${JSON.stringify(graphQLTierImport)})?.checked === false`,
  );
  await click(window, closeGraphQLClient);
  await click(window, dataGridTree);
  await window.webContents.send('webrad:menu-command', 'edit.delete');
  await ready(window, `document.querySelector(${JSON.stringify(dataGridTree)}) === null`);
  await click(window, graphQLClientTree);
  await click(window, configureGraphQLClient);
  await ready(
    window,
    `(() => {
      const checkbox = document.querySelector(${JSON.stringify(graphQLImport)});
      return checkbox?.checked === true && checkbox.disabled === false &&
        document.querySelector(${JSON.stringify(graphQLClear)})?.disabled === false;
    })()`,
  );
  await click(window, graphQLClear);
  await ready(
    window,
    `document.querySelector(${JSON.stringify(graphQLImport)})?.checked === false`,
  );
  await click(window, graphQLSave);
  await ready(window, `document.querySelector(${JSON.stringify(graphQLDialog)}) === null`);
  await window.webContents.send('webrad:menu-command', 'edit.delete');
  await click(window, '.wr-delete-components-dialog[open] .wr-confirm-component-delete');
  await ready(window, `document.querySelector(${JSON.stringify(graphQLClientTree)}) === null`);
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(window, `document.querySelector('[data-project-save-state="Saved"]') !== null`);
}

async function verifyDialogViewport(window: BrowserWindow, stacked = false): Promise<void> {
  await ready(
    window,
    `(() => {
    const dialog = document.querySelector('.wr-api-client-dialog');
    const footer = document.querySelector('.wr-api-client-actions');
    const operations = document.querySelector('.wr-api-operations');
    const editor = document.querySelector('.wr-api-request-editor');
    const request = document.querySelector('.wr-api-request-top');
    const settings = document.querySelector('.wr-api-operation-form');
    const schema = document.querySelector('.wr-api-schema-editor');
    const name = document.querySelector('[aria-label="Operation name"]');
    const hint = document.querySelector('.wr-api-connection-hint');
    if (!(dialog instanceof HTMLElement) || !(footer instanceof HTMLElement) || !(operations instanceof HTMLElement) || !(editor instanceof HTMLElement)) return false;
    if (!(request instanceof HTMLElement) || !(settings instanceof HTMLElement) || !(schema instanceof HTMLElement) || !(name instanceof HTMLElement) || !(hint instanceof HTMLElement)) return false;
    const bounds = dialog.getBoundingClientRect();
    const footerBounds = footer.getBoundingClientRect();
    const operationsBounds = operations.getBoundingClientRect();
    const editorBounds = editor.getBoundingClientRect();
    const requestBounds = request.getBoundingClientRect();
    const settingsBounds = settings.getBoundingClientRect();
    const schemaBounds = schema.getBoundingClientRect();
    const arranged = ${String(stacked)} ? operationsBounds.bottom <= editorBounds.top + 1 : operationsBounds.right <= editorBounds.left + 1;
    const sections = requestBounds.bottom <= settingsBounds.top + 1 && settingsBounds.bottom <= schemaBounds.top + 1;
    const readable = parseFloat(getComputedStyle(name).fontSize) >= 12 && parseFloat(getComputedStyle(hint).fontSize) >= 12;
    return arranged && sections && readable && dialog.scrollWidth <= dialog.clientWidth + 1 && editor.scrollWidth <= editor.clientWidth + 1 && bounds.left >= 0 && bounds.right <= innerWidth + 1 && bounds.top >= 0 && footerBounds.bottom <= innerHeight + 1;
  })()`,
  );
}

async function captureAdministrativeLayout(
  window: BrowserWindow,
  screenshotRoot: string,
  baseUrl: string,
): Promise<void> {
  const [originalWidth, originalHeight] = window.getContentSize();
  const [minimumWidth, minimumHeight] = window.getMinimumSize();
  if (
    originalWidth === undefined ||
    originalHeight === undefined ||
    minimumWidth === undefined ||
    minimumHeight === undefined
  ) {
    throw new Error('RestGO administrative layout smoke could not read window dimensions.');
  }
  try {
    window.setMinimumSize(1, 1);
    for (const [width, height, wide, suffix] of [
      [1440, 900, true, ''],
      [900, 800, false, '-narrow'],
    ] as const) {
      await resizeSmokeViewport(window, { width, height });
      await ready(
        window,
        `(() => {
          const body = document.querySelector('.wr-restgo-workspace-body');
          const card = document.querySelector('.wr-restgo-admin-settings');
          const content = card?.querySelector('.wr-restgo-connected-content');
          const identity = content?.querySelector('.wr-restgo-identity');
          const summary = content?.querySelector('.wr-restgo-connection-summary');
          const actions = content?.querySelector('.wr-restgo-admin-actions');
          if (![body, card, content, identity, summary, actions].every(item => item instanceof HTMLElement)) return false;
          if (document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') !== 'false') return false;
          if (!identity.textContent.includes('Connected to RestGO') || identity.querySelector('code')?.textContent !== ${JSON.stringify(baseUrl)}) return false;
          if (!identity.textContent.includes('Administrative token')) return false;
          const entries = [...summary.children];
          const names = ['Databases', 'Endpoints', 'Publications'];
          if (entries.length !== 3 || !entries.every((entry, index) => entry.textContent.includes(names[index]) && entry.querySelector('strong')?.textContent === '1')) return false;
          const buttons = [...actions.querySelectorAll('button')];
          if (!['Refresh catalog', 'Disconnect'].every(name => buttons.some(button => button.textContent.trim() === name && !button.matches(':disabled')))) return false;
          if (!card.textContent.includes('This token stays in the IDE')) return false;
          const style = getComputedStyle(body);
          const availableWidth = body.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          if ((availableWidth >= 850) !== ${String(wide)}) return false;
          const identityRect = identity.getBoundingClientRect();
          const summaryRect = summary.getBoundingClientRect();
          const actionsRect = actions.getBoundingClientRect();
          const arranged = ${String(wide)}
            ? summaryRect.left >= identityRect.right - 1 && actionsRect.top >= identityRect.bottom - 1 && actionsRect.right <= summaryRect.left + 1
            : summaryRect.top >= identityRect.bottom - 1 && actionsRect.top >= summaryRect.bottom - 1;
          const cells = entries.map(entry => entry.getBoundingClientRect());
          const horizontal = cells[1].left >= cells[0].right - 1 && cells[2].left >= cells[1].right - 1;
          const readable = entries.every(entry => entry.getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(entry).fontSize) >= 11);
          const noOverflow = [body, card, content, identity, summary, actions, ...entries].every(item => item.scrollWidth <= item.clientWidth + 1);
          return arranged && horizontal && readable && noOverflow;
        })()`,
      );
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-admin-settings').scrollIntoView({ block: 'start' })`,
        true,
      );
      const outputPath = `${screenshotRoot}-connection-admin-connected${suffix}.png`;
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      const screenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        `RestGO administrative connection ${wide ? 'desktop' : 'narrow'}`,
      );
      await fs.writeFile(outputPath, screenshot.toPNG());
    }
  } finally {
    try {
      await resizeSmokeViewport(window, { width: originalWidth, height: originalHeight });
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-admin-settings')?.scrollIntoView({ block: 'start' })`,
        true,
      );
    } finally {
      window.setMinimumSize(minimumWidth, minimumHeight);
    }
  }
}

async function captureThemeAndViewportVariants(
  window: BrowserWindow,
  screenshotRoot: string,
): Promise<void> {
  await window.webContents.executeJavaScript(
    `document.documentElement.dataset.theme = 'light'`,
    true,
  );
  await ready(
    window,
    `document.documentElement.dataset.theme === 'light' && getComputedStyle(document.querySelector('.wr-api-client-dialog')).backgroundColor === 'rgb(249, 250, 252)'`,
  );
  await verifyDialogViewport(window);
  await capture(window, `${screenshotRoot}-custom-light.png`);
  await window.webContents.executeJavaScript(
    `document.documentElement.dataset.theme = 'dark'`,
    true,
  );
  await ready(window, `document.documentElement.dataset.theme === 'dark'`);
  const [originalWidth, originalHeight] = window.getContentSize();
  const [minimumWidth, minimumHeight] = window.getMinimumSize();
  if (
    originalWidth === undefined ||
    originalHeight === undefined ||
    minimumWidth === undefined ||
    minimumHeight === undefined
  ) {
    throw new Error('API Client viewport smoke could not read the original window dimensions.');
  }
  try {
    // macOS treats 0x0 as unspecified and keeps Cocoa's previous minimum.
    window.setMinimumSize(1, 1);
    for (const [width, height, suffix] of [
      [1080, 760, 'compact'],
      [740, 700, 'narrow'],
    ] as const) {
      await resizeSmokeViewport(window, { width, height });
      await verifyDialogViewport(window, width <= 760);
      await capture(window, `${screenshotRoot}-custom-${suffix}.png`);
    }
  } finally {
    try {
      await resizeSmokeViewport(window, { width: originalWidth, height: originalHeight });
    } finally {
      window.setMinimumSize(minimumWidth, minimumHeight);
    }
  }
}

async function capturePublishedApiLayout(
  window: BrowserWindow,
  screenshotRoot: string,
): Promise<void> {
  const [originalWidth, originalHeight] = window.getContentSize();
  const [minimumWidth, minimumHeight] = window.getMinimumSize();
  if (
    originalWidth === undefined ||
    originalHeight === undefined ||
    minimumWidth === undefined ||
    minimumHeight === undefined
  ) {
    throw new Error('RestGO published APIs smoke could not read window dimensions.');
  }
  try {
    window.setMinimumSize(1, 1);
    for (const [width, height, suffix] of [
      [1440, 900, ''],
      [900, 800, '-narrow'],
    ] as const) {
      await resizeSmokeViewport(window, { width, height });
      await ready(
        window,
        `(() => {
          const body = document.querySelector('.wr-restgo-workspace-body');
          const header = body?.querySelector('.wr-restgo-published:not([hidden]) .wr-restgo-panel-header');
          const scroll = body?.querySelector('.wr-restgo-published:not([hidden]) .wr-restgo-panel-scroll');
          const list = document.querySelector('.wr-restgo-published:not([hidden]) .wr-restgo-api-cards');
          if (!(body instanceof HTMLElement) || !(list instanceof HTMLElement) ||
            !(header instanceof HTMLElement) || !(scroll instanceof HTMLElement) ||
            !header.querySelector('[aria-label="Search published APIs"]') ||
            !header.querySelector('[aria-label="Filter published APIs by database"]')) return false;
          const headerBounds = header.getBoundingClientRect();
          const scrollBounds = scroll.getBoundingClientRect();
          if (scrollBounds.top < headerBounds.bottom - 1 ||
            scrollBounds.bottom > body.getBoundingClientRect().bottom + 1 ||
            scroll.scrollWidth > scroll.clientWidth + 1) return false;
          const cards = [...list.querySelectorAll('.wr-restgo-api-card')];
          if (cards.length !== 3 || document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') !== 'false') return false;
          const names = ['anotacoes', 'clientes', 'pedidos'];
          const listBounds = list.getBoundingClientRect();
          const arranged = cards.every((card, index) => {
            if (!(card instanceof HTMLElement)) return false;
            const rect = card.getBoundingClientRect();
            const previous = cards[index - 1]?.getBoundingClientRect();
            const title = card.querySelector('.wr-restgo-api-title h2');
            const methods = card.querySelector('.wr-restgo-api-methods');
            const buttons = [...card.querySelectorAll('.wr-restgo-api-actions button')];
            if (buttons.length !== 2 || !(buttons[0] instanceof HTMLButtonElement)) return false;
            const action = card.querySelector('.wr-restgo-publish-action');
            const inactive = index === 1;
            if (!(action instanceof HTMLButtonElement) || action.matches(':disabled')) return false;
            if (!action.classList.contains(inactive ? 'is-publish' : 'is-unpublish')) return false;
            if (action.textContent.trim() !== (inactive ? 'Publish' : 'Unpublish')) return false;
            if (action.getAttribute('aria-label') !== (inactive ? 'Publish ' : 'Unpublish ') + names[index]) return false;
            if (card.querySelector('.wr-restgo-badge')?.textContent !== (inactive ? 'Unpublished' : 'Ready')) return false;
            const icon = action.querySelector('.wr-icon');
            if (!(icon instanceof SVGSVGElement) || icon.getAttribute('aria-hidden') !== 'true'
              || icon.getAttribute('data-lucide-icon') !== (inactive ? 'cloud-upload' : 'eye-off')) return false;
            const actionStyle = getComputedStyle(action);
            const editStyle = getComputedStyle(buttons[0]);
            if (actionStyle.color === editStyle.color || actionStyle.backgroundColor === editStyle.backgroundColor
              || action.getBoundingClientRect().height < 30) return false;
            return title?.textContent === names[index] && methods?.querySelector('.wr-restgo-api-method')
              && getComputedStyle(methods).borderTopWidth === '0px'
              && getComputedStyle(card).borderBottomWidth === '1px'
              && buttons.length === 2 && buttons.every(button => !button.matches(':disabled'))
              && card.querySelector('.wr-restgo-api-url')?.getAttribute('title')
              && Math.abs(rect.left - listBounds.left) <= 1 && Math.abs(rect.width - listBounds.width) <= 1
              && (!previous || rect.top >= previous.bottom - 1) && card.scrollWidth <= card.clientWidth + 1;
          });
          if (!arranged) return false;
          const firstAction = cards[0].querySelector('.wr-restgo-publish-action');
          const secondAction = cards[1].querySelector('.wr-restgo-publish-action');
          if (!(firstAction instanceof HTMLButtonElement) || !(secondAction instanceof HTMLButtonElement)) return false;
          const firstStyle = getComputedStyle(firstAction);
          const secondStyle = getComputedStyle(secondAction);
          if (firstStyle.color === secondStyle.color || firstStyle.backgroundColor === secondStyle.backgroundColor) return false;
          return listBounds.width > 0 && list.scrollWidth <= list.clientWidth + 1
            && body.scrollWidth <= body.clientWidth + 1;
        })()`,
      );
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-published:not([hidden]) .wr-restgo-api-cards').scrollIntoView({ block: 'start' })`,
        true,
      );
      const outputPath = `${screenshotRoot}-restgo-published${suffix}.png`;
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      const screenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        `RestGO published APIs ${suffix ? 'narrow' : 'desktop'}`,
      );
      await fs.writeFile(outputPath, screenshot.toPNG());
      await window.webContents.executeJavaScript(
        `(() => {
          const input = document.querySelector('[aria-label="Search published APIs"]');
          if (input instanceof HTMLInputElement) {
            input.scrollIntoView({ block: 'center' });
            input.focus();
          }
        })()`,
        true,
      );
      await ready(
        window,
        `(() => {
          const input = document.querySelector('[aria-label="Search published APIs"]');
          const field = input?.closest('.wr-restgo-search');
          const icon = field?.querySelector('.wr-icon');
          if (!(input instanceof HTMLInputElement) || !(field instanceof HTMLElement) || !(icon instanceof SVGSVGElement)) return false;
          if (document.activeElement !== input || !field.matches(':focus-within')) return false;
          const outer = getComputedStyle(field);
          const inner = getComputedStyle(input);
          const bounds = field.getBoundingClientRect();
          const iconBounds = icon.getBoundingClientRect();
          const inputBounds = input.getBoundingClientRect();
          return outer.outlineStyle === 'solid' && outer.outlineWidth === '2px'
            && outer.outlineOffset === '-1px' && inner.outlineStyle === 'none' && inner.boxShadow === 'none'
            && iconBounds.left >= bounds.left && iconBounds.right <= inputBounds.left
            && inputBounds.right <= bounds.right && bounds.width > 0;
        })()`,
      );
      await setControl(window, '[aria-label="Search published APIs"]', 'clientes');
      await ready(
        window,
        `document.querySelectorAll('.wr-restgo-published:not([hidden]) .wr-restgo-api-card').length === 1 && document.querySelector('.wr-restgo-api-title h2')?.textContent === 'clientes' && document.activeElement === document.querySelector('[aria-label="Search published APIs"]')`,
      );
      const focusedPath = `${screenshotRoot}-restgo-published-search-focus${suffix}.png`;
      const focusedScreenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        `RestGO published search focus ${suffix ? 'narrow' : 'desktop'}`,
      );
      await fs.writeFile(focusedPath, focusedScreenshot.toPNG());
      await setControl(window, '[aria-label="Search published APIs"]', '');
      await ready(
        window,
        `document.querySelectorAll('.wr-restgo-published:not([hidden]) .wr-restgo-api-card').length === 3`,
      );
      await window.webContents.executeJavaScript(
        `document.querySelector('[aria-label="Search published APIs"]')?.blur()`,
        true,
      );
      await ready(
        window,
        `(() => {
          const input = document.querySelector('[aria-label="Search published APIs"]');
          const field = input?.closest('.wr-restgo-search');
          return input instanceof HTMLInputElement && field instanceof HTMLElement
            && document.activeElement !== input && !field.matches(':focus-within')
            && getComputedStyle(field).outlineStyle === 'none';
        })()`,
      );
    }
  } finally {
    try {
      await resizeSmokeViewport(window, { width: originalWidth, height: originalHeight });
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-published:not([hidden])')?.scrollIntoView({ block: 'start' })`,
        true,
      );
    } finally {
      window.setMinimumSize(minimumWidth, minimumHeight);
    }
  }
}

async function exerciseRestGoEndpointEditor(
  window: BrowserWindow,
  screenshotRoot: string,
): Promise<void> {
  const sqlInput = '.wr-restgo-sql-input textarea.inputarea';
  const sqlSource = `document.querySelector('.wr-restgo-sql-input .view-line')?.textContent
    .replaceAll(String.fromCharCode(160), ' ').trimEnd()`;
  const editSql = async (script: string): Promise<void> => {
    window.webContents.focus();
    await ready(
      window,
      `(() => {
          const input = document.querySelector(${JSON.stringify(sqlInput)});
          if (!(input instanceof HTMLTextAreaElement) || input.readOnly || input.matches(':disabled')) return false;
          input.focus();
          return document.hasFocus() && input === document.activeElement;
        })()`,
    );
    const modifiers: NonNullable<Electron.KeyboardInputEvent['modifiers']> = [
      process.platform === 'darwin' ? 'meta' : 'control',
    ];
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers });
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers });
    await ready(window, "document.querySelector('.wr-restgo-sql-input .selected-text') !== null");
    await window.webContents.insertText(script);
    await ready(window, `${sqlSource} === ${JSON.stringify(script)}`);
  };
  await ready(
    window,
    `document.querySelector('.wr-restgo-method-tabs [aria-selected="true"]')?.textContent.trim() === 'Overview'`,
  );
  await clickText(window, 'Publication', '.wr-restgo-method-tabs');
  await ready(
    window,
    `document.querySelector('.wr-restgo-publication-list')?.getClientRects().length > 0`,
  );
  await clickText(window, 'Edit access', '.wr-restgo-publication-editor');
  await ready(
    window,
    `(() => {
    const form = document.querySelector('.wr-restgo-publication-form');
    const fields = form?.querySelectorAll('select');
    return fields?.[0]?.value === '1' && fields?.[1]?.value === 'jwt';
  })()`,
  );
  await clickText(window, 'Cancel edit', '.wr-restgo-publication-editor');
  await ready(window, `document.querySelector('.wr-restgo-publication-form') === null`);
  const [originalWidth, originalHeight] = window.getContentSize();
  const [minimumWidth, minimumHeight] = window.getMinimumSize();
  if (
    originalWidth === undefined ||
    originalHeight === undefined ||
    minimumWidth === undefined ||
    minimumHeight === undefined
  ) {
    throw new Error('RestGO endpoint editor smoke could not read window dimensions.');
  }
  try {
    window.setMinimumSize(1, 1);
    for (const [width, height, suffix] of [
      [1440, 900, ''],
      [900, 684, '-narrow'],
    ] as const) {
      const viewport = await resizeSmokeViewport(window, { width, height });
      const fullDesktopViewport = suffix === '' && viewport.height === height;
      await clickText(window, 'Overview', '.wr-restgo-method-tabs');
      await ready(
        window,
        `(() => {
        const editor = document.querySelector('.wr-restgo-endpoint-editor');
        if (!(editor instanceof HTMLElement) ||
          editor.querySelector('.wr-restgo-method-panel:not([hidden]) textarea')) return false;
        const sections = [...editor.querySelectorAll('.wr-restgo-editor-section')];
        const tabs = editor.querySelector('.wr-restgo-method-tabs');
        const overview = tabs?.querySelector('[aria-selected="true"]');
        const panel = editor.querySelector('[role="tabpanel"]');
        const scroll = editor.querySelector('.wr-restgo-endpoint-form .wr-restgo-panel-scroll');
        const footer = editor.querySelector('.wr-restgo-panel-footer');
        if (!overview || !panel || !scroll || !footer) return false;
        const panelBounds = panel.getBoundingClientRect();
        const footerBounds = footer.getBoundingClientRect();
        return sections.length === 3 && tabs instanceof HTMLElement
          && overview.textContent.trim() === 'Overview'
          && panel.getAttribute('aria-labelledby') === overview.id
          && scroll.getBoundingClientRect().bottom <= footerBounds.top + 1
          && Math.abs(footerBounds.bottom - panelBounds.bottom) <= 1
          && editor.scrollWidth <= editor.clientWidth + 1
          && scroll.scrollWidth <= scroll.clientWidth + 1
          && sections.every(section => section.scrollWidth <= section.clientWidth + 1)
          && document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false'
          && document.querySelector('.wr-restgo-progress') === null;
      })()`,
      );
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-endpoint-editor').scrollIntoView({ block: 'start' })`,
        true,
      );
      const overview = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        'RestGO endpoint overview',
      );
      await fs.mkdir(path.dirname(screenshotRoot), { recursive: true });
      await fs.writeFile(`${screenshotRoot}-endpoint-overview${suffix}.png`, overview.toPNG());
      window.webContents.focus();
      await ready(
        window,
        `(() => {
          const overview = document.querySelector('.wr-restgo-method-tabs [aria-selected="true"]');
          if (!(overview instanceof HTMLButtonElement) || overview.textContent.trim() !== 'Overview') return false;
          overview.focus({ preventScroll: true });
          return document.hasFocus() && document.activeElement === overview;
        })()`,
      );
      window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Right' });
      window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Right' });
      await ready(
        window,
        `(() => {
          const tab = document.querySelector('.wr-restgo-method-tabs [aria-selected="true"]');
          const focused = document.activeElement;
          const passed = tab?.textContent.trim() === 'GET' && focused === tab;
          return passed || { selected: tab?.textContent.trim(), focused: focused?.id };
        })()`,
      );
      await ready(
        window,
        `(() => {
          const content = document.querySelector('.wr-restgo-endpoint-editor')?.closest('.wr-restgo-endpoint-content');
          const handler = content?.querySelector('.wr-restgo-method-heading');
          const execution = content?.querySelector('.wr-restgo-method-fields > label');
          const sql = content?.querySelector('.wr-restgo-sql-editor');
          const scroll = sql?.closest('.wr-restgo-panel-scroll');
          const footer = content?.querySelector('.wr-restgo-endpoint-form .wr-restgo-panel-footer');
          const editor = sql?.querySelector('.monaco-editor');
          const input = editor?.querySelector('textarea.inputarea');
          if (!execution || !sql || !scroll || !footer || !editor || !(input instanceof HTMLTextAreaElement) ||
            input.matches(':disabled') || input.readOnly ||
            !handler?.textContent.includes('Deactivate GET')) {
            return { execution: !!execution, sql: !!sql, scroll: !!scroll, footer: !!footer,
              input: !!input, disabled: input?.matches(':disabled'), readOnly: input?.readOnly,
              handler: handler?.textContent.trim() };
          }
          const executionRect = execution.getBoundingClientRect();
          const sqlRect = sql.getBoundingClientRect();
          const scrollBounds = scroll.getBoundingClientRect();
          const style = getComputedStyle(scroll);
          const availableWidth = scroll.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          const scrollRange = scroll.scrollHeight - scroll.clientHeight;
          const remainingScroll = scrollRange - scroll.scrollTop;
          const viewportBottom = scrollBounds.top + scroll.clientTop + scroll.clientHeight;
          const contentBottom = viewportBottom + remainingScroll - parseFloat(style.paddingBottom);
          const footerTop = footer.getBoundingClientRect().top;
          const editorHeight = editor.getBoundingClientRect().height;
          const layout = sqlRect.top >= executionRect.bottom &&
            Math.abs(sqlRect.width - availableWidth) <= 2 &&
            Math.abs(sqlRect.bottom - contentBottom) <= 2 &&
            (!${fullDesktopViewport} || scrollRange <= 2) &&
            scrollBounds.bottom <= footerTop + 1 &&
            scroll.scrollWidth <= scroll.clientWidth + 1 &&
            editorHeight >= 111;
          const language = editor.closest('[data-mode-id]')?.getAttribute('data-mode-id');
          const tokens = [...editor.querySelectorAll('.view-line span[class^="mtk"]')];
          const keyword = tokens.find(token => token.textContent.trim() === 'SELECT');
          const keywordColor = document.documentElement.dataset.theme === 'light'
            ? 'rgb(175, 0, 219)' : 'rgb(197, 134, 192)';
          const color = keyword && getComputedStyle(keyword).color;
          return (sqlRect.width > 0 && layout && language === 'pgsql' && color === keywordColor) ||
            { executionBottom: executionRect.bottom, sqlTop: sqlRect.top,
              sqlBottom: sqlRect.bottom, contentBottom, sqlWidth: sqlRect.width, availableWidth,
              scrollRange, remainingScroll, scrollBottom: scrollBounds.bottom, footerTop,
              scrollWidth: scroll.scrollWidth, clientWidth: scroll.clientWidth,
              editorHeight, layout, language, color, keywordColor, tokens: tokens.map(token => ({
                text: token.textContent, className: token.className, color: getComputedStyle(token).color,
              })) };
        })()`,
      );
      await editSql("SELECT COUNT(*) FROM customers WHERE id = :discarded_sql AND name = 'sample'");
      await ready(
        window,
        `(() => {
          const input = document.querySelector(${JSON.stringify(sqlInput)});
          const editor = input?.closest('.wr-restgo-sql-editor');
          if (!editor || document.activeElement !== input) return false;
          const tokens = [...editor.querySelectorAll('.view-line span[class^="mtk"]')];
          const count = tokens.find(token => token.textContent.includes('COUNT'));
          const literal = tokens.find(token => token.textContent.includes("'sample'"));
          const table = tokens.find(token => token.textContent.trim() === 'customers');
          const operator = tokens.find(token => token.textContent.trim() === 'AND');
          const light = document.documentElement.dataset.theme === 'light';
          const functionColor = light ? 'rgb(120, 86, 0)' : 'rgb(230, 205, 140)';
          const identifierColor = light ? 'rgb(40, 99, 69)' : 'rgb(166, 213, 181)';
          const operatorColor = light ? 'rgb(175, 0, 219)' : 'rgb(197, 134, 192)';
          const stringColor = light ? 'rgb(163, 21, 21)' : 'rgb(206, 145, 120)';
          const editorOutline = getComputedStyle(editor).outlineWidth;
          const inputStyle = getComputedStyle(input);
          const canSave = document.querySelector('.wr-restgo-endpoint-form button[type="submit"]')?.matches(':enabled');
          const passed = editorOutline === '1px'
            && !!count && getComputedStyle(count).color === functionColor
            && getComputedStyle(count).fontWeight === '300'
            && !!literal && getComputedStyle(literal).color === stringColor
            && !!table && getComputedStyle(table).color === identifierColor
            && !!operator && getComputedStyle(operator).color === operatorColor
            && inputStyle.outlineStyle === 'none'
            && inputStyle.boxShadow === 'none'
            && canSave
            && document.querySelector('.wr-restgo-sql-dialog') === null;
          return passed || { editorOutline, canSave, inputOutline: inputStyle.outlineStyle,
            inputShadow: inputStyle.boxShadow, tokens: tokens.map(token => ({
              text: token.textContent, color: getComputedStyle(token).color, weight: getComputedStyle(token).fontWeight,
            })) };
        })()`,
      );
      const editor = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        'RestGO SQL editor',
      );
      await fs.writeFile(`${screenshotRoot}-sql-editor${suffix}.png`, editor.toPNG());
      await clickText(window, 'Discard changes', '.wr-restgo-endpoint-form');
      await ready(
        window,
        `(() => {
          const restored = ${sqlSource};
          const tokens = [...document.querySelectorAll('.wr-restgo-sql-input .view-line span[class^="mtk"]')];
          const keyword = tokens.find(token => token.textContent.trim() === 'SELECT');
          const color = keyword && getComputedStyle(keyword).color;
          const keywordColor = document.documentElement.dataset.theme === 'light'
            ? 'rgb(175, 0, 219)' : 'rgb(197, 134, 192)';
          const saveDisabled = document.querySelector('.wr-restgo-endpoint-form button[type="submit"]')?.matches(':disabled');
          return (restored === 'SELECT :rgouserid, :active' && color === keywordColor && saveDisabled === true) ||
            { restored, color, keywordColor, saveDisabled, tokens: tokens.map(token => token.textContent) };
        })()`,
      );
    }
  } finally {
    try {
      await resizeSmokeViewport(window, { width: originalWidth, height: originalHeight });
    } finally {
      window.setMinimumSize(minimumWidth, minimumHeight);
    }
  }
  const getScript = 'SELECT :rgouserid, :pesquisa';
  const putScript = 'SELECT :rgouserid, :caption, :priority';
  await editSql(getScript);
  await clickText(window, 'PUT', '.wr-restgo-method-tabs');
  await editSql(putScript);
  for (const [method, script] of [
    ['GET', getScript],
    ['PUT', putScript],
  ] as const) {
    await clickText(window, method, '.wr-restgo-method-tabs');
    await ready(
      window,
      `${sqlSource} === ${JSON.stringify(script)}
        && document.querySelector('.wr-restgo-endpoint-form button[type="submit"]')?.matches(':enabled') === true`,
    );
  }
}

/** Exercises actual Chromium controls, HTTP tests, and Project Model persistence. */
export async function runApiClientDesignerSmoke(
  window: BrowserWindow,
  { projectPath, log, screenshotPath }: ApiClientDesignerSmokeOptions,
): Promise<void> {
  const calls: Array<{ method: string; path: string; authorization: string | undefined }> = [];
  const synchronizationEndpoints: RestGoAdminEndpoint[] = ['GET', 'PUT'].map((method, index) => ({
    id: 11 + index,
    ativo: true,
    slug: 'anotacoes',
    versao: 1,
    metodo: method as 'GET' | 'PUT',
    script: method === 'GET' ? 'SELECT :rgouserid, :active' : 'SELECT :rgouserid, :caption',
    tipo: 'normal',
    idoperacao: null,
  }));
  let publishedLayoutFixture = false;
  let catalogNeedsTokenVerification = false;
  let publishedLayoutCustomerActive = true;
  const publishedLayoutEndpoints: RestGoAdminEndpoint[] = [
    {
      id: 13,
      ativo: true,
      slug: 'clientes',
      versao: 1,
      metodo: 'GET',
      script: 'SELECT 1',
      tipo: 'normal',
      idoperacao: null,
    },
    {
      id: 14,
      ativo: true,
      slug: 'pedidos',
      versao: 1,
      metodo: 'GET',
      script: 'SELECT 1',
      tipo: 'normal',
      idoperacao: null,
    },
  ];
  const developmentUser = {
    id: 'development-user',
    email: 'development@example.test',
    fullName: 'Development',
    avatarUrl: null,
    active: true,
    emailConfirmed: true,
  };
  let developmentRotation = 0;
  let developmentSignedIn = false;
  let developmentExpired = false;
  const developmentSession = () => ({
    token: `development-smoke-jwt-${String(developmentRotation)}`,
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    refreshToken: `development-smoke-refresh-${String(developmentRotation)}`,
    refreshExpiresAt: new Date(Date.now() + 86400_000).toISOString(),
    user: developmentUser,
  });
  const server = createServer(async (request, response) => {
    if (request.url === '/backend/v2/demo/no-cors') {
      calls.push({
        method: request.method ?? '',
        path: request.url,
        authorization: request.headers.authorization,
      });
      response.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
      return;
    }
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS, REPORT',
    );
    response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    if (request.method === 'OPTIONS' && request.headers['access-control-request-method']) {
      response.writeHead(204).end();
      return;
    }
    calls.push({
      method: request.method ?? '',
      path: request.url ?? '',
      authorization: request.headers.authorization,
    });
    response.setHeader('Content-Type', 'application/json');
    const route = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (
      route === '/backend/graphql-admin/databases' ||
      route === '/backend/graphql-admin/databases/1/schema'
    ) {
      if (
        request.method !== 'GET' ||
        request.headers.authorization !== 'rgo.synchronization-smoke'
      ) {
        response
          .writeHead(403)
          .end(JSON.stringify({ error: 'Administrative fixture token required' }));
        return;
      }
      response.end(
        JSON.stringify(
          route.endsWith('/schema')
            ? graphQLSmokeSchema()
            : [
                {
                  id: 1,
                  name: 'Demo',
                  slug: 'demo',
                  endpoint: '/backend/gql/demo',
                  active: true,
                  state: 'active',
                  desiredActive: true,
                  desiredRevision: '1',
                  appliedRevision: '1',
                  settings: { defaultPageSize: 10, maxPageSize: 30, maxMutationRows: 1 },
                },
              ],
        ),
      );
      return;
    }
    if (
      [
        '/backend/endpoints',
        '/backend/bancos',
        '/backend/endpoints-bancos',
        '/backend/api-operations',
      ].includes(route) ||
      route.startsWith('/backend/endpoints/') ||
      route.startsWith('/backend/endpoints-bancos/')
    ) {
      if (request.headers.authorization !== 'rgo.synchronization-smoke') {
        response
          .writeHead(403)
          .end(JSON.stringify({ error: 'Administrative fixture token required' }));
        return;
      }
      if (catalogNeedsTokenVerification && request.method === 'GET') {
        if (route !== '/backend/endpoints') {
          response.writeHead(401).end(JSON.stringify({ error: 'authentication required' }));
          return;
        }
        // Keep the first verification in flight while any concurrent catalog requests arrive.
        await new Promise((resolve) => setTimeout(resolve, 100));
        catalogNeedsTokenVerification = false;
      }
      if (publishedLayoutFixture && request.method === 'POST') {
        if (route === '/backend/endpoints/13/activate') {
          response.end('{}');
          return;
        }
        if (
          route === '/backend/endpoints-bancos/21/activate' ||
          route === '/backend/endpoints-bancos/21/deactivate'
        ) {
          publishedLayoutCustomerActive = route.endsWith('/activate');
          response.end('{}');
          return;
        }
      }
      if (route.startsWith('/backend/endpoints/')) {
        const index = synchronizationEndpoints.findIndex(
          (endpoint) => endpoint.id === Number(route.split('/').at(-1)),
        );
        if (index < 0) {
          response.writeHead(404).end('{}');
          return;
        }
        if (request.method === 'PUT') {
          const input = await readBody(request);
          if (!input || typeof input !== 'object') {
            response.writeHead(400).end('{}');
            return;
          }
          synchronizationEndpoints[index] = { ...synchronizationEndpoints[index]!, ...input };
        }
        response.end(JSON.stringify(synchronizationEndpoints[index]));
        return;
      }
      response.end(
        JSON.stringify(
          route === '/backend/endpoints'
            ? publishedLayoutFixture
              ? [...synchronizationEndpoints, ...publishedLayoutEndpoints]
              : synchronizationEndpoints
            : route === '/backend/bancos'
              ? [
                  {
                    id: 1,
                    ativo: true,
                    slug: 'demo',
                    host: 'localhost',
                    port: 5432,
                    database: 'demo',
                    descri: '',
                    sslMode: 'require',
                  },
                ]
              : route === '/backend/endpoints-bancos'
                ? [
                    {
                      id: 20,
                      ativo: true,
                      idbanco: 1,
                      idendpoint: 11,
                      bancoSlug: 'demo',
                      endpointSlug: 'anotacoes',
                      versao: 1,
                      requiresAuthentication: true,
                      isPublic: false,
                    },
                    ...(publishedLayoutFixture
                      ? [
                          {
                            id: 21,
                            ativo: publishedLayoutCustomerActive,
                            idbanco: 1,
                            idendpoint: 13,
                            bancoSlug: 'demo',
                            endpointSlug: 'clientes',
                            versao: 1,
                            requiresAuthentication: false,
                            isPublic: true,
                          },
                          {
                            id: 22,
                            ativo: true,
                            idbanco: 1,
                            idendpoint: 14,
                            bancoSlug: 'demo',
                            endpointSlug: 'pedidos',
                            versao: 1,
                            requiresAuthentication: false,
                            isPublic: false,
                          },
                        ]
                      : []),
                  ]
                : [],
        ),
      );
      return;
    }
    if (request.url === '/backend/auth/token') {
      const body = await readBody(request);
      if (
        !body ||
        typeof body !== 'object' ||
        Reflect.get(body, 'email') !== developmentUser.email ||
        Reflect.get(body, 'password') !== 'development-smoke-password' ||
        request.headers.authorization
      ) {
        response.writeHead(401).end(JSON.stringify({ error: 'Invalid development credentials' }));
        return;
      }
      developmentSignedIn = true;
      response.end(JSON.stringify(developmentSession()));
      return;
    }
    if (request.url === '/backend/auth/refresh') {
      const body = await readBody(request);
      if (
        !developmentSignedIn ||
        !body ||
        typeof body !== 'object' ||
        Reflect.get(body, 'refreshToken') !== developmentSession().refreshToken ||
        request.headers.authorization
      ) {
        response.writeHead(401).end(JSON.stringify({ error: 'Invalid development refresh' }));
        return;
      }
      developmentRotation++;
      developmentExpired = false;
      response.end(JSON.stringify(developmentSession()));
      return;
    }
    if (request.url === '/backend/auth/session' || request.url === '/backend/auth/logout') {
      if (
        !developmentSignedIn ||
        developmentExpired ||
        request.headers.authorization !== `Bearer ${developmentSession().token}`
      ) {
        response.writeHead(401).end(JSON.stringify({ error: 'Expired development session' }));
        return;
      }
      if (request.url.endsWith('/logout')) developmentSignedIn = false;
      response.end(JSON.stringify({ success: true, user: developmentUser }));
      return;
    }
    response.end(
      JSON.stringify(
        route === '/backend/v2/demo/authorization'
          ? {
              authorized:
                request.headers.authorization ===
                `Basic ${Buffer.from('smoke-user:smoke-password').toString('base64')}`,
            }
          : { data: [{ id: 42, name: 'Cliente de teste' }] },
      ),
    );
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string')
    throw new Error('API Client fixture has no port.');
  const baseUrl = `http://127.0.0.1:${String(address.port)}/backend`;
  const screenshotRoot =
    screenshotPath === undefined
      ? path.resolve('node_modules', '.cache', 'webrad-api-client')
      : path.join(
          path.dirname(screenshotPath),
          `${path.basename(screenshotPath, path.extname(screenshotPath))}-api-client`,
        );
  try {
    await click(window, 'button[aria-label="Design"]');
    await setControl(window, 'input[aria-label="Search components"]', 'API Client');
    await ready(
      window,
      `(() => {
      const item = Array.from(document.querySelectorAll('.wr-palette-item')).find((button) => button.textContent.trim() === 'API Client');
      if (!(item instanceof HTMLElement)) return false;
      item.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      return true;
    })()`,
    );
    await ready(
      window,
      `(() => {
      const item = document.querySelector('.wr-nonvisual-item[aria-label$=", API Client"]');
      if (!(item instanceof HTMLElement)) return false;
      const componentIcon = item.querySelector('.wr-nonvisual-item-icon svg');
      const paletteIcon = Array.from(document.querySelectorAll('.wr-palette-item')).find((button) => button.textContent.trim() === 'API Client')?.querySelector('svg');
      if (!componentIcon || !paletteIcon || componentIcon.getAttribute('data-lucide-icon') !== paletteIcon.getAttribute('data-lucide-icon')) throw new Error('Nonvisual component icon does not match the palette');
      item.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      return true;
    })()`,
    );
    await ready(window, `document.querySelector('.wr-api-client-dialog') !== null`);
    await setControl(window, '[aria-label="Base URL"]', baseUrl);
    await setControl(window, '[aria-label="Operation name"]', 'LoadCustomers');
    await setControl(window, '[aria-label="Path"]', '/v2/demo/customers');
    const methods: unknown = await window.webContents.executeJavaScript(
      `Array.from(document.querySelector('[aria-label="Method"]').options).map((option) => option.value)`,
      true,
    );
    if (
      !Array.isArray(methods) ||
      ![
        'GET',
        'POST',
        'PUT',
        'PATCH',
        'DELETE',
        'HEAD',
        'OPTIONS',
        'TRACE',
        'CONNECT',
        '__custom__',
      ].every((method) => methods.includes(method))
    ) {
      throw new Error(`API Client method selector is incomplete: ${JSON.stringify(methods)}`);
    }
    await setControl(window, '[aria-label="Method"]', '__custom__');
    await setControl(window, '[aria-label="Custom method"]', 'REPORT');
    await ready(
      window,
      `document.querySelector('[aria-label="Custom method"]').value === 'REPORT'`,
    );
    await setControl(window, '[aria-label="Method"]', 'TRACE');
    await ready(
      window,
      `document.querySelector('.wr-api-client-dialog button[aria-label="Send test request"]')?.disabled === true && [...document.querySelectorAll('.wr-api-client-dialog [role="note"]')].some(note => note.textContent?.includes('Browsers prohibit TRACE'))`,
    );
    if (calls.length !== 0)
      throw new Error('API Client sent an HTTP request for a prohibited method.');
    await setControl(window, '[aria-label="Method"]', 'GET');
    for (const tab of ['Query parameters', 'Authorization', 'Headers', 'Body', 'Options']) {
      await clickText(window, tab);
      await ready(
        window,
        `Array.from(document.querySelectorAll('.wr-api-client-dialog [role="tab"]')).some((tab) => tab.textContent.trim() === ${JSON.stringify(tab)} && tab.getAttribute('aria-selected') === 'true')`,
      );
    }
    await clickText(window, 'Query parameters');
    await verifyDialogViewport(window);
    await capture(window, `${screenshotRoot}-custom.png`);
    await captureThemeAndViewportVariants(window, screenshotRoot);
    await clickText(window, 'Send test request');
    await ready(
      window,
      `document.querySelector('.wr-api-response-status')?.textContent.includes('200') === true`,
    );
    if (calls[0]?.authorization !== undefined || calls[0]?.path !== '/backend/v2/demo/customers') {
      throw new Error(`API Client generic request mismatch: ${JSON.stringify(calls)}`);
    }
    await ready(window, `document.querySelector('[aria-label="Save data"]') !== null`);
    await verifyDialogViewport(window);
    await window.webContents.executeJavaScript(
      `document.querySelector('.wr-api-schema-editor').scrollIntoView({ block: 'center' })`,
      true,
    );
    await capture(window, `${screenshotRoot}-response.png`);
    await setControl(window, '[aria-label="Path"]', '/v2/demo/no-cors');
    await clickText(window, 'Send test request');
    await ready(
      window,
      `(() => {
        const message = document.querySelector('.wr-api-test-result [role="alert"]')?.textContent ?? '';
        return message.includes('Original error:') && message.includes('Request origin:') &&
          message.includes('Target origin:') && message.includes('Credentials mode:') &&
          message.includes('CORS') && message.includes('server may have received');
      })()`,
    );
    if (!calls.some((call) => call.path === '/backend/v2/demo/no-cors'))
      throw new Error('API Client CORS diagnostic fixture was not reached.');
    log(
      'renderer API Client network diagnostics passed: browser-blocked response, origins and guidance',
    );
    await window.webContents.executeJavaScript(
      `document.querySelector('.wr-api-request-editor').scrollTop = 0`,
      true,
    );
    await clickText(window, 'Authorization');
    await setControl(window, '[aria-label="Authorization scope"]', 'client');
    await setControl(window, '[aria-label="Authorization type"]', 'basic');
    await setControl(window, '[aria-label="Basic Auth username"]', 'smoke-user');
    await setControl(window, '[aria-label="Basic Auth password"]', 'smoke-password');
    await setControl(window, '[aria-label="Authorization scope"]', 'request');
    await ready(
      window,
      `document.querySelector('[aria-label="Authorization type"]').value === 'inherit'`,
    );
    await setControl(window, '[aria-label="Path"]', '/v2/demo/authorization');
    await clickText(window, 'Send test request');
    await ready(
      window,
      `document.querySelector('[aria-label="Save authorized"]') !== null && document.querySelector('[aria-label="Save data"]') === null`,
    );
    if (
      calls.at(-1)?.authorization !==
      `Basic ${Buffer.from('smoke-user:smoke-password').toString('base64')}`
    )
      throw new Error('API Client did not send inherited Basic authorization.');
    await capture(window, `${screenshotRoot}-authorization.png`);
    await clickText(window, 'Save API Client');
    await ready(window, `document.querySelector('.wr-api-client-dialog') === null`);
    const openClient = async (): Promise<void> => {
      await click(window, '#wr-sidebar-tab-nonvisual');
      await ready(
        window,
        `(() => {
        const item = document.querySelector('.wr-nonvisual-item[aria-label$=", API Client"]');
        if (!(item instanceof HTMLElement)) return false;
        item.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        return true;
      })()`,
      );
      await ready(window, `document.querySelector('.wr-api-client-dialog') !== null`);
    };
    await openClient();
    await clickText(window, 'Authorization');
    await setControl(window, '[aria-label="Authorization scope"]', 'client');
    await ready(
      window,
      `document.querySelector('[aria-label="Authorization type"]').value === 'basic' && document.querySelector('[aria-label="Basic Auth username"]').value === 'smoke-user' && document.querySelector('[aria-label="Basic Auth password"]').value === 'smoke-password' && document.querySelector('[aria-label="Basic Auth password"]').type === 'password'`,
    );
    await setControl(window, '[aria-label="Authorization type"]', 'inherit');
    log(
      'renderer API Client authorization passed: client Basic Auth, inherited request, real HTTP header, save/reopen; masked password',
    );
    log(
      'renderer API Client response refresh passed: changing endpoint removes previous response fields after Send',
    );
    await clickText(window, 'Remove operation');
    await ready(
      window,
      `document.querySelector('.wr-api-no-operations') !== null && document.querySelector('.wr-api-remove-operation').disabled === true && document.querySelector('.wr-api-operation-list').children.length === 0`,
    );
    await capture(window, `${screenshotRoot}-empty.png`);
    await clickText(window, 'Save API Client');
    await ready(window, `document.querySelector('.wr-api-client-dialog') === null`);
    await window.webContents.send('webrad:menu-command', 'file.save');
    const emptyPagePath = path.join(path.dirname(projectPath), 'pages', 'index.wrpage');
    const emptyDeadline = Date.now() + 10_000;
    let emptyPersisted = false;
    while (Date.now() < emptyDeadline) {
      const page = JSON.parse(await fs.readFile(emptyPagePath, 'utf8')) as {
        components: Array<{
          type: string;
          props: { apiClientConfig?: { operations?: unknown[] } };
        }>;
      };
      emptyPersisted = page.components.some(
        (component) =>
          component.type === 'WebApiClient' &&
          component.props.apiClientConfig?.operations?.length === 0,
      );
      if (emptyPersisted) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!emptyPersisted)
      throw new Error('Deleting the final API endpoint did not persist an empty list.');
    await openClient();
    await ready(window, `document.querySelector('.wr-api-no-operations') !== null`);
    await click(window, 'button[aria-label="Add operation"]');
    await setControl(window, '[aria-label="Operation name"]', 'LoadCustomers');
    await setControl(window, '[aria-label="Path"]', '/v2/demo/customers');
    await ready(
      window,
      `document.querySelector('[aria-label="Base URL"]').value === ${JSON.stringify(baseUrl)}`,
    );
    await clickText(window, 'Send test request');
    await ready(
      window,
      `document.querySelector('.wr-api-response-status')?.textContent.includes('200') === true`,
    );
    await clickText(window, 'Save API Client');
    await ready(window, `document.querySelector('.wr-api-client-dialog') === null`);
    await click(window, 'button[aria-label="RestGo integration"]');
    await click(window, '.wr-restgo-sidebar button:first-child');
    await clickText(window, 'Application', '.wr-restgo-connection .wr-restgo-panel-tabs');
    const enableSelector =
      '.wr-restgo-runtime-settings .wr-restgo-settings-group input[type="checkbox"]';
    await ready(
      window,
      `(() => {
        const control = document.querySelector(${JSON.stringify(enableSelector)});
        return control instanceof HTMLInputElement && !control.matches(':disabled');
      })()`,
    );
    const enabled: unknown = await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify(enableSelector)})?.checked`,
      true,
    );
    if (enabled !== true) await click(window, enableSelector);
    await ready(
      window,
      `document.querySelector(${JSON.stringify(enableSelector)})?.checked === true`,
    );
    await setControl(window, '.wr-restgo-runtime-settings input[type="url"]', baseUrl);
    await click(window, '.wr-restgo-runtime-settings button[type="submit"]');
    // A disabled Apply button can mean pending work. Require the committed
    // Project Model projection and the completed workspace before using auth.
    await ready(
      window,
      `document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false'
        && document.querySelector('.wr-restgo-runtime-settings button[type="submit"]')?.matches(':disabled') === true
        && document.querySelector('.wr-restgo-runtime-settings')?.textContent.includes('Up to date') === true
        && document.querySelector('.wr-restgo-sidebar-instance .wr-restgo-dot')?.classList.contains('is-active') === true
        && document.querySelector('.wr-restgo-sidebar-instance small')?.textContent === ${JSON.stringify(baseUrl)}
        && document.querySelector('.wr-restgo-runtime-settings input[type="url"]')?.value === ${JSON.stringify(baseUrl)}
        && document.querySelector('.wr-restgo-workspace [role="alert"]') === null`,
    );
    await ready(
      window,
      `document.querySelector('.wr-restgo-development-login')?.getAttribute('aria-busy') === 'false'
        && document.querySelector('.wr-restgo-development-login fieldset')?.matches(':disabled') === false`,
    );
    log(
      'renderer RestGO development connection passed: enabled SDK, expected instance URL and settled configuration',
    );
    await clickText(window, 'Development login', '.wr-restgo-connection .wr-restgo-panel-tabs');
    await click(window, '.wr-restgo-development-form > summary');
    await ready(
      window,
      `document.querySelector('details.wr-restgo-development-form')?.open === true
        && document.querySelector('.wr-restgo-development-login input[type="email"]')?.getClientRects().length > 0
        && document.querySelector('.wr-restgo-development-login input[type="password"]')?.getClientRects().length > 0`,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector('.wr-restgo-development-login').scrollIntoView({ block: 'center' })`,
      true,
    );
    await capture(window, `${screenshotRoot}-development-login.png`);
    await setControl(
      window,
      '.wr-restgo-development-login input[type="email"]',
      developmentUser.email,
    );
    await setControl(
      window,
      '.wr-restgo-development-login input[type="password"]',
      'development-smoke-password',
    );
    await clickText(window, 'Sign in', '.wr-restgo-development-login');
    await ready(
      window,
      `document.querySelector('.wr-restgo-development-login [role="status"]')?.textContent.includes(${JSON.stringify(developmentUser.email)}) === true`,
    );
    await capture(window, `${screenshotRoot}-development-signed-in.png`);
    developmentExpired = true;
    await click(window, 'button[aria-label="Project Explorer"]');
    await openClient();
    await setControl(window, '[aria-label="Connection"]', 'restgo-session');
    await ready(
      window,
      `document.querySelector('[aria-label="Base URL"]').readOnly === true && document.querySelector('[aria-label="Base URL"]').value === ${JSON.stringify(baseUrl)}`,
    );
    await clickText(window, 'Send test request');
    await ready(
      window,
      `document.querySelector('.wr-api-response-status')?.textContent.includes('200') === true`,
    );
    if (
      calls.at(-1)?.authorization !== 'Bearer development-smoke-jwt-1' ||
      developmentRotation !== 1
    ) {
      throw new Error('API Client did not renew and use the saved development login.');
    }
    await clickText(window, 'Test authentication');
    await setControl(window, '[aria-label="Test JWT"]', 'designer-smoke-jwt');
    await clickText(window, 'Test authentication');
    await capture(window, `${screenshotRoot}-restgo.png`);
    await clickText(window, 'Send test request');
    await ready(
      window,
      `document.querySelector('.wr-api-response-status')?.textContent.includes('200') === true`,
    );
    if (
      calls.at(-1)?.authorization !== 'Bearer designer-smoke-jwt' ||
      calls.at(-1)?.path !== '/backend/v2/demo/customers'
    ) {
      throw new Error(`API Client RestGO test request mismatch: ${JSON.stringify(calls)}`);
    }
    await clickText(window, 'Save API Client');
    await ready(window, `document.querySelector('.wr-api-client-dialog') === null`);
    await window.webContents.send('webrad:menu-command', 'file.save');
    const pagePath = path.join(path.dirname(projectPath), 'pages', 'index.wrpage');
    const deadline = Date.now() + 10_000;
    let persisted = false;
    while (Date.now() < deadline) {
      const source = await fs.readFile(pagePath, 'utf8');
      const page = JSON.parse(source) as {
        components: Array<{
          type: string;
          props: {
            apiClientConfig?: { connection?: string; operations?: Array<{ name: string }> };
          };
        }>;
      };
      persisted = page.components.some(
        (component) =>
          component.type === 'WebApiClient' &&
          component.props.apiClientConfig?.connection === 'restgo-session' &&
          component.props.apiClientConfig.operations?.[0]?.name === 'LoadCustomers',
      );
      if (persisted) {
        if (
          source.includes('designer-smoke-jwt') ||
          source.includes('Cliente de teste') ||
          source.includes('development-smoke') ||
          source.includes(developmentUser.email)
        ) {
          throw new Error('API Client persisted test credentials or sampled response data.');
        }
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!persisted) throw new Error('API Client RestGO binding did not persist.');
    const projectSource = await fs.readFile(projectPath, 'utf8');
    if (
      projectSource.includes('development-smoke') ||
      projectSource.includes(developmentUser.email)
    ) {
      throw new Error('The project persisted development authentication credentials.');
    }
    await click(window, 'button[aria-label="RestGo integration"]');
    await click(window, '.wr-restgo-sidebar button:first-child');
    await clickText(window, 'Administration', '.wr-restgo-connection .wr-restgo-panel-tabs');
    await ready(
      window,
      `(() => { const checkbox = document.querySelector('.wr-restgo-admin-settings input[type="checkbox"]'); const note = checkbox?.parentElement?.nextElementSibling?.textContent?.trim(); const expected = checkbox?.disabled ? 'Session only; secure storage is unavailable.' : checkbox?.checked ? 'Will be saved with operating system encryption after connecting.' : 'Session only. Select this option to save securely.'; return document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false' && checkbox instanceof HTMLInputElement && note === expected; })()`,
    );
    const rememberAdminToken =
      (await window.webContents.executeJavaScript(
        `(() => { const checkbox = document.querySelector('.wr-restgo-admin-settings input[type="checkbox"]'); return checkbox instanceof HTMLInputElement && !checkbox.disabled; })()`,
        true,
      )) === true;
    if (rememberAdminToken) {
      await click(window, '.wr-restgo-admin-settings input[type="checkbox"]');
      await ready(
        window,
        `document.querySelector('.wr-restgo-admin-settings input[type="checkbox"]')?.checked === true && document.querySelector('.wr-restgo-admin-fields > small')?.textContent === 'Will be saved with operating system encryption after connecting.'`,
      );
    }
    await ready(
      window,
      `document.querySelector('.wr-restgo-development-login [role="status"]')?.textContent.includes(${JSON.stringify(developmentUser.email)}) === true`,
    );
    await clickText(window, 'Development login', '.wr-restgo-connection .wr-restgo-panel-tabs');
    await clickText(window, 'Sign out', '.wr-restgo-development-login');
    await ready(
      window,
      `document.querySelector('.wr-restgo-development-login input[type="email"]') !== null && document.querySelector('.wr-restgo-development-login fieldset')?.disabled === false`,
    );
    if (developmentSignedIn)
      throw new Error('Development logout did not revoke the server session.');
    log(
      'renderer RestGO development login passed: user login, saved session restoration, JWT renewal, automatic API Client authentication, manual override, project isolation and logout',
    );
    await clickText(window, 'Administration', '.wr-restgo-connection .wr-restgo-panel-tabs');
    await setControl(
      window,
      '.wr-restgo-admin-settings input[type="password"]',
      'rgo.synchronization-smoke',
    );
    await click(window, '.wr-restgo-admin-settings button[type="submit"]');
    await ready(
      window,
      `document.querySelector('.wr-restgo-status')?.textContent.includes('Admin connected') === true && document.querySelector('.wr-restgo-admin-settings .wr-restgo-identity small')?.textContent === ${JSON.stringify(rememberAdminToken ? 'Administrative token encrypted on this device.' : 'Administrative token kept for this IDE session.')}`,
    );
    await ready(
      window,
      `(() => {
        const header = document.querySelector('.wr-restgo-workspace-header');
        const toast = document.querySelector('body > .wr-restgo-notice[role="status"]');
        const body = document.querySelector('.wr-restgo-workspace-body');
        if (!header || !toast || !body || !toast.textContent.includes('Administrative access verified.')) return false;
        const notice = toast.getBoundingClientRect();
        const top = header.getBoundingClientRect();
        const content = body.getBoundingClientRect();
        return getComputedStyle(toast).position === 'fixed' && Math.abs(content.top - top.bottom) <= 1 &&
          notice.top >= content.top && notice.width < top.width && Math.abs(innerWidth - notice.right - 16) <= 1;
      })()`,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector('.wr-restgo-connection').scrollIntoView({ block: 'start' })`,
      true,
    );
    await captureAdministrativeLayout(window, screenshotRoot, baseUrl);
    await ready(
      window,
      `document.querySelector('.wr-restgo-notice') === null
      && document.querySelector('.wr-restgo-status')?.textContent.includes('Admin connected') === true`,
    );
    log(
      'renderer RestGO administrative layout passed: remembered token storage result, catalog counts, actions, desktop/narrow geometry and floating confirmation that dismisses automatically',
    );
    publishedLayoutFixture = true;
    await click(window, '.wr-restgo-sidebar nav button:nth-child(2)');
    catalogNeedsTokenVerification = true;
    await clickText(window, 'Refresh', '.wr-restgo-header-tools');
    await ready(
      window,
      `document.querySelectorAll('.wr-restgo-published:not([hidden]) .wr-restgo-api-card').length === 3
        && document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false'
        && document.querySelector('.wr-restgo-status')?.textContent.includes('Admin connected') === true
        && document.querySelector('.wr-restgo-workspace [role="alert"]') === null`,
    );
    await clickText(window, 'Unpublish', '.wr-restgo-api-card:nth-child(2)');
    await ready(
      window,
      `document.querySelector('.wr-restgo-api-card:nth-child(2) .wr-restgo-badge')?.textContent === 'Unpublished' && document.querySelector('.wr-restgo-api-card:nth-child(2) .wr-restgo-publish-action')?.textContent.trim() === 'Publish' && document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false' && document.querySelector('.wr-restgo-notice') === null && document.querySelector('.wr-restgo-workspace [role=alert]') === null`,
    );
    if (publishedLayoutCustomerActive)
      throw new Error('RestGO fixture publication was not unpublished.');
    await capturePublishedApiLayout(window, screenshotRoot);
    await clickText(window, 'Publish', '.wr-restgo-api-card:nth-child(2)');
    await ready(
      window,
      `document.querySelector('.wr-restgo-api-card:nth-child(2) .wr-restgo-badge')?.textContent === 'Ready' && document.querySelector('.wr-restgo-api-card:nth-child(2) .wr-restgo-publish-action')?.textContent.trim() === 'Unpublish' && document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false' && document.querySelector('.wr-restgo-notice') === null && document.querySelector('.wr-restgo-workspace [role=alert]') === null`,
    );
    if (!publishedLayoutCustomerActive)
      throw new Error('RestGO fixture publication was not republished.');
    publishedLayoutFixture = false;
    await clickText(window, 'Refresh', '.wr-restgo-header-tools');
    await ready(
      window,
      `document.querySelectorAll('.wr-restgo-published:not([hidden]) .wr-restgo-api-card').length === 1 && document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false'`,
    );
    log(
      'renderer RestGO published APIs layout passed: filters above the scrolling full-width list, publication action states, search focus and filtering at desktop and narrow widths',
    );
    await click(window, 'button[aria-label="Project Explorer"]');
    await openClient();
    await clickText(window, 'Remove operation');
    await clickText(window, 'Import from RestGo');
    await ready(
      window,
      `document.querySelectorAll('.wr-restgo-api-picker-row').length === 1 && document.querySelectorAll('.wr-restgo-api-picker-methods .wr-restgo-method-badge').length === 2`,
    );
    await setControl(window, '[aria-label="Search published RestGo APIs"]', 'PUT');
    await ready(
      window,
      `document.querySelectorAll('.wr-restgo-api-picker-row').length === 1 && document.querySelector('.wr-restgo-api-picker-row')?.textContent.includes('GET') === true`,
    );
    await setControl(window, '[aria-label="Search published RestGo APIs"]', '');
    await capture(window, `${screenshotRoot}-restgo-grouped-import.png`);
    await click(window, '[aria-label="Import demo/anotacoes v1"]');

    await clickText(window, 'Import 2 methods', '.wr-restgo-api-picker');
    await ready(
      window,
      `document.querySelectorAll('.wr-api-operation-list > button').length === 2 && document.querySelector('.wr-api-operation-list button[aria-label$=" GET"]') !== null && document.querySelector('.wr-api-operation-list button[aria-label$=" PUT"]') !== null && document.querySelector('[aria-label="Method"]')?.value === 'GET' && [...document.querySelectorAll('[aria-label="Method"] option')].map(option => option.value).join(',') === 'GET,PUT'`,
    );
    await setControl(window, '[aria-label="Operation name"]', 'LoadNotes');
    await setControl(window, '[aria-label="Query parameters value rgouserid"]', 'user-42');
    await click(window, '.wr-api-operation-list button[aria-label$=" PUT"]');
    await clickText(window, 'Body');
    await ready(
      window,
      `document.querySelector('[aria-label="Method"]')?.value === 'PUT' && document.querySelector('[aria-label="Request body"]')?.value.includes('"caption"') === true && document.querySelector('[aria-label="Request body"]')?.value.includes('"rgouserid"') === true`,
    );
    await setControl(window, '[aria-label="Operation name"]', 'UpdateNotes');
    await setControl(
      window,
      '[aria-label="Request body"]',
      '{\n  "rgouserid": "user-42",\n  "caption": "first note"\n}',
    );
    await click(window, '.wr-api-operation-list button[aria-label="LoadNotes GET"]');
    await clickText(window, 'Query parameters');
    await ready(
      window,
      `document.querySelector('[aria-label="Method"]')?.value === 'GET' && document.querySelector('[aria-label="Query parameters value rgouserid"]')?.value === 'user-42' && document.querySelectorAll('.wr-api-operation-list > button').length === 2`,
    );
    log(
      'renderer RestGO API Client grouped import passed: one endpoint row, method search, separate GET/PUT requests and method inputs',
    );
    await clickText(window, 'Save API Client');
    await click(window, 'button[aria-label="RestGo integration"]');
    await click(window, '.wr-restgo-sidebar nav button:first-child');
    const configuredDefaultDatabase: unknown = await window.webContents.executeJavaScript(
      `document.querySelector('[aria-label="Default database slug"]')?.value`,
      true,
    );
    if (configuredDefaultDatabase !== 'demo') {
      await clickText(window, 'Application', '.wr-restgo-connection .wr-restgo-panel-tabs');
      await setControl(window, '[aria-label="Default database slug"]', 'demo');
      await click(window, '.wr-restgo-runtime-settings button[type="submit"]');
      await ready(
        window,
        `document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false' && document.querySelector('.wr-restgo-runtime-settings button[type="submit"]')?.matches(':disabled') === true`,
      );
    }
    await click(window, '.wr-restgo-sidebar nav button:nth-child(3)');
    await ready(
      window,
      `document.querySelector('[aria-label="Filter endpoints by database"]')?.value === '1' && document.querySelectorAll('.wr-restgo-endpoint-list-item').length === 1`,
    );
    await setControl(window, '[aria-label="Filter endpoints by database"]', '');
    await clickText(window, 'Refresh', '.wr-restgo-header-tools');
    await ready(
      window,
      `document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false' && document.querySelector('[aria-label="Filter endpoints by database"]')?.value === ''`,
    );
    await setControl(window, '[aria-label="Search endpoints"]', 'no-matching-endpoint');
    await ready(window, `document.querySelectorAll('.wr-restgo-endpoint-list-item').length === 0`);
    await setControl(window, '[aria-label="Search endpoints"]', '');
    await setControl(window, '[aria-label="Filter endpoints by database"]', '1');
    await ready(window, `document.querySelectorAll('.wr-restgo-endpoint-list-item').length === 1`);

    await click(window, '.wr-restgo-endpoint-list-item');
    const endpointWritesBeforeSql = calls.filter(
      (call) => call.method === 'PUT' && call.path.startsWith('/backend/endpoints/'),
    ).length;
    const debuggerSession = window.webContents.debugger;
    debuggerSession.attach('1.3');
    try {
      await debuggerSession.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
      await exerciseRestGoEndpointEditor(window, screenshotRoot);
    } finally {
      if (debuggerSession.isAttached()) {
        try {
          await debuggerSession.sendCommand('Emulation.setFocusEmulationEnabled', {
            enabled: false,
          });
        } finally {
          debuggerSession.detach();
        }
      }
    }
    if (
      calls.filter((call) => call.method === 'PUT' && call.path.startsWith('/backend/endpoints/'))
        .length !== endpointWritesBeforeSql
    ) {
      throw new Error('Editing or discarding SQL wrote to RestGO before Save endpoint.');
    }
    await clickText(window, 'Save endpoint', '.wr-restgo-endpoint-editor');
    await ready(
      window,
      `(() => {
        const header = document.querySelector('.wr-restgo-workspace-header')?.getBoundingClientRect();
        const body = document.querySelector('.wr-restgo-workspace-body')?.getBoundingClientRect();
        const toast = document.querySelector('body > .wr-restgo-notice[role="status"]');
        if (!header || !body || !toast?.textContent.includes('Endpoint methods saved on RestGO.')) return false;
        const notice = toast.getBoundingClientRect();
        return getComputedStyle(toast).position === 'fixed'
          && notice.width > 0 && notice.width <= 360 && notice.height > 0 && notice.height <= 32
          && Math.abs(body.top - header.bottom) <= 1 && notice.top >= body.top
          && Math.abs(innerWidth - notice.right - 16) <= 1
          && document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false'
          && document.querySelector('.wr-restgo-endpoint-editor button[type="submit"]')?.disabled === true
          && document.querySelector('.wr-restgo-workspace [role="alert"]') === null;
      })()`,
    );
    await ready(window, `document.querySelector('.wr-restgo-notice') === null`);
    log(
      'renderer RestGO endpoint editor passed: overview, keyboard method tabs, separate publication access, persistent save footer, inline SQL editing, focus, discard, separate GET/PUT drafts, desktop/narrow screenshots and compact save confirmation that dismisses automatically',
    );
    await click(window, 'button[aria-label="Project Explorer"]');
    await openClient();
    await ready(
      window,
      `document.querySelector('[aria-label="Operation name"]')?.value === 'LoadNotes' && document.querySelector('[aria-label="Query parameters value rgouserid"]')?.value === 'user-42' && document.querySelector('[aria-label="Query parameters name pesquisa"]') !== null && document.querySelector('[aria-label="Query parameters name active"]') === null && document.querySelectorAll('.wr-api-operation-list > button').length === 2`,
    );
    await clickText(window, 'Save API Client');
    await window.webContents.send('webrad:menu-command', 'file.save');
    const getSyncDeadline = Date.now() + 10_000;
    let getSynchronizedOnDisk = false;
    while (Date.now() < getSyncDeadline) {
      const text = await fs.readFile(pagePath, 'utf8');
      if (text.includes('pesquisa') && text.includes('user-42')) {
        getSynchronizedOnDisk = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!getSynchronizedOnDisk)
      throw new Error('The grouped GET request did not persist synchronized inputs.');
    await openClient();
    await ready(
      window,
      `document.querySelector('[aria-label="Method"]')?.matches(':disabled') === false && document.querySelector('[aria-label="Method"]')?.value === 'GET'`,
    );
    await click(window, '.wr-api-operation-list button[aria-label="UpdateNotes PUT"]');
    await clickText(window, 'Body');
    await ready(
      window,
      `(() => {
        const body = document.querySelector('[aria-label="Request body"]');
        const hint = document.getElementById(body?.getAttribute('aria-describedby') ?? '');
        return hint?.textContent === 'Use angle brackets for dynamic parameters, for example: <title>.' && hint.getBoundingClientRect().height > 0;
      })()`,
    );
    log('renderer API Client body parameter hint passed');
    await ready(
      window,
      `(() => { const body = document.querySelector('[aria-label="Request body"]')?.value ?? ''; return document.querySelector('[aria-label="Method"]')?.value === 'PUT' && document.querySelector('[aria-label="Operation name"]')?.value === 'UpdateNotes' && body.includes('"caption"') && body.includes('"rgouserid"') && body.includes('"priority"') && body.includes('user-42') && document.querySelectorAll('.wr-api-operation-list > button').length === 2; })()`,
    );
    await capture(window, `${screenshotRoot}-synchronized.png`);
    await clickText(window, 'Save API Client');
    await window.webContents.send('webrad:menu-command', 'file.save');
    const syncDeadline = Date.now() + 10_000;
    let synchronizedOnDisk = false;
    while (Date.now() < syncDeadline) {
      const savedPage: unknown = JSON.parse(await fs.readFile(pagePath, 'utf8'));
      const text = JSON.stringify(savedPage);
      if (
        text.includes('"apiId":"20:11"') &&
        text.includes('"method":"GET"') &&
        text.includes('caption') &&
        text.includes('priority') &&
        text.includes('user-42') &&
        text.includes('"apiId":"20:12"') &&
        text.includes('"method":"PUT"') &&
        text.includes('"name":"pesquisa"')
      ) {
        synchronizedOnDisk = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!synchronizedOnDisk)
      throw new Error('RestGo endpoint changes did not persist in the existing API Client.');
    await click(window, 'button[aria-label="RestGo integration"]');
    await clickText(window, 'Refresh', '.wr-restgo-header-tools');
    await ready(
      window,
      `document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false'`,
    );
    await click(window, 'button[aria-label="Project Explorer"]');
    await openClient();
    await ready(
      window,
      `document.querySelector('[aria-label="Method"]')?.value === 'GET' && document.querySelector('[aria-label="Operation name"]')?.value === 'LoadNotes' && document.querySelectorAll('.wr-api-operation-list > button').length === 2 && document.querySelector('.wr-api-operation-list button[aria-label="UpdateNotes PUT"]') !== null`,
    );
    await click(window, '.wr-api-operation-list button[aria-label="UpdateNotes PUT"]');
    await clickText(window, 'Body');
    await ready(
      window,
      `document.querySelector('[aria-label="Method"]')?.value === 'PUT' && document.querySelector('[aria-label="Operation name"]')?.value === 'UpdateNotes' && document.querySelector('[aria-label="Request body"]')?.value.includes('caption') === true && document.querySelector('[aria-label="Request body"]')?.value.includes('priority') === true && document.querySelector('[aria-label="Request body"]')?.value.includes('user-42') === true`,
    );
    await clickText(window, 'Save API Client');
    log(
      'renderer RestGO API Client synchronization passed: update separate GET/PUT requests, reconcile query/JSON inputs, preserve request names and values, save project and reopen client',
    );
    await click(window, 'button[aria-label="RestGo integration"]');
    await exerciseRestGoGraphQL(window, projectPath, `${screenshotRoot}-restgo-graphql.png`);
    const graphQLClientEvidence = `${screenshotRoot}-graphql-client.png`;
    await exerciseGraphQLBindings(window, projectPath, graphQLClientEvidence);
    if (calls.some(({ path }) => path.endsWith('/grid-discovery-smoke'))) {
      throw new Error('Data Grid sent an unconfirmed request while discovering fields.');
    }
    log(
      'renderer Data Grid request consent passed: create client, import JSON and use saved fields offline, cancel POST, clear Auto load approval on method change',
    );
    if (calls.some((call) => call.path.includes('/graphql-admin/') && call.method !== 'GET')) {
      throw new Error('GraphQL operation authoring wrote to the RestGO instance.');
    }
    log(
      `renderer RestGO GraphQL operation editor passed: published schema, endpoint tabs with keyboard navigation and a visible save footer, searchable field labels, named endpoints with Query and Insert, saved and reopened fixed and same-endpoint query mappings on an Insert ComboBox, responsive typed filter rows, indented groups, field selection, separate REST API Client editor, Nonvisual instance and type search with direct property access, searchable grouped GraphQL Client selection and aligned dialog, Data Grid automatic endpoint and Insert binding, two attached endpoints saved, Data Grid and ComboBox bindings protected and an unused endpoint detached independently; screenshot ${graphQLClientEvidence}`,
    );
    log(
      `renderer API Client designer passed: request, settings and response layout, readable controls, tabs, all methods, light/dark theme, 1080/740 viewport, custom HTTP test, delete final endpoint, save/reopen empty list, recreate endpoint, fixed RestGO URL, Bearer test, safe persistence; screenshots ${screenshotRoot}-custom.png, ${screenshotRoot}-custom-light.png, ${screenshotRoot}-custom-compact.png, ${screenshotRoot}-custom-narrow.png, ${screenshotRoot}-response.png, ${screenshotRoot}-empty.png and ${screenshotRoot}-restgo.png`,
    );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error === undefined ? resolve() : reject(error))),
    );
  }
}

/** Checks generated browser output rather than a mocked runtime or designer. */
export async function runApiClientBrowserSmoke(log: (message: string) => void): Promise<void> {
  const calls: Array<{
    method: string;
    path: string;
    authorization: string | undefined;
    contentType: string | undefined;
  }> = [];
  let rotation = 0;
  let loggedOut = false;
  const token = (): string => `api-client-browser-jwt-${String(rotation)}`;
  const refreshToken = (): string => `rgr_${String(rotation).padStart(43, '0')}`;
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'cliente@example.test',
    fullName: 'Cliente',
    avatarUrl: null,
    active: true,
    emailConfirmed: true,
  };
  const session = () => ({
    token: token(),
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    refreshToken: refreshToken(),
    refreshExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
    user,
  });
  const server = createServer(async (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS, REPORT',
    );
    response.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Operation, X-Default',
    );
    if (request.method === 'OPTIONS' && request.headers['access-control-request-method']) {
      response.writeHead(204).end();
      return;
    }
    const route = new URL(request.url ?? '/', 'http://localhost').pathname;
    calls.push({
      method: request.method ?? '',
      path: request.url ?? '',
      authorization: request.headers.authorization,
      contentType: request.headers['content-type'],
    });
    response.setHeader('Content-Type', 'application/json');
    if (route === '/backend/auth/token' && request.method === 'POST') {
      const body = await readBody(request);
      if (
        typeof body !== 'object' ||
        body === null ||
        Reflect.get(body, 'email') !== user.email ||
        Reflect.get(body, 'password') !== 'senha-de-teste' ||
        request.headers.authorization !== undefined
      ) {
        response.writeHead(400).end(JSON.stringify({ error: 'Invalid fixture login' }));
        return;
      }
      loggedOut = false;
      response.end(JSON.stringify(session()));
      return;
    }
    if (route === '/backend/auth/refresh' && request.method === 'POST') {
      const body = await readBody(request);
      if (
        typeof body !== 'object' ||
        body === null ||
        Reflect.get(body, 'refreshToken') !== refreshToken() ||
        loggedOut
      ) {
        response.writeHead(401).end(JSON.stringify({ error: 'Invalid fixture refresh' }));
        return;
      }
      rotation++;
      response.end(JSON.stringify(session()));
      return;
    }
    if (route === '/backend/v2/demo/basic') {
      if (
        request.headers.authorization !==
        `Basic ${Buffer.from('smoke-user:smoke-password').toString('base64')}`
      ) {
        response.writeHead(401).end(JSON.stringify({ error: 'Expected Basic authorization' }));
        return;
      }
      response.end(JSON.stringify({ jwt: request.headers.authorization }));
      return;
    }
    if (request.headers.authorization !== `Bearer ${token()}` || loggedOut) {
      response
        .writeHead(401)
        .end(JSON.stringify({ error: 'Expected the current authenticated user JWT' }));
      return;
    }
    if (route === '/backend/auth/session') {
      response.end(JSON.stringify({ success: true, user }));
      return;
    }
    if (route === '/backend/auth/logout' && request.method === 'POST') {
      loggedOut = true;
      response.end(JSON.stringify({ success: true }));
      return;
    }
    if (route.startsWith('/backend/v2/demo/')) {
      if (request.method === 'HEAD' || request.method === 'OPTIONS') response.writeHead(204).end();
      else if (route === '/backend/v2/demo/upload') {
        const chunks: Buffer[] = [];
        for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
        const text = Buffer.concat(chunks).toString('utf8');
        if (
          !request.headers['content-type']?.includes('multipart/form-data; boundary=') ||
          !text.includes('documento.txt') ||
          !text.includes('conteudo-de-teste')
        ) {
          response
            .writeHead(400)
            .end(JSON.stringify({ error: 'Expected browser-generated multipart upload' }));
          return;
        }
        response.end(JSON.stringify({ uploaded: true }));
      } else {
        response.end(
          JSON.stringify({
            method: request.method,
            jwt: request.headers.authorization,
            query: new URL(request.url ?? '/', 'http://localhost').searchParams.get('page'),
            operationHeader: request.headers['x-operation'],
            defaultHeader: request.headers['x-default'],
          }),
        );
      }
      return;
    }
    response.writeHead(404).end(JSON.stringify({ error: 'Unknown API Client fixture route' }));
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string')
    throw new Error('API Client browser fixture has no port.');
  const baseUrl = `http://127.0.0.1:${String(address.port)}/backend`;
  const ownerId = -3;
  let browser: BrowserWindow | null = null;
  try {
    const original = createProject('ApiClientSmoke', {
      settings: {
        restGo: {
          ...DEFAULT_REST_GO_PROJECT_SETTINGS,
          enabled: true,
          baseUrl,
          persistSession: false,
          sessionStorage: 'memory',
          apiToken: 'rgo.must-not-be-user-auth',
        },
      },
    });
    const page = original.pages[0];
    if (page === undefined) throw new Error('API Client browser smoke requires an entry page.');
    const root = page.components.find((component) => component.id === page.rootComponentId);
    if (root === undefined) throw new Error('API Client browser smoke requires a root component.');
    const defaultConfiguration = createDefaultApiClientConfiguration();
    const template = defaultConfiguration.operations[0];
    if (template === undefined)
      throw new Error('API Client browser smoke requires a default operation.');
    const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'REPORT'] as const;
    const component = componentRegistry.createComponent('WebApiClient', {
      id: 'api-client-browser-smoke',
      name: 'ApiSmoke',
      parentId: root.id,
      props: {
        baseUrl: 'https://ignored.example.test/untrusted',
        apiClientConfig: {
          ...defaultConfiguration,
          connection: 'restgo-session',
          defaultHeaders: [
            { id: 'default-header', name: 'X-Default', value: 'configured', enabled: true },
          ],
          operations: methods.map((method) => ({
            ...template,
            id: `operation-${method}`,
            name: `Request${method}`,
            method,
            path: `/v2/demo/${method.toLowerCase()}`,
            headers: [
              { id: `header-${method}`, name: 'X-Operation', value: method, enabled: true },
            ],
            query: [{ id: `query-${method}`, name: 'page', value: '2', enabled: true }],
            body: {
              kind: method === 'POST' ? 'json' : 'none',
              content: method === 'POST' ? '{"name":"Cliente"}' : '',
            },
          })),
        },
      },
    });
    const basicComponent = componentRegistry.createComponent('WebApiClient', {
      id: 'api-client-basic-smoke',
      name: 'BasicSmoke',
      parentId: root.id,
      props: {
        baseUrl,
        apiClientConfig: {
          ...defaultConfiguration,
          authorization: { type: 'basic', username: 'smoke-user', password: 'smoke-password' },
          operations: [{ ...template, name: 'BasicRequest', path: '/v2/demo/basic' }],
        },
      },
    });
    const project = {
      ...original,
      pages: [
        {
          ...page,
          components: [
            ...page.components.map((candidate) =>
              candidate.id === root.id
                ? { ...root, children: [...root.children, component.id, basicComponent.id] }
                : candidate,
            ),
            component,
            basicComponent,
          ],
        },
      ],
    };
    const compilationStarted = Date.now();
    log('renderer API Client browser compilation started');
    const result = await compileProjectToMemory(project, {
      userSources: {
        'pages/index.ts': `import type { WebApiClient } from '@webrad/runtime';
import { indexGenerated } from './index.generated';
export class index extends indexGenerated {
  public constructor(element: HTMLElement) {
    super(element);
    (globalThis as unknown as { apiSmoke: WebApiClient }).apiSmoke = this.ApiSmoke;
    (globalThis as unknown as { basicSmoke: WebApiClient }).basicSmoke = this.BasicSmoke;
  }
}`,
      },
    });
    log(
      'renderer API Client browser compilation finished: ' +
        (Date.now() - compilationStarted) +
        'ms',
    );
    if (!result.success || result.previewHtml === undefined)
      throw new Error(
        `API Client browser compilation failed: ${JSON.stringify(result.diagnostics)}`,
      );
    browser = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    browser.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    await browser.loadURL(await publishPreviewHtml(ownerId, result.previewHtml));
    await ready(browser, `typeof window.apiSmoke?.execute === 'function'`);
    const evidence: unknown = await browser.webContents.executeJavaScript(
      `(async () => {
      const check = (result) => { if (result.error) throw new Error(result.error.message); return result.data; };
      check(await RestGO.login('cliente@example.test', 'senha-de-teste'));
      const client = window.apiSmoke;
      const basic = await window.basicSmoke.BasicRequest.execute();
      if (basic.jwt !== ${JSON.stringify(`Basic ${Buffer.from('smoke-user:smoke-password').toString('base64')}`)})
        throw new Error('Compiled API Client did not apply saved Basic authorization');
      if (client.baseUrl !== ${JSON.stringify(baseUrl)}) throw new Error('Bound API Client did not use the project base URL');
      let locked = false;
      try { client.baseUrl = 'https://escaped.example.test'; } catch { locked = true; }
      if (!locked) throw new Error('Bound API Client accepted a base URL override');
      for (const method of ${JSON.stringify(methods)}) {
        const response = await client.execute('Request' + method);
        if (method === 'HEAD' || method === 'OPTIONS') {
          if (response !== undefined) throw new Error('Bodyless HTTP response was not empty');
        } else if (response.method !== method || response.query !== '2' || response.operationHeader !== method || response.defaultHeader !== 'configured' || response.jwt !== 'Bearer api-client-browser-jwt-0') {
          throw new Error('Named ' + method + ' request contract mismatch: ' + JSON.stringify(response));
        }
      }
      check(await RestGO.refreshSession());
      const refreshed = await client.execute('RequestGET');
      if (refreshed.jwt !== 'Bearer api-client-browser-jwt-1') throw new Error('API Client retained the JWT from before refresh');
      const form = new FormData();
      form.append('file', new Blob(['conteudo-de-teste'], { type: 'text/plain' }), 'documento.txt');
      const uploaded = await client.post('/v2/demo/upload', form, { headers: { Authorization: 'Bearer forged-jwt' } });
      if (uploaded.uploaded !== true) throw new Error('Authenticated multipart failed');
      const rejectedPaths = ['https://escaped.example.test/api', '//escaped.example.test/api', '../escape', '/%2e%2e/escape'];
      for (const path of rejectedPaths) {
        let rejected = false;
        try { await client.get(path); } catch { rejected = true; }
        if (!rejected) throw new Error('Bound URL escaped the configured prefix: ' + path);
      }
      check(await RestGO.logout());
      let unauthenticated = false;
      try { await client.execute('RequestGET'); } catch { unauthenticated = true; }
      if (!unauthenticated) throw new Error('API Client sent a bound request after logout');
      return { methods: ${JSON.stringify(methods)}, refreshedJwt: true, fixedBase: true, multipart: true, escapedPathsRejected: true, anonymousRejected: true };
    })()`,
      true,
    );
    if (
      typeof evidence !== 'object' ||
      evidence === null ||
      Reflect.get(evidence, 'anonymousRejected') !== true
    )
      throw new Error(`API Client browser evidence mismatch: ${JSON.stringify(evidence)}`);
    const endpointCalls = calls.filter(
      (call) => call.path.startsWith('/backend/v2/demo/') && call.path !== '/backend/v2/demo/basic',
    );
    if (
      endpointCalls.length !== methods.length + 2 ||
      endpointCalls.at(-1)?.authorization !== 'Bearer api-client-browser-jwt-1' ||
      rotation !== 1
    )
      throw new Error(`API Client browser request mismatch: ${JSON.stringify(calls)}`);
    log(
      `renderer API Client browser passed: ${JSON.stringify(evidence)}; ${String(endpointCalls.length)} real authenticated HTTP requests`,
    );
    log(
      'renderer API Client compiled authorization passed: saved Basic Auth, typed request instance and real browser HTTP header',
    );
  } finally {
    browser?.destroy();
    revokePreview(ownerId);
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error === undefined ? resolve() : reject(error))),
    );
  }
}
