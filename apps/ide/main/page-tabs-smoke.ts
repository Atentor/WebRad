import type { BrowserWindow } from 'electron';
import { PageTabsConfigurationSchema } from '@webrad/project-model';
import { loadProjectFiles } from './project-files';

/** Exercises the Page Tabs editor in the isolated project used by both Electron runners. */
export async function runPageTabsConfigurationSmoke(
  window: BrowserWindow,
  { projectPath, log }: { readonly projectPath: string; readonly log: (message: string) => void },
): Promise<void> {
  const session = await loadProjectFiles(projectPath);
  const page = session.project.pages.find(({ id }) => id === session.project.entryPage);
  const destination = session.project.pages.find(({ id }) => id !== page?.id);
  if (page === undefined || destination === undefined)
    throw new Error('Page Tabs smoke requires a host page and another page.');

  const { webContents } = window;
  const evaluate = (source: string): Promise<unknown> =>
    webContents.executeJavaScript(source, true);
  const ready = async (source: string): Promise<void> => {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if ((await evaluate(source)) === true) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Page Tabs renderer smoke timed out: ${source}`);
  };
  const query = (selector: string): string => `document.querySelector(${JSON.stringify(selector)})`;
  const click = async (selector: string): Promise<void> => {
    const control = query(selector);
    await ready(`Boolean(${control} && !${control}.disabled)`);
    await evaluate(`(() => { const control = ${control}; control.focus(); control.click(); })()`);
  };

  const dialog = '.wr-page-tabs-configuration-dialog';
  const configure = 'button[aria-label="Configure Tabs"]';
  const hostMenu = `[...document.querySelectorAll('.wr-object-inspector label')]
    .find(label => label.textContent.trim() === 'Open host menu pages in tabs')?.control`;
  const root = `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`;
  const option = `${dialog} [role="option"]`;
  const selected = query(`${option}[aria-selected="true"]`);
  const caption = query(`${dialog} input[name="caption"]`);
  const save = async (): Promise<void> => {
    webContents.send('webrad:menu-command', 'file.save');
    await ready(`${query('[data-project-save-state]')}?.dataset.projectSaveState === 'Saved'`);
  };
  const edit = async (name: 'caption' | 'key', value: string): Promise<void> => {
    await evaluate(`(() => {
      const input = ${query(`${dialog} input[name="${name}"]`)};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
  };
  const layout = { position: 'right', alignment: 'end', density: 'compact' } as const;
  const layoutFields = Object.entries(layout).map(([name, value]) => ({
    control: query(`${dialog} select[name="${name}"]`),
    value: JSON.stringify(value),
  }));
  const hasSelectedLayout = layoutFields
    .map(({ control, value }) => `${control}?.value === ${value}`)
    .join(' && ');

  let componentId: string | undefined;
  try {
    await click('button[aria-label="Design"]');
    await click(root);
    await click('button[role="tab"][aria-label="Properties"]');
    const palette = query('[data-palette-component-type="WebPageTabs"]');
    await evaluate(`(() => {
      if (${palette}) return;
      const category = [...document.querySelectorAll('.wr-palette-category-header[aria-expanded="false"]')]
        .find((header) => header.querySelector('span:nth-child(2)')?.textContent?.trim() === 'Containers');
      category?.click();
    })()`);
    await ready(`Boolean(${palette})`);
    const icon = await evaluate(
      `${palette}.querySelector('svg[data-lucide-icon]')?.dataset.lucideIcon`,
    );
    if (icon !== 'app-window')
      throw new Error(`Unexpected Page Tabs palette icon: ${String(icon)}`);
    await evaluate(`${palette}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`);
    await ready(`Boolean(${query(configure)})`);
    const id = await evaluate(`${query('.wr-inspector-selection')}?.getAttribute('title')`);
    if (typeof id !== 'string') throw new Error('Page Tabs has no selected component ID.');
    componentId = id;
    await ready(`(${hostMenu})?.checked === true`);
    await evaluate(`(${hostMenu}).click()`);
    await ready(`(${hostMenu})?.checked === false`);
    await click(configure);
    await ready(`
      ${query('.wr-ide-modal-host')}?.inert === true &&
      document.activeElement === ${query(`${dialog} .wr-modal-close`)} &&
      Boolean(${query(`${dialog} .wr-page-tabs-empty`)})`);
    await click(`${dialog} .wr-page-tabs-add`);
    await ready(`Boolean(${selected}) && ${selected} === document.activeElement &&
      ${query(`${dialog} select[name="page"]`)}?.value === ${JSON.stringify(destination.id)}`);
    await click(`${dialog} .wr-page-tabs-add`);
    await ready(`document.querySelectorAll(${JSON.stringify(option)}).length === 2 &&
      ${selected} === document.activeElement && Boolean(${selected}?.parentElement.previousElementSibling)`);

    webContents.debugger.attach('1.3');
    try {
      for (const width of [1024, 390]) {
        await webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride', {
          width,
          height: 500,
          deviceScaleFactor: 1,
          mobile: false,
        });
        await ready(`(() => {
          if (innerWidth !== ${String(width)}) return false;
          const dialog = ${query(dialog)};
          const content = dialog.querySelector('.wr-data-grid-configuration-content');
          const list = dialog.querySelector('aside').getBoundingClientRect();
          const editor = dialog.querySelector('.wr-data-grid-column-card').getBoundingClientRect();
          const actions = dialog.querySelector('footer').getBoundingClientRect();
          return dialog.querySelectorAll('input[name="caption"]').length === 1 && editor.width > 0 &&
            ${width === 390 ? 'editor.top >= list.bottom' : 'editor.left >= list.right'} &&
            content.scrollWidth <= content.clientWidth && actions.height > 0 && actions.bottom <= innerHeight;
        })()`);
      }
    } finally {
      try {
        await webContents.debugger.sendCommand('Emulation.clearDeviceMetricsOverride');
      } finally {
        webContents.debugger.detach();
      }
    }

    const keydown = (target: string, key: string): Promise<unknown> =>
      evaluate(`(() => {
        const control = ${target};
        control.focus();
        control.dispatchEvent(new KeyboardEvent('keydown', {
          key: ${JSON.stringify(key)}, bubbles: true, cancelable: true,
        }));
      })()`);
    await keydown(selected, 'Home');
    await ready(
      `${selected} === document.activeElement && !${selected}?.parentElement.previousElementSibling`,
    );
    await click(`${dialog} input[name="visible"]`);
    await keydown(selected, 'ArrowDown');
    await ready(
      `${selected} === document.activeElement && Boolean(${selected}?.parentElement.previousElementSibling)`,
    );
    await edit('caption', 'Details');
    await edit('key', 'details');
    await click(`${dialog} input[name="closable"]`);
    await click(`${dialog} input[name="active-tab"]`);
    await click(`${dialog} button[aria-label="Move tab up"]`);
    await ready(
      `${selected}?.textContent.startsWith('Details') && !${selected}.parentElement.previousElementSibling`,
    );
    for (const { control, value } of layoutFields) {
      await evaluate(`(() => {
        const select = ${control};
        select.value = ${value};
        select.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
    }
    await ready(hasSelectedLayout);
    await click(`${dialog} button[type="submit"]`);
    await ready(`${query(dialog)} === null && document.activeElement === ${query(configure)}`);
    await ready(`(() => {
      const tabs = ${query(`.wr-page-surface .wr-webpagetabs[data-component-id=${JSON.stringify(componentId)}]`)};
      const strip = tabs?.querySelector('.wr-page-tabs-strip');
      const body = tabs?.querySelector('.wr-page-tabs-body');
      const label = strip?.querySelector('.wr-page-tabs-label');
      return Boolean(strip && body && label &&
        strip.getAttribute('aria-orientation') === 'vertical' &&
        strip.getBoundingClientRect().left >= body.getBoundingClientRect().right - 1 &&
        getComputedStyle(strip).justifyContent === 'safe end' &&
        getComputedStyle(label).minHeight === '28px');
    })()`);
    await save();

    const saved = await loadProjectFiles(projectPath);
    const component = saved.project.pages
      .find(({ id }) => id === page.id)
      ?.components.find(({ id }) => id === componentId);
    const configuration = PageTabsConfigurationSchema.parse(component?.props.tabsConfig);
    if (component?.props.openHostMenuInTabs !== false)
      throw new Error('Page Tabs did not save the host menu navigation setting.');
    const [first, second] = configuration.tabs;
    if (
      configuration.tabs.length !== 2 ||
      first?.pageId !== destination.id ||
      first.caption !== 'Details' ||
      first.key !== 'details' ||
      !first.closable ||
      first.visible !== true ||
      second?.pageId !== destination.id ||
      second.visible !== false ||
      configuration.layout?.position !== layout.position ||
      configuration.layout.alignment !== layout.alignment ||
      configuration.layout.density !== layout.density ||
      configuration.activeKey !== 'details'
    ) {
      throw new Error(
        `Page Tabs did not save the selected options and order: ${JSON.stringify(configuration)}`,
      );
    }

    await click(configure);
    await ready(`${caption}?.value === 'Details' && ${hasSelectedLayout}`);
    await click(`${dialog} button[aria-label="Remove tab"]`);
    await ready(
      `document.querySelectorAll(${JSON.stringify(option)}).length === 1 && ${caption}?.value !== 'Details'`,
    );
    await click(`${dialog} .wr-page-tabs-cancel`);
    await click('.wr-draft-confirmation button:last-child');
    await ready(`${query(dialog)} === null`);
    await click(configure);
    await ready(
      `document.querySelectorAll(${JSON.stringify(option)}).length === 2 && ${caption}?.value === 'Details'`,
    );
  } finally {
    if (componentId !== undefined && !window.isDestroyed()) {
      if ((await evaluate(`Boolean(${query(dialog)})`)) === true)
        await click(`${dialog} .wr-page-tabs-cancel`);
      await ready(`${query(dialog)} === null`);
      await click(`[role="treeitem"][data-component-id=${JSON.stringify(componentId)}]`);
      await ready(
        `${query('.wr-inspector-selection')}?.getAttribute('title') === ${JSON.stringify(componentId)}`,
      );
      webContents.send('webrad:menu-command', 'edit.delete');
      await ready(`!${query(`[data-component-id=${JSON.stringify(componentId)}]`)}`);
      await click(root);
      await save();
    }
  }
  const restored = await loadProjectFiles(projectPath);
  if (
    restored.project.pages.some(({ components }) => components.some(({ id }) => id === componentId))
  )
    throw new Error('The temporary Page Tabs component remained in the saved project.');
  log(
    'renderer Page Tabs configuration passed: tabbed-window palette icon, saved host menu setting, responsive editor, keyboard selection, saved tab options and layout, compact right rail with end alignment, reopen and cancel',
  );
}
