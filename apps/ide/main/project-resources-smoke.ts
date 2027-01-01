import { promises as fs } from 'node:fs';
import path from 'node:path';
import { dialog, Menu, type BrowserWindow } from 'electron';
import { stopPreviewSmoke } from './preview-workspace-smoke';
import { loadProjectFiles } from './project-files';
import { projectExplorerRowExpression } from './project-explorer-smoke';

/** Real renderer/Monaco/save/F9 flow using an isolated project and native-picker fixture. */
export async function runProjectResourcesSmoke(
  window: BrowserWindow,
  projectPath: string,
  log: (message: string) => void,
  screenshotPath?: string,
): Promise<void> {
  const debuggerWasAttached = window.webContents.debugger.isAttached();
  if (!debuggerWasAttached) window.webContents.debugger.attach('1.3');
  try {
    // Hidden offscreen windows need Chromium's page focus lifecycle for native
    // selection and input, as in the Packages and Menu smoke workflows.
    await window.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', {
      enabled: true,
    });
    await runFocusedProjectResourcesSmoke(window, projectPath, log, screenshotPath);
  } finally {
    if (
      !window.isDestroyed() &&
      !window.webContents.isDestroyed() &&
      window.webContents.debugger.isAttached()
    ) {
      try {
        await window.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', {
          enabled: false,
        });
      } finally {
        if (!debuggerWasAttached) window.webContents.debugger.detach();
      }
    }
  }
}

async function runFocusedProjectResourcesSmoke(
  window: BrowserWindow,
  projectPath: string,
  log: (message: string) => void,
  screenshotPath?: string,
): Promise<void> {
  async function waitFor(expression: string): Promise<void> {
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if ((await window.webContents.executeJavaScript(expression)) === true) return;
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
    }
    const evidence: unknown = await window.webContents.executeJavaScript(
      `(() => {
        const editor = document.querySelector('.monaco-editor');
        const rename = document.querySelector('[aria-label="Page name"]');
        return {
          text: editor?.textContent,
          selectionLength: editor?.getAttribute('data-selection-length'),
          cursor: editor?.getAttribute('data-cursor-position'),
          focused: document.hasFocus(),
          focus: document.activeElement?.className,
          output: document.querySelector('.wr-bottom-panel')?.textContent,
          rename: rename instanceof HTMLInputElement ? {
            value: rename.value, start: rename.selectionStart, end: rename.selectionEnd,
            error: document.querySelector('#wr-project-rename-error')?.textContent,
          } : null,
          rows: [...document.querySelectorAll('.wr-project-tree .wr-page-row')].map(row => ({
            id: row.getAttribute('data-project-resource-id'),
            label: row.getAttribute('data-explorer-label'),
            name: row.querySelector(':scope > .wr-explorer-name')?.textContent,
          })),
        };
      })()`,
    );
    log(`Project resources smoke evidence: ${JSON.stringify(evidence)}`);
    throw new Error(`Project resources smoke timed out: ${expression}`);
  }
  async function click(selector: string): Promise<void> {
    await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify(selector)})?.click()`,
      true,
    );
  }
  const projectMenu = Menu.getApplicationMenu()?.items.find(
    (item) => item.label === 'Project',
  )?.submenu;
  for (const label of ['Add Model', 'Add Unit', 'Import Asset…']) {
    if (!projectMenu?.items.some((item) => item.label === label))
      throw new Error(`Missing Project menu item: ${label}`);
  }
  await waitFor('document.querySelector(\'button[aria-label="Open Project"]\') !== null');
  await click('button[aria-label="Open Project"]');
  await waitFor("document.querySelector('.wr-page-surface') !== null");
  await click('[aria-label="Project Explorer"]');
  await waitFor("document.querySelector('[role=tree]') !== null");

  for (const [kind, name, source] of [
    [
      'Model',
      'ResourceModel',
      'export class ResourceModel { public name: string = "Resource Smoke"; }',
    ],
    [
      'Unit',
      'ResourceHelpers',
      'import { ResourceModel } from "../models/ResourceModel"; export function resourceName(): string { return new ResourceModel().name; }',
    ],
  ] as const) {
    window.webContents.send(
      'webrad:menu-command',
      kind === 'Model' ? 'project.addModel' : 'project.addUnit',
    );
    await waitFor("document.querySelector('[role=dialog] input') !== null");
    await window.webContents.executeJavaScript(
      `(() => {
      const input = document.querySelector('[role=dialog] input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(name)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`,
      true,
    );
    await click('[role="dialog"] button[type="submit"]');
    await waitFor(
      `document.querySelector('.monaco-editor .native-edit-context, .monaco-editor textarea.inputarea') !== null
        && document.querySelector('[role=dialog]') === null
        && document.querySelector('.wr-editor-workspace')?.getAttribute('aria-label') === ${JSON.stringify(name + '.ts')}`,
    );
    await window.webContents.executeJavaScript(
      "document.querySelector('.monaco-editor .native-edit-context, .monaco-editor textarea.inputarea').focus()",
      true,
    );
    window.webContents.focus();
    await waitFor(`document.hasFocus() && document.activeElement ===
      document.querySelector('.monaco-editor .native-edit-context, .monaco-editor textarea.inputarea')`);
    const sourcePath = path.join(
      path.dirname(projectPath),
      kind === 'Model' ? 'models' : 'units',
      `${name}.ts`,
    );
    window.webContents.sendInputEvent({
      type: 'keyDown',
      keyCode: 'A',
      modifiers: [process.platform === 'darwin' ? 'meta' : 'control'],
    });
    window.webContents.sendInputEvent({
      type: 'keyUp',
      keyCode: 'A',
      modifiers: [process.platform === 'darwin' ? 'meta' : 'control'],
    });
    await waitFor(`Number(document.querySelector('.monaco-editor')?.dataset.selectionLength) > 0`);
    await window.webContents.insertText(source);
    await waitFor(
      `document.querySelector('.monaco-editor')?.textContent?.replaceAll(String.fromCharCode(160), ' ').includes(${JSON.stringify(kind === 'Model' ? 'Resource Smoke' : 'resourceName')}) === true`,
    );
    window.webContents.send('webrad:menu-command', 'file.save');
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      try {
        if ((await fs.readFile(sourcePath, 'utf8')) === source) break;
      } catch {
        /* Save pending. */
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
    }
    if ((await fs.readFile(sourcePath, 'utf8')) !== source)
      throw new Error(`Authored ${kind} did not save.`);
  }
  log(
    'renderer project Models and Units passed: focused native input, Select All, exact saved text',
  );

  const fixturePath = path.join(path.dirname(projectPath), 'resource-image.png');
  const bytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aPa0AAAAASUVORK5CYII=',
    'base64',
  );
  await fs.writeFile(fixturePath, bytes);
  const originalPicker = dialog.showOpenDialog;
  dialog.showOpenDialog = (async () => ({
    canceled: false,
    filePaths: [fixturePath],
  })) as typeof dialog.showOpenDialog;
  try {
    window.webContents.send('webrad:menu-command', 'project.importAsset');
    await waitFor(
      "(() => { const image = document.querySelector('.wr-asset-preview img'); return image instanceof HTMLImageElement && image.complete && image.naturalWidth === 1; })()",
    );
  } finally {
    dialog.showOpenDialog = originalPicker;
  }
  window.webContents.send('webrad:menu-command', 'file.save');
  await waitFor(
    "document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'",
  );
  const saved = await loadProjectFiles(projectPath);
  if (saved.project.sourceFiles?.length !== 2 || saved.project.assets?.length !== 1)
    throw new Error('Resource manifest did not save.');
  if (
    !(await fs.readFile(path.join(saved.rootPath, 'assets/imported/resource-image.png'))).equals(
      bytes,
    )
  )
    throw new Error('Imported binary content differs.');
  log('renderer project asset import passed');

  await new Promise<void>((resolve) => {
    window.webContents.once('did-finish-load', () => resolve());
    window.webContents.reload();
  });
  await waitFor("document.querySelector('.wr-page-surface') !== null");
  await click('[aria-label="Project Explorer"]');
  await waitFor(
    "document.querySelector('[role=tree]')?.textContent?.includes('ResourceModel') === true && document.querySelector('[role=tree]')?.textContent?.includes('ResourceHelpers') === true && document.querySelector('[role=tree]')?.textContent?.includes('resource-image.png') === true",
  );
  window.webContents.send('webrad:menu-command', 'run.run');
  await waitFor("document.querySelector('.wr-preview-viewport[data-preview-url]') !== null");
  const previewUrl: unknown = await window.webContents.executeJavaScript(
    "document.querySelector('.wr-preview-viewport[data-preview-url]')?.getAttribute('data-preview-url')",
  );
  if (typeof previewUrl !== 'string') throw new Error('Preview URL unavailable.');
  const response = await fetch(new URL('assets/imported/resource-image.png', previewUrl));
  if (!response.ok || !Buffer.from(await response.arrayBuffer()).equals(bytes))
    throw new Error('F9 Preview asset content differs.');
  log('renderer project resources restore and F9 passed');

  await stopPreviewSmoke(window);
  await click('[aria-label="Design"]');
  await click('[aria-label="Project Explorer"]');
  await waitFor("document.querySelector('[role=tree]') !== null");
  await waitFor(`[...document.querySelector('[aria-label="Search project items"]').parentElement
    .querySelectorAll('button')].map(button => button.getAttribute('aria-label')).join('|') ===
    'Search project items|Add page|Duplicate selected project item|Delete selected project item'`);
  window.webContents.focus();
  await window.webContents.executeJavaScript(
    `(() => {
      const folder = document.querySelector('[data-explorer-key="folder:Packages"][aria-expanded="true"]');
      if (!folder || folder.querySelector('[role="group"]')?.childElementCount !== 0)
        throw new Error('Expected an empty Packages folder without inline controls.');
      folder.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    })()`,
    true,
  );
  await waitFor(`document.activeElement?.closest('[aria-label="Package actions"]') &&
    [...document.querySelectorAll('[aria-label="Package actions"] [role="menuitem"]')]
      .some(item => item.textContent.trim() === 'Install package...')`);
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  await waitFor(`!document.querySelector('[aria-label="Package actions"]')`);
  log('renderer empty Packages folder and install context menu passed');
  await window.webContents.executeJavaScript(
    `document.querySelectorAll('.wr-project-tree [data-explorer-key^="folder:"][aria-expanded="true"] [data-explorer-toggle]')
      .forEach(toggle => toggle.click())`,
    true,
  );
  await waitFor(
    "document.querySelectorAll('[role=tree] [aria-expanded=true]').length === 0 && document.querySelectorAll('[role=tree] .wr-page-row').length === 0",
  );
  await click('[aria-label="Search project items"]');
  await waitFor("document.activeElement?.getAttribute('aria-label') === 'Filter project items'");
  window.webContents.focus();
  await waitFor(`(() => {
    const field = document.querySelector('[aria-label="Filter project items"]');
    const close = document.querySelector('[aria-label="Close project search"]');
    const search = document.querySelector('[aria-label="Search project items"]');
    if (!field || !close || search?.getAttribute('aria-pressed') !== 'true') return false;
    const inputBounds = field.getBoundingClientRect();
    const closeBounds = close.getBoundingClientRect();
    return inputBounds.height === 30 && closeBounds.left >= inputBounds.left &&
      closeBounds.right <= inputBounds.right && closeBounds.top >= inputBounds.top &&
      closeBounds.bottom <= inputBounds.bottom;
  })()`);
  await window.webContents.insertText('ResourceModel');
  await waitFor(
    `document.querySelectorAll('.wr-project-tree .wr-page-row').length === 1 && ${projectExplorerRowExpression({ name: 'ResourceModel' })} instanceof HTMLElement`,
  );
  await waitFor(
    `document.querySelector('.wr-project-search-summary')?.textContent?.includes('1 matching item') === true
      && document.querySelectorAll('.wr-project-tree [data-explorer-key][tabindex="0"]').length === 1
      && document.querySelectorAll('.wr-project-tree [aria-level="1"]').length === 1`,
  );
  async function replaceSearch(value: string): Promise<void> {
    await window.webContents.executeJavaScript(
      `document.querySelector('[aria-label="Filter project items"]')?.focus()`,
      true,
    );
    window.webContents.sendInputEvent({
      type: 'keyDown',
      keyCode: 'A',
      modifiers: [process.platform === 'darwin' ? 'meta' : 'control'],
    });
    window.webContents.sendInputEvent({
      type: 'keyUp',
      keyCode: 'A',
      modifiers: [process.platform === 'darwin' ? 'meta' : 'control'],
    });
    await window.webContents.insertText(value);
  }
  await replaceSearch('NoSuchProjectResource');
  await waitFor(
    `document.querySelector('[data-explorer-no-results]') !== null
      && document.querySelector('.wr-project-search-summary')?.textContent?.includes('0 matching items') === true
      && document.querySelectorAll('.wr-project-tree [role="treeitem"]').length === 0`,
  );
  await click('.wr-project-search-summary button');
  await waitFor(
    `document.activeElement?.getAttribute('aria-label') === 'Filter project items' && document.querySelector('[data-explorer-no-results]') === null`,
  );
  await replaceSearch('ResourceModel');
  await waitFor(
    `${projectExplorerRowExpression({ name: 'ResourceModel' })} instanceof HTMLElement`,
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('[data-explorer-key="folder:Models"]')?.focus()`,
    true,
  );
  for (const [keyCode, expected] of [
    ['Right', 'ResourceModel'],
    ['Home', 'Models'],
    ['End', 'ResourceModel'],
    ['M', 'Models'],
  ] as const) {
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode });
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode });
    await waitFor(`document.activeElement?.getAttribute('data-explorer-label') === ${JSON.stringify(expected)}
      && document.querySelectorAll('.wr-project-tree [data-explorer-key][tabindex="0"]').length === 1`);
  }
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Left' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Left' });
  await waitFor(
    `document.activeElement?.getAttribute('aria-expanded') === 'false' && document.querySelectorAll('.wr-project-tree .wr-page-row').length === 0`,
  );
  await click('[aria-label="Close project search"]');
  await waitFor(
    "document.querySelector('[aria-label=\"Filter project items\"]') === null && document.querySelectorAll('[role=tree] .wr-page-row').length === 0",
  );
  for (const label of ['Pages', 'Reusable Components', 'Models', 'Units', 'Assets']) {
    await click('[aria-label="Expand ' + label + '"]');
  }
  await waitFor(
    "document.querySelector('[role=tree]')?.textContent?.includes('ResourceHelpers') === true",
  );
  log('renderer project Explorer compact toolbar, folder collapse and search passed');
  const entryName = saved.project.pages.find((page) => page.id === saved.project.entryPage)?.name;
  if (!entryName) throw new Error('Entry page name is missing.');
  const entryRow = projectExplorerRowExpression({ id: saved.project.entryPage });
  await window.webContents.executeJavaScript(`${entryRow}?.click()`, true);
  await waitFor(`${entryRow}?.getAttribute('aria-selected') === 'true'`);
  await click('[aria-label="Duplicate selected project item"]');
  await waitFor(`document.querySelector('.wr-project-tree .wr-page-row.active[data-project-resource-id]') != null &&
    document.querySelector('.wr-project-tree .wr-page-row.active').getAttribute('data-project-resource-id') !== ${JSON.stringify(saved.project.entryPage)}`);
  const renameId: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-project-tree .wr-page-row.active')?.getAttribute('data-project-resource-id')`,
  );
  if (typeof renameId !== 'string') throw new Error('Duplicated page identity is missing.');
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-project-tree .wr-page-row.active').focus()`,
    true,
  );
  window.webContents.focus();
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'F2' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'F2' });
  await waitFor(`document.activeElement?.getAttribute('aria-label') === 'Page name'`);
  async function renameDraft(value: string): Promise<void> {
    await window.webContents.executeJavaScript(
      `document.querySelector('[aria-label="Page name"]')?.focus()`,
      true,
    );
    window.webContents.focus();
    await waitFor(
      `document.hasFocus() && document.activeElement?.getAttribute('aria-label') === 'Page name'`,
    );
    window.webContents.sendInputEvent({
      type: 'keyDown',
      keyCode: 'A',
      modifiers: [process.platform === 'darwin' ? 'meta' : 'control'],
    });
    window.webContents.sendInputEvent({
      type: 'keyUp',
      keyCode: 'A',
      modifiers: [process.platform === 'darwin' ? 'meta' : 'control'],
    });
    await waitFor(`(() => {
      const input = document.querySelector('[aria-label="Page name"]');
      return input instanceof HTMLInputElement && input.selectionStart === 0 &&
        input.selectionEnd === input.value.length;
    })()`);
    await window.webContents.insertText(value);
    await waitFor(
      `document.querySelector('[aria-label="Page name"]')?.value === ${JSON.stringify(value)}`,
    );
    await click('[aria-label="Apply project item name"]');
  }
  await renameDraft(entryName);
  await waitFor(`document.querySelector('#wr-project-rename-error')?.textContent?.length > 0
    && document.querySelector('[aria-label="Page name"]')?.value === ${JSON.stringify(entryName)}`);
  await renameDraft('ResourceRename');
  const renamedRow = projectExplorerRowExpression({ id: renameId });
  await waitFor(`${renamedRow}?.querySelector('.wr-explorer-name')?.textContent === 'ResourceRename'
    && document.querySelector('[aria-label="Page name"]') === null`);
  const deletedRename: unknown = await window.webContents.executeJavaScript(
    `(() => {
    const original = window.confirm;
    window.confirm = () => true;
    try { document.querySelector('[aria-label="Delete selected project item"]')?.click(); }
    finally { window.confirm = original; }
    return true;
  })()`,
    true,
  );
  if (deletedRename !== true) throw new Error('Renamed page cleanup did not run.');
  await waitFor(`${renamedRow} === null`);
  log(
    'renderer project Explorer keyboard, filtered results and inline rename passed: native selection and draft, duplicate-name rejection, stable renamed ID',
  );
  const helpers = saved.project.sourceFiles?.find((file) => file.name === 'ResourceHelpers');
  if (helpers === undefined) throw new Error('Saved ResourceHelpers identity is missing.');
  const helpersRow = projectExplorerRowExpression({ id: helpers.id });
  await waitFor(`${helpersRow} instanceof HTMLElement`);
  await window.webContents.executeJavaScript(`${helpersRow}.click()`, true);
  await waitFor(`${helpersRow}?.getAttribute('aria-selected') === 'true'`);
  await waitFor(
    `document.querySelector('[aria-label="Duplicate selected project item"]')?.title === 'Duplicate ResourceHelpers'`,
  );
  await click('[aria-label="Duplicate selected project item"]');
  await waitFor(
    `document.querySelector('[aria-label="Delete selected project item"]')?.title === 'Delete ResourceHelpersCopy'`,
  );
  window.webContents.send('webrad:menu-command', 'file.save');
  await waitFor(
    "document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'",
  );
  const copied = await loadProjectFiles(projectPath);
  const originalUnit = copied.project.sourceFiles?.find((file) => file.name === 'ResourceHelpers');
  const copiedUnit = copied.project.sourceFiles?.find(
    (file) => file.name === 'ResourceHelpersCopy',
  );
  if (
    !originalUnit ||
    !copiedUnit ||
    originalUnit.id === copiedUnit.id ||
    copied.userSources['units/ResourceHelpers.ts'] !==
      copied.userSources['units/ResourceHelpersCopy.ts']
  ) {
    throw new Error(
      'Explorer duplication did not preserve independent identity and authored source.',
    );
  }
  log('renderer project Explorer duplication and persistence passed');
  for (const name of [
    'ResourceHelpersCopy',
    'ResourceHelpers',
    'ResourceModel',
    'resource-image.png',
  ]) {
    const resource =
      copied.project.sourceFiles?.find((file) => file.name === name) ??
      copied.project.assets?.find((asset) => asset.fileName === name);
    if (resource === undefined) throw new Error(`Saved ${name} identity is missing.`);
    const row = projectExplorerRowExpression({ id: resource.id });
    await waitFor(`${row} instanceof HTMLElement`);
    await window.webContents.executeJavaScript(`${row}.click()`, true);
    await waitFor(`${row}?.getAttribute('aria-selected') === 'true'`);
    await waitFor(
      `document.querySelector('[aria-label="Delete selected project item"]')?.title === ${JSON.stringify(`Delete ${name}`)}`,
    );
    if (name === 'ResourceHelpers' && screenshotPath !== undefined) {
      await fs.writeFile(screenshotPath, (await window.webContents.capturePage()).toPNG());
      log(`renderer project Explorer screenshot saved: ${screenshotPath}`);
    }
    for (const accepted of [false, true]) {
      const confirmed: unknown = await window.webContents.executeJavaScript(
        `(() => {
          const button = document.querySelector('[aria-label="Delete selected project item"]');
          if (!(button instanceof HTMLButtonElement) || button.disabled) return false;
          const original = window.confirm;
          let message = '';
          window.confirm = text => { message = text; return ${String(accepted)}; };
          try { button.click(); } finally { window.confirm = original; }
          return message.includes(${JSON.stringify(name)});
        })()`,
        true,
      );
      if (confirmed !== true) throw new Error(`Missing delete confirmation for ${name}.`);
      await waitFor(`${row} ${accepted ? '===' : '!=='} null`);
    }
  }
  await waitFor("document.querySelector('.wr-page-surface') !== null");
  await waitFor(
    'document.querySelector(\'[aria-label="Delete selected project item"]\')?.disabled === true',
  );
  window.webContents.send('webrad:menu-command', 'file.save');
  await waitFor(
    "document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'",
  );
  const deleted = await loadProjectFiles(projectPath);
  if (deleted.project.sourceFiles?.length !== 0 || deleted.project.assets?.length !== 0)
    throw new Error('Deleted resources returned after save/reopen.');
  for (const retiredPath of [
    'models/ResourceModel.ts',
    'units/ResourceHelpers.ts',
    'assets/imported/resource-image.png',
  ]) {
    if (
      await fs.stat(path.join(deleted.rootPath, retiredPath)).then(
        () => true,
        () => false,
      )
    )
      throw new Error(`Deleted resource still exists: ${retiredPath}`);
  }
  log('renderer project Explorer confirmed deletion and persistence passed');
}
