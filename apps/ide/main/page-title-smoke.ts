import { previewContents } from './preview-run';
import { confirmInspectorDrafts } from './smoke-inspector-drafts';
import type { BrowserWindow, WebFrameMain } from 'electron';
import { stopPreviewSmoke } from './preview-workspace-smoke';

import { loadProjectFiles } from './project-files';
import { projectExplorerRowExpression } from './project-explorer-smoke';

interface PageTitleSmokeOptions {
  readonly projectPath: string;
  readonly log: (message: string) => void;
}

const browserTitleField = `(() => {
  const label = [...document.querySelectorAll('.wr-object-inspector label')]
    .find((candidate) => candidate.textContent?.trim() === 'Browser title');
  return label instanceof HTMLLabelElement ? label.control : null;
})()`;

async function ready(window: BrowserWindow, expression: string): Promise<void> {
  const deadline = Date.now() + 20_000;
  let lastResult: unknown;
  // An executeJavaScript round trip can span synchronous main-process compilation.
  // Always sample the renderer after that work, even when the timer expired while
  // the event loop was blocked, instead of reporting the pre-build false result.
  for (;;) {
    lastResult = await window.webContents.executeJavaScript(expression, true);
    if (lastResult === true) return;
    if (Date.now() >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const evidence: unknown = await window.webContents.executeJavaScript(`({
    preview: document.querySelector('.wr-preview-state')?.textContent,
    runDisabled: document.querySelector('button[aria-label="Build and run (F9)"]')?.disabled,
    saveState: document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state'),
    output: document.querySelector('.wr-bottom-panel')?.textContent,
    dialogs: [...document.querySelectorAll('[role="dialog"]')].map(dialog => dialog.textContent),
  })`);
  throw new Error(
    `Page browser title smoke timed out: ${expression}; last result: ${JSON.stringify(lastResult)}; evidence: ${JSON.stringify(evidence)}`,
  );
}

async function click(window: BrowserWindow, selector: string): Promise<void> {
  await ready(
    window,
    `(() => {
      const control = document.querySelector(${JSON.stringify(selector)});
      return control instanceof HTMLElement && !control.matches(':disabled');
    })()`,
  );
  await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(selector)}).click()`,
    true,
  );
}

async function exerciseReportRepeater(window: BrowserWindow): Promise<void> {
  const choose = async (label: string, value: string): Promise<void> => {
    const selector = JSON.stringify(`select[aria-label="${label}"]`);
    await ready(window, `!!document.querySelector(${selector} + ':enabled')`);
    await window.webContents.executeJavaScript(`{
      const field = document.querySelector(${selector});
      field.value = ${JSON.stringify(value)};
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }`);
    await ready(window, `document.querySelector(${selector})?.value === ${JSON.stringify(value)}`);
  };
  await click(window, 'button[aria-label="Add report repeater"]');
  await ready(
    window,
    `document.querySelector('input[aria-label="Report repeater responsive"]')?.checked`,
  );
  await choose('Report repeater list source', 'fixed');
  await ready(
    window,
    `document.querySelector('input[aria-label="Report record count"]')?.value === '3'`,
  );
  await click(window, 'button[aria-label="Apply Striped style"]');
  await ready(
    window,
    `document.querySelector('input[aria-label="Report repeater alternate background"]')?.checked`,
  );
  await click(window, '.wr-repeat-inspector > .wr-repeat-edit button');
  await click(window, 'input[aria-label="Insert Record number"]');
  await choose('Report row field component', 'memo');
  await click(window, 'button[aria-label="Insert row fields"]');
  await choose('Report memo format', 'number');
  await click(window, '[data-report-view="preview"]');
  await ready(
    window,
    `(() => {
    const values = [...document.querySelectorAll('[data-report-mark="memo"]')];
    const fills = [...document.querySelectorAll('[data-report-mark="frame"] rect')];
    return values.map(mark => mark.textContent).join('|') === '1,00|2,00|3,00' &&
      fills.map(rect => rect.getAttribute('fill')).join('|') === 'none|#e2e8f0|none';
  })()`,
  );
  await click(window, '[data-report-view="design"]');
  await click(window, '.wr-report-element-repeater');
  await ready(window, `!!document.querySelector('.wr-report-element-repeater.is-selected')`);
  await click(window, '.wr-report-edit-actions button[aria-label="Delete"]');
  await ready(window, `!document.querySelector('.wr-report-element-repeater')`);
}

async function closeReportBuilder(window: BrowserWindow): Promise<void> {
  const point: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const titleBar = document.querySelector('.wr-window-titlebar').getBoundingClientRect();
      const dialog = document.querySelector('.wr-report-dialog');
      const bounds = dialog.getBoundingClientRect();
      const header = dialog.querySelector('.wr-modal-header').getBoundingClientRect();
      const toolbar = dialog.querySelector('.wr-report-toolbar').getBoundingClientRect();
      // Native caption buttons are outside the renderer and invisible to elementFromPoint.
      if (bounds.top < titleBar.bottom || bounds.bottom > innerHeight ||
          header.top < bounds.top || toolbar.top < header.top || toolbar.bottom > header.bottom ||
          Math.abs(toolbar.top + toolbar.bottom - header.top - header.bottom) > 2)
        throw new Error('Report Builder title bar clearance or single-row toolbar failed: ' +
          JSON.stringify({ titleBar, bounds, header, toolbar }));
      const hit = (control, row, name) => {
        if (!control || control.disabled) throw new Error('Missing or disabled Report Builder ' + name);
        const rect = control.getBoundingClientRect();
        const x = Math.round(rect.left + rect.width / 2);
        const y = Math.round(rect.top + rect.height / 2);
        if (rect.left < Math.max(0, row.left) || rect.right > Math.min(innerWidth, row.right) ||
            rect.top < row.top || rect.bottom > row.bottom || !control.contains(document.elementFromPoint(x, y)))
          throw new Error('Unreachable Report Builder ' + name + ': ' + JSON.stringify({ rect, row }));
        return { x, y };
      };
      hit(dialog.querySelector('[aria-label="Report template name"]'), header, 'template name');
      hit([...dialog.querySelectorAll('.wr-modal-header button')]
        .find(button => button.textContent.trim() === 'Cancel'), header, 'Cancel');
      hit(dialog.querySelector('.wr-report-save'), header, 'Save template');
      hit(dialog.querySelector('[aria-label="Report canvas zoom"]'), toolbar, 'zoom');
      hit(dialog.querySelector('[data-report-view="preview"]'), toolbar, 'Preview');
      hit(dialog.querySelector('[aria-label="Import URL"]'), toolbar, 'Import URL');
      const paper = dialog.querySelector('.wr-report-paper').getBoundingClientRect();
      const labels = [...dialog.querySelectorAll('.wr-report-band-tag')]
        .map(label => label.getBoundingClientRect());
      if (!labels.length || labels.some((label, index) => label.width <= 0 || label.height <= 0 ||
          label.right >= paper.left || (index > 0 && label.top <= labels[index - 1].bottom)))
        throw new Error('Report band labels overlap the page or each other: ' + JSON.stringify(labels));
      return hit(dialog.querySelector('[aria-label="Close Report Builder"]'), header, 'Close');
    })()`,
    true,
  );
  if (
    typeof point !== 'object' ||
    point === null ||
    !('x' in point) ||
    !('y' in point) ||
    typeof point.x !== 'number' ||
    typeof point.y !== 'number'
  )
    throw new Error('Report Builder Close has no click target.');
  const position = { x: point.x, y: point.y };
  window.webContents.sendInputEvent({ type: 'mouseMove', ...position });
  for (const type of ['mouseDown', 'mouseUp'] as const)
    window.webContents.sendInputEvent({ type, button: 'left', clickCount: 1, ...position });
  await ready(window, `document.querySelector('.wr-draft-confirmation')?.open === true`);
}

async function setBrowserTitle(window: BrowserWindow, value: string): Promise<void> {
  await ready(window, `${browserTitleField} instanceof HTMLInputElement`);
  await window.webContents.executeJavaScript(
    `(() => {
      const input = ${browserTitleField};
      if (!(input instanceof HTMLInputElement) || input.readOnly || input.disabled)
        throw new Error('The Page Browser title Inspector field is not editable.');
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`,
    true,
  );
  await confirmInspectorDrafts(window);
  await ready(window, `${browserTitleField}?.value === ${JSON.stringify(value)}`);
}

async function setParameterField(
  window: BrowserWindow,
  label: string,
  value: string,
): Promise<void> {
  const selector = `.wr-page-parameters-dialog [aria-label=${JSON.stringify(label)}]`;
  await ready(window, `document.querySelector(${JSON.stringify(selector)}) !== null`);
  await window.webContents.executeJavaScript(
    `(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    const prototype = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  })()`,
    true,
  );
  await ready(
    window,
    `document.querySelector(${JSON.stringify(selector)})?.value === ${JSON.stringify(value)}`,
  );
}

function findFrame(frame: WebFrameMain, url: string): WebFrameMain | undefined {
  if (frame.url === url) return frame;
  for (const child of frame.frames) {
    const result = findFrame(child, url);
    if (result !== undefined) return result;
  }
  return undefined;
}

export async function assertPreviewTitle(
  window: BrowserWindow,
  title: string,
  rootId: string,
): Promise<void> {
  await ready(
    window,
    `(() => {
    const run = document.querySelector('button[aria-label="Build and run (F9)"]');
    return run instanceof HTMLButtonElement && !run.disabled
      && document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'
      && document.querySelector('[role="dialog"]') === null;
  })()`,
  );
  const previousUrl: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-preview-viewport[data-preview-url]')?.getAttribute('data-preview-url') ?? ''`,
    true,
  );
  const dispatched: unknown = await window.webContents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F9', bubbles: true, cancelable: true }))`,
    true,
  );
  if (dispatched !== false) throw new Error('Page browser title smoke F9 was not handled.');
  await ready(
    window,
    `(() => {
      const url = document.querySelector('.wr-preview-viewport[data-preview-url]')?.getAttribute('data-preview-url');
      return typeof url === 'string' && url.length > 0 && url !== ${JSON.stringify(previousUrl)};
    })()`,
  );
  const url: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-preview-viewport[data-preview-url]')?.getAttribute('data-preview-url')`,
    true,
  );
  if (typeof url !== 'string') throw new Error('Page browser title smoke has no Preview URL.');
  const deadline = Date.now() + 20_000;
  let actualTitle: unknown;
  while (Date.now() < deadline) {
    const frame = findFrame(previewContents(window).mainFrame, url);
    if (frame !== undefined) {
      const evidence: unknown = await frame.executeJavaScript(
        `({ title: document.title, mounted: document.querySelector(${JSON.stringify(`[data-webrad-id=${JSON.stringify(rootId)}]`)}) !== null })`,
        true,
      );
      if (typeof evidence === 'object' && evidence !== null) {
        actualTitle = Reflect.get(evidence, 'title');
        if (actualTitle === title && Reflect.get(evidence, 'mounted') === true) {
          const routeEvidence: unknown = await frame.executeJavaScript(
            `(async () => {
              const root = document.querySelector('[data-webrad-route-path="/index"]');
              const changes = [];
              root.addEventListener('webrad:parameters-changed', event => changes.push(event.detail));
              Navigate('index', { params: { smokeParameterId: 123 } });
              const first = changes[0];
              const preservedRoot = root === document.querySelector('[data-webrad-route-path="/index"]');
              Navigate('/index?smokeParameterId=456', { replace: true });
              const second = changes[1];
              let invalidRejected = false;
              try { Navigate('index', { params: { smokeParameterId: 'invalid' } }); }
              catch (error) { invalidRejected = error.name === 'PageParameterError'; }
              const parameters = first?.previous.smokeParameterId === 7 && first?.params.smokeParameterId === 123
                && second?.params.smokeParameterId === 456 && preservedRoot && invalidRejected
                && new URL(location.href).searchParams.get('smokeParameterId') === '456';
              Navigate('index', { replace: true });
              const missing = new URL(location.href);
              missing.pathname = missing.pathname.replace(/index$/, 'missing-smoke-page');
              const directResponse = await fetch(missing, { headers: { Accept: 'text/html' } });
              const directFallback = directResponse.ok &&
                (await directResponse.text()).includes('webrad-route-paths');
              history.pushState(null, '', missing);
              dispatchEvent(new PopStateEvent('popstate'));
              const notFound = location.pathname.endsWith('/404') &&
                document.querySelector('[data-webrad-route-path="/404"]') !== null;
              Navigate(new URL('missing-smoke-page', document.baseURI), { replace: true });
              const internalNotFound = location.pathname.endsWith('/404') &&
                document.querySelector('[data-webrad-route-path="/404"]') !== null;
              Navigate('index', { replace: true, params: { smokeParameterId: 7 } });
              return { hash: location.hash, path: location.pathname, parameters, notFound, internalNotFound, directFallback };
            })()`,
            true,
          );
          if (
            typeof routeEvidence !== 'object' ||
            routeEvidence === null ||
            Reflect.get(routeEvidence, 'parameters') !== true ||
            Reflect.get(routeEvidence, 'directFallback') !== true ||
            Reflect.get(routeEvidence, 'notFound') !== true ||
            Reflect.get(routeEvidence, 'internalNotFound') !== true ||
            Reflect.get(routeEvidence, 'hash') !== '' ||
            !String(Reflect.get(routeEvidence, 'path')).endsWith('/index')
          )
            throw new Error('F9 History routing did not produce a clean page URL.');
          return;
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(
    `Compiled F9 Page title was ${JSON.stringify(actualTitle)}; expected ${JSON.stringify(title)}.`,
  );
}

/** Exercises the actual Page Inspector, Save command and compiled, isolated F9 frame. */
export async function runPageTitleSmoke(
  window: BrowserWindow,
  { projectPath, log }: PageTitleSmokeOptions,
): Promise<void> {
  const original = await loadProjectFiles(projectPath);
  const page = original.project.pages.find((candidate) => candidate.name === 'index');
  if (page === undefined) throw new Error('Page title smoke requires the index fixture.');
  const pageId = page.id;
  const rootComponentId = page.rootComponentId;
  const originalSelection: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('[role="treeitem"][data-component-id][aria-selected="true"]')?.getAttribute('data-component-id')`,
    true,
  );
  const rootSelector = `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`;

  async function openPageInspector(): Promise<void> {
    await click(window, 'button[aria-label="Design"]');
    await click(window, rootSelector);
    await click(window, 'button[role="tab"][aria-label="Properties"]');
    await ready(window, `${browserTitleField} instanceof HTMLInputElement`);
  }

  async function assertSavedTitle(expected: string): Promise<void> {
    await window.webContents.send('webrad:menu-command', 'file.save');
    await ready(
      window,
      `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
    );
    const saved = await loadProjectFiles(projectPath);
    const root = saved.project.pages
      .find((candidate) => candidate.id === pageId)
      ?.components.find((candidate) => candidate.id === rootComponentId);
    if (root?.props.browserTitle !== expected)
      throw new Error(`Page Browser title ${JSON.stringify(expected)} was not saved.`);
    if (
      saved.project.pages.some((candidate) =>
        candidate.components.some(
          (node) => node.id === candidate.rootComponentId && 'routePath' in node.props,
        ),
      )
    )
      throw new Error('Page roots still contain obsolete custom route configuration.');
  }

  const customTitle = 'WebRAD browser title <Smoke> & "preview"';
  await openPageInspector();
  await ready(
    window,
    `(() => {
    const labels = [...document.querySelectorAll('.wr-object-inspector label')];
    const name = labels.find((label) => label.textContent?.trim() === 'Name')?.control;
    return !labels.some((label) => label.textContent?.trim() === 'Route path')
      && name instanceof HTMLInputElement && name.value === 'index' && name.readOnly;
  })()`,
  );
  await click(window, 'button[aria-label="Project Explorer"]');
  await ready(
    window,
    'document.querySelector(\'button[aria-label="Delete selected project item"]\')?.disabled === true',
  );
  await openPageInspector();
  log('renderer mandatory index page passed: fixed name, Route path removed, deletion disabled');
  if (page.parameters?.some((parameter) => parameter.name === 'smokeParameterId'))
    throw new Error('The routing smoke parameter is already present in the fixture.');
  const parameterNumber = (page.parameters?.length ?? 0) + 1;
  const parameterLabel = `Parameter ${String(parameterNumber)}`;
  await click(window, 'button[aria-label="Configure Parameters"]');
  await click(window, 'button[aria-label="Add parameter"]');
  await setParameterField(window, `${parameterLabel} name`, 'smokeParameterId');
  await setParameterField(window, `${parameterLabel} type`, 'number');
  await click(window, `.wr-page-parameters-dialog [aria-label="${parameterLabel} required"]`);
  await click(window, `.wr-page-parameters-dialog [aria-label="${parameterLabel} use default"]`);
  await setParameterField(window, `${parameterLabel} default value`, '7');
  await ready(
    window,
    `(() => {
      const content = document.querySelector('.wr-page-parameters-content');
      const row = content?.querySelector('tbody tr:last-child');
      if (!row || content.scrollWidth > content.clientWidth) return false;
      const bounds = content.getBoundingClientRect();
      const controls = row.querySelectorAll('input, select, button');
      return controls.length === 6 && [...controls].every(control => {
        const rect = control.getBoundingClientRect();
        return rect.width > 0 && rect.left >= bounds.left && rect.right <= bounds.right;
      });
    })()`,
  );
  await click(window, '.wr-page-parameters-dialog button[type="submit"]');
  await ready(window, 'document.querySelector(".wr-page-parameters-dialog") === null');
  await window.webContents.send('webrad:menu-command', 'edit.undo');
  await click(window, 'button[aria-label="Configure Parameters"]');
  await ready(
    window,
    `document.querySelectorAll('.wr-page-parameters-table tbody tr').length === ${String(parameterNumber - 1)}`,
  );
  await click(window, 'button[aria-label="Close page parameters"]');
  await window.webContents.send('webrad:menu-command', 'edit.redo');
  await click(window, 'button[aria-label="Configure Parameters"]');
  await ready(
    window,
    `document.querySelectorAll('.wr-page-parameters-table tbody tr').length === ${String(parameterNumber)}`,
  );
  await click(window, 'button[aria-label="Add parameter"]');
  await click(window, 'button[aria-label="Close page parameters"]');
  await click(window, '.wr-draft-confirmation button:last-child');
  await click(window, 'button[aria-label="Configure Parameters"]');
  await ready(
    window,
    `document.querySelectorAll('.wr-page-parameters-table tbody tr').length === ${String(parameterNumber)}`,
  );
  await click(window, 'button[aria-label="Close page parameters"]');
  await ready(window, `${browserTitleField}?.value === ''`);
  // The root has a tree row but no child hit overlay. Use the tree's normal
  // selection toggle to exercise the Inspector's implicit Page target.
  await openPageInspector();
  await ready(
    window,
    `document.querySelector(${JSON.stringify(rootSelector)})?.getAttribute('aria-selected') === 'true'`,
  );
  await window.webContents.executeJavaScript(
    `(() => {
      const root = document.querySelector(${JSON.stringify(rootSelector)});
      if (!(root instanceof HTMLElement)) throw new Error('Page root is not selected.');
      root.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, ctrlKey: true }));
    })()`,
    true,
  );
  await ready(
    window,
    `document.querySelectorAll('[role="treeitem"][data-component-id][aria-selected="true"], .wr-design-hit.selected').length === 0`,
  );
  await setBrowserTitle(window, customTitle);
  await assertSavedTitle(customTitle);
  const configured = (await loadProjectFiles(projectPath)).project.pages
    .find((candidate) => candidate.id === pageId)
    ?.parameters?.find((parameter) => parameter.name === 'smokeParameterId');
  if (
    configured?.type !== 'number' ||
    configured.required !== true ||
    configured.defaultValue !== 7
  )
    throw new Error('The page parameter schema was not persisted by the Inspector.');
  await assertPreviewTitle(window, customTitle, page.rootComponentId);
  await stopPreviewSmoke(window);

  await openPageInspector();
  await ready(window, `${browserTitleField}?.value === ${JSON.stringify(customTitle)}`);
  await setBrowserTitle(window, '');
  await assertSavedTitle('');
  await assertPreviewTitle(window, original.project.settings.applicationName, page.rootComponentId);
  await stopPreviewSmoke(window);
  await openPageInspector();
  const notFoundPage = original.project.pages.find((candidate) => candidate.name === '404');
  if (notFoundPage === undefined) throw new Error('The project has no mandatory 404 page.');
  await click(window, 'button[aria-label="Project Explorer"]');
  const notFoundRow = projectExplorerRowExpression({ id: notFoundPage.id });
  await ready(window, `${notFoundRow} instanceof HTMLElement`);
  await window.webContents.executeJavaScript(
    `(() => {
    const row = ${notFoundRow};
    if (!(row instanceof HTMLElement)) throw new Error('404 is missing from Project Explorer.');
    row.click();
  })()`,
    true,
  );
  await ready(window, `${notFoundRow}?.getAttribute('aria-selected') === 'true'`);
  await ready(
    window,
    'document.querySelector(\'button[aria-label="Delete selected project item"]\')?.disabled === true',
  );
  await click(window, 'button[aria-label="Design"]');
  await click(
    window,
    `[role="treeitem"][data-component-id=${JSON.stringify(notFoundPage.rootComponentId)}]`,
  );
  await click(window, 'button[role="tab"][aria-label="Properties"]');
  await ready(
    window,
    `(() => {
    const labels = [...document.querySelectorAll('.wr-object-inspector label')];
    const name = labels.find((label) => label.textContent?.trim() === 'Name')?.control;
    return !labels.some((label) => label.textContent?.trim() === 'Route path')
      && name instanceof HTMLInputElement && name.value === '404' && name.readOnly;
  })()`,
  );
  const insertService = async (type: string, name: string): Promise<void> => {
    await click(window, 'button[aria-label="Design"]');
    await click(
      window,
      `[role="treeitem"][data-component-id=${JSON.stringify(notFoundPage.rootComponentId)}]`,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector('[data-palette-component-type="${type}"]')
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
      true,
    );
    await ready(
      window,
      `document.querySelector('.wr-inspector-selection strong')?.textContent === '${name}'`,
    );
    await click(window, 'button[role="tab"][aria-label="Properties"]');
  };
  const undoInsertion = async (name: string): Promise<void> => {
    await click(window, 'button[aria-label="Design"]');
    const selector = `.wr-element-row[aria-label="${name}"]`;
    await click(window, selector);
    await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify(selector)}).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))`,
      true,
    );
    await ready(window, `!document.querySelector(${JSON.stringify(selector)})`);
  };
  await insertService('WebReportBuilder', 'ReportBuilder1');
  await click(window, 'button[aria-label="Open Report Builder"]');
  const text = '.wr-report-dialog button[aria-label="Add report label"]';
  const selectedText = '.wr-report-element-text.is-selected';
  await ready(window, `!!document.querySelector('${text}')`);
  window.focus();
  window.webContents.focus();
  await window.webContents.executeJavaScript(`document.querySelector('${text}').focus()`);
  await ready(
    window,
    `document.hasFocus() && document.activeElement === document.querySelector('${text}')`,
  );
  for (const keyCode of ['Enter', 'Escape']) {
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode });
    if (keyCode === 'Enter') {
      window.webContents.sendInputEvent({ type: 'char', keyCode: '\r' });
    }
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode });
    await ready(
      window,
      keyCode === 'Enter'
        ? `document.querySelectorAll('${selectedText}').length === 1`
        : `document.querySelector('.wr-draft-confirmation')?.open === true`,
    );
  }
  await click(window, '.wr-draft-confirmation button:first-child');
  await ready(window, `!!document.querySelector('${selectedText}')`);
  await click(window, 'button[aria-label="Undo report edit"]');
  await ready(window, `!document.querySelector('${selectedText}')`);
  await click(window, 'button[aria-label="Add report line"]');
  await ready(
    window,
    `!!document.querySelector('.wr-report-line-value[data-orientation="horizontal"]')`,
  );
  await window.webContents.executeJavaScript(`{
    const orientation = document.querySelector('select[aria-label="Report line orientation"]');
    orientation.value = 'vertical';
    orientation.dispatchEvent(new Event('change', { bubbles: true }));
  }`);
  await ready(
    window,
    `(() => {
    const line = document.querySelector('.wr-report-line-value[data-orientation="vertical"]');
    return line && line.offsetHeight > line.offsetWidth && getComputedStyle(line).borderLeftStyle === 'solid';
  })()`,
  );
  await click(window, 'button[aria-label="Undo report edit"]');
  await ready(
    window,
    `!!document.querySelector('.wr-report-line-value[data-orientation="horizontal"]')`,
  );
  await click(window, 'button[aria-label="Undo report edit"]');
  await ready(window, `!document.querySelector('.wr-report-line-value')`);
  log('renderer Report Builder vertical line passed: orientation and Undo');
  await click(window, 'button[aria-label="Add report barcode"]');
  const barcode = '.wr-report-element-barcode.is-selected img';
  await ready(window, `document.querySelector('${barcode}')?.alt === 'Code 128'`);
  await window.webContents.executeJavaScript(`{
    const format = document.querySelector('select[aria-label="Report barcode format"]');
    format.value = 'qrcode';
    format.dispatchEvent(new Event('change', { bubbles: true }));
  }`);
  await ready(
    window,
    `(() => {
    const image = document.querySelector('${barcode}');
    return image?.alt === 'QR Code' && image.naturalWidth > 0 &&
      !decodeURIComponent(image.src).includes('<rect') &&
      !document.querySelector('[aria-label="Barcode background"]') &&
      document.querySelector('select[aria-label="Report QR error correction"]')?.value === 'M';
  })()`,
  );
  await click(window, 'button[aria-label="Undo report edit"]');
  await ready(window, `document.querySelector('${barcode}')?.alt === 'Code 128'`);
  await click(window, 'button[aria-label="Undo report edit"]');
  await ready(window, `!document.querySelector('.wr-report-element-barcode')`);
  log('renderer Report Builder barcode passed: Code 128, QR Code and Undo');
  await exerciseReportRepeater(window);
  log(
    'renderer Report Builder Repeater passed: responsive layout, fixed rows, striped preview and formatted Memo',
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('${text}').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
  );
  await ready(window, `!!document.querySelector('${selectedText}')`);
  await window.webContents.executeJavaScript(`{
    const input = document.querySelector('textarea[aria-label="Report text"]');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, '1234.56');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }`);
  await ready(
    window,
    `document.querySelector('${selectedText} .wr-report-text-value')?.textContent === '1234.56'`,
  );
  await window.webContents.executeJavaScript(`{
    const format = document.querySelector('select[aria-label="Report label format"]');
    format.value = 'currency';
    format.dispatchEvent(new Event('change', { bubbles: true }));
  }`);
  await ready(
    window,
    `document.querySelector('output[aria-label="Report format preview"]')?.textContent === 'R$ 1.234,56'`,
  );
  await click(window, 'button[aria-label="Add report memo"]');
  await ready(window, `document.querySelector('[aria-label="Report memo auto grow"]')?.checked`);
  await click(window, '.wr-report-arrange button[aria-label="Align bottom"]');
  await ready(window, `Number(document.querySelector('[aria-label="Report y (mm)"]')?.value) > 0`);
  await click(window, '.wr-report-arrange button[aria-label="Fit container height"]');
  await ready(
    window,
    `(() => {
    const memo = document.querySelector('.wr-report-element-memo.is-selected');
    return memo && memo.style.top === '0px' &&
      memo.style.height === memo.closest('.wr-report-band').style.height &&
      document.querySelector('[aria-label="Report width (mm)"]')?.value === '90';
  })()`,
  );
  await click(window, 'button[aria-label="Undo report edit"]');
  await ready(window, `Number(document.querySelector('[aria-label="Report y (mm)"]')?.value) > 0`);
  log('renderer Report Builder vertical fit passed: full height and Undo');
  await window.webContents.executeJavaScript(`{
    const input = document.querySelector('textarea[aria-label="Report memo text"]');
    const content = Array.from({ length: 75 }, (_, i) => 'Memo row ' + (i + 1)).join('\\n');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, content);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }`);
  await ready(
    window,
    `document.querySelector('.wr-report-element-memo .wr-report-text-value')?.textContent.includes('Memo row 75')`,
  );
  await click(window, '[data-report-view="preview"]');
  await ready(
    window,
    `document.querySelector('.wr-report-proof-page')?.textContent.includes('R$ 1.234,56') &&
    document.querySelector('[data-report-mark="memo"]')?.textContent.includes('Memo row 1')`,
  );
  await click(window, 'button[aria-label="Next report page"]');
  await ready(
    window,
    `document.querySelector('[data-report-mark="memo"]')?.textContent.includes('Memo row 75')`,
  );
  await click(window, '[data-report-view="design"]');
  await ready(window, `!!document.querySelector('.wr-report-element-memo.is-selected')`);
  log('renderer Report Builder layout passed: currency Label, aligned Memo and paginated preview');
  await closeReportBuilder(window);
  await click(window, '.wr-draft-confirmation button:last-child');
  await undoInsertion('ReportBuilder1');
  log(
    'renderer Report Builder controls passed: title bar clearance, template actions, zoom, band labels and native Close',
  );
  log(
    'renderer Report Builder editing passed: Enter, Escape, keep editing, Undo, double-click and discard',
  );
  await insertService('WebVideoUpload', 'VideoUpload1');
  window.webContents.send('webrad:menu-command', 'run.page');
  const previewAddress = `document.querySelector('.wr-preview-url')?.value`;
  await ready(
    window,
    `${previewAddress} === '/404' && !!document.querySelector('[data-preview-url]')`,
  );
  await click(window, 'button[aria-label="Choose preview page"]');
  await ready(
    window,
    `document.querySelector('.wr-preview-page-dialog select')?.value === ${JSON.stringify(notFoundPage.id)}`,
  );
  await window.webContents.executeJavaScript(`(() => {
    const select = document.querySelector('.wr-preview-page-dialog select');
    select.value = ${JSON.stringify(page.id)};
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await ready(window, "!!document.querySelector('.wr-preview-page-dialog input')");
  await window.webContents.executeJavaScript(`(() => {
    const input = document.querySelector('.wr-preview-page-dialog input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '42');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await click(window, '.wr-preview-page-dialog button[type="submit"]');
  await ready(
    window,
    `${previewAddress} === '/index?smokeParameterId=42' && !document.querySelector('.wr-preview-page-dialog')`,
  );
  await click(window, 'button[aria-label="Choose preview page"]');
  await click(window, '.wr-preview-page-dialog footer button:first-child');
  await ready(
    window,
    `${previewAddress} === '/index' && !document.querySelector('.wr-preview-page-dialog')`,
  );
  await stopPreviewSmoke(window);
  await undoInsertion('VideoUpload1');
  log(
    'renderer Page preview navigation passed: default Video Upload, current 404, typed parameter and restart',
  );
  await click(window, 'button[aria-label="Project Explorer"]');
  const indexRow = projectExplorerRowExpression({ id: page.id });
  await ready(window, `${indexRow} instanceof HTMLElement`);
  await window.webContents.executeJavaScript(
    `(() => {
    const row = ${indexRow};
    if (!(row instanceof HTMLElement)) throw new Error('index is missing from Project Explorer.');
    row.click();
  })()`,
    true,
  );
  await ready(window, `${indexRow}?.getAttribute('aria-selected') === 'true'`);
  await openPageInspector();
  await click(window, 'button[aria-label="Configure Parameters"]');
  await click(window, `button[aria-label="Remove parameter ${String(parameterNumber)}"]`);
  await click(window, '.wr-page-parameters-dialog button[type="submit"]');
  await assertSavedTitle('');
  const restored = (await loadProjectFiles(projectPath)).project.pages.find(
    (candidate) => candidate.id === pageId,
  );
  if (JSON.stringify(restored?.parameters ?? []) !== JSON.stringify(page.parameters ?? []))
    throw new Error('The page parameter smoke did not restore the original declaration.');
  log(
    'renderer Page parameters Inspector and F9 passed: all fields fit horizontally, typed defaults, save/cancel, undo/redo, destination URL, same-page change and invalid required value',
  );
  log(
    'renderer mandatory 404 page passed: protected identity, direct URL fallback, unknown history and Navigate redirected to /404',
  );
  if (typeof originalSelection === 'string') await click(window, 'button[aria-label="Design"]');
  if (typeof originalSelection === 'string')
    await click(
      window,
      `[role="treeitem"][data-component-id=${JSON.stringify(originalSelection)}]`,
    );
  log('renderer History routing F9 passed: clean page URL without hash');
  log(
    'renderer Page automatic routes passed: Route path absent, normalized model has no custom paths',
  );
  log(
    `renderer Page browser title Inspector and F9 passed: custom title saved and rendered; cleared title restored ${JSON.stringify(original.project.settings.applicationName)}`,
  );
}
