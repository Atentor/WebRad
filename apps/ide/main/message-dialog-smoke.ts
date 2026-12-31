import type { BrowserWindow } from 'electron';
import { loadProjectFiles } from './project-files';
import { confirmInspectorDrafts, setInspectorLayoutOption } from './smoke-inspector-drafts';

/** Exercises the real palette, nonvisual tray, Inspector and project save. */
export async function runMessageDialogInspectorSmoke(
  window: BrowserWindow,
  options: { projectPath: string; log: (message: string) => void },
): Promise<void> {
  const evaluate = (expression: string): Promise<unknown> =>
    window.webContents.executeJavaScript(expression, true);
  const ready = async (expression: string): Promise<void> => {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if ((await evaluate(expression)) === true) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Message Dialog Inspector smoke timed out: ${expression}`);
  };
  const click = async (selector: string): Promise<void> => {
    await ready(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const save = async (): Promise<void> => {
    window.webContents.send('webrad:menu-command', 'file.save');
    await ready(
      `document.querySelector('[data-project-save-state]')?.dataset.projectSaveState === 'Saved'`,
    );
  };
  const original = await loadProjectFiles(options.projectPath);
  const page = original.project.pages.find((item) => item.name === 'index');
  if (!page) throw new Error('Message Dialog smoke has no index page.');
  const savedMessage = 'Message saved in the Inspector.';
  const root = `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`;
  const palette = `[...document.querySelectorAll('.wr-palette-item')].find(item =>
    item.querySelector('.wr-palette-item-caption')?.textContent?.trim() === 'Message Dialog')`;
  const selection = `document.querySelector('.wr-inspector-selection')`;
  const field = (label: string) =>
    `([...document.querySelectorAll('.wr-object-inspector label')].find(label => label.textContent?.trim() === ${JSON.stringify(label)})?.control)`;
  const editText = async (label: string, value: string): Promise<void> => {
    const target = field(label);
    await evaluate(`(() => {
      const input = ${target};
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await ready(`${target}?.value === ${JSON.stringify(value)}`);
    await confirmInspectorDrafts(window);
    await ready(
      `${target}?.value === ${JSON.stringify(value)} && ${target}?.dataset.editorDraftPending !== 'true'`,
    );
  };

  await click('button[aria-label="Design"]');
  await click(root);
  await click('button[role="tab"][aria-label="Properties"]');
  await ready(`Boolean(${palette}?.querySelector('[data-lucide-icon="message-square-text"]'))`);
  await evaluate(`${palette}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`);
  await ready(`${selection}?.querySelector('strong')?.textContent === 'MessageDialog1'`);
  const id = await evaluate(`${selection}?.getAttribute('title')`);
  if (typeof id !== 'string') throw new Error('Message Dialog has no stable component ID.');
  const tray = `.wr-nonvisual-item[data-nonvisual-component-id=${JSON.stringify(id)}]`;
  await click('#wr-sidebar-tab-nonvisual');
  await click(tray);
  await ready(`(() => {
    const item = document.querySelector(${JSON.stringify(tray)});
    return item?.getAttribute('aria-pressed') === 'true' &&
      item.querySelector('[data-lucide-icon="message-square-text"]') !== null &&
      ${selection}?.getAttribute('title') === ${JSON.stringify(id)};
  })()`);
  await click('button[role="tab"][aria-label="Properties"]');
  await ready(`
    ${field('Message')}?.value === '' &&
    ${field('Variant')}?.value === 'info' && ${field('Default buttons')}?.value === 'ok' &&
    ${field('Width (px)')}?.value === '480' && ${field('Show icon')}?.checked === true &&
    ${field('Yes text')}?.value === 'Yes' && ${field('OK text')}?.value === 'OK' &&
    ${field('No text')}?.value === 'No' && ${field('Cancel text')}?.value === 'Cancel'`);
  await setInspectorLayoutOption(window, 'Variant', 'warning');
  await setInspectorLayoutOption(window, 'Default buttons', 'yes-no-cancel');
  await editText('Yes text', 'Continue');
  await editText('Message', savedMessage);
  await click('button[aria-label="Warning icon"]');
  await click('[data-icon-picker-option="bell"]');
  await click('button[role="tab"][aria-label="Events"]');
  await ready(`Array.from(document.querySelectorAll('.wr-inspector-event-row label')).some(label =>
    label.textContent?.trim() === 'OnResult')`);
  await save();
  const saved = await loadProjectFiles(options.projectPath);
  const dialog = saved.project.pages
    .find((item) => item.id === page.id)
    ?.components.find((item) => item.id === id);
  if (
    dialog?.type !== 'WebMessageDialog' ||
    dialog.props.variant !== 'warning' ||
    dialog.props.buttonSet !== 'yes-no-cancel' ||
    dialog.props.yesText !== 'Continue' ||
    dialog.props.message !== savedMessage ||
    dialog.props.warningIcon !== 'bell' ||
    !saved.project.styles.some(
      (style) => style.id === dialog.styleId && style.componentType === 'WebMessageDialog',
    )
  ) {
    throw new Error(
      `Message Dialog Inspector values or style were not saved: ${JSON.stringify(dialog)}`,
    );
  }

  window.webContents.send('webrad:menu-command', 'edit.delete');
  await click('.wr-delete-components-dialog[open] .wr-confirm-component-delete');
  await ready(`document.querySelector(${JSON.stringify(tray)}) === null`);
  await click('#wr-view-tab-design');
  await click('button[role="tab"][aria-label="Builder"]');
  await click(root);
  await click('button[role="tab"][aria-label="Properties"]');
  await save();
  options.log(
    'renderer Message Dialog Inspector passed: palette and tray icon, variant and action preset, custom caption and icon, OnResult and persisted Default style',
  );
}
