import type { BrowserWindow } from 'electron';
import { loadProjectFiles } from './project-files';
import { setInspectorLayoutOption } from './smoke-inspector-drafts';

export async function runCrudToolbarInspectorSmoke(
  window: BrowserWindow,
  { projectPath, log }: { projectPath: string; log: (message: string) => void },
): Promise<void> {
  const evaluate = (expression: string): Promise<unknown> =>
    window.webContents.executeJavaScript(expression, true);
  const ready = async (expression: string): Promise<void> => {
    const deadline = Date.now() + 10_000;
    for (;;) {
      if ((await evaluate(expression)) === true) return;
      if (Date.now() >= deadline) throw new Error('CRUD Toolbar smoke timed out: ' + expression);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  };
  const click = async (selector: string): Promise<void> => {
    const target = `document.querySelector(${JSON.stringify(selector)})`;
    await ready(`${target} instanceof HTMLElement`);
    await evaluate(`${target}.click()`);
  };
  const page = (await loadProjectFiles(projectPath)).project.pages.find(
    ({ name }) => name === 'index',
  );
  if (!page) throw new Error('CRUD Toolbar smoke has no index page.');
  const root = `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`;
  const properties = 'button[role="tab"][aria-label="Properties"]';
  const palette = `[...document.querySelectorAll('.wr-palette-item')].find(item =>
    item.querySelector('.wr-palette-item-caption')?.textContent.trim() === 'CRUD Toolbar')`;
  await click('button[aria-label="Design"]');
  await click(root);
  await click(properties);
  await ready(
    `Boolean(${palette}?.querySelector('svg[data-component-icon="record-navigator"] > path'))`,
  );
  await evaluate(`${palette}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`);
  const selection = `document.querySelector('.wr-inspector-selection')`;
  await ready(
    `${selection}?.querySelector('strong')?.textContent?.startsWith('CrudToolbar') === true`,
  );
  const id = await evaluate(`${selection}?.getAttribute('title')`);
  if (typeof id !== 'string') throw new Error('CRUD Toolbar has no stable ID.');
  const preview = `document.querySelector('[data-component-type="WebCrudToolbar"][data-component-id=' + ${JSON.stringify(JSON.stringify(id))} + ']')`;
  await ready(`${preview}?.querySelectorAll('.wr-crud-toolbar-button').length === 9`);
  const field = (name: string) =>
    `document.querySelector('.wr-object-inspector [data-property="${name}"]')`;
  await ready(
    `document.querySelector('.wr-inspector-event-help') !== null &&
      !${field('apiClientId')} && !${field('graphqlClientId')} && !${field('queryUrl')}`,
  );
  await click('.wr-inspector-event-help button');
  await ready(`document.activeElement?.closest('[data-event]')?.dataset.event === 'BeforeAction'`);
  await click('[aria-label="Clear event search"]');
  await click(properties);
  await setInspectorLayoutOption(window, 'Data source', 'http');
  await ready(
    `Boolean(${field('apiClientId')} && ${field('queryUrl')} &&
      !${field('graphqlClientId')} && !${field('insertUrl')})`,
  );
  await evaluate(`(() => {
    const request = [...document.querySelectorAll('.wr-inspector-group-picker select')]
      .find(control => control.value === 'Query');
    request.value = 'Insert';
    request.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await ready(`Boolean(${field('insertUrl')} && !${field('queryUrl')})`);
  await setInspectorLayoutOption(window, 'HTTP method', 'PUT');
  const mapping = `${field('insertMappings')}?.querySelector('textarea')`;
  const setMapping = async (name: string): Promise<void> => {
    const value = { body: { name } };
    const draft = JSON.stringify(value);
    const saved = JSON.stringify(value, null, 2);
    await evaluate(`(() => {
      const input = ${mapping};
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(
        input, ${JSON.stringify(draft)}
      );
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await ready(`${mapping}?.value === ${JSON.stringify(draft)}`);
    // Commit through the JSON editor even when the offscreen window lacks native focus.
    await evaluate(`${mapping}.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true
    }))`);
    await ready(`${mapping}?.value === ${JSON.stringify(saved)}`);
  };
  await setMapping('httpField');
  await setInspectorLayoutOption(window, 'Data source', 'graphql');
  await ready(
    `Boolean(${field('graphqlClientId')} && ${field('insertOperation')} &&
      !${field('apiClientId')} && !${field('insertUrl')} && !${field('insertMethod')})`,
  );
  await ready(`${mapping}?.value === '{}'`);
  await setMapping('graphQLField');
  await setInspectorLayoutOption(window, 'Data source', 'http');
  await ready(
    `${field('insertMethod')}?.querySelector('select')?.value === 'PUT' &&
      ${mapping}?.value.includes('httpField') === true`,
  );
  await setInspectorLayoutOption(window, 'Data source', 'event');
  await ready(`Boolean(document.querySelector('.wr-inspector-event-help'))`);
  await setInspectorLayoutOption(window, 'Data source', 'graphql');
  await ready(`${mapping}?.value.includes('graphQLField') === true`);
  await setInspectorLayoutOption(window, 'Data source', 'event');
  await ready(`Boolean(document.querySelector('.wr-inspector-event-help'))`);
  await evaluate(`(() => {
    const input = document.querySelector('.wr-object-inspector [aria-label="Search properties"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'AfterScroll');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await click('.wr-object-inspector .wr-inspector-related');
  await ready(`document.activeElement?.closest('[data-event]')?.dataset.event === 'AfterScroll'`);
  await click('[aria-label="Clear event search"]');
  await click(properties);
  await click('[aria-label="Clear property search"]');
  await setInspectorLayoutOption(window, 'Orientation', 'vertical');
  const verticalLayout = `(() => {
    const toolbar = ${preview};
    const controls = toolbar?.querySelector('.wr-crud-toolbar-buttons');
    const first = controls?.querySelector('[data-action="first"]')?.getBoundingClientRect();
    const next = controls?.querySelector('[data-action="prior"]')?.getBoundingClientRect();
    return Boolean(controls && getComputedStyle(controls).flexDirection === 'column' &&
      first && next && Math.abs(first.left - next.left) < 1 && next.top > first.bottom);
  })()`;
  await ready(verticalLayout);
  await setInspectorLayoutOption(window, 'Placement', 'floating');
  await ready(verticalLayout);
  await click('button[role="tab"][aria-label="Events"]');
  await ready(`['BeforeAction', 'AfterScroll', 'OnError'].every(name =>
    [...document.querySelectorAll('.wr-inspector-event-row label')].some(label => label.textContent.trim() === name))`);
  window.webContents.send('webrad:menu-command', 'file.save');
  const saved = `document.querySelector('[data-project-save-state]')?.dataset.projectSaveState === 'Saved'`;
  await ready(saved);
  const toolbar = (await loadProjectFiles(projectPath)).project.pages
    .find(({ id: pageId }) => pageId === page.id)
    ?.components.find(({ id: nodeId }) => nodeId === id);
  if (
    toolbar?.type !== 'WebCrudToolbar' ||
    toolbar.props.placement !== 'floating' ||
    toolbar.props.orientation !== 'vertical' ||
    toolbar.bounds.width >= toolbar.bounds.height ||
    toolbar.parentId !== page.rootComponentId
  )
    throw new Error('CRUD Toolbar orientation, size or placement was not saved.');

  window.webContents.send('webrad:menu-command', 'edit.delete');
  await ready(`${preview} === null`);
  await click(root);
  await click(properties);
  const progress = `[...document.querySelectorAll('.wr-palette-item')].find(item =>
    item.querySelector('.wr-palette-item-caption')?.textContent.trim() === 'ProgressBar')`;
  await ready(`Boolean(${progress})`);
  await evaluate(`${progress}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`);
  await ready(
    `${field('format')}?.querySelector('input[value="bars"]:checked + [data-sample="bar"]')?.parentElement?.textContent?.trim() === 'Bar'`,
  );
  const progressId = await evaluate(`${selection}?.getAttribute('title')`);
  if (typeof progressId !== 'string') throw new Error('ProgressBar has no stable ID.');
  for (const [value, caption, sample] of [
    ['dunnet', 'Ring', 'ring'],
    ['circus', 'Filled circle', 'disc'],
  ] as const) {
    await click(`[data-property="format"] input[value="${value}"]`);
    await ready(
      `${field('format')}?.querySelector('input[value="${value}"]:checked + [data-sample="${sample}"]')?.parentElement?.textContent?.trim() === '${caption}'`,
    );
  }
  window.webContents.send('webrad:menu-command', 'edit.delete');
  await ready(`${field('format')} === null`);
  await click(root);
  window.webContents.send('webrad:menu-command', 'file.save');
  await ready(saved);
  const restoredPage = (await loadProjectFiles(projectPath)).project.pages.find(
    ({ id: pageId }) => pageId === page.id,
  );
  if (
    !restoredPage ||
    restoredPage.components.some(({ id: nodeId }) => nodeId === id || nodeId === progressId)
  ) {
    throw new Error('Temporary Inspector components were not removed from the saved project.');
  }
  log(
    'renderer Inspector contextual editing passed: event guidance, HTTP and GraphQL request fields, isolated mappings, retained method, event search focus and ProgressBar samples',
  );
  log(
    'renderer CRUD Toolbar Inspector passed: record navigator palette icon, nine actions, typed events, vertical geometry and saved top placement',
  );
}
