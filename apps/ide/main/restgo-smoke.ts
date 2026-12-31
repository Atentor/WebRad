import { promises as fs } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

import { compileProjectToMemory } from './compiler-service';
import {
  applyDefaultComponentStyle,
  bindComponentEvent,
  createDefaultDataGridConfiguration,
  createProject,
  createReusableElement,
  DEFAULT_REST_GO_PROJECT_SETTINGS,
  type ApiClientResponseSchema,
  type ProjectGraphQLOperation,
} from '@webrad/project-model';
import { BrowserWindow, type WebFrameMain } from 'electron';

import { publishPreviewHtml, revokePreview } from './preview-server';
import { defaultComponentRegistry } from '@webrad/component-registry';
import { createDefaultWebLoginConfiguration } from '@webrad/runtime/login-model';
import { createDefaultWebMenuConfiguration } from '@webrad/runtime/menu-model';
import { monacoHandlerInputReadyExpression } from './monaco-smoke-input';
import { capturePresentedSmokePage } from './smoke-capture';
import { resizeSmokeViewport } from './smoke-viewport';
import { assertDownloadedFile } from './preview-workspace-smoke';

interface RestGoSettingsSmokeOptions {
  readonly projectPath: string;
  readonly log: (message: string) => void;
}

const gridQueryId = 'restgo-smoke-grid-query';
const gridUpdateId = 'restgo-smoke-grid-update';
const gridInsertId = 'restgo-smoke-grid-insert';
const gridTierQueryId = 'restgo-smoke-grid-tier-query';

function smokeGraphQLOperations(): readonly ProjectGraphQLOperation[] {
  const responseSchema: ApiClientResponseSchema = {
    version: 1,
    root: {
      id: 'rows',
      name: 'Response',
      path: '',
      kind: 'list',
      fieldType: 'list',
      nullable: false,
      children: [
        {
          id: 'row-id',
          name: 'id',
          path: '/*/id',
          kind: 'field',
          fieldType: 'integer',
          nullable: false,
          children: [],
        },
        {
          id: 'row-name',
          name: 'name',
          path: '/*/name',
          kind: 'field',
          fieldType: 'string',
          nullable: false,
          children: [],
        },
        {
          id: 'row-active',
          name: 'active',
          path: '/*/active',
          kind: 'field',
          fieldType: 'boolean',
          nullable: false,
          children: [],
        },
        {
          id: 'row-featured',
          name: 'featured',
          path: '/*/featured',
          kind: 'field',
          fieldType: 'boolean',
          nullable: false,
          children: [],
        },
        {
          id: 'row-follow-up',
          name: 'followUp',
          path: '/*/followUp',
          kind: 'field',
          fieldType: 'date',
          nullable: false,
          children: [],
        },
        {
          id: 'row-balance',
          name: 'balance',
          path: '/*/balance',
          kind: 'field',
          fieldType: 'string',
          nullable: true,
          children: [],
        },
        {
          id: 'row-status',
          name: 'status',
          path: '/*/status',
          kind: 'field',
          fieldType: 'string',
          nullable: false,
          children: [],
        },
        {
          id: 'row-tier-id',
          name: 'tierId',
          path: '/*/tierId',
          kind: 'field',
          fieldType: 'integer',
          nullable: false,
          children: [],
        },
      ],
    },
  };
  const selectionPaths = ['id', 'name', 'active', 'featured', 'followUp', 'status', 'tierId'];
  const database = 'demo';
  const table = 'customers';
  const fieldLabels = { '/name': 'Endpoint customer name' };
  const query = { id: gridQueryId, name: 'GridCustomers', database };
  const mutation = { id: gridUpdateId, name: 'UpdateGridCustomer', database };
  const insert = { id: gridInsertId, name: 'InsertGridCustomer', database };
  const tierQuery = { id: gridTierQueryId, name: 'GridCustomerTiers', database };
  const queryRoot = 'customersCollection';
  const mutationRoot = 'updatecustomersCollection';
  const insertRoot = 'insertIntocustomersCollection';
  const tierQueryRoot = 'customerTiersCollection';
  const nameParameter = {
    name: 'customerName',
    type: 'String!',
    kind: 'string',
    required: true,
    enumValues: [],
    source: { role: 'input', fieldPath: '/name' },
  } as const;
  const balanceParameter = {
    name: 'balance',
    type: 'BigFloat!',
    kind: 'string',
    required: true,
    enumValues: [],
    source: { role: 'input', fieldPath: '/balance' },
  } as const;
  const choiceInputs = [
    { field: 'status', parameter: 'status', required: false },
    { field: 'tierId', parameter: 'tierId', required: false },
  ] as const;
  const choiceParameters = [
    {
      name: 'status',
      type: 'String',
      kind: 'string',
      required: false,
      enumValues: [],
      source: { role: 'input', fieldPath: '/status' },
    },
    {
      name: 'tierId',
      type: 'Int',
      kind: 'integer',
      required: false,
      enumValues: [],
      source: { role: 'input', fieldPath: '/tierId' },
    },
  ] as const;
  const editorChoices = {
    '/status': {
      source: 'static',
      items: [
        { label: 'Trial account', value: 'trial' },
        { label: 'Member account', value: 'member' },
      ],
    },
    '/tierId': {
      source: 'graphql',
      operationId: gridTierQueryId,
      displayField: '/tierTitle',
      keyField: '/tierCode',
    },
  } as const;
  return [
    {
      ...query,
      spec: {
        kind: 'query',
        rootField: queryRoot,
        selectionPaths: [...selectionPaths, 'balance'],
        orderBy: [],
        inputs: [],
        pageSize: 1,
        conditions: {
          logic: 'and',
          items: [{ field: 'id', operator: 'eq', parameter: 'customerId', required: false }],
        },
      },
      runtime: {
        ...query,
        fieldLabels,
        kind: 'query',
        table,
        rootField: queryRoot,
        selections: [],
        parameters: [
          {
            name: 'customerId',
            type: 'Int',
            kind: 'integer',
            required: false,
            enumValues: [],
            source: { role: 'filter', fieldPath: '/id', operator: 'eq' },
          },
        ],
        pagination: { defaultSize: 1, maxSize: 20 },
        document:
          'query GridCustomers($_wrFirst: Int, $_wrAfter: Cursor, $customerId: Int) { customersCollection(first: $_wrFirst, after: $_wrAfter, filter: { id: { eq: $customerId } }) { edges { node { id name active featured followUp balance status tierId } } pageInfo { endCursor hasNextPage } totalCount } }',
      },
      responseSchema,
    },
    {
      ...mutation,
      spec: {
        kind: 'update',
        rootField: mutationRoot,
        selectionPaths,
        orderBy: [],
        pageSize: 1,
        conditions: {
          logic: 'and',
          items: [{ field: 'id', operator: 'eq', parameter: 'customerId', required: true }],
        },
        inputs: [
          { field: 'name', parameter: 'customerName', required: true },
          { field: 'active', parameter: 'active', required: false },
          { field: 'featured', parameter: 'featured', required: false },
          { field: 'followUp', parameter: 'followUp', required: false },
          ...choiceInputs,
        ],
      },
      runtime: {
        ...mutation,
        fieldLabels,
        editorChoices,
        kind: 'update',
        table,
        rootField: mutationRoot,
        selections: [],
        parameters: [
          {
            name: 'customerId',
            type: 'Int!',
            kind: 'integer',
            required: true,
            enumValues: [],
            source: { role: 'filter', fieldPath: '/id', operator: 'eq', identityEligible: true },
          },
          nameParameter,
          {
            name: 'active',
            type: 'Boolean',
            kind: 'boolean',
            required: false,
            enumValues: [],
            source: { role: 'input', fieldPath: '/active' },
          },
          {
            name: 'featured',
            type: 'Boolean',
            kind: 'boolean',
            required: false,
            enumValues: [],
            source: { role: 'input', fieldPath: '/featured' },
          },
          {
            name: 'followUp',
            type: 'Date',
            kind: 'string',
            required: false,
            enumValues: [],
            source: { role: 'input', fieldPath: '/followUp' },
          },
          ...choiceParameters,
        ],
        document:
          'mutation UpdateGridCustomer($customerId: Int!, $customerName: String!, $active: Boolean, $featured: Boolean, $followUp: Date, $status: String, $tierId: Int) { updatecustomersCollection(filter: { id: { eq: $customerId } }, set: { name: $customerName, active: $active, featured: $featured, followUp: $followUp, status: $status, tierId: $tierId }, atMost: 1) { affectedCount records { id name active featured followUp status tierId } } }',
      },
      responseSchema,
    },
    {
      ...insert,
      spec: {
        kind: 'insert',
        rootField: insertRoot,
        selectionPaths: [...selectionPaths, 'balance'],
        orderBy: [],
        pageSize: 1,
        conditions: { logic: 'and', items: [] },
        inputs: [
          { field: 'name', parameter: 'customerName', required: true },
          ...choiceInputs,
          { field: 'balance', parameter: 'balance', required: true },
        ],
      },
      runtime: {
        ...insert,
        fieldLabels,
        editorChoices,
        kind: 'insert',
        table,
        rootField: insertRoot,
        selections: [],
        parameters: [nameParameter, ...choiceParameters, balanceParameter],
        document:
          'mutation InsertGridCustomer($customerName: String!, $status: String, $tierId: Int, $balance: BigFloat!) { insertIntocustomersCollection(objects: [{name: $customerName, status: $status, tierId: $tierId, balance: $balance}]) { affectedCount records { id name active featured followUp status tierId balance } } }',
      },
      responseSchema,
    },
    {
      ...tierQuery,
      endpointName: 'Customer Tiers',
      spec: {
        kind: 'query',
        rootField: tierQueryRoot,
        selectionPaths: ['tierCode', 'tierTitle'],
        orderBy: [],
        inputs: [],
        pageSize: 10,
        conditions: { logic: 'and', items: [] },
      },
      runtime: {
        ...tierQuery,
        kind: 'query',
        table: 'customerTiers',
        rootField: tierQueryRoot,
        selections: [],
        parameters: [],
        pagination: { defaultSize: 10, maxSize: 20 },
        document:
          'query GridCustomerTiers($_wrFirst: Int, $_wrAfter: Cursor) { customerTiersCollection(first: $_wrFirst, after: $_wrAfter) { edges { node { tierCode tierTitle } } pageInfo { endCursor hasNextPage } } }',
      },
      responseSchema: {
        version: 1,
        root: {
          id: 'tier-rows',
          name: 'Response',
          path: '',
          kind: 'list',
          fieldType: 'list',
          nullable: false,
          children: [
            {
              id: 'row-tier-code',
              name: 'tierCode',
              path: '/*/tierCode',
              kind: 'field',
              fieldType: 'integer',
              nullable: false,
              children: [],
            },
            {
              id: 'row-tier-title',
              name: 'tierTitle',
              path: '/*/tierTitle',
              kind: 'field',
              fieldType: 'string',
              nullable: false,
              children: [],
            },
          ],
        },
      },
    },
  ];
}

function isHttpOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === value;
  } catch {
    return false;
  }
}

async function restGoPreviewFrame(window: BrowserWindow, url: string): Promise<WebFrameMain> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const frame = window.webContents.mainFrame.frames.find((candidate) => candidate.url === url);
    if (frame !== undefined) {
      const ready: unknown = await frame.executeJavaScript(
        `document.querySelector('[data-restgo-identity="true"]') !== null`,
        true,
      );
      if (ready === true) return frame;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`RestGO smoke timed out waiting for the sandboxed Preview frame ${url}.`);
}

async function rendererReady(window: BrowserWindow, expression: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const ready: unknown = await window.webContents.executeJavaScript(expression, true);
    if (ready === true) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`RestGO settings smoke timed out: ${expression}`);
}

const gridApplySelector = '.wr-data-grid-graphql-editor[open] [data-webrad-grid-action="apply"]';
const gridAutoSaveAttribute = 'data-graphql-auto-save';

async function hoverGridApply(window: BrowserWindow): Promise<void> {
  const selector = JSON.stringify(gridApplySelector);
  await rendererReady(window, `document.querySelector(${selector}) !== null`);
  const position: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const bounds = document.querySelector(${selector}).getBoundingClientRect();
      return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
    })()`,
    true,
  );
  if (
    typeof position !== 'object' ||
    position === null ||
    !('x' in position) ||
    !('y' in position) ||
    typeof position.x !== 'number' ||
    typeof position.y !== 'number'
  ) {
    throw new Error('Grid Apply button geometry is unavailable.');
  }
  const { debugger: devTools } = window.webContents;
  devTools.attach('1.3');
  try {
    await devTools.sendCommand('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: position.x,
      y: position.y,
    });
  } finally {
    if (devTools.isAttached()) devTools.detach();
  }
}

async function click(window: BrowserWindow, selector: string): Promise<void> {
  await rendererReady(
    window,
    `(() => {
      const button = document.querySelector(${JSON.stringify(selector)});
      if (!(button instanceof HTMLElement) || button.matches(':disabled')) return false;
      button.click();
      return true;
    })()`,
  );
}

async function setField(window: BrowserWindow, label: string, value: string): Promise<void> {
  await rendererReady(
    window,
    `(() => {
      const label = Array.from(document.querySelectorAll('.wr-restgo-runtime-settings label'))
        .find((item) => item.querySelector('input, select')?.getAttribute('aria-label') === ${JSON.stringify(label)}
          || item.querySelector('span')?.textContent?.trim() === ${JSON.stringify(label)});
      const control = label?.querySelector('input, select');
      if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement) || control.matches(':disabled')) return false;
      if (control.getClientRects().length === 0) return false;
      const prototype = control instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLSelectElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(control, ${JSON.stringify(value)});
      control.dispatchEvent(new Event('input', { bubbles: true }));
      control.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`,
  );
  await rendererReady(
    window,
    `Array.from(document.querySelectorAll('.wr-restgo-runtime-settings label'))
      .find((item) => item.querySelector('input, select')?.getAttribute('aria-label') === ${JSON.stringify(label)}
        || item.querySelector('span')?.textContent?.trim() === ${JSON.stringify(label)})
      ?.querySelector('input, select')?.value === ${JSON.stringify(value)}`,
  );
}

async function setIntegrationEnabled(window: BrowserWindow, enabled: boolean): Promise<void> {
  const selector = '.wr-restgo-runtime-settings .wr-restgo-settings-group input[type="checkbox"]';
  await rendererReady(
    window,
    `(() => {
      const control = document.querySelector(${JSON.stringify(selector)});
      if (!(control instanceof HTMLInputElement) || control.matches(':disabled')) return false;
      if (control.checked !== ${String(enabled)}) control.click();
      return control.checked === ${String(enabled)};
    })()`,
  );
  await rendererReady(
    window,
    `document.querySelector(${JSON.stringify(selector)})?.checked === ${String(enabled)}`,
  );
}

async function configurationApplied(window: BrowserWindow, enabled: boolean): Promise<void> {
  await rendererReady(
    window,
    `document.querySelector('.wr-restgo-workspace')?.getAttribute('aria-busy') === 'false'
      && document.querySelector('.wr-restgo-runtime-settings')?.textContent.includes('Up to date') === true
      && document.querySelector('.wr-restgo-runtime-settings button[type="submit"]')?.matches(':disabled') === true
      && document.querySelector('.wr-restgo-sidebar-instance .wr-restgo-dot')?.classList.contains('is-active') === ${String(enabled)}
      && document.querySelector('.wr-restgo-sidebar-instance small')?.textContent === 'https://restgo.example.test/backend'
      && document.querySelector('.wr-restgo-workspace [role="alert"]') === null`,
  );
}

async function openSettings(window: BrowserWindow): Promise<void> {
  await click(window, 'button[aria-label="RestGo integration"]');
  await click(window, '.wr-restgo-sidebar button:first-child');
  await openConnectionTab(window, 'application');
}

async function openConnectionTab(window: BrowserWindow, tab: string): Promise<void> {
  await click(window, `.wr-restgo-connection [role="tab"][id$="-tab-${tab}"]`);
}

async function assertConnectionPane(
  window: BrowserWindow,
  selector: string,
  fieldPairs: readonly (readonly [string, string])[],
  narrow: boolean,
): Promise<void> {
  await rendererReady(
    window,
    `(() => {
      const connection = document.querySelector('.wr-restgo-connection');
      const body = connection?.closest('.wr-restgo-workspace-body');
      const header = connection?.querySelector('.wr-restgo-panel-header');
      const active = header?.querySelector('[aria-selected="true"]');
      const panel = connection?.querySelector('[role="tabpanel"]');
      const section = panel?.querySelector(${JSON.stringify(selector)});
      const scroll = section?.querySelector('.wr-restgo-panel-scroll') ?? section?.closest('.wr-restgo-panel-scroll');
      const icon = section?.querySelector('.wr-restgo-connection-heading > .wr-icon');
      if (!body || !header || !panel || !active || !section || !scroll ||
        !(icon instanceof SVGSVGElement) || section.closest('[hidden]')) return false;
      if (active.id !== panel.getAttribute('aria-labelledby') ||
        [...panel.querySelectorAll('.wr-restgo-connection-section')]
          .filter(item => !item.closest('[hidden]')).length !== 1 ||
        panel.getBoundingClientRect().top < header.getBoundingClientRect().bottom - 1 ||
        Math.abs(connection.getBoundingClientRect().width - body.clientWidth) > 2) return false;
      const iconBounds = icon.getBoundingClientRect();
      const iconStyle = getComputedStyle(icon);
      if (Math.abs(iconBounds.width - 24) > 1 || Math.abs(iconBounds.height - 24) > 1 ||
        iconStyle.backgroundColor !== 'rgba(0, 0, 0, 0)' || iconStyle.backgroundImage !== 'none' ||
        iconStyle.padding !== '0px' || icon.getAttribute('aria-hidden') !== 'true') return false;
      const twoColumns = body.clientWidth >= 760;
      if (twoColumns === ${String(narrow)}) return false;
      const fieldsFit = ${JSON.stringify(fieldPairs)}.every(pair => {
        const fields = pair.map(selector => section.querySelector(selector));
        if (!fields.every(field => field instanceof HTMLElement && field.getClientRects().length > 0 &&
          Math.abs(field.getBoundingClientRect().width - field.closest('label').getBoundingClientRect().width) <= 2)) return false;
        const [left, right] = fields.map(field => field.getBoundingClientRect());
        return Math.abs(right.width - left.width) <= 2 && (twoColumns
          ? right.left >= left.right - 1 && Math.abs(right.top - left.top) <= 2
          : right.top >= left.bottom - 1 && Math.abs(right.left - left.left) <= 2);
      });
      const footer = section.querySelector('.wr-restgo-panel-footer');
      if (footer && (Math.abs(footer.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom) > 1 ||
        scroll.getBoundingClientRect().bottom > footer.getBoundingClientRect().top + 1)) return false;
      return fieldsFit && [body, panel, section, scroll].every(element => element.scrollWidth <= element.clientWidth + 1);
    })()`,
  );
}

async function connectionLayoutEvidence(
  window: BrowserWindow,
  screenshotPath: string,
): Promise<string> {
  const [originalWidth, originalHeight] = window.getContentSize();
  const [minimumWidth, minimumHeight] = window.getMinimumSize();
  if (
    originalWidth === undefined ||
    originalHeight === undefined ||
    minimumWidth === undefined ||
    minimumHeight === undefined
  )
    throw new Error('RestGO Connection smoke could not read the original window dimensions.');
  const narrowPath = screenshotPath.replace(/\.png$/, '-narrow.png');
  const toolsPath = screenshotPath.replace(/\.png$/, '-narrow-tools.png');
  const desktopToolsPath = screenshotPath.replace(/\.png$/, '-desktop-tools.png');
  const desktopSessionPath = screenshotPath.replace(/\.png$/, '-desktop-session.png');
  const narrowSessionPath = screenshotPath.replace(/\.png$/, '-narrow-session.png');
  const desktopLoginPath = screenshotPath.replace(/\.png$/, '-desktop-login.png');
  const narrowLoginPath = screenshotPath.replace(/\.png$/, '-narrow-login.png');
  try {
    window.setMinimumSize(1, 1);
    for (const [width, height, narrow, outputPath] of [
      [1440, 900, false, screenshotPath],
      [900, 800, true, narrowPath],
    ] as const) {
      await resizeSmokeViewport(window, { width, height });
      await openConnectionTab(window, 'development');
      await rendererReady(
        window,
        `(() => {
          const form = document.querySelector('details.wr-restgo-development-form');
          const summary = form?.querySelector('summary');
          if (!(form instanceof HTMLDetailsElement) || !(summary instanceof HTMLElement)) return false;
          if (!form.open) summary.click();
          return form.open;
        })()`,
      );
      await assertConnectionPane(
        window,
        '.wr-restgo-development-login',
        [
          [
            '.wr-restgo-login-fields input[type="email"]',
            '.wr-restgo-login-fields input[type="password"]',
          ],
        ],
        narrow,
      );
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-login-fields').scrollIntoView({ block: 'center' })`,
        true,
      );
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      const loginScreenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        `RestGO Connection ${narrow ? 'narrow' : 'desktop'} development login`,
      );
      await fs.writeFile(narrow ? narrowLoginPath : desktopLoginPath, loginScreenshot.toPNG());
      await rendererReady(
        window,
        `(() => {
          const form = document.querySelector('details.wr-restgo-development-form');
          const summary = form?.querySelector('summary');
          if (!(form instanceof HTMLDetailsElement) || !(summary instanceof HTMLElement)) return false;
          if (form.open) summary.click();
          return !form.open;
        })()`,
      );
      await openConnectionTab(window, 'application');
      await assertConnectionPane(
        window,
        '.wr-restgo-runtime-settings',
        [
          [
            '.wr-restgo-api-defaults input[type="password"]',
            '.wr-restgo-api-defaults input[type="text"]',
          ],
          ['.wr-restgo-session-settings select', '.wr-restgo-session-settings input[type="text"]'],
        ],
        narrow,
      );
      await rendererReady(
        window,
        `(() => {
          const application = document.querySelector('.wr-restgo-runtime-settings');
          const url = application?.querySelector('input[type="url"]');
          return application?.querySelector('h2')?.textContent === 'Application connection' &&
            application.textContent.includes('Project settings') &&
            url?.value === 'https://restgo.example.test/backend' &&
            url.getBoundingClientRect().height >= 30 && parseFloat(getComputedStyle(url).fontSize) >= 12;
        })()`,
      );
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-runtime-settings').scrollIntoView({ block: 'start' })`,
        true,
      );
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      const screenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        `RestGO Connection ${narrow ? 'narrow' : 'desktop'}`,
      );
      await fs.writeFile(outputPath, screenshot.toPNG());
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-session-settings').scrollIntoView({ block: 'start' })`,
        true,
      );
      const sessionScreenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        `RestGO Connection ${narrow ? 'narrow' : 'desktop'} user session`,
      );
      await fs.writeFile(
        narrow ? narrowSessionPath : desktopSessionPath,
        sessionScreenshot.toPNG(),
      );
      await openConnectionTab(window, 'administration');
      await assertConnectionPane(window, '.wr-restgo-admin-settings', [], narrow);
      await rendererReady(
        window,
        `document.querySelector('.wr-restgo-admin-settings')?.textContent.includes('IDE only') === true`,
      );
      const toolsScreenshot = await capturePresentedSmokePage(
        window,
        Date.now() + 10_000,
        `RestGO Connection ${narrow ? 'narrow' : 'desktop'} IDE tools`,
      );
      await fs.writeFile(narrow ? toolsPath : desktopToolsPath, toolsScreenshot.toPNG());
    }
  } finally {
    try {
      await resizeSmokeViewport(window, { width: originalWidth, height: originalHeight });
      await openConnectionTab(window, 'application');
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-restgo-runtime-settings')?.scrollIntoView({ block: 'start' })`,
        true,
      );
    } finally {
      window.setMinimumSize(minimumWidth, minimumHeight);
    }
  }
  return `${narrowPath}, ${desktopSessionPath}, ${narrowSessionPath}, ${desktopToolsPath}, ${toolsPath}, ${desktopLoginPath}, ${narrowLoginPath}`;
}

async function saveProject(window: BrowserWindow, projectPath: string): Promise<void> {
  await click(window, '.wr-restgo-runtime-settings button[type="submit"]');
  await rendererReady(
    window,
    `document.querySelector('.wr-restgo-runtime-settings button[type="submit"]')?.textContent?.includes('Apply configuration') === true
      && document.querySelector('body > .wr-restgo-notice[role="status"]')?.textContent?.includes('Configuration applied to the project.') === true
      && document.querySelector('.wr-restgo-runtime-settings')?.textContent?.includes(
        globalThis.webrad.platform === 'darwin' ? 'Save the project (Cmd+S)' : 'Save the project (Ctrl+S)'
      ) === true`,
  );
  await configurationApplied(window, true);
  await window.webContents.send('webrad:menu-command', 'file.save');
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const manifest = JSON.parse(await fs.readFile(projectPath, 'utf8')) as unknown;
    if (typeof manifest === 'object' && manifest !== null) {
      const settings: unknown = Reflect.get(manifest, 'settings');
      const restGo: unknown =
        typeof settings === 'object' && settings !== null
          ? Reflect.get(settings, 'restGo')
          : undefined;
      if (
        typeof restGo === 'object' &&
        restGo !== null &&
        Reflect.get(restGo, 'enabled') === true &&
        Reflect.get(restGo, 'baseUrl') === 'https://restgo.example.test/backend' &&
        Reflect.get(restGo, 'apiVersion') === 1 &&
        Reflect.get(restGo, 'defaultDatabase') === 'clientes' &&
        Reflect.get(restGo, 'sessionStorage') === 'memory' &&
        Reflect.get(restGo, 'apiToken') === 'rgo.settings-smoke'
      )
        return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('RestGO settings were not persisted to the project file.');
}

/** Exercises real renderer controls and disk persistence on the isolated smoke fixture. */
/** Exercises workspace controls and disk persistence on the isolated smoke fixture. */
export async function runRestGoSettingsSmoke(
  window: BrowserWindow,
  { projectPath, log }: RestGoSettingsSmokeOptions,
): Promise<void> {
  await openSettings(window);
  await rendererReady(
    window,
    `document.querySelector('.wr-restgo-api-defaults input[type="password"]')?.getClientRects().length > 0
      && document.querySelector('.wr-restgo-api-defaults input[type="text"]')?.getClientRects().length > 0
      && document.querySelector('.wr-restgo-session-settings select')?.getClientRects().length > 0
      && document.querySelector('.wr-restgo-session-settings input[type="text"]')?.getClientRects().length > 0`,
  );
  await setIntegrationEnabled(window, true);
  await setField(window, 'RestGO instance URL', 'https://restgo.example.test/backend');
  await setField(window, 'Application API token', 'rgo.settings-smoke');
  await setField(window, 'Default database slug', 'clientes');
  await setField(window, 'Session storage', 'memory');
  await click(window, '.wr-restgo-sidebar button:nth-child(2)');
  await click(window, '.wr-restgo-sidebar button:first-child');
  await rendererReady(
    window,
    `Array.from(document.querySelectorAll('.wr-restgo-runtime-settings input')).some(input => input.value === 'https://restgo.example.test/backend')`,
  );
  const screenshotPath = path.resolve('node_modules', '.cache', 'webrad-restgo-settings.png');
  await rendererReady(
    window,
    `document.querySelector('.wr-restgo-api-defaults input[type="password"]')?.getClientRects().length > 0
      && document.querySelector('.wr-restgo-api-defaults input[type="text"]')?.getClientRects().length > 0
      && document.querySelector('.wr-restgo-session-settings select')?.getClientRects().length > 0
      && document.querySelector('.wr-restgo-session-settings input[type="text"]')?.getClientRects().length > 0`,
  );
  const narrowScreenshots = await connectionLayoutEvidence(window, screenshotPath);
  log(
    `renderer RestGO connection layout passed: application, administration and development login tabs; fixed application footer; visible API defaults and session settings; desktop and narrow geometry; screenshots ${screenshotPath}, ${narrowScreenshots}`,
  );
  await saveProject(window, projectPath);
  await click(window, 'button[aria-label="Project Explorer"]');
  await openSettings(window);
  await rendererReady(
    window,
    `Array.from(document.querySelectorAll('.wr-restgo-runtime-settings input')).some(input => input.type === 'password' && input.value === 'rgo.settings-smoke')`,
  );
  await setField(window, 'RestGO instance URL', 'https://draft.example.test');
  await setField(window, 'Application API token', 'rgo.unsaved-token');
  await rendererReady(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state')?.includes('Pending edits') === true`,
  );
  await window.webContents.executeJavaScript(
    `(() => {
    window.__webradRestGoCloseGuard = { original: window.confirm, messages: [] };
    window.confirm = message => { window.__webradRestGoCloseGuard.messages.push(message); return false; };
  })()`,
    true,
  );
  try {
    window.webContents.send('webrad:menu-command', 'file.closeProject');
    await rendererReady(
      window,
      `window.__webradRestGoCloseGuard.messages.some(message => message.includes('RestGo'))
      && document.querySelector('.wr-restgo-workspace') !== null
      && Array.from(document.querySelectorAll('.wr-restgo-runtime-settings input')).some(input => input.value === 'https://draft.example.test')`,
    );
  } finally {
    await window.webContents.executeJavaScript(
      `(() => {
      window.confirm = window.__webradRestGoCloseGuard.original;
      delete window.__webradRestGoCloseGuard;
    })()`,
      true,
    );
  }
  log('renderer RestGO pending draft close protection passed');
  const manifest = JSON.parse(await fs.readFile(projectPath, 'utf8')) as {
    settings?: { restGo?: Record<string, unknown> };
  };
  if (
    manifest.settings?.restGo?.baseUrl !== 'https://restgo.example.test/backend' ||
    manifest.settings.restGo.apiToken !== 'rgo.settings-smoke'
  )
    throw new Error('Unapplied workspace edits changed the saved RestGO settings.');
  await setField(window, 'RestGO instance URL', 'https://restgo.example.test/backend');
  await setField(window, 'Application API token', 'rgo.settings-smoke');
  await setIntegrationEnabled(window, false);
  await click(window, '.wr-restgo-runtime-settings button[type="submit"]');
  await configurationApplied(window, false);
  await click(window, 'button[aria-label="Project Explorer"]');
  log(
    `renderer RestGO workspace passed: first apply confirmation, disk persistence, reopen and unapplied draft isolation; screenshot ${screenshotPath}`,
  );
}

/** Verifies page Interaction authoring and persistence through the actual IDE renderer. */
export async function runRestGoPageEventsSmoke(
  window: BrowserWindow,
  { projectPath, log }: RestGoSettingsSmokeOptions,
): Promise<void> {
  await click(window, 'button[aria-label="Design"]');
  await click(window, '[role="treeitem"][data-component-id="hello-webrad-component-form-main-v1"]');
  await click(window, 'button[role="tab"][aria-label="Events"]');
  await rendererReady(
    window,
    `Array.from(document.querySelectorAll('.wr-inspector-event-row label'))
    .some((label) => label.textContent === 'OnUnauthenticated')`,
  );
  const screenshotPath = path.resolve('node_modules', '.cache', 'webrad-restgo-page-events.png');
  await window.webContents.executeJavaScript(
    'new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
    true,
  );
  await new Promise((resolve) => setTimeout(resolve, 150));
  await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
  await fs.writeFile(screenshotPath, (await window.webContents.capturePage()).toPNG());
  for (const name of ['OnLogin', 'OnLogout', 'OnUnauthenticated']) {
    if (name !== 'OnLogin') {
      await click(window, 'button[aria-label="Design"]');
      await click(window, 'button[role="tab"][aria-label="Events"]');
    }
    await rendererReady(
      window,
      `(() => {
      const row = Array.from(document.querySelectorAll('.wr-inspector-event-row'))
        .find((row) => row.querySelector('label')?.textContent === ${JSON.stringify(name)});
      if (!row) return false;
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      return true;
    })()`,
    );
    await rendererReady(window, `document.querySelector('.monaco-editor') !== null`);
    if (name === 'OnUnauthenticated') {
      // This smoke verifies persistence of a working binding; empty stubs are pruned on Save.
      // The editor DOM mounts before event navigation restores the model, caret and focus.
      await rendererReady(window, monacoHandlerInputReadyExpression('indexUnauthenticated'));
      window.webContents.focus();
      await window.webContents.insertText('return;');
      await rendererReady(
        window,
        `document.querySelector('.monaco-editor')?.textContent?.includes('return;') === true`,
      );
    }
  }
  await window.webContents.send('webrad:menu-command', 'file.save');
  const pagePath = path.join(path.dirname(projectPath), 'pages', 'index.wrpage');
  const sourcePath = path.join(path.dirname(projectPath), 'pages', 'index.ts');
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const model = JSON.parse(await fs.readFile(pagePath, 'utf8')) as {
      rootComponentId: string;
      components: Array<{ id: string; events: Record<string, string> }>;
    };
    const root = model.components.find((component) => component.id === model.rootComponentId);
    const source = await fs.readFile(sourcePath, 'utf8');
    if (
      root?.events.OnLogin === 'indexLogin' &&
      root.events.OnLogout === 'indexLogout' &&
      root.events.OnUnauthenticated === 'indexUnauthenticated' &&
      source.includes('CustomEvent<WebPageLoginEventDetail>') &&
      source.includes('CustomEvent<WebPageLogoutEventDetail>') &&
      source.includes('async indexUnauthenticated(sender: WebPage, event: Event): Promise<void>') &&
      source.includes('const { user } = event.detail;')
    ) {
      log(
        `renderer RestGO page Interaction passed: typed handlers and saved bindings; screenshot ${screenshotPath}`,
      );
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('RestGO page Interaction handlers or event bindings were not saved.');
}

/** Checks generated browser output against a local fixture of the documented HTTP contracts. */
export async function runRestGoBrowserSmoke(
  log: (message: string) => void,
  ideWindow?: BrowserWindow,
): Promise<void> {
  const calls: string[] = [];
  const downloadFileName = 'webrad-component-download.txt';
  const downloadChunk = 'WebRAD File Download smoke payload.\n'.repeat(2048);
  const downloadBytes = Buffer.byteLength(downloadChunk) * 2;
  let completeDownloadResponse: (() => void) | undefined;
  const requests: Array<{
    method: string;
    route: string;
    origin: string;
    authorization: string | undefined;
    contentType: string | undefined;
    body?: Record<string, unknown>;
  }> = [];
  const preflights: Array<{ route: string; origin: string; headers: string }> = [];
  let revoked = false;
  let rotation = 0;
  let accessExpired = false;
  let forcedExpiry = false;
  let currentPassword = 'senha-de-teste';
  let recoveryReturnUrl = '';
  let recoveryToken = '';
  let recoverySequence = 0;
  const consumedRecoveryTokens = new Set<string>();
  const token = (): string => `smoke-user-jwt-${String(rotation)}`;
  const refreshToken = (): string => `rgr_${String(rotation).padStart(43, '0')}`;
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'cliente@example.test',
    fullName: 'Cliente',
    avatarUrl: null,
    active: true,
    emailConfirmed: true,
    privilegeTag: 'financeiro',
  };
  let holdNextPrivilegeSession = false;
  let capturePrivilegeSession!: (release: () => void) => void;
  const heldPrivilegeSession = new Promise<() => void>((resolve) => {
    capturePrivilegeSession = resolve;
  });
  const fileId = '00000000-0000-4000-8000-000000000002';
  const paymentAttempts = new Map<
    string,
    {
      id: string;
      sourceKey: string;
      mode: 'payment' | 'subscription';
      idempotencyKey: string;
      reads: number;
      canceled: boolean;
      opened: boolean;
      confirmationReads: number;
    }
  >();
  const paymentNavigations: string[] = [];
  const paymentHistoryCursors: string[] = [];
  const graphQLRows = [
    {
      id: 1,
      name: 'Grid Alpha',
      active: true,
      featured: false,
      followUp: '2026-11-20',
      balance: '1234.565',
      status: 'trial',
      tierId: 1001,
    },
    {
      id: 2,
      name: 'Grid Beta',
      active: false,
      featured: true,
      followUp: '2026-11-23',
      balance: '-12.3',
      status: 'member',
      tierId: 2002,
    },
  ];
  const graphQLMutations: {
    readonly rowId: unknown;
    readonly name: unknown;
    readonly featured: unknown;
    readonly followUp: unknown;
    readonly status: unknown;
    readonly tierId: unknown;
  }[] = [];
  const graphQLInsertions: Readonly<Record<string, unknown>>[] = [];
  const historicalPaymentId = '00000000-0000-4000-8000-000000000009';
  const paymentResponse = (slug: string) => {
    const attempt = paymentAttempts.get(slug);
    if (!attempt) throw new Error('Missing payment fixture attempt.');
    const ready = attempt.reads >= 2;
    const settled = attempt.opened && attempt.reads >= 3;
    return {
      id: attempt.id,
      mode: attempt.mode,
      status: settled ? (attempt.mode === 'payment' ? 'succeeded' : 'active') : 'pending',
      checkoutState: ready ? 'completed' : 'pending',
      checkoutUrl: ready && !settled ? `https://checkout.example.test/${slug}` : undefined,
      synchronizationPending: settled && attempt.confirmationReads < 2,
      providerName: slug === 'stripe-smoke' ? 'stripe' : 'asaas',
      provider: {
        status: settled ? (attempt.mode === 'payment' ? 'succeeded' : 'active') : 'pending',
        subscriptionId: settled && attempt.mode === 'subscription' ? 'sub_fixture' : undefined,
        periodEnd: settled && attempt.mode === 'subscription' ? '2030-01-01T00:00:00Z' : undefined,
        cancelAtPeriodEnd: attempt.canceled,
      },
    };
  };
  const session = () => ({
    token: token(),
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    refreshToken: refreshToken(),
    refreshExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
    user,
  });
  const file = {
    id: fileId,
    ownerId: user.id,
    ownerEmail: user.email,
    originalName: 'documento.txt',
    contentType: 'text/plain',
    sizeBytes: 12,
    isPublic: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    downloadUrl: `/storage/files/${fileId}/download`,
  };
  const server = createServer(async (request, response) => {
    const origin = request.headers.origin;
    if (typeof origin !== 'string' || !isHttpOrigin(origin)) {
      response.writeHead(403).end();
      return;
    }
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    response.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, Range, X-RestGo-Pagination',
    );
    const route = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (request.method === 'GET' && route === '/file-download') {
      response.writeHead(200, {
        'Content-Type': 'text/plain',
        'Content-Disposition': `attachment; filename="${downloadFileName}"`,
        'Access-Control-Expose-Headers': 'Content-Disposition',
        'Content-Length': downloadBytes,
      });
      response.write(downloadChunk);
      completeDownloadResponse = () => response.end(downloadChunk);
      return;
    }
    if (request.method === 'OPTIONS') {
      response.setHeader('Access-Control-Max-Age', '0');
      preflights.push({
        route,
        origin,
        headers: request.headers['access-control-request-headers'] ?? '',
      });
      response.writeHead(204).end();
      return;
    }
    calls.push(`${request.method ?? ''} ${route}`);
    const capturedRequest = {
      method: request.method ?? '',
      route,
      origin,
      authorization: request.headers.authorization,
      contentType: request.headers['content-type'],
      body: undefined as Record<string, unknown> | undefined,
    };
    requests.push(capturedRequest);
    response.setHeader('Content-Type', 'application/json');
    if (route === '/cors/renderer') {
      if (request.method === 'POST') {
        const chunks: Buffer[] = [];
        for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
        capturedRequest.body = body;
        if (body.source !== 'api-client-renderer') {
          response.writeHead(400).end(JSON.stringify({ error: 'Renderer JSON body mismatch' }));
          return;
        }
        response.end(JSON.stringify({ origin, body }));
        return;
      }
      if (
        request.method === 'GET' &&
        request.headers.authorization === 'Bearer renderer-cors-smoke'
      ) {
        response.end(JSON.stringify({ origin, authorization: request.headers.authorization }));
        return;
      }
      response.writeHead(400).end(JSON.stringify({ error: 'Renderer Authorization mismatch' }));
      return;
    }
    if (route === '/auth/users' && request.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      capturedRequest.body = body;
      if (
        request.headers.authorization !== undefined ||
        typeof body.email !== 'string' ||
        body.password !== 'senha-de-teste' ||
        'admin' in body
      ) {
        response
          .writeHead(400)
          .end(JSON.stringify({ error: 'Expected anonymous common-user registration' }));
        return;
      }
      response.writeHead(201).end(
        JSON.stringify({
          ...user,
          id: 'registered-user',
          email: body.email,
          fullName: body.fullName ?? body.email,
          ...(typeof body.tag === 'string' ? { tag: body.tag } : {}),
          ...(typeof body.filter === 'string' ? { filter: body.filter } : {}),
          createdAt: '2026-10-04T00:00:00Z',
          updatedAt: '2026-10-04T00:00:00Z',
        }),
      );
      return;
    }
    if (
      (route === '/auth/password-reset/request' || route === '/auth/password-reset/confirm') &&
      request.method === 'POST'
    ) {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      capturedRequest.body = body;
      if (request.headers.authorization !== undefined) {
        response.writeHead(400).end(JSON.stringify({ error: 'Recovery must be anonymous' }));
        return;
      }
      if (route.endsWith('/request')) {
        if (typeof body.email !== 'string' || typeof body.url !== 'string') {
          response
            .writeHead(400)
            .end(JSON.stringify({ error: 'Expected recovery email and return URL' }));
          return;
        }
        recoveryReturnUrl = body.url;
        recoveryToken = `smoke-password-reset-${++recoverySequence}`;
      } else {
        if (body.token !== recoveryToken || consumedRecoveryTokens.has(recoveryToken)) {
          response
            .writeHead(400)
            .end(JSON.stringify({ error: 'Invalid or expired recovery link' }));
          return;
        }
        if (typeof body.password !== 'string' || body.password.length < 8) {
          response.writeHead(400).end(JSON.stringify({ error: 'Password is too short' }));
          return;
        }
        consumedRecoveryTokens.add(recoveryToken);
        currentPassword = body.password;
        revoked = true;
      }
      response.end(JSON.stringify({ success: true }));
      return;
    }
    if (route === '/auth/token' && request.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      capturedRequest.body = body;
      if (
        body.email !== user.email ||
        body.password !== currentPassword ||
        request.headers.authorization !== undefined
      ) {
        response.writeHead(401).end(JSON.stringify({ error: 'Invalid credentials' }));
        return;
      }
      revoked = false;
      response.end(JSON.stringify(session()));
      return;
    }
    if (route === '/auth/refresh' && request.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      capturedRequest.body = body;
      if (
        request.headers.authorization !== undefined ||
        body.refreshToken !== refreshToken() ||
        revoked ||
        Object.keys(body).length !== 1
      ) {
        response.writeHead(401).end(JSON.stringify({ error: 'Invalid or consumed refresh token' }));
        return;
      }
      // Leave both browser processes enough time to contend for the same real Web Lock.
      await new Promise((resolve) => setTimeout(resolve, 100));
      if (body.refreshToken !== refreshToken()) {
        response.writeHead(401).end(JSON.stringify({ error: 'Consumed refresh token' }));
        return;
      }
      rotation++;
      accessExpired = false;
      user.fullName = `Cliente ${String(rotation)}`;
      response.end(JSON.stringify(session()));
      return;
    }
    if (route === '/v2/demo/anonymous' && request.method === 'GET') {
      if (request.headers.authorization !== 'rgo.browser-smoke') {
        response.writeHead(401).end(JSON.stringify({ error: 'Expected raw application token' }));
        return;
      }
      response.end(JSON.stringify({ success: true, data: [{ anonymous: true }] }));
      return;
    }

    if (route === '/v2/demo/list' && !forcedExpiry) {
      forcedExpiry = true;
      accessExpired = true;
    }
    if (request.headers.authorization !== `Bearer ${token()}` || revoked || accessExpired) {
      response.writeHead(401).end(JSON.stringify({ error: 'Invalid session' }));
      return;
    }
    if (route === '/smoke/privilege/hold' && request.method === 'POST') {
      holdNextPrivilegeSession = true;
      response.writeHead(204).end();
      return;
    }
    if (route === '/smoke/privilege/release' && request.method === 'POST') {
      const release = await heldPrivilegeSession;
      release();
      response.writeHead(204).end();
      return;
    }
    if (route === '/smoke/privilege' && request.method === 'POST') {
      if (user.privilegeTag === 'financeiro') await heldPrivilegeSession;
      user.privilegeTag = user.privilegeTag === 'financeiro' ? 'usuario' : 'financeiro';
      response.end(JSON.stringify({ privilegeTag: user.privilegeTag }));
      return;
    }
    if (route === '/gql/demo' && request.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        readonly operationName?: string;
        readonly variables?: Readonly<Record<string, unknown>>;
      };
      capturedRequest.body = body;
      const variables = body.variables ?? {};
      if (body.operationName === 'GridCustomerTiers') {
        const secondPage = variables._wrAfter === 'tier-cursor-1';
        response.end(
          JSON.stringify({
            data: {
              customerTiersCollection: {
                edges: secondPage
                  ? [{ node: { tierCode: 2002, tierTitle: 'Premium tier' } }]
                  : [{ node: { tierCode: 1001, tierTitle: 'Standard tier' } }],
                pageInfo: {
                  endCursor: secondPage ? null : 'tier-cursor-1',
                  hasNextPage: !secondPage,
                },
              },
            },
          }),
        );
        return;
      }
      if (body.operationName === 'GridCustomers') {
        const rows =
          variables.customerId === undefined
            ? graphQLRows
            : graphQLRows.filter(({ id }) => id === variables.customerId);
        const start = variables._wrAfter === 'grid-cursor-1' ? 1 : 0;
        const end = Math.min(rows.length, start + Number(variables._wrFirst));
        response.end(
          JSON.stringify({
            data: {
              customersCollection: {
                edges: rows.slice(start, end).map((node) => ({ node })),
                pageInfo: {
                  endCursor: end === 1 ? 'grid-cursor-1' : null,
                  hasNextPage: end < rows.length,
                },
                totalCount: rows.length,
              },
            },
          }),
        );
        return;
      }
      if (body.operationName === 'UpdateGridCustomer') {
        const row = graphQLRows.find(({ id }) => id === variables.customerId);
        const { customerName: name, featured, followUp, status, tierId } = variables;
        graphQLMutations.push({
          rowId: variables.customerId,
          name,
          featured,
          followUp,
          status,
          tierId,
        });
        if (row !== undefined && typeof name === 'string') {
          row.name = name;
          if (typeof featured === 'boolean') row.featured = featured;
          if (typeof followUp === 'string') row.followUp = followUp;
          if (typeof status === 'string') row.status = status;
          if (typeof tierId === 'number') row.tierId = tierId;
          response.end(
            JSON.stringify({
              data: { updatecustomersCollection: { affectedCount: 1, records: [row] } },
            }),
          );
          return;
        }
      }
      if (body.operationName === 'InsertGridCustomer') {
        graphQLInsertions.push(variables);
        const { customerName: name, status, tierId, balance } = variables;
        if (
          typeof name === 'string' &&
          typeof status === 'string' &&
          typeof tierId === 'number' &&
          typeof balance === 'string'
        ) {
          const row = {
            id: 3,
            name,
            status,
            tierId,
            active: true,
            featured: false,
            followUp: '2026-12-03',
            balance,
          };
          graphQLRows.push(row);
          response.end(
            JSON.stringify({
              data: { insertIntocustomersCollection: { affectedCount: 1, records: [row] } },
            }),
          );
          return;
        }
      }
      response
        .writeHead(400)
        .end(JSON.stringify({ errors: [{ message: 'Unknown GraphQL fixture operation' }] }));
      return;
    }
    if (route.startsWith('/payment/')) {
      const parts = route.split('/');
      const slug = parts[2] ?? '';
      if (slug !== 'stripe-smoke' && slug !== 'asaas-smoke') {
        response.writeHead(404).end(JSON.stringify({ error: 'Unknown gateway' }));
        return;
      }
      if (request.method === 'POST' && parts[3] === 'checkouts') {
        const chunks: Buffer[] = [];
        for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
        capturedRequest.body = body;
        const mode = slug === 'stripe-smoke' ? 'payment' : 'subscription';
        const sourceKey = mode === 'payment' ? '9007199254740993' : 'subscription-order';
        if (
          Object.keys(body).length !== 3 ||
          body.sourceKey !== sourceKey ||
          body.mode !== mode ||
          typeof body.idempotencyKey !== 'string'
        ) {
          response.writeHead(400).end(JSON.stringify({ error: 'Invalid customer checkout input' }));
          return;
        }
        const prior = paymentAttempts.get(slug);
        if (prior && prior.idempotencyKey !== body.idempotencyKey) {
          response
            .writeHead(409)
            .end(JSON.stringify({ error: 'Checkout retry changed idempotency key' }));
          return;
        }
        if (!prior)
          paymentAttempts.set(slug, {
            id:
              mode === 'payment'
                ? '00000000-0000-4000-8000-000000000010'
                : '00000000-0000-4000-8000-000000000011',
            sourceKey,
            mode,
            idempotencyKey: body.idempotencyKey,
            reads: 0,
            canceled: false,
            opened: false,
            confirmationReads: 0,
          });
        const operation = paymentResponse(slug);
        response
          .writeHead(operation.checkoutState === 'pending' ? 202 : 200)
          .end(JSON.stringify(operation));
        return;
      }
      const attempt = paymentAttempts.get(slug);
      if (!attempt) {
        response.writeHead(404).end(JSON.stringify({ error: 'Unknown operation' }));
        return;
      }
      if (request.method === 'GET' && parts.length === 4 && parts[3] === 'operations') {
        const cursor =
          new URL(request.url ?? '/', 'http://localhost').searchParams.get('before') ?? '';
        paymentHistoryCursors.push(cursor);
        if (cursor !== '' && cursor !== attempt.id) {
          response.writeHead(400).end(JSON.stringify({ error: 'Invalid history cursor' }));
          return;
        }
        const operation = paymentResponse(slug);
        response.end(
          JSON.stringify({
            data:
              cursor === ''
                ? [{ ...operation, checkoutUrl: undefined }]
                : [
                    {
                      ...operation,
                      id: historicalPaymentId,
                      status: 'succeeded',
                      checkoutState: 'completed',
                      checkoutUrl: undefined,
                      synchronizationPending: false,
                      provider: { status: 'succeeded', cancelAtPeriodEnd: false },
                    },
                  ],
            nextCursor: cursor === '' ? attempt.id : '',
          }),
        );
        return;
      }
      if (parts[3] !== 'operations' || parts[4] !== attempt.id) {
        response.writeHead(404).end(JSON.stringify({ error: 'Operation ownership mismatch' }));
        return;
      }
      if (request.method === 'POST' && parts[5] === 'cancel') {
        if (attempt.mode !== 'subscription' || !attempt.opened || attempt.reads < 3) {
          response.writeHead(409).end(JSON.stringify({ error: 'Subscription unavailable' }));
          return;
        }
        attempt.canceled = true;
      } else if (request.method === 'GET' && parts.length === 5) {
        attempt.reads++;
        if (attempt.opened && attempt.reads >= 3) attempt.confirmationReads++;
      } else {
        response.writeHead(404).end(JSON.stringify({ error: 'Unknown payment action' }));
        return;
      }
      const operation = paymentResponse(slug);
      response
        .writeHead(operation.checkoutState === 'pending' ? 202 : 200)
        .end(JSON.stringify(operation));
      return;
    }
    if (route === '/auth/privileges' && request.method === 'GET') {
      response.end(
        JSON.stringify([
          { tag: 'financeiro', name: 'Financeiro', description: 'Finance reports' },
          { tag: 'usuario', name: 'Usuário', description: '' },
        ]),
      );
    } else if (route === '/auth/session') {
      const body = JSON.stringify({ success: true, user });
      response.setHeader('Cache-Control', 'no-store');
      if (holdNextPrivilegeSession) {
        holdNextPrivilegeSession = false;
        capturePrivilegeSession(() => response.end(body));
      } else response.end(body);
    } else if (route === '/auth/logout' && request.method === 'POST') {
      revoked = true;
      response.end(JSON.stringify({ success: true }));
    } else if (route === '/storage/files' && request.method === 'POST') {
      const contentType = request.headers['content-type'] ?? '';
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
      const body = Buffer.concat(chunks).toString('utf8');
      if (
        !contentType.includes('multipart/form-data; boundary=') ||
        !body.includes('name="file"') ||
        !body.includes('Olá RestGO')
      ) {
        response.writeHead(400).end(JSON.stringify({ error: 'Expected a real multipart file' }));
        return;
      }
      response.writeHead(201).end(JSON.stringify(file));
    } else if (route === `/storage/files/${fileId}/download`) {
      response.setHeader('Content-Type', 'text/plain');
      response.end('Olá RestGO');
    } else if (route === `/storage/files/${fileId}` && request.method === 'DELETE') {
      response.writeHead(204).end();
    } else if (route === '/v2/demo/list' && request.method === 'GET') {
      response.end(
        JSON.stringify({
          success: true,
          data: [{ id: 42, nome: 'Cliente' }],
          page: 1,
          total_pages: 1,
        }),
      );
    } else response.writeHead(404).end(JSON.stringify({ error: 'Unknown fixture route' }));
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string')
    throw new Error('RestGO smoke fixture has no port.');
  const baseUrl = `http://127.0.0.1:${String(address.port)}`;
  const ownerId = -2;
  let window: BrowserWindow | null = null;
  let otherWindow: BrowserWindow | null = null;
  let iframeWindow: BrowserWindow | null = null;
  let harnessPreviewUrl: string | undefined;
  const harness = createServer((_request, response) => {
    if (harnessPreviewUrl === undefined) {
      response.writeHead(503).end();
      return;
    }
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(`<!doctype html><html><body><iframe
      sandbox="allow-forms allow-modals allow-scripts allow-same-origin"
      referrerpolicy="no-referrer"
      src=${JSON.stringify(harnessPreviewUrl)}></iframe></body></html>`);
  });
  try {
    for (const origin of ['null', 'webrad-preview://isolated-smoke']) {
      const denied = await fetch(`${baseUrl}/auth/token`, {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      });
      if (denied.status !== 403 || denied.headers.has('access-control-allow-origin')) {
        throw new Error(`RestGO CORS fixture accepted the opaque/custom Origin ${origin}.`);
      }
    }
    if (ideWindow !== undefined) {
      const rendererEvidence: unknown = await ideWindow.webContents.executeJavaScript(
        `(async () => {
          if (!/^https?:$/.test(location.protocol) || location.origin === 'null') throw new Error('IDE renderer has an opaque Origin');
          const posted = await fetch(${JSON.stringify(`${baseUrl}/cors/renderer`)}, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ source: 'api-client-renderer' }),
          });
          const body = await posted.json();
          if (!posted.ok || body.origin !== location.origin || body.body.source !== 'api-client-renderer') throw new Error('IDE JSON CORS request failed');
          const authorized = await fetch(${JSON.stringify(`${baseUrl}/cors/renderer`)}, {
            headers: { Authorization: 'Bearer renderer-cors-smoke' },
          });
          const bearer = await authorized.json();
          if (!authorized.ok || bearer.origin !== location.origin || bearer.authorization !== 'Bearer renderer-cors-smoke') throw new Error('IDE Authorization CORS request failed');
          return { origin: location.origin, json: true, bearer: true };
        })()`,
        true,
      );
      log(`renderer CORS origin passed: ${JSON.stringify(rendererEvidence)}`);
    }
    const original = createProject('RestGoSmoke', {
      settings: {
        graphQLOperations: smokeGraphQLOperations(),
        restGo: {
          ...DEFAULT_REST_GO_PROJECT_SETTINGS,
          enabled: true,
          baseUrl,
          apiVersion: 2,
          persistSession: false,
          apiToken: 'rgo.browser-smoke',
        },
      },
    });
    const page = original.pages[0];
    if (!page) throw new Error('RestGO smoke requires an entry page.');
    const boundPage = bindComponentEvent(
      bindComponentEvent(
        bindComponentEvent(page, page.rootComponentId, 'OnLogin', 'indexLogin'),
        page.rootComponentId,
        'OnUnauthenticated',
        'indexUnauthenticated',
      ),
      page.rootComponentId,
      'OnLogout',
      'indexLogout',
    );
    const login = defaultComponentRegistry.createComponent('WebLogin', {
      name: 'LoginTemplate',
      parentId: boundPage.rootComponentId,
      existingNames: boundPage.components,
      props: {
        configuration: {
          ...createDefaultWebLoginConfiguration(),
          closeOnLogin: false,
          registrationTag: 'smoke-customer',
          registrationFilter: '2026',
        },
      },
      events: {
        OnLogin: 'TemplateLogin',
        OnRegister: 'TemplateRegistered',
        OnRecoveryRequested: 'TemplateRecoveryRequested',
        OnPasswordReset: 'TemplatePasswordReset',
      },
    });
    const paymentComponents = ['stripe-smoke', 'asaas-smoke'].map((gatewaySlug, index) =>
      defaultComponentRegistry.createComponent('WebPayments', {
        name: `Payments${index + 1}`,
        parentId: boundPage.rootComponentId,
        existingNames: [...boundPage.components, login],
        props: { gatewaySlug, mode: index === 0 ? 'payment' : 'subscription', autoResume: false },
        events: {
          OnOperationChange: 'PaymentChanged',
          OnPaymentSucceeded: 'PaymentSucceeded',
          OnSubscriptionActivated: 'SubscriptionActivated',
          OnSubscriptionCanceled: 'SubscriptionCanceled',
          OnCheckoutOpened: 'CheckoutOpened',
          OnHistoryChange: 'HistoryChanged',
          OnRestored: 'PaymentRestored',
        },
      }),
    );
    const graphQLClient = defaultComponentRegistry.createComponent('WebGraphQLClient', {
      name: 'CustomerQueries',
      parentId: boundPage.rootComponentId,
      existingNames: [...boundPage.components, login, ...paymentComponents],
      props: { graphQLOperationIds: { endpoints: ['demo:customers', 'demo:customerTiers'] } },
      events: { OnRequest: 'GraphQLRequested', OnSuccess: 'GraphQLSucceeded' },
    });
    const gridConfiguration = createDefaultDataGridConfiguration();
    const graphQLGrid = defaultComponentRegistry.createComponent('WebDataGrid', {
      name: 'CustomerGrid',
      parentId: boundPage.rootComponentId,
      existingNames: [...boundPage.components, login, ...paymentComponents, graphQLClient],
      props: {
        dataGridConfig: {
          ...gridConfiguration,
          columnCount: 5,
          operationId: gridQueryId,
          showSaveButton: true,
          labels: {
            previous: 'Back a page',
            next: 'More customers',
            pageSummary: 'Results page {page}',
            cursorSummary: 'Results from a supplied cursor',
            pageSizeOption: '{size} customers',
            edit: 'Change customer',
            undo: 'Undo customer edit',
            save: 'Save customer edits',
            discard: 'Discard customer edits',
            editRecord: 'Change customer details',
            apply: 'Keep draft',
          },
          editorFieldLabels: { '/name': 'Customer name' },
          graphql: {
            clientId: graphQLClient.id,
            pageSize: 1,
            showPager: true,
            crudEnabled: true,
            insertOperationId: gridInsertId,
            updateOperationId: gridUpdateId,
            deleteOperationId: null,
          },
          columns: [
            ...gridConfiguration.columns.map((column, index) => ({
              ...column,
              header: ['Customer', 'Active', 'Featured'][index] ?? column.header,
              fieldPath: ['/name', '/active', '/featured'][index] ?? '',
              cellKind: (['text', 'checkbox', 'toggle'] as const)[index] ?? 'text',
            })),
            {
              ...gridConfiguration.columns[0]!,
              id: 'follow-up',
              header: 'Follow up',
              fieldPath: '/followUp',
              cellKind: 'datetime',
              dateFormat: 'dd/MM/yyyy',
            },
            {
              ...gridConfiguration.columns[0]!,
              id: 'balance',
              header: 'Balance',
              fieldPath: '/balance',
              cellKind: 'currency',
              currencyFormat: 'R$ #.##0,00',
              cellAlign: 'end',
            },
          ],
        },
      },
      events: { OnChangesChanged: 'GridDraftChanged', OnSaveChanges: 'GridSaved' },
    });
    const manualGraphQLGrid = defaultComponentRegistry.createComponent('WebDataGrid', {
      name: 'ManualTierGrid',
      parentId: boundPage.rootComponentId,
      existingNames: [...boundPage.components, graphQLClient, graphQLGrid],
      props: {
        autoLoad: false,
        visible: false,
        dataGridConfig: {
          ...gridConfiguration,
          operationId: gridTierQueryId,
          graphql: {
            clientId: graphQLClient.id,
            pageSize: 1,
            showPager: false,
            crudEnabled: false,
            insertOperationId: null,
            updateOperationId: null,
            deleteOperationId: null,
          },
          columns: gridConfiguration.columns.map((column, index) => ({
            ...column,
            fieldPath: index === 0 ? '/tierTitle' : '',
          })),
        },
      },
    });
    const graphQLCombo = defaultComponentRegistry.createComponent('WebComboBox', {
      name: 'CustomerChoices',
      parentId: boundPage.rootComponentId,
      existingNames: [
        ...boundPage.components,
        login,
        ...paymentComponents,
        graphQLClient,
        graphQLGrid,
      ],
      props: {
        comboBoxConfig: {
          schemaVersion: 1,
          apiClientId: null,
          graphqlClientId: graphQLClient.id,
          operationId: gridQueryId,
          listPath: '',
          displayField: '/name',
          keyField: '/id',
        },
      },
    });
    const privilegeMenuDefinition = createReusableElement('PrivilegeMenuContainer');
    const privilegeMenuRoot = privilegeMenuDefinition.components[0]!;
    const privilegeMenuConfiguration = createDefaultWebMenuConfiguration();
    const privilegeMenuHost = defaultComponentRegistry.createComponent('WebReusableElement', {
      name: 'PrivilegeMenuHost',
      parentId: boundPage.rootComponentId,
      existingNames: boundPage.components,
      props: { reusableElementId: privilegeMenuDefinition.id, visible: false },
    });
    const privilegeMenu = defaultComponentRegistry.createComponent('WebMenu', {
      name: 'PrivilegeMenu',
      parentId: privilegeMenuRoot.id,
      existingNames: privilegeMenuDefinition.components,
      props: {
        configuration: {
          ...privilegeMenuConfiguration,
          mobileBreakpoint: 0,
          user: {
            ...privilegeMenuConfiguration.user,
            visible: true,
            bindToCurrentUser: true,
            settings: true,
          },
          items: [
            { id: 'reports', label: 'Reports', allowedPrivilegeTags: ['financeiro'] },
            {
              id: 'invoices',
              label: 'Invoices',
              allowedPrivilegeTags: ['financeiro'],
              deniedBehavior: 'disable',
            },
          ],
        },
      },
    });
    const fileDownload = defaultComponentRegistry.createComponent('WebFileDownload', {
      name: 'FileDownload1',
      parentId: boundPage.rootComponentId,
      existingNames: boundPage.components,
      events: {
        OnStart: 'FileDownloadStarted',
        OnPercentChange: 'FileDownloadPercentChanged',
        OnFinished: 'FileDownloadFinished',
      },
    });
    const fixtureComponents = [
      login,
      ...paymentComponents,
      graphQLClient,
      applyDefaultComponentStyle(graphQLGrid, original.styles),
      applyDefaultComponentStyle(manualGraphQLGrid, original.styles),
      applyDefaultComponentStyle(graphQLCombo, original.styles),
      privilegeMenuHost,
      fileDownload,
    ];
    const loginPage = {
      ...boundPage,
      components: [
        ...boundPage.components.map((node) =>
          node.id === boundPage.rootComponentId
            ? {
                ...node,
                children: [
                  ...node.children,
                  ...fixtureComponents
                    .filter((component) => component.parentId === node.id)
                    .map((component) => component.id),
                ],
              }
            : node,
        ),
        ...fixtureComponents,
      ],
    };
    const project = {
      ...original,
      pages: [loginPage],
      reusableElements: [
        ...original.reusableElements,
        {
          ...privilegeMenuDefinition,
          components: [{ ...privilegeMenuRoot, children: [privilegeMenu.id] }, privilegeMenu],
        },
      ],
    };
    const result = await compileProjectToMemory(project, {
      userSources: {
        'pages/index.ts': `import { RestGO, getRestGoClient, type WebPage, type WebPageLoginEventDetail, type WebPageLogoutEventDetail, type WebLogin, type WebLoginUserEvent, type WebLoginRecoveryEvent, type WebPayments, type WebPaymentsOperationEventDetail, type WebPaymentsCheckoutEventDetail, type WebPaymentsHistoryEventDetail, type WebPaymentsResumeEventDetail, type WebGraphQLEventDetail, type WebDataGrid, type WebDataGridChangesEventDetail, type WebDataGridSaveChangesEventDetail } from '@webrad/runtime';
import type { WebFileDownload, WebFileDownloadStartEventDetail, WebFileDownloadPercentChangeEventDetail, WebFileDownloadResult } from '@webrad/runtime';
import { createClient } from '@webrad/restgo-sdk';
import { indexGenerated } from './index.generated';
export class index extends indexGenerated {
  private usuarioId = '';
  public FileDownloadStarted(sender: WebFileDownload, event: CustomEvent<WebFileDownloadStartEventDetail>): void {
    if (sender !== this.FileDownload1 || !sender.downloading || sender.percent !== 0)
      throw new Error('File Download has invalid starting state');
    this.element.dataset.fileDownloadStarted = event.detail;
  }
  public FileDownloadPercentChanged(sender: WebFileDownload, event: CustomEvent<WebFileDownloadPercentChangeEventDetail>): void {
    const percent: number = event.detail;
    if (sender !== FileDownload1 || sender.percent !== percent || typeof percent !== 'number')
      throw new Error('File Download did not report its numeric percentage');
    this.element.dataset.fileDownloadPercent = String(percent);
  }
  public FileDownloadFinished(sender: WebFileDownload, event: CustomEvent<WebFileDownloadResult>): void {
    if (sender !== this.FileDownload1 || sender.downloading || sender.percent !== 100)
      throw new Error('File Download has invalid finished state');
    this.element.dataset.fileDownloadFinished = event.detail.fileName + ':' + event.detail.bytes;
  }
  public GraphQLRequested(_sender: typeof this.CustomerQueries, event: CustomEvent<WebGraphQLEventDetail>): void {
    if (event.detail.operationName === 'GridCustomerTiers') {
      this.element.dataset.tierRequests = String(Number(this.element.dataset.tierRequests ?? '0') + 1);
    }
  }
  public GraphQLSucceeded(sender: typeof this.CustomerQueries, event: CustomEvent<WebGraphQLEventDetail>): void {
    if (sender !== this.CustomerQueries) throw new Error('GraphQL event lost its GraphQL Client sender');
    if (event.detail.operationName === 'GridCustomers') this.element.dataset.graphQlClientEvent = 'true';
  }
  public GridDraftChanged(sender: WebDataGrid, event: CustomEvent<WebDataGridChangesEventDetail>): void {
    if (sender !== this.CustomerGrid) throw new Error('Grid draft event lost its concrete instance');
    this.element.dataset.graphQlDraftCount = String(event.detail.pendingChanges.length);
  }
  public GridSaved(sender: WebDataGrid, event: CustomEvent<WebDataGridSaveChangesEventDetail>): void {
    if (sender !== this.CustomerGrid) throw new Error('Grid save event lost its concrete instance');
    this.element.dataset.graphQlSaved = String(event.detail.applied);
    this.element.dataset.graphQlSaveCount = String(Number(this.element.dataset.graphQlSaveCount ?? '0') + 1);
  }
  public PaymentChanged(sender: WebPayments, event: CustomEvent<WebPaymentsOperationEventDetail>): void {
    if (sender !== this.Payments1 && sender !== this.Payments2) throw new Error('Payments lost its concrete scoped instance');
    if (event.detail.operation) this.element.dataset.paymentStatus = event.detail.operation.status;
  }
  public PaymentSucceeded(sender: WebPayments, event: CustomEvent<WebPaymentsCheckoutEventDetail>): void {
    if (sender !== this.Payments1 || event.detail.operation.status !== 'succeeded') throw new Error('Payment success event lost its concrete instance/state');
    this.element.dataset.paymentSucceeded = 'true';
  }
  public SubscriptionActivated(sender: WebPayments, event: CustomEvent<WebPaymentsCheckoutEventDetail>): void {
    if (sender !== this.Payments2 || event.detail.operation.status !== 'active') throw new Error('Subscription activation event mismatch');
    this.element.dataset.subscriptionActivated = 'true';
  }
  public SubscriptionCanceled(sender: WebPayments, event: CustomEvent<WebPaymentsCheckoutEventDetail>): void {
    if (sender !== this.Payments2 || !event.detail.operation.provider.cancelAtPeriodEnd) throw new Error('Subscription cancellation event mismatch');
    this.element.dataset.subscriptionCanceled = 'true';
  }
  public CheckoutOpened(sender: WebPayments, event: CustomEvent<WebPaymentsCheckoutEventDetail>): void {
    if ((sender !== this.Payments1 && sender !== this.Payments2) || !event.detail.operation.checkoutUrl) throw new Error('Checkout navigation event mismatch');
    this.element.dataset.checkoutsOpened = String(Number(this.element.dataset.checkoutsOpened ?? 0) + 1);
  }
  public HistoryChanged(sender: WebPayments, event: CustomEvent<WebPaymentsHistoryEventDetail>): void {
    if (sender !== this.Payments1 || sender.history !== event.detail.items || sender.hasMore !== event.detail.hasMore) throw new Error('History event/cache mismatch');
    this.element.dataset.historyChanges = String(Number(this.element.dataset.historyChanges ?? 0) + 1);
  }
  public PaymentRestored(sender: WebPayments, event: CustomEvent<WebPaymentsResumeEventDetail>): void {
    if (sender !== this.Payments1 || event.detail.automatic || event.detail.checkpoint.operationId !== event.detail.operation?.id) throw new Error('Explicit automatic-storage recovery event mismatch');
    this.element.dataset.paymentRestored = 'true';
  }
  private async ExercisePayments(): Promise<void> {
    const first = Payments1.Pay('9007199254740993', { interval: 1, timeout: 5000 });
    const same = this.Payments1.Pay('9007199254740993', { interval: 1, timeout: 5000 });
    if (first !== same) throw new Error('Duplicate Pay calls were not coalesced');
    const [operation, duplicate] = await Promise.all([first, same]);
    if (operation.id !== duplicate.id || operation.mode !== 'payment' || operation.checkoutState !== 'completed' || !operation.checkoutUrl || operation.status !== 'pending')
      throw new Error('One-call Pay did not preserve checkout readiness versus financial success');
    const originalKey = Payments1.attempt?.idempotencyKey;
    if (!originalKey || Number(this.element.dataset.checkoutsOpened) !== 1) throw new Error('Pay did not persist and open exactly one checkout');
    this.Payments1.Clear();
    const restored = await Payments1.Resume('9007199254740993', { watch: false, timeout: 5000 });
    if (restored?.id !== operation.id || Payments1.attempt?.idempotencyKey !== originalKey || this.element.dataset.paymentRestored !== 'true')
      throw new Error('Automatic checkpoint storage did not recover the original attempt');
    const refreshed = await Payments1.Refresh();
    if (refreshed?.id !== operation.id) throw new Error('Selected-operation refresh mismatch');
    const confirmed = await Payments1.WaitForConfirmation({ interval: 1, timeout: 5000, waitForSynchronization: true });
    if (confirmed.status !== 'succeeded' || confirmed.synchronizationPending || Payments1.status !== 'succeeded' || this.element.dataset.paymentSucceeded !== 'true')
      throw new Error('Payment confirmation/source synchronization event mismatch');
    const replay = await this.Payments1.Pay('9007199254740993', { timeout: 5000 });
    if (replay.id !== operation.id || Payments1.attempt?.idempotencyKey !== originalKey || Number(this.element.dataset.checkoutsOpened) !== 1)
      throw new Error('Settled Pay created another attempt or reopened checkout');
    const firstPage = await Payments1.LoadHistory();
    if (firstPage.length !== 1 || firstPage[0]?.id !== operation.id || firstPage[0]?.checkoutUrl !== undefined || !Payments1.hasMore || Payments1.nextCursor !== operation.id)
      throw new Error('Automatic history cache/cursor mismatch');
    const history = await Payments1.LoadMore();
    if (history.length !== 2 || history[1]?.id !== ${JSON.stringify(historicalPaymentId)} || Payments1.history !== history || Payments1.hasMore || Payments1.nextCursor !== '')
      throw new Error('LoadMore did not append the final history page');
    const lastPage = await Payments1.LoadMore();
    if (lastPage !== history || this.element.dataset.historyChanges !== '2') throw new Error('LoadMore after the last page was not a no-op');
    const subscription = await this.Payments2.Subscribe('subscription-order', { interval: 1, timeout: 5000 });
    if (subscription.mode !== 'subscription' || !subscription.checkoutUrl || Number(this.element.dataset.checkoutsOpened) !== 2) throw new Error('Subscribe did not open hosted checkout automatically');
    const active = await this.Payments2.WaitForConfirmation({ interval: 1, timeout: 5000, waitForSynchronization: true });
    if (active.status !== 'active' || !this.Payments2.canCancelSubscription || this.element.dataset.subscriptionActivated !== 'true') throw new Error('Subscription confirmation mismatch');
    const canceled = await this.Payments2.CancelSubscription();
    if (!canceled.provider.cancelAtPeriodEnd || !canceled.provider.periodEnd || this.Payments2.canCancelSubscription || this.element.dataset.subscriptionCanceled !== 'true')
      throw new Error('Selected-subscription cancellation lost the paid period or event');
    this.element.dataset.paymentsComplete = 'true';
  }
  public TemplateLogin(sender: WebLogin, event: CustomEvent<WebLoginUserEvent>): void {
    if (sender !== this.LoginTemplate || this.LoginTemplate.controls.email.value !== event.detail.user.email)
      throw new Error('Login template lost its concrete mounted instance');
    this.element.dataset.templateLogin = event.detail.user.id;
  }
  public TemplateRegistered(_sender: WebLogin, event: CustomEvent<WebLoginUserEvent>): void {
    if (event.detail.user.tag !== 'smoke-customer' || event.detail.user.filter !== '2026')
      throw new Error('Login registration metadata did not round-trip through RestGo.');
    this.element.dataset.templateRegistered = event.detail.user.id;
  }
  public TemplateRecoveryRequested(_sender: WebLogin, event: CustomEvent<WebLoginRecoveryEvent>): void {
    this.element.dataset.templateRecoveryRequested = event.detail.email;
  }
  public TemplatePasswordReset(sender: WebLogin): void {
    if (sender.hasRecoveryToken || sender.controls.password.value || sender.view !== 'login')
      throw new Error('Password reset retained credentials or the reset form');
    this.element.dataset.templatePasswordReset = 'true';
  }
  public indexUnauthenticated(_sender: WebPage): void {
    this.element.dataset.unauthenticatedCount = String(Number(this.element.dataset.unauthenticatedCount ?? 0) + 1);
  }
  public indexLogin(_sender: WebPage, event: CustomEvent<WebPageLoginEventDetail>): void {
    this.usuarioId = event.detail.user.id;
    this.element.dataset.loginUser = this.usuarioId;
    this.element.dataset.loginCount = String(Number(this.element.dataset.loginCount ?? 0) + 1);
  }
  public indexLogout(_sender: WebPage, event: CustomEvent<WebPageLogoutEventDetail>): void {
    this.element.dataset.logoutUser = event.detail.user.id;
    this.usuarioId = '';
    this.element.dataset.currentUser = this.usuarioId;
    if (this.Payments1.operation || this.Payments1.attempt || this.Payments2.operation || this.Payments2.attempt)
      throw new Error('Payments retained another session context after logout');
  }
  public constructor(element: HTMLElement) {
    super(element);
    if (new URL(location.href).searchParams.has('reset_token') || location.hash.includes('reset_token='))
      throw new Error('Recovery link was not cleaned before authored construction');
    const standalone = createClient(${JSON.stringify(baseUrl)}, { persistSession: false });
    (globalThis as unknown as { createRestGoSmokeClient: typeof createClient }).createRestGoSmokeClient = createClient;
    this.element.dataset.restgoIdentity = String(
      RestGO.auth === getRestGoClient().auth && typeof standalone.login === 'function'
    );
    const download = document.createElement('button');
    download.dataset.fileDownload = '';
    download.hidden = true;
    download.addEventListener('click', () => {
      void this.FileDownload1.Download(${JSON.stringify(`${baseUrl}/file-download`)}).catch((error: unknown) => {
        this.element.dataset.fileDownloadError = error instanceof Error ? error.message : String(error);
      });
    });
    this.element.append(download);
    this.element.addEventListener('webrad:smoke-menu-visibility', (event) => {
      if (event instanceof CustomEvent && typeof event.detail === 'boolean')
        this.PrivilegeMenuHost.visible = event.detail;
    });
    this.CustomerQueries.setVariables(this.CustomerQueries.operation.GridCustomers, {});
    if (CustomerQueries.operation.GridCustomers.name !== 'GridCustomers')
      throw new Error('The saved GraphQL query was not exposed by the client');
    const prepareQuery = document.createElement('button');
    prepareQuery.dataset.graphqlPrepare = 'true';
    prepareQuery.textContent = 'Toggle customer filter';
    prepareQuery.addEventListener('click', () => {
      const { GridCustomers } = this.CustomerQueries.operation;
      GridCustomers.parameter.customerId = GridCustomers.parameter.customerId === 2 ? undefined : 2;
      this.element.dataset.graphQlPrepared = String(GridCustomers.parameter.customerId);
    });
    this.element.append(prepareQuery);
    const query = document.createElement('button');
    query.dataset.graphqlQuery = 'true';
    query.textContent = 'Execute customer query';
    query.addEventListener('click', () => {
      const customers = CustomerQueries.operation.GridCustomers;
      void customers.execute().then(
        ({ rows }) => { this.element.dataset.graphQlQueryResult = rows[0]?.name ?? ''; },
        (error: unknown) => {
          this.element.dataset.graphQlQueryError = error instanceof Error ? error.message : String(error);
        },
      );
    });
    this.element.append(query);
    const tierQuery = document.createElement('button');
    tierQuery.dataset.graphqlTiers = 'true';
    tierQuery.textContent = 'Execute customer tier query';
    this.element.addEventListener('webrad:smoke-stage-tier-query', () => {
      this.CustomerQueries.setVariables(this.CustomerQueries.operation.GridCustomerTiers, {});
    });
    tierQuery.addEventListener('click', () => {
      void this.CustomerQueries.operation.GridCustomerTiers.execute({}, { first: 3 }).then(
        ({ rows }) => {
          this.element.dataset.graphQlTierResult = String(rows[0]?.tierCode) + ':' + rows[0]?.tierTitle;
        },
        (error: unknown) => {
          this.element.dataset.graphQlTierError = error instanceof Error ? error.message : String(error);
        },
      );
    });
    this.element.append(tierQuery);
    const cursorQuery = document.createElement('button');
    cursorQuery.dataset.graphqlCursor = 'true';
    cursorQuery.textContent = 'Execute customer query from cursor';
    cursorQuery.addEventListener('click', () => {
      void CustomerQueries.operation.GridCustomers.execute({}, {
        first: Number(cursorQuery.dataset.pageSize ?? '1'),
        after: 'grid-cursor-1',
      }).catch((error: unknown) => {
        this.element.dataset.graphQlQueryError = error instanceof Error ? error.message : String(error);
      });
    });
    this.element.append(cursorQuery);
    const paymentsAction = document.createElement('button');
    paymentsAction.dataset.paymentsExercise = 'true';
    paymentsAction.textContent = 'Exercise payment HTTP fixture';
    paymentsAction.addEventListener('click', () => {
      void this.ExercisePayments().catch((error: unknown) => {
        this.element.dataset.paymentsError = error instanceof Error ? error.message : String(error);
      });
    });
    this.element.append(paymentsAction);
    const saveGrid = document.createElement('button');
    saveGrid.dataset.graphqlSave = 'true';
    saveGrid.textContent = 'Save customers';
    saveGrid.addEventListener('click', () => {
      void this.CustomerGrid.SaveChanges().catch((error: unknown) => {
        this.element.dataset.graphQlSaveError = error instanceof Error ? error.message : String(error);
      });
    });
    this.element.append(saveGrid);
    const enableGridAutoSave = document.createElement('button');
    enableGridAutoSave.setAttribute(${JSON.stringify(gridAutoSaveAttribute)}, 'true');
    enableGridAutoSave.addEventListener('click', () => {
      const configuration = this.CustomerGrid.dataGridConfig;
      if (configuration.graphql === undefined) throw new Error('GraphQL grid configuration is missing');
      this.CustomerGrid.dataGridConfig = {
        ...configuration,
        graphql: { ...configuration.graphql, autoSave: true },
      };
    });
    this.element.append(enableGridAutoSave);
    const inheritGridLabels = document.createElement('button');
    inheritGridLabels.dataset.graphqlInheritLabels = 'true';
    inheritGridLabels.addEventListener('click', () => {
      this.CustomerGrid.dataGridConfig = {
        ...this.CustomerGrid.dataGridConfig,
        editorFieldLabels: {},
      };
    });
    this.element.append(inheritGridLabels);
  }
}`,
      },
    });
    if (!result.success || result.previewHtml === undefined) {
      throw new Error(
        `RestGO browser smoke compilation failed: ${JSON.stringify(result.diagnostics)}`,
      );
    }
    window = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', (event, navigationUrl) => {
      const destination = new URL(navigationUrl);
      if (destination.hostname !== 'checkout.example.test') return;
      event.preventDefault();
      const slug = destination.pathname.slice(1);
      paymentNavigations.push(navigationUrl);
      const attempt = paymentAttempts.get(slug);
      if (attempt) attempt.opened = true;
    });
    const previewUrl = await publishPreviewHtml(ownerId, result.previewHtml);
    await window.loadURL(previewUrl);
    await rendererReady(
      window,
      `document.querySelector('[data-unauthenticated-count="1"]') !== null`,
    );
    const downloadWindow = window;
    await assertDownloadedFile(
      downloadWindow.webContents,
      downloadFileName,
      downloadChunk + downloadChunk,
      async () => {
        await click(downloadWindow, 'button[data-file-download]');
        await rendererReady(
          downloadWindow,
          `(() => {
            const page = document.querySelector('[data-webrad-page-id]');
            if (page?.dataset.fileDownloadError) throw new Error(page.dataset.fileDownloadError);
            const percent = Number(page?.dataset.fileDownloadPercent);
            return page?.dataset.fileDownloadStarted === ${JSON.stringify(`${baseUrl}/file-download`)} &&
              percent > 0 && percent < 100 && !page?.hasAttribute('data-file-download-finished');
          })()`,
        );
        if (completeDownloadResponse === undefined)
          throw new Error('The File Download fixture did not receive the request.');
        completeDownloadResponse();
      },
    );
    await rendererReady(
      window,
      `document.querySelector('[data-file-download-finished]')?.dataset.fileDownloadFinished ===
        ${JSON.stringify(`${downloadFileName}:${String(downloadBytes)}`)} &&
        document.querySelector('[data-file-download-percent]')?.dataset.fileDownloadPercent === '100'`,
    );
    log(
      'renderer File Download compiled runtime passed: typed events, numeric progress and saved bytes',
    );
    const verifyAnonymousToken = `(async () => {
      const result = await RestGO.api.from('demo').endpoint('anonymous').get();
      if (result.error || result.data?.[0]?.anonymous !== true) throw new Error('Anonymous Authorization token failed');
      return true;
    })()`;
    await window.webContents.executeJavaScript(verifyAnonymousToken, true);

    const evidencePromise: Promise<unknown> = window.webContents.executeJavaScript(
      `(async () => {
        const check = (result) => { if (result.error) throw new Error(result.error.message); return result.data; };
        if (document.querySelector('[data-restgo-identity="true"]') === null) throw new Error('Native client identity failed');
        const registered = check(await RestGO.auth.signUp({ email: 'cadastro@example.test', password: 'senha-de-teste', fullName: 'Conta comum' }));
        if (registered.id !== 'registered-user' || check(await RestGO.getSession()) !== null) throw new Error('Public signup started a session');
        const session = check(await RestGO.login('cliente@example.test', 'senha-de-teste', true));
        if (session.user.email !== 'cliente@example.test') throw new Error('Sign in user mismatch');
        if (!session.refreshToken || !session.refreshExpiresAt) throw new Error('Missing refresh pair');
        const page = document.querySelector('[data-restgo-identity="true"]');
        if (page.dataset.loginUser !== session.user.id) throw new Error('OnLogin did not save the current user');
        const privilegeHost = document.querySelector('[data-webrad-name="PrivilegeMenuHost"]');
        const privilegeMenu = document.querySelector('[data-webrad-name="PrivilegeMenu"]');
        if (!privilegeHost || !privilegeMenu || !privilegeHost.contains(privilegeMenu)) {
          throw new Error('Privilege Menu fixture did not mount inside its parent: ' + JSON.stringify({
            hostMounted: Boolean(privilegeHost),
            menuMounted: Boolean(privilegeMenu),
            menuParent: privilegeMenu?.parentElement?.className,
          }));
        }
        const isShown = (element) =>
          element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
        const assertPrivilegeMenuHidden = () => {
          if (isShown(privilegeHost) || isShown(privilegeMenu)) {
            throw new Error('Privilege Menu fixture must be hidden by its parent: ' + JSON.stringify({
              hostHidden: privilegeHost.hidden,
              hostVisible: privilegeHost.dataset.webradVisible,
              hostDisplay: getComputedStyle(privilegeHost).display,
              menuShown: isShown(privilegeMenu),
            }));
          }
        };
        assertPrivilegeMenuHidden();
        const showPrivilegeMenu = (visible) => {
          page.dispatchEvent(new CustomEvent('webrad:smoke-menu-visibility', { detail: visible }));
        };
        const matchesPrivilege = (tag) => {
          const canAccess = tag === 'financeiro';
          const reports = privilegeMenu.querySelector('[data-menu-item="reports"]');
          const invoices = privilegeMenu.querySelector('[data-menu-item="invoices"]');
          return isShown(privilegeHost) && isShown(privilegeMenu) &&
            RestGO.CurrentUser?.privilegeTag === tag && Boolean(reports) === canAccess &&
            invoices instanceof HTMLButtonElement && invoices.disabled === !canAccess;
        };
        const waitForPrivilege = async (tag) => {
          const deadline = Date.now() + 4000;
          while (!matchesPrivilege(tag) && Date.now() < deadline)
            await new Promise(resolve => setTimeout(resolve, 20));
          if (!matchesPrivilege(tag)) throw new Error('Shown Menu retained a stale privilege: ' + JSON.stringify({
            expected: tag,
            current: RestGO.CurrentUser?.privilegeTag,
            shown: isShown(privilegeMenu),
            reports: Boolean(privilegeMenu.querySelector('[data-menu-item="reports"]')),
            invoicesDisabled: privilegeMenu.querySelector('[data-menu-item="invoices"]')?.disabled,
          }));
        };
        const privilegeFixture = (action = '') => fetch(${JSON.stringify(`${baseUrl}/smoke/privilege`)} + action, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + session.token },
          signal: AbortSignal.timeout(4000),
        });
        if (!(await privilegeFixture('/hold')).ok) throw new Error('Could not hold the first Menu session read');
        showPrivilegeMenu(true);
        await waitForPrivilege('financeiro');
        const settingsSelector = '[data-menu-action="user-settings"]';
        const settingsButton = privilegeMenu.querySelector(settingsSelector);
        if (!(settingsButton instanceof HTMLButtonElement))
          throw new Error('The signed-in Menu did not render its account settings button');
        for (const tag of ['usuario', 'financeiro']) {
          showPrivilegeMenu(false);
          assertPrivilegeMenuHidden();
          const changed = await privilegeFixture();
          if (!changed.ok || (await changed.json()).privilegeTag !== tag)
            throw new Error('Privilege fixture change failed with the original JWT');
          showPrivilegeMenu(true);
          // The appearance observer runs before the old session response is released.
          if (tag === 'usuario' && !(await privilegeFixture('/release')).ok)
            throw new Error('Could not release the session read begun before revocation');
          await waitForPrivilege(tag);
        }
        window.dispatchEvent(new Event('resize'));
        if (privilegeMenu.querySelector(settingsSelector) !== settingsButton)
          throw new Error('A session or layout refresh replaced the Menu account settings button');
        const uuidDescriptor = Object.getOwnPropertyDescriptor(crypto, 'randomUUID');
        Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });
        try {
          settingsButton.click();
        } finally {
          if (uuidDescriptor) Object.defineProperty(crypto, 'randomUUID', uuidDescriptor);
          else Reflect.deleteProperty(crypto, 'randomUUID');
        }
        const accountDialog = document.querySelector('.wr-account-dialog[open]');
        if (!(accountDialog instanceof HTMLDialogElement) || !accountDialog.matches(':modal'))
          throw new Error('The Menu account settings did not open as a modal without randomUUID');
        const dismissAccount = accountDialog.querySelector('[data-account-dismiss]');
        const accountDeadline = Date.now() + 4000;
        while (accountDialog.getAttribute('aria-busy') === 'true' && Date.now() < accountDeadline)
          await new Promise(resolve => setTimeout(resolve, 20));
        if (accountDialog.querySelector('input[autocomplete="email"]')?.value !== session.user.email ||
            !(dismissAccount instanceof HTMLButtonElement) || dismissAccount.disabled)
          throw new Error('The Menu account settings did not load the current user');
        dismissAccount.click();
        if (accountDialog.isConnected) throw new Error('The Menu account settings did not close');
        showPrivilegeMenu(false);
        const grid = document.querySelector('[data-webrad-name="CustomerGrid"]');
        const combo = document.querySelector('select[data-webrad-name="CustomerChoices"]');
        const gridCell = () => grid.querySelector('.wr-data-grid-body-row .wr-data-grid-cell')?.textContent;
        const gridAction = (name) => grid.querySelector('[data-webrad-grid-action="' + name + '"]');
        const gridScroll = () => grid.querySelector('.wr-data-grid-scroll');
        const loadingMessages = ['Loading records…', 'Carregando registros…', 'Cargando registros…'];
        let lastReadyRowCount = 0;
        const assertStableRowsDuringRefresh = () => {
          const busy = gridScroll()?.getAttribute('aria-busy');
          const loading = busy === 'true';
          const visibleRows = [...grid.querySelectorAll('.wr-data-grid-body-row')]
            .filter(row => row.querySelector('.wr-data-grid-empty') === null).length;
          const emptyText = grid.querySelector('.wr-data-grid-empty')?.textContent?.trim();
          if (loading && loadingMessages.includes(emptyText)) {
            throw new Error('The Data Grid showed a loading message inside its rows while refreshing');
          }
          if (loading && lastReadyRowCount > 0 && visibleRows === 0) {
            throw new Error('The Data Grid rows disappeared while their refresh was in progress');
          }
          if (busy === 'false') lastReadyRowCount = visibleRows;
          return busy === 'false';
        };
        const waitForGrid = async (condition, message) => {
          const deadline = Date.now() + 5000;
          const ready = () => assertStableRowsDuringRefresh() && condition();
          while (Date.now() < deadline && !ready()) await new Promise(resolve => setTimeout(resolve, 10));
          if (!ready()) throw new Error(message);
        };
        await waitForGrid(() => gridCell() === 'Grid Alpha', 'GraphQL Data Grid did not load the first page');
        if (grid.querySelector('.wr-data-grid-body-row [data-webrad-data-grid-column="follow-up"]')?.textContent !== '20/11/2026') {
          throw new Error('GraphQL Data Grid did not apply the configured date/time format');
        }
        if (grid.querySelector('.wr-data-grid-body-row [data-webrad-data-grid-column="balance"]')?.textContent !== 'R$ 1.234,57') {
          throw new Error('GraphQL Data Grid did not format and round the balance');
        }
        const gridTools = grid.querySelector('.wr-data-grid-graphql-tools');
        const gridPager = grid.querySelector('.wr-data-grid-graphql-pager');
        if (grid.firstElementChild !== gridTools ||
            gridTools?.nextElementSibling !== gridScroll() ||
            gridScroll()?.nextElementSibling !== gridPager) {
          throw new Error('GraphQL Data Grid actions were not above the rows with pagination below');
        }
        const activeCheckbox = grid.querySelector('.wr-data-grid-checkbox');
        const featuredToggle = grid.querySelector('.wr-data-grid-toggle');
        if (!(activeCheckbox instanceof HTMLInputElement) || activeCheckbox.disabled ||
            !(featuredToggle instanceof HTMLButtonElement) || featuredToggle.disabled ||
            featuredToggle.tabIndex < 0 || featuredToggle.getAttribute('aria-disabled') === 'true' ||
            featuredToggle.hasAttribute('aria-readonly') ||
            getComputedStyle(featuredToggle).pointerEvents === 'none') {
          throw new Error('Data Grid boolean cells were not enabled for direct interaction');
        }
        activeCheckbox.click();
        await waitForGrid(() => page.dataset.graphQlDraftCount === '1' &&
          grid.querySelector('.wr-data-grid-checkbox')?.checked === false,
        'Direct checkbox activation did not stage a GraphQL edit');
        const editableToggle = grid.querySelector('.wr-data-grid-toggle');
        if (!(editableToggle instanceof HTMLButtonElement) || editableToggle.disabled) {
          throw new Error('The GraphQL toggle was not available after staging the checkbox edit');
        }
        editableToggle.click();
        await waitForGrid(() => page.dataset.graphQlDraftCount === '1' &&
          grid.querySelector('.wr-data-grid-checkbox')?.checked === false &&
          grid.querySelector('.wr-data-grid-toggle')?.getAttribute('aria-checked') === 'true',
        'Direct toggle activation did not stage through the existing GraphQL draft');
        gridAction('undo-1').click();
        await waitForGrid(() => page.dataset.graphQlDraftCount === '0' &&
          grid.querySelector('.wr-data-grid-checkbox')?.checked === true &&
          grid.querySelector('.wr-data-grid-toggle')?.getAttribute('aria-checked') === 'false',
        'Undo did not restore the source values after direct boolean edits');
        if (page.dataset.graphQlClientEvent !== 'true') throw new Error('GraphQL Client success event did not fire');
        await waitForGrid(() => combo?.options[0]?.value === '1' && combo.options[0].textContent === 'Grid Alpha', 'GraphQL ComboBox did not map the option key and label');
        const manualGrid = document.querySelector('[data-webrad-name="ManualTierGrid"]');
        const manualGridCell = () => manualGrid?.querySelector('.wr-data-grid-body-row .wr-data-grid-cell:not(.wr-data-grid-empty)')?.textContent;
        page.dispatchEvent(new Event('webrad:smoke-stage-tier-query'));
        await Promise.resolve();
        if (page.dataset.tierRequests !== undefined || manualGridCell() !== undefined) {
          throw new Error('The manual GraphQL grid loaded before the explicit query');
        }
        document.querySelector('[data-graphql-tiers="true"]').click();
        await waitForGrid(() => page.dataset.graphQlTierResult !== undefined || !!page.dataset.graphQlTierError, 'Query from the second attached GraphQL endpoint did not complete');
        if (page.dataset.tierRequests !== '1' || manualGridCell() !== 'Standard tier') {
          throw new Error('The explicit GraphQL query did not populate the manual grid');
        }
        if (page.dataset.graphQlTierResult !== '1001:Standard tier' ||
            gridCell() !== 'Grid Alpha' || combo.options[0]?.value !== '1') {
          throw new Error(page.dataset.graphQlTierError || 'The second endpoint query changed the customers query or returned an unexpected result');
        }
        if (gridAction('previous').disabled !== true || gridAction('page-size').value !== '1') throw new Error('GraphQL Data Grid initial pager mismatch');
        if (gridAction('previous').textContent !== 'Back a page' ||
            gridAction('next').textContent !== 'More customers' ||
            !gridAction('page-summary').textContent.startsWith('Results page 1') ||
            gridAction('page-size').selectedOptions[0]?.textContent !== '1 customers') {
          throw new Error('GraphQL Data Grid did not render its custom pagination labels');
        }
        if (!getComputedStyle(combo).backgroundImage.startsWith('linear-gradient('))
          throw new Error('The default ComboBox gradient is missing from the native select theme fixture');
        document.querySelector('[data-graphql-prepare="true"]').click();
        if (page.dataset.graphQlPrepared !== '2') throw new Error('GraphQL parameter was not staged');
        document.querySelector('[data-graphql-query="true"]').click();
        await waitForGrid(() => page.dataset.graphQlQueryResult !== undefined || !!page.dataset.graphQlQueryError, 'Typed GraphQL Client execution did not complete');
        if (page.dataset.graphQlQueryResult !== 'Grid Beta') throw new Error(page.dataset.graphQlQueryError || 'Typed GraphQL Client parameter or result mismatch');
        await waitForGrid(() => gridCell() === 'Grid Beta' && gridAction('next').disabled, 'The Data Grid did not show the published filtered query result');
        document.querySelector('[data-graphql-prepare="true"]').click();
        document.querySelector('[data-graphql-query="true"]').click();
        await waitForGrid(() => gridCell() === 'Grid Alpha' && !gridAction('next').disabled, 'The Data Grid did not show the new unfiltered query result');
        const setGridPageSize = (size) => {
          const select = gridAction('page-size');
          select.value = size;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        };
        setGridPageSize('5');
        await waitForGrid(() => gridAction('page-size').value === '5' && grid.querySelectorAll('.wr-data-grid-body-row').length === 2, 'GraphQL Data Grid did not apply its page size');
        if (grid.querySelectorAll('.wr-data-grid-body-row [data-webrad-data-grid-column="balance"]')[1]?.textContent !== '-R$ 12,30') {
          throw new Error('GraphQL Data Grid did not format the negative balance');
        }
        setGridPageSize('1');
        await waitForGrid(() => gridAction('page-size').value === '1' && gridCell() === 'Grid Alpha' && !gridAction('next').disabled, 'GraphQL Data Grid did not restore its configured page size');
        const gridLoadingBounds = () => [grid, gridScroll()].flatMap(element => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return [x, y, width, height];
        });
        const readyBounds = gridLoadingBounds();
        const assertLoadingBounds = () => {
          const current = gridLoadingBounds();
          if (current.some((value, index) => Math.abs(value - readyBounds[index]) > 0.5)) {
            throw new Error('Loading resized the GraphQL Data Grid or moved its scrollport: ' +
              JSON.stringify({ readyBounds, current }));
          }
        };
        const loadingIndicator = () => grid.querySelector('.wr-data-grid-graphql-loading');
        const assertLoadingIndicator = () => {
          const indicator = loadingIndicator();
          if (indicator?.dataset.state !== 'loading' || indicator.getBoundingClientRect().height <= 0) {
            throw new Error('The GraphQL Data Grid did not display its loading indicator');
          }
          if (gridCell() !== 'Grid Alpha') throw new Error('The previous page changed before loading finished');
          assertLoadingBounds();
        };
        const loadingStartedAt = performance.now();
        gridAction('next').click();
        if (gridScroll()?.getAttribute('aria-busy') !== 'true') {
          throw new Error('The GraphQL Data Grid did not enter its loading state');
        }
        assertLoadingIndicator();
        const loadingDeadline = loadingStartedAt + 5000;
        while (gridScroll()?.getAttribute('aria-busy') === 'true' && performance.now() < loadingDeadline) {
          assertStableRowsDuringRefresh();
          assertLoadingIndicator();
          await new Promise(resolve => setTimeout(resolve, 10));
        }
        const gridLoadingMs = performance.now() - loadingStartedAt;
        if (gridLoadingMs < 500 || loadingIndicator() !== null) {
          throw new Error('The GraphQL Data Grid loading indicator did not complete after at least 500 ms: ' + gridLoadingMs);
        }
        assertLoadingBounds();
        await waitForGrid(() => gridCell() === 'Grid Beta' && gridAction('next').disabled, 'GraphQL Data Grid did not reach the last page');
        if (combo.options[0].value !== '1') throw new Error('GraphQL Data Grid navigation changed the independent ComboBox query');
        gridAction('previous').click();
        await waitForGrid(() => gridCell() === 'Grid Alpha', 'GraphQL Data Grid did not restore the first cursor page');
        const cursorQuery = document.querySelector('[data-graphql-cursor="true"]');
        const pageSummary = () => gridAction('page-summary').textContent;
        cursorQuery.click();
        await waitForGrid(() => gridCell() === 'Grid Beta' && pageSummary().startsWith('Results page 2') &&
          gridAction('previous').disabled === false, 'Publishing a known cursor lost its page number or previous page');
        gridAction('previous').click();
        await waitForGrid(() => gridCell() === 'Grid Alpha', 'The known cursor did not navigate back');
        cursorQuery.dataset.pageSize = '2';
        cursorQuery.click();
        await waitForGrid(() => gridCell() === 'Grid Beta' && pageSummary().startsWith('Results from a supplied cursor') &&
          gridAction('previous').disabled === false, 'Publishing an unknown cursor produced an incorrect page number');
        gridAction('previous').click();
        await waitForGrid(() => gridCell() === 'Grid Alpha' && pageSummary().startsWith('Results page 1') &&
          gridAction('previous').disabled === true, 'The unknown cursor did not return to the first page');
        setGridPageSize('1');
        await waitForGrid(() => gridCell() === 'Grid Alpha' && gridAction('page-size').value === '1' &&
          gridAction('next').disabled === false, 'The grid did not restore its one-record page size after the external cursor');
        const hasLargeGridIcon = (icon) => icon !== null && icon !== undefined &&
          icon.classList.contains('wr-icon-graphic') &&
          Number.parseFloat(getComputedStyle(icon).width) >=
            Number.parseFloat(getComputedStyle(icon.parentElement).fontSize) * 1.35;
        const editButton = gridAction('edit-1');
        const editIcon = editButton?.querySelector('svg');
        const editCaption = editButton?.querySelector('.wr-data-grid-graphql-action-label');
        const pagerIcon = gridAction('previous')?.querySelector('svg');
        if (!hasLargeGridIcon(editIcon) || !hasLargeGridIcon(pagerIcon) || !editCaption ||
            getComputedStyle(editCaption).display !== 'none' ||
            editButton.getAttribute('aria-label') !== editCaption.textContent ||
            editButton.title !== editCaption.textContent) {
          throw new Error('The Data Grid Edit action was not an accessible icon-only button');
        }
        const measureActionsColumn = (expectedButtonCount) => {
          const header = grid.querySelector('.wr-data-grid-graphql-actions-header');
          const caption = header?.querySelector('.wr-data-grid-graphql-actions-caption');
          const cell = grid.querySelector('.wr-data-grid-graphql-row-actions');
          const group = cell?.querySelector('.wr-data-grid-graphql-action-group');
          if (!caption || !group) throw new Error('The Data Grid is missing its Actions column');
          const heading = header.getBoundingClientRect();
          const label = caption.getBoundingClientRect();
          const bounds = cell.getBoundingClientRect();
          const buttons = [...group.querySelectorAll('button')].map(button => button.getBoundingClientRect());
          const width = bounds.width;
          if (width <= 0 || width >= 128 || Math.abs(heading.left - bounds.left) > 0.5 ||
              Math.abs(heading.width - width) > 0.5 || buttons.length !== expectedButtonCount ||
              label.width <= 0 || label.left < heading.left - 0.5 || label.right > heading.right + 0.5 ||
              buttons.some((button, index) => button.width <= 0 || button.left < bounds.left - 0.5 ||
                button.right > bounds.right + 0.5 || (index > 0 && buttons[index - 1].right > button.left))) {
            throw new Error('The Data Grid Actions column did not fit its buttons: ' +
              JSON.stringify({ heading, label, bounds, buttons }));
          }
          return { width, buttons: buttons.length };
        };
        const compactActions = [measureActionsColumn(1)];
        const gridStatus = () => grid.querySelector('.wr-data-grid-graphql-status');
        gridAction('edit-1').click();
        const cancelEditor = document.querySelector('.wr-data-grid-graphql-editor[open]');
        const cancelButton = cancelEditor?.querySelector('[data-webrad-grid-action="cancel-editor"]');
        const cancelIcon = cancelButton?.querySelector('svg');
        const headerIcon = cancelEditor?.querySelector('.wr-data-grid-graphql-editor-header > svg');
        const applyIcon = cancelEditor?.querySelector('[data-webrad-grid-action="apply"] > svg');
        if (document.activeElement !== cancelEditor?.querySelector('input') ||
            !cancelIcon?.matches('[aria-hidden="true"]') ||
            !hasLargeGridIcon(cancelIcon) || !headerIcon ||
            !headerIcon.classList.contains('wr-icon-graphic') ||
            Number.parseFloat(getComputedStyle(headerIcon).width) < 44 ||
            !hasLargeGridIcon(applyIcon)) {
          throw new Error('The grid editor did not focus its first field or render its enlarged icons');
        }
        const textField = cancelEditor.querySelector('[data-webrad-grid-input="customerName"]');
        const dateField = cancelEditor.querySelector('[data-webrad-grid-input="followUp"]');
        const activeField = cancelEditor.querySelector('[data-webrad-grid-input="active"]');
        const featuredField = cancelEditor.querySelector('[data-webrad-grid-input="featured"]');
        if (!textField?.matches('input[type="text"]') || textField.value !== 'Grid Alpha' ||
            !dateField?.matches('input[type="date"]') || dateField.value !== '2026-11-20' ||
            !activeField?.matches('button[role="switch"][aria-checked="true"]') ||
            !featuredField?.matches('button[role="switch"][aria-checked="false"]')) {
          throw new Error('The grid editor did not render typed text, date, and Boolean inputs');
        }
        const originalTheme = Theme.mode;
        const themeProbe = document.createElement('span');
        page.append(themeProbe);
        const themeColor = (role) => {
          themeProbe.style.backgroundColor = 'var(--wr-theme-' + role + ')';
          return getComputedStyle(themeProbe).backgroundColor;
        };
        const nativeSelectTheme = [];
        const dataGridTheme = [];
        try {
          for (const mode of ['dark', 'light']) {
            Theme.mode = mode;
            const surface = themeColor('surface');
            const surfaceEnd = themeColor('surface-end');
            const text = themeColor('text');
            const input = themeColor('input');
            for (const [control, select] of [['ComboBox', combo], ['Data Grid page size', gridAction('page-size')]]) {
              const style = getComputedStyle(select.options[0]);
              const option = { mode, control, background: style.backgroundColor, text: style.color, scheme: style.colorScheme };
              if (option.background !== surface || option.text !== text || option.scheme !== mode ||
                  option.background === 'rgba(0, 0, 0, 0)')
                throw new Error('Native select theme mismatch: ' + JSON.stringify(option));
              nativeSelectTheme.push(option);
            }
            const style = getComputedStyle(cancelEditor);
            const theme = {
              mode,
              toolbar: getComputedStyle(grid.querySelector('.wr-data-grid-graphql-tools')).backgroundColor,
              pager: getComputedStyle(grid.querySelector('.wr-data-grid-graphql-pager')).backgroundColor,
              dialog: style.backgroundColor,
              dialogText: style.color,
              input: getComputedStyle(dateField).backgroundColor,
            };
            if (theme.toolbar !== surfaceEnd || theme.pager !== surfaceEnd || theme.dialog !== surface ||
                theme.dialogText !== text || theme.input !== input)
              throw new Error('Data Grid theme mismatch: ' + JSON.stringify(theme));
            dataGridTheme.push(theme);
          }
        } finally {
          themeProbe.remove();
          Theme.mode = originalTheme;
        }
        const hoveredApply = document.querySelector(${JSON.stringify(gridApplySelector)});
        const expectedHover = document.createElement('span');
        expectedHover.style.backgroundColor = 'var(--wr-theme-primary-hover, #1d4ed8)';
        hoveredApply.parentElement.append(expectedHover);
        const expectedBackground = getComputedStyle(expectedHover).backgroundColor;
        expectedHover.remove();
        await waitForGrid(() => hoveredApply.matches(':hover') &&
          getComputedStyle(hoveredApply).backgroundColor === expectedBackground,
        'The pointer did not reach Grid Apply or its hover background did not settle to ' + expectedBackground);
        cancelButton.click();
        await waitForGrid(() => document.activeElement === gridAction('edit-1') &&
          !document.querySelector('.wr-data-grid-graphql-editor'), 'Cancel did not restore focus to Edit');
        if (grid.querySelector('[data-webrad-grid-draft]')) throw new Error('Cancel staged a grid edit');
        const readEditorChoices = async (editor) => {
          const status = editor.querySelector('select[data-webrad-grid-input="status"]');
          const tier = editor.querySelector('select[data-webrad-grid-input="tierId"]');
          if (!status || !tier) throw new Error('The grid editor did not render both configured ComboBoxes');
          const optionLabel = (control, key) => [...control.options].find(option => option.value === key)?.textContent;
          if (optionLabel(status, 'trial') !== 'Trial account' || optionLabel(status, 'member') !== 'Member account')
            throw new Error('The fixed ComboBox did not preserve its labels and values');
          const next = editor.querySelector('.wr-data-grid-graphql-choice-action');
          await waitForGrid(() => optionLabel(tier, '1001') === 'Standard tier' &&
            next && !next.hidden && !next.disabled && next.textContent === 'Load more options',
            'The separate GraphQL endpoint did not supply its first page of options');
          next.click();
          await waitForGrid(() => optionLabel(tier, '2002') === 'Premium tier' && next.hidden,
            'The GraphQL ComboBox did not load the next page');
          return { status, tier };
        };
        const chooseEditorValue = (select, value) => {
          select.value = value;
          if (select.value !== value) throw new Error('The grid ComboBox did not accept key ' + value);
          select.dispatchEvent(new Event('change', { bubbles: true }));
        };
        const stageGridEdit = async (value, current = 'Grid Alpha', fieldLabel = 'Customer name', editFields) => {
          const lastSave = page.dataset.graphQlSaveCount;
          if (gridAction('edit-1').textContent !== 'Change customer') throw new Error('Grid edit caption was not applied');
          gridAction('edit-1').click();
          const editor = document.querySelector('.wr-data-grid-graphql-editor[open]');
          const input = editor?.querySelector('input');
          if (!(input instanceof HTMLInputElement)) {
            throw new Error('Grid edit did not open with a GraphQL input for ' + current);
          }
          if (input.value !== current) {
            throw new Error('Grid editor mapped ' + JSON.stringify(input.value) + ' instead of ' + JSON.stringify(current));
          }
          if (editor.getAttribute('aria-label') !== 'Change customer details' ||
              input.closest('label')?.querySelector('span').textContent !== fieldLabel ||
              editor.querySelector('button[type="submit"]')?.textContent !== 'Keep draft') {
            throw new Error('Grid editor did not use its custom labels');
          }
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          if (editFields !== undefined) await editFields(editor);
          const applyButton = editor.querySelector('button[data-webrad-grid-action="apply"]');
          const cancel = editor.querySelector('button[data-webrad-grid-action="cancel-editor"]');
          const primaryStyle = getComputedStyle(applyButton);
          if (!applyButton.querySelector('svg[aria-hidden="true"]') ||
              primaryStyle.backgroundColor === getComputedStyle(cancel).backgroundColor) {
            throw new Error('Apply did not render as the primary grid action');
          }
          applyButton.click();
          if (gridCell() !== value || page.dataset.graphQlDraftCount !== '1' || page.dataset.graphQlSaveCount !== lastSave) throw new Error('Editing did not remain a local grid draft');
        };
        await stageGridEdit('Discarded Grid Draft');
        compactActions.push(measureActionsColumn(2));
        const draftStatus = grid.querySelector('.wr-data-grid-graphql-draft');
        const undoButton = gridAction('undo-1');
        const undoCaption = undoButton?.querySelector('.wr-data-grid-graphql-action-label');
        if (gridStatus()?.dataset.state !== 'draft' || !draftStatus ||
            getComputedStyle(draftStatus).display !== 'none' || !undoCaption ||
            getComputedStyle(undoCaption).display !== 'none' ||
            undoButton.getAttribute('aria-label') !== undoCaption.textContent) {
          throw new Error('Draft feedback was visible or the Undo action was not icon-only');
        }
        if (gridAction('undo-1').textContent !== 'Undo customer edit' || gridAction('discard').textContent !== 'Discard customer edits') {
          throw new Error('Grid draft actions did not use their custom captions');
        }
        gridAction('undo-1').click();
        if (gridCell() !== 'Grid Alpha' || page.dataset.graphQlDraftCount !== '0') throw new Error('Grid draft undo did not restore the saved value');
        await waitForGrid(() => document.querySelector('.wr-data-grid-graphql-editor') === null, 'Grid edit dialog did not close');
        document.querySelector('[data-graphql-inherit-labels="true"]').click();
        await waitForGrid(() => gridCell() === 'Grid Alpha' && gridAction('edit-1') !== null, 'Grid did not restore row actions after inheriting endpoint labels');
        await stageGridEdit('Grid Alpha Saved', 'Grid Alpha', 'Endpoint customer name', async (editor) => {
          const date = editor.querySelector('[data-webrad-grid-input="followUp"]');
          const toggle = editor.querySelector('[data-webrad-grid-input="featured"]');
          const existingComboItems = [...combo.options].map(option => option.value + ':' + option.textContent).join('|');
          const { status, tier } = await readEditorChoices(editor);
          if (status.value !== 'trial' || tier.value !== '1001' || gridCell() !== 'Grid Alpha' ||
              [...combo.options].map(option => option.value + ':' + option.textContent).join('|') !== existingComboItems)
            throw new Error('The lookup did not preserve the row selection or affected the page query results');
          date.value = '2026-12-01';
          date.dispatchEvent(new Event('input', { bubbles: true }));
          toggle.click();
          chooseEditorValue(status, 'member');
          chooseEditorValue(tier, '2002');
          if (toggle.getAttribute('aria-checked') !== 'true') throw new Error('Booleans did not toggle in the grid editor');
        });
        if (grid.querySelector('.wr-data-grid-toggle')?.getAttribute('aria-checked') !== 'true')
          throw new Error('The edited Boolean did not appear in the grid draft');
        document.querySelector('[data-graphql-save="true"]').click();
        await waitForGrid(() => !!page.dataset.graphQlSaveError || (page.dataset.graphQlSaved === '1' && gridCell() === 'Grid Alpha Saved'), 'GraphQL Data Grid did not reload after SaveChanges');
        if (page.dataset.graphQlSaveError || grid.querySelector('[data-webrad-grid-draft]')) throw new Error(page.dataset.graphQlSaveError || 'A saved grid edit retained its draft');
        await waitForGrid(() => document.querySelector('.wr-data-grid-graphql-editor') === null, 'Grid edit dialog did not close after staging the saved draft');
        await stageGridEdit('Grid Alpha Saved Again', 'Grid Alpha Saved', 'Endpoint customer name', async (editor) => {
          const date = editor.querySelector('[data-webrad-grid-input="followUp"]');
          const toggle = editor.querySelector('[data-webrad-grid-input="featured"]');
          const { status, tier } = await readEditorChoices(editor);
          if (date.value !== '2026-12-01' || toggle.getAttribute('aria-checked') !== 'true' ||
              status.value !== 'member' || tier.value !== '2002')
            throw new Error('The grid editor did not reopen with the saved date, Boolean, and ComboBox values');
        });
        const saveCountBeforeButton = Number(page.dataset.graphQlSaveCount);
        const saveAction = gridAction('save');
        if (saveAction?.textContent !== 'Save customer edits') throw new Error('Grid save caption was not applied');
        saveAction.click();
        if (!gridAction('save')?.disabled || gridStatus()?.dataset.state !== 'saving') {
          throw new Error('Grid Save did not show in-progress feedback');
        }
        const savingCheckbox = grid.querySelector('.wr-data-grid-checkbox');
        const savingToggle = grid.querySelector('.wr-data-grid-toggle');
        if (!savingCheckbox?.disabled || !savingToggle?.disabled || savingToggle.tabIndex !== -1) {
          throw new Error('Data Grid boolean cells remained interactive during Save');
        }
        await waitForGrid(() => !!page.dataset.graphQlSaveError ||
          (Number(page.dataset.graphQlSaveCount) === saveCountBeforeButton + 1 &&
            gridAction('save') === null && gridCell() === 'Grid Alpha Saved Again' &&
            !document.querySelector('.wr-data-grid-graphql-editor') &&
            gridAction('edit-1')?.disabled === false),
        'The grid button did not save its draft or the editor did not finish closing');
        if (page.dataset.graphQlSaveError) throw new Error(page.dataset.graphQlSaveError);
        const saveCountBeforeAutoSave = Number(page.dataset.graphQlSaveCount);
        const autoSaveButton = document.querySelector(${JSON.stringify(`[${gridAutoSaveAttribute}="true"]`)});
        if (!(autoSaveButton instanceof HTMLButtonElement) || autoSaveButton.disabled) {
          throw new Error('The GraphQL Data Grid Auto save fixture button is unavailable');
        }
        autoSaveButton.click();
        await waitForGrid(() => gridAction('save') === null && gridAction('next')?.disabled === false,
          'The first page was not ready to navigate after enabling Auto save');
        gridAction('next').click();
        await waitForGrid(() => gridCell() === 'Grid Beta' && pageSummary().startsWith('Results page 2'),
          'The Auto save grid did not reach the second page');
        await stageGridEdit('Grid Beta Auto Saved', 'Grid Beta', 'Endpoint customer name');
        if (gridAction('save') !== null || gridAction('discard') !== null || gridAction('undo-1') !== null) {
          throw new Error('Auto save exposed manual Save, Discard, or Undo actions');
        }
        await waitForGrid(
          () =>
            !!page.dataset.graphQlSaveError ||
            (Number(page.dataset.graphQlSaveCount) === saveCountBeforeAutoSave + 1 &&
              gridCell() === 'Grid Beta Auto Saved' && pageSummary().startsWith('Results page 2') &&
              !document.querySelector('.wr-data-grid-graphql-editor')),
          'Auto save did not persist the staged GraphQL edit on the second page',
        );
        if (page.dataset.graphQlSaveError || grid.querySelector('[data-webrad-grid-draft]')) {
          throw new Error(page.dataset.graphQlSaveError || 'Auto save retained a saved grid draft');
        }
        const saveCountBeforeInsert = Number(page.dataset.graphQlSaveCount);
        await waitForGrid(() => document.querySelector('.wr-data-grid-graphql-editor') === null &&
          gridAction('insert')?.disabled === false, 'The grid edit dialog did not release the Insert action');
        gridAction('insert').click();
        const insertEditor = document.querySelector('.wr-data-grid-graphql-editor[open]');
        if (!insertEditor) throw new Error('The GraphQL grid did not open its Insert editor');
        const insertChoices = await readEditorChoices(insertEditor);
        const insertName = insertEditor.querySelector('[data-webrad-grid-input="customerName"]');
        insertName.value = 'Grid Gamma';
        insertName.dispatchEvent(new Event('input', { bubbles: true }));
        chooseEditorValue(insertChoices.status, 'trial');
        chooseEditorValue(insertChoices.tier, '1001');
        const insertBalance = insertEditor.querySelector('[data-webrad-grid-input="balance"]');
        const insertApply = insertEditor.querySelector('button[type="submit"]');
        insertBalance.value = '29,9.0';
        insertBalance.dispatchEvent(new Event('input', { bubbles: true }));
        insertApply.click();
        if (insertBalance.getAttribute('aria-invalid') !== 'true' || document.activeElement !== insertBalance)
          throw new Error('The Insert editor accepted a balance with mixed decimal separators');
        insertBalance.value = '29,90';
        insertBalance.dispatchEvent(new Event('input', { bubbles: true }));
        insertApply.click();
        await waitForGrid(() => !!page.dataset.graphQlSaveError ||
          (Number(page.dataset.graphQlSaveCount) === saveCountBeforeInsert + 1 &&
            !document.querySelector('.wr-data-grid-graphql-editor') && !grid.querySelector('[data-webrad-grid-draft]')),
          'Auto save did not insert the record with both ComboBox values and the decimal balance');
        if (page.dataset.graphQlSaveError) throw new Error(page.dataset.graphQlSaveError);
        document.querySelector('[data-payments-exercise="true"]').click();
        const paymentsDeadline = Date.now() + 5000;
        while (Date.now() < paymentsDeadline && page.dataset.paymentsComplete !== 'true' && !page.dataset.paymentsError)
          await new Promise(resolve => setTimeout(resolve, 10));
        if (page.dataset.paymentsComplete !== 'true') throw new Error(page.dataset.paymentsError || 'Compiled Payments did not complete');
        check(await RestGO.auth.signUp({ email: 'outra@example.test', password: 'senha-de-teste' }));
        const events = [];
        const subscription = RestGO.onAuthStateChange((event) => events.push(event));
        const validated = check(await RestGO.getSession());
        if (validated.user.id !== session.user.id) throw new Error('Server validation mismatch');
        const currentUser = check(await RestGO.getUser());
        if (currentUser.id !== session.user.id) throw new Error('Direct getUser mismatch');
        const privilegeTag = check(await RestGO.auth.getPrivilegeTag());
        const privileges = check(await RestGO.listPrivileges());
        if (privilegeTag !== 'financeiro' || RestGO.CurrentUser?.privilegeTag !== privilegeTag ||
            !privileges.some(privilege => privilege.tag === privilegeTag))
          throw new Error('RestGO privilege identity or catalog mismatch');
        const file = check(await RestGO.storage.upload(new Blob(['Ol\u00E1 RestGO'], { type: 'text/plain' }), { name: 'documento.txt', isPublic: true }));
        const url = check(RestGO.storage.getPublicUrl(file.id)).publicUrl;
        if (!url.startsWith(${JSON.stringify(baseUrl)})) throw new Error('Public URL base mismatch');
        const downloaded = check(await RestGO.storage.download(file.id));
        if (await downloaded.text() !== 'Olá RestGO') throw new Error('Download content mismatch');
        const rows = check(await RestGO.api.from('demo').endpoint('list').get());
        if (rows[0].id !== 42) throw new Error('Versioned endpoint mismatch');
        const renewed = check(await RestGO.refreshSession());
        if (renewed.refreshToken === session.refreshToken || !events.includes('TOKEN_REFRESHED')) throw new Error('Rotation event mismatch');
        const consumed = await fetch(${JSON.stringify(`${baseUrl}/auth/refresh`)}, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: session.refreshToken }),
        });
        if (consumed.status !== 401) throw new Error('Refresh token was reusable');
        subscription.unsubscribe();
        check(await RestGO.storage.remove(file.id));
        check(await RestGO.logout());
        if (check(await RestGO.getSession()) !== null) throw new Error('Sign out retained a session');
        if (page.dataset.loginCount !== '1') throw new Error('Validation or refresh repeated OnLogin');
        if (page.dataset.logoutUser !== session.user.id || page.dataset.currentUser !== '') throw new Error('OnLogout did not clear page variables');
        if (page.dataset.unauthenticatedCount !== '2') throw new Error('OnUnauthenticated missed anonymous entry or sign out');
        return { nativeIdentity: true, auth: true, privileges: true, menuPrivilegeRevalidation: true, menuAccountSettings: true, pageEvents: true, refresh: true, multipart: true, download: true, dynamicApi: true, signedOut: true, nativeSelectTheme, dataGridTheme, compactActions, gridLoadingMs };
      })()`,
      true,
    );
    const [evidence]: [unknown, void] = await Promise.all([
      evidencePromise,
      hoverGridApply(window),
    ]);
    if (
      typeof evidence !== 'object' ||
      evidence === null ||
      Reflect.get(evidence, 'menuPrivilegeRevalidation') !== true ||
      Reflect.get(evidence, 'menuAccountSettings') !== true ||
      Reflect.get(evidence, 'signedOut') !== true
    ) {
      throw new Error(`RestGO browser smoke failed: ${JSON.stringify(evidence)}`);
    }
    if (
      requests.filter(
        (request) =>
          request.route === '/gql/demo' &&
          request.body?.operationName === 'GridCustomers' &&
          (request.body?.variables as Readonly<Record<string, unknown>> | undefined)?.customerId ===
            2,
      ).length !== 1 ||
      requests.filter(
        (request) =>
          request.route === '/gql/demo' &&
          request.body?.operationName === 'GridCustomerTiers' &&
          (request.body?.variables as Readonly<Record<string, unknown>> | undefined)?._wrFirst ===
            3,
      ).length !== 1 ||
      graphQLMutations.length !== 3 ||
      graphQLMutations[0]?.rowId !== 1 ||
      graphQLMutations[0]?.name !== 'Grid Alpha Saved' ||
      graphQLMutations[0]?.featured !== true ||
      graphQLMutations[0]?.followUp !== '2026-12-01' ||
      graphQLMutations[0]?.status !== 'member' ||
      graphQLMutations[0]?.tierId !== 2002 ||
      graphQLMutations[1]?.rowId !== 1 ||
      graphQLMutations[1]?.name !== 'Grid Alpha Saved Again' ||
      graphQLMutations[1]?.featured !== undefined ||
      graphQLMutations[1]?.followUp !== undefined ||
      graphQLMutations[1]?.status !== undefined ||
      graphQLMutations[1]?.tierId !== undefined ||
      graphQLMutations[2]?.rowId !== 2 ||
      graphQLMutations[2]?.name !== 'Grid Beta Auto Saved' ||
      graphQLMutations[2]?.featured !== undefined ||
      graphQLMutations[2]?.followUp !== undefined ||
      graphQLMutations[2]?.status !== undefined ||
      graphQLMutations[2]?.tierId !== undefined ||
      graphQLInsertions.length !== 1 ||
      graphQLInsertions[0]?.customerName !== 'Grid Gamma' ||
      graphQLInsertions[0]?.status !== 'trial' ||
      graphQLInsertions[0]?.tierId !== 1001 ||
      graphQLInsertions[0]?.balance !== '29.90' ||
      !requests.some(
        (request) =>
          request.route === '/gql/demo' &&
          request.body?.operationName === 'GridCustomerTiers' &&
          (request.body?.variables as Readonly<Record<string, unknown>> | undefined)?._wrAfter ===
            'tier-cursor-1',
      ) ||
      !requests.some(
        (request) =>
          request.route === '/gql/demo' &&
          (request.body?.variables as Readonly<Record<string, unknown>> | undefined)?._wrAfter ===
            'grid-cursor-1',
      )
    )
      throw new Error('GraphQL Data Grid cursor or mutation request mismatch.');
    log(
      'renderer GraphQL Data Grid compiled runtime passed: typed GraphQL Client execution from two attached endpoints, manual grid waits for explicit execution, Data Grid and ComboBox bindings, direct checkbox and toggle interaction, page size, cursor navigation and external cursor history, independent labels and keys, compact Actions column, formatted date and currency cells, typed text/date/Boolean editor and mutation fields, fixed and cross-endpoint ComboBox labels and typed keys in Update and Insert, mapped drafts, undo, endpoint field labels with grid overrides, configured captions, editor feedback, primary hover and focus restoration, draft and saving states, explicit saves from page code and the grid button, and Auto save on page two; HTTP fixture; ' +
        JSON.stringify({
          compactActions: Reflect.get(evidence, 'compactActions'),
          gridLoadingMs: Reflect.get(evidence, 'gridLoadingMs'),
          dataGridTheme: Reflect.get(evidence, 'dataGridTheme'),
          nativeSelectTheme: Reflect.get(evidence, 'nativeSelectTheme'),
        }),
    );
    const paymentRequests = requests.filter((request) => request.route.startsWith('/payment/'));
    if (
      paymentRequests.length === 0 ||
      paymentRequests.some(
        (request) => !request.authorization?.startsWith('Bearer smoke-user-jwt-'),
      ) ||
      !paymentRequests.some((request) => request.route.endsWith('/cancel')) ||
      paymentRequests.filter((request) => request.route.endsWith('/checkouts')).length !== 2 ||
      paymentNavigations.length !== 2 ||
      !paymentNavigations.includes('https://checkout.example.test/stripe-smoke') ||
      !paymentNavigations.includes('https://checkout.example.test/asaas-smoke') ||
      paymentHistoryCursors.length !== 2 ||
      paymentHistoryCursors[0] !== '' ||
      paymentHistoryCursors[1] !== paymentAttempts.get('stripe-smoke')?.id
    )
      throw new Error('Compiled Payments did not use customer-only payment routes.');
    log(
      'renderer Payments compiled runtime passed: one-call Pay and Subscribe, native checkout navigation intercepted, duplicate coalescing, HTTP 202, automatic checkpoint persistence and recovery, selected refresh, synchronized confirmation events, cached paginated history and final-page no-op, selected Asaas subscription cancellation and logout cleanup; HTTP fixture',
    );
    await window.webContents.executeJavaScript(verifyAnonymousToken, true);

    for (const call of [
      'POST /auth/users',
      'POST /auth/token',
      'GET /auth/session',
      'GET /auth/privileges',
      'POST /auth/refresh',
      'POST /storage/files',
      `GET /storage/files/${fileId}/download`,
      'GET /v2/demo/list',
      `DELETE /storage/files/${fileId}`,
      'POST /auth/logout',
    ]) {
      if (!calls.includes(call)) throw new Error(`RestGO browser smoke omitted ${call}.`);
    }
    if (calls.filter((call) => call === 'GET /v2/demo/list').length !== 2 || rotation !== 2)
      throw new Error('RestGO browser smoke did not retry the expired request exactly once.');

    await window.webContents.executeJavaScript(
      `(() => {
      const host = document.querySelector('[data-webrad-name="LoginTemplate"]');
      host.querySelector('[data-login-action="register"]').click();
      const set = (name, value) => { const input = host.querySelector('input[name="' + name + '"]'); input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); };
      set('fullName', 'Conta template'); set('email', 'cadastro@example.test');
      set('password', 'senha-de-teste'); set('passwordConfirmation', 'different');
      host.querySelector('.wr-login-submit').click();
    })()`,
      true,
    );
    await rendererReady(
      window,
      `document.querySelector('.wr-login-feedback[data-error="true"]')?.textContent === 'Passwords do not match.'`,
    );
    await window.webContents.executeJavaScript(
      `(() => {
      document.querySelector('input[name="passwordConfirmation"]').value = 'senha-de-teste';
      document.querySelector('.wr-login-submit').click();
    })()`,
      true,
    );
    await rendererReady(
      window,
      `document.querySelector('[data-template-registered="registered-user"]') !== null
      && document.querySelector('.wr-weblogin')?.dataset.loginView === 'login' && !document.querySelector('.wr-login-fields')?.disabled`,
    );
    const anonymous = await window.webContents.executeJavaScript(
      `RestGO.CurrentUser === null && document.querySelector('input[name="password"]').value === ''`,
      true,
    );
    if (anonymous !== true)
      throw new Error('Login template registration retained a password or started a session.');
    await window.webContents.executeJavaScript(
      `(() => {
      document.querySelector('input[name="email"]').value = 'cliente@example.test';
      document.querySelector('input[name="password"]').value = 'invalid-password';
      document.querySelector('.wr-login-submit').click();
    })()`,
      true,
    );
    await rendererReady(
      window,
      `document.querySelector('.wr-login-feedback[data-error="true"]')?.textContent === 'Invalid credentials' && !document.querySelector('.wr-login-fields')?.disabled`,
    );
    await window.webContents.executeJavaScript(
      `(() => {
      document.querySelector('input[name="password"]').value = 'senha-de-teste';
      document.querySelector('.wr-login-submit').click();
    })()`,
      true,
    );
    await rendererReady(
      window,
      `document.querySelector('[data-template-login]')?.dataset.templateLogin === RestGO.CurrentUser?.id && RestGO.CurrentUser !== null`,
    );
    const cleared = await window.webContents.executeJavaScript(
      `document.querySelector('input[name="password"]').value === ''`,
      true,
    );
    if (cleared !== true)
      throw new Error('Login template retained a password after authentication.');
    await window.webContents.executeJavaScript(
      `RestGO.logout().then(result => { if (result.error) throw new Error(result.error.message); })`,
      true,
    );
    log(
      'renderer Login authentication passed: compiled typed instance, confirmation mismatch, anonymous signup, invalid credentials, form login, shared session and cleared passwords; HTTP fixture',
    );

    otherWindow = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    await otherWindow.loadURL(previewUrl);
    const setup = `(async () => {
      if (!navigator.locks) throw new Error('Preview has no Web Locks');
      window.sharedRefreshClient = window.createRestGoSmokeClient(${JSON.stringify(baseUrl)}, { storageKey: 'webrad-smoke-refresh', apiToken: 'rgo.browser-smoke' });
      await window.sharedRefreshClient.auth.ready;
    })()`;
    await window.webContents.executeJavaScript(
      `localStorage.removeItem('webrad-smoke-refresh')`,
      true,
    );
    await window.webContents.executeJavaScript(setup, true);
    await window.webContents.executeJavaScript(
      `(async () => {
      const result = await window.sharedRefreshClient.auth.signInWithPassword({ email: 'cliente@example.test', password: 'senha-de-teste' });
      if (result.error) throw result.error;
    })()`,
      true,
    );
    await otherWindow.webContents.executeJavaScript(setup, true);
    const before = rotation;
    const renew = `(async () => {
      const result = await window.sharedRefreshClient.auth.refreshSession();
      if (result.error) throw result.error;
      return result.data.refreshToken;
    })()`;
    const pairs = await Promise.all([
      window.webContents.executeJavaScript(renew, true),
      otherWindow.webContents.executeJavaScript(renew, true),
    ]);
    if (rotation !== before + 1 || pairs[0] !== pairs[1])
      throw new Error('Concurrent browser windows consumed the refresh token twice.');
    await window.webContents.executeJavaScript(
      `(async () => {
      const result = await window.sharedRefreshClient.auth.signOut();
      if (result.error) throw result.error;
      window.sharedRefreshClient.dispose();
    })()`,
      true,
    );
    const remoteSession: unknown = await otherWindow.webContents.executeJavaScript(
      `(async () => {
      const result = await window.sharedRefreshClient.auth.getSession();
      window.sharedRefreshClient.dispose();
      return result.data;
    })()`,
      true,
    );
    if (remoteSession !== null)
      throw new Error('Logout was not propagated to the other browser window.');

    harnessPreviewUrl = previewUrl;
    await new Promise<void>((resolve, reject) => {
      harness.once('error', reject);
      harness.listen(0, '127.0.0.1', resolve);
    });
    const harnessAddress = harness.address();
    if (harnessAddress === null || typeof harnessAddress === 'string') {
      throw new Error('RestGO iframe smoke harness has no port.');
    }
    const harnessUrl = `http://127.0.0.1:${String(harnessAddress.port)}`;
    const previewOrigin = new URL(previewUrl).origin;
    if (!isHttpOrigin(previewOrigin) || previewOrigin === harnessUrl) {
      throw new Error('RestGO Preview must have an HTTP Origin separate from its parent.');
    }
    iframeWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        webSecurity: true,
      },
    });
    iframeWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const iframeRequestOffset = requests.length;
    const iframePreflightOffset = preflights.length;
    await iframeWindow.loadURL(harnessUrl);
    const parentHasBridge: unknown = await iframeWindow.webContents.executeJavaScript(
      `typeof window.webrad?.project?.open === 'function'`,
      true,
    );
    if (parentHasBridge !== true) {
      throw new Error('RestGO iframe smoke parent did not load the real IDE preload.');
    }
    const frame = await restGoPreviewFrame(iframeWindow, previewUrl);
    const iframeEvidence: unknown = await frame.executeJavaScript(
      `(async () => {
        const check = (result) => { if (result.error) throw new Error(result.error.message); return result.data; };
        if (location.origin !== ${JSON.stringify(previewOrigin)} || parent === window) throw new Error('Preview iframe lost its HTTP Origin');
        if (document.referrer !== '') throw new Error('Preview iframe received the renderer URL');
        let parentDocumentBlocked = false;
        let parentBridgeBlocked = false;
        try { void parent.document; } catch (error) { parentDocumentBlocked = error.name === 'SecurityError'; }
        try { void parent.webrad; } catch (error) { parentBridgeBlocked = error.name === 'SecurityError'; }
        if (!parentDocumentBlocked || !parentBridgeBlocked || typeof window.webrad !== 'undefined' || typeof require !== 'undefined' || typeof process !== 'undefined') throw new Error('Preview iframe can access parent or preload APIs');
        localStorage.setItem('webrad-iframe-cors-smoke', 'ok');
        if (localStorage.getItem('webrad-iframe-cors-smoke') !== 'ok') throw new Error('Preview iframe browser storage is unavailable');
        localStorage.removeItem('webrad-iframe-cors-smoke');
        const session = check(await RestGO.login('cliente@example.test', 'senha-de-teste', true));
        if (session.user.email !== 'cliente@example.test') throw new Error('Iframe JSON login failed');
        const validated = check(await RestGO.getSession());
        if (validated.user.id !== session.user.id) throw new Error('Iframe Bearer session failed');
        const renewed = check(await RestGO.refreshSession());
        if (renewed.refreshToken === session.refreshToken) throw new Error('Iframe refresh rotation failed');
        const uploaded = check(await RestGO.storage.upload(new Blob(['Ol\u00E1 RestGO'], { type: 'text/plain' }), { name: 'documento.txt', isPublic: true }));
        const downloaded = check(await RestGO.storage.download(uploaded.id));
        if (await downloaded.text() !== 'Ol\u00E1 RestGO') throw new Error('Iframe storage download failed');
        check(await RestGO.storage.remove(uploaded.id));
        check(await RestGO.logout());
        return { origin: location.origin, jsonLogin: true, bearer: true, refresh: true, multipart: true, download: true, browserStorage: true, parentBlocked: true, preloadBlocked: true, webSecurity: true };
      })()`,
      true,
    );
    if (
      typeof iframeEvidence !== 'object' ||
      iframeEvidence === null ||
      Reflect.get(iframeEvidence, 'preloadBlocked') !== true
    ) {
      throw new Error(`RestGO iframe CORS smoke failed: ${JSON.stringify(iframeEvidence)}`);
    }
    const iframeRequests = requests.slice(iframeRequestOffset);
    const iframePreflights = preflights.slice(iframePreflightOffset);
    if (
      iframeRequests.length === 0 ||
      iframeRequests.some((request) => request.origin !== previewOrigin) ||
      !iframePreflights.some(
        (request) =>
          request.origin === previewOrigin &&
          request.headers.toLowerCase().includes('content-type'),
      ) ||
      !iframePreflights.some(
        (request) =>
          request.origin === previewOrigin &&
          request.headers.toLowerCase().includes('authorization'),
      )
    ) {
      throw new Error(
        'RestGO iframe did not send real HTTP Origin and JSON/Bearer CORS preflights.',
      );
    }
    const iframeLogin = iframeRequests.find(
      (request) => request.method === 'POST' && request.route === '/auth/token',
    );
    const iframeSession = iframeRequests.find(
      (request) => request.method === 'GET' && request.route === '/auth/session',
    );
    const iframeRefresh = iframeRequests.find(
      (request) => request.method === 'POST' && request.route === '/auth/refresh',
    );
    if (
      !iframeLogin?.contentType?.startsWith('application/json') ||
      iframeLogin.body?.email !== user.email ||
      iframeLogin.body.password !== 'senha-de-teste' ||
      !iframeSession?.authorization?.startsWith('Bearer smoke-user-jwt-') ||
      typeof iframeRefresh?.body?.refreshToken !== 'string'
    ) {
      throw new Error(
        'RestGO iframe Origin, JSON login body, Bearer GET or refresh body mismatch.',
      );
    }
    log(`renderer RestGO iframe CORS passed: ${JSON.stringify(iframeEvidence)}`);
    log(
      `renderer RestGO browser passed: real fetch, automatic/manual rotation, single retry, Web Locks across two browser windows, shared logout; ${JSON.stringify(evidence)}`,
    );

    await window.webContents.executeJavaScript(
      `(() => {
      const url = new URL(location.href);
      url.searchParams.set('recovery_source', 'kept');
      url.hash = '/index?recovery_context=kept';
      history.replaceState(null, '', url.href);
      document.querySelector('[data-login-action="recovery"]').click();
      document.querySelector('input[name="email"]').value = 'cliente@example.test';
      document.querySelector('.wr-login-submit').click();
    })()`,
      true,
    );
    await rendererReady(
      window,
      `document.querySelector('[data-template-recovery-requested="cliente@example.test"]') !== null
      && !document.querySelector('.wr-login-fields').disabled`,
    );
    const returnUrl = new URL(recoveryReturnUrl);
    if (
      returnUrl.hash ||
      returnUrl.searchParams.get('recovery_source') !== 'kept' ||
      returnUrl.searchParams.get('webrad_recovery_route') !== '/index?recovery_context=kept' ||
      returnUrl.searchParams.get('webrad_recovery_owner') !== login.id
    )
      throw new Error(
        'Login recovery did not preserve the application route and target placement.',
      );
    const recoveryLink = new URL(returnUrl);
    recoveryLink.hash = new URLSearchParams({ reset_token: recoveryToken }).toString();
    const expiredLink = new URL(returnUrl);
    expiredLink.hash = 'reset_token=expired-smoke-link';
    const fillNewPassword = async (password: string, confirmation = password): Promise<void> => {
      if (!window) throw new Error('Login recovery browser closed.');
      await window.webContents.executeJavaScript(
        `(() => {
        document.querySelector('input[name="password"]').value = ${JSON.stringify(password)};
        document.querySelector('input[name="passwordConfirmation"]').value = ${JSON.stringify(confirmation)};
        document.querySelector('.wr-login-submit').click();
      })()`,
        true,
      );
    };
    await window.loadURL(expiredLink.href);
    await rendererReady(
      window,
      `document.querySelector('.wr-weblogin')?.dataset.loginView === 'reset'`,
    );
    await fillNewPassword('nova-senha-de-teste');
    await rendererReady(
      window,
      `document.querySelector('.wr-login-feedback[data-error="true"]')?.textContent === 'Invalid or expired recovery link'
      && !document.querySelector('.wr-login-fields').disabled`,
    );
    await window.loadURL(recoveryLink.href);
    await rendererReady(
      window,
      `document.querySelector('.wr-weblogin')?.dataset.loginView === 'reset'`,
    );
    const protectedLink = await window.webContents.executeJavaScript(
      `(() => {
      const url = new URL(location.href);
      return !url.searchParams.has('reset_token') && !url.searchParams.has('webrad_recovery_owner')
        && !url.searchParams.has('webrad_recovery_route') && url.hash === '#/index?recovery_context=kept'
        && !document.documentElement.outerHTML.includes(${JSON.stringify(recoveryToken)})
        && document.querySelector('input[name="email"]').disabled
        && document.querySelector('input[name="password"]').autocomplete === 'new-password'
        && document.querySelector('input[name="passwordConfirmation"]').required;
    })()`,
      true,
    );
    if (protectedLink !== true)
      throw new Error(
        'Login recovery exposed the token, changed route context, or omitted required fields.',
      );
    const confirmationsBeforeMismatch = calls.filter(
      (call) => call === 'POST /auth/password-reset/confirm',
    ).length;
    await fillNewPassword('nova-senha-de-teste', 'different-password');
    await rendererReady(
      window,
      `document.querySelector('.wr-login-feedback[data-error="true"]')?.textContent === 'Passwords do not match.'`,
    );
    if (
      calls.filter((call) => call === 'POST /auth/password-reset/confirm').length !==
      confirmationsBeforeMismatch
    )
      throw new Error('Login recovery submitted mismatched passwords.');
    await fillNewPassword('nova-senha-de-teste');
    await rendererReady(
      window,
      `document.querySelector('[data-template-password-reset="true"]') !== null
      && document.querySelector('.wr-weblogin')?.dataset.loginView === 'login'
      && !document.querySelector('.wr-login-fields').disabled`,
    );
    const anonymousReset = await window.webContents.executeJavaScript(
      `RestGO.CurrentUser === null
      && document.querySelector('input[name="password"]').value === ''`,
      true,
    );
    if (anonymousReset !== true)
      throw new Error('Password recovery started a session or retained a password.');
    await window.webContents.executeJavaScript(
      `(() => {
      document.querySelector('input[name="email"]').value = 'cliente@example.test';
      document.querySelector('input[name="password"]').value = 'nova-senha-de-teste';
      document.querySelector('.wr-login-submit').click();
    })()`,
      true,
    );
    await rendererReady(
      window,
      `document.querySelector('[data-template-login]')?.dataset.templateLogin === RestGO.CurrentUser?.id
      && RestGO.CurrentUser !== null`,
    );
    await window.webContents.executeJavaScript(
      `RestGO.logout().then(result => { if (result.error) throw new Error(result.error.message); })`,
      true,
    );
    await window.loadURL(recoveryLink.href);
    await rendererReady(
      window,
      `document.querySelector('.wr-weblogin')?.dataset.loginView === 'reset'`,
    );
    await fillNewPassword('nova-senha-de-teste');
    await rendererReady(
      window,
      `document.querySelector('.wr-login-feedback[data-error="true"]')?.textContent === 'Invalid or expired recovery link'`,
    );
    log(
      'renderer Login recovery passed: anonymous email request, route/placement preservation, pre-construction URL cleanup, expired and reused links, password confirmation, typed reset event, no automatic session and new-password login; HTTP fixture',
    );
  } finally {
    if (window !== null && !window.isDestroyed()) window.destroy();
    if (otherWindow !== null && !otherWindow.isDestroyed()) otherWindow.destroy();
    if (iframeWindow !== null && !iframeWindow.isDestroyed()) iframeWindow.destroy();
    revokePreview(ownerId);
    if (harness.listening) {
      harness.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        harness.close((error) => (error === undefined ? resolve() : reject(error))),
      );
    }
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error === undefined ? resolve() : reject(error))),
    );
  }
}
