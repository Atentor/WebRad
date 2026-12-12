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
  window.webContents.send('webrad:menu-command', 'file.save');
  await ready(saved);
  const restoredPage = (await loadProjectFiles(projectPath)).project.pages.find(
    ({ id: pageId }) => pageId === page.id,
  );
  if (!restoredPage || restoredPage.components.some(({ id: nodeId }) => nodeId === id)) {
    throw new Error('CRUD Toolbar was not removed from the saved project.');
  }
  log(
    'renderer CRUD Toolbar Inspector passed: record navigator palette icon, nine actions, typed events, vertical geometry and saved top placement',
  );
}
