import type { BrowserWindow } from 'electron';
import { loadProjectFiles } from './project-files';

/** Exercises registry-driven nonvisual services in the real IDE. */
export async function runTimerSmoke(
  window: BrowserWindow,
  options: { projectPath: string; log: (message: string) => void },
): Promise<void> {
  const evaluate = (expression: string): Promise<unknown> =>
    window.webContents.executeJavaScript(expression, true);
  const ready = async (expression: string): Promise<void> => {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if ((await evaluate(expression)) === true) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Timer smoke timed out: ${expression}`);
  };
  const click = async (selector: string): Promise<void> => {
    await ready(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const original = await loadProjectFiles(options.projectPath);
  const page = original.project.pages.find((item) => item.name === 'index')!;
  const root = `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`;
  await click('button[aria-label="Design"]');
  await click(root);
  await click('button[role="tab"][aria-label="Properties"]');
  await ready(
    `Array.from(document.querySelectorAll('.wr-palette-item')).some(e => e.querySelector('.wr-palette-item-caption')?.textContent?.trim() === 'Timer')`,
  );
  await evaluate(
    `Array.from(document.querySelectorAll('.wr-palette-item')).find(e => e.querySelector('.wr-palette-item-caption')?.textContent?.trim() === 'Timer').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
  );
  await ready(`document.querySelector('.wr-inspector-selection strong')?.textContent === 'Timer1'`);
  await click('button[role="tab"][aria-label="Properties"]');
  await ready(`document.querySelector('.wr-inspector-integration-warning') === null`);
  const id = await evaluate(
    `document.querySelector('.wr-inspector-selection').getAttribute('title')`,
  );
  if (typeof id !== 'string') throw new Error('Timer has no stable ID.');
  const field = (label: string) =>
    `([...document.querySelectorAll('.wr-object-inspector label')].find(e => e.textContent?.trim() === ${JSON.stringify(label)})?.control)`;
  await ready(
    `${field('Time (ms)')}?.value === '1000' && ${field('Loop')}?.checked === true && ${field('Enabled')}?.checked === false`,
  );
  await evaluate(`${field('Time (ms)')}.focus()`);
  await evaluate(`${field('Time (ms)')}.select()`);
  await window.webContents.insertText('50');
  await ready(`${field('Time (ms)')}?.getAttribute('data-editor-draft-pending') === 'true'`);
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  await ready(`${field('Time (ms)')}?.getAttribute('data-editor-draft-pending') !== 'true'`);
  await ready(`${field('Time (ms)')}?.value === '50'`);
  await click('button[role="tab"][aria-label="Events"]');
  await ready(
    `['OnTimer', 'OnStart', 'OnStop'].every(name => [...document.querySelectorAll('.wr-inspector-event-row label')].some(e => e.textContent?.trim() === name))`,
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  const saved = await loadProjectFiles(options.projectPath);
  const timer = saved.project.pages
    .find((item) => item.id === page.id)
    ?.components.find((item) => item.id === id);
  if (
    timer?.type !== 'WebTimer' ||
    timer.props.time !== 50 ||
    timer.props.loop !== true ||
    timer.props.enabled !== false
  )
    throw new Error('Timer Inspector values were not saved.');
  const tree = `[role="treeitem"][data-component-id=${JSON.stringify(id)}]`;
  await click('button[role="tab"][aria-label="Builder"]');
  await click(tree);
  for (let index = 0; index < 2; index++) {
    await evaluate(
      `document.querySelector(${JSON.stringify(tree)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))`,
    );
    await evaluate(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
    );
  }
  await ready(`document.querySelector(${JSON.stringify(tree)}) === null`);
  await click(root);
  await click('button[role="tab"][aria-label="Properties"]');
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  options.log(
    'renderer Timer Inspector and Interact passed: palette, interval, loop, enabled, events, persistence and undo',
  );

  await ready(
    `Array.from(document.querySelectorAll('.wr-palette-item')).some(e => e.querySelector('.wr-palette-item-caption')?.textContent?.trim() === 'Payments')`,
  );
  await evaluate(
    `Array.from(document.querySelectorAll('.wr-palette-item')).find(e => e.querySelector('.wr-palette-item-caption')?.textContent?.trim() === 'Payments').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
  );
  await ready(
    `document.querySelector('.wr-inspector-selection strong')?.textContent === 'Payments1'`,
  );
  await click('button[role="tab"][aria-label="Properties"]');
  const integrationWarning = original.project.settings.restGo.enabled
    ? `document.querySelector('.wr-inspector-integration-warning') === null`
    : `document.querySelector('.wr-inspector-integration-warning')?.textContent?.includes('Payments requires RestGo integration') === true`;
  await ready(integrationWarning);
  const paymentsId = await evaluate(
    `document.querySelector('.wr-inspector-selection').getAttribute('title')`,
  );
  if (typeof paymentsId !== 'string') throw new Error('Payments has no stable ID.');
  await ready(
    `${field('Gateway slug')}?.value === '' && ${field('Mode')}?.value === 'payment' && ${field('Enabled')}?.checked === true && ${field('Auto resume')}?.checked === true && ${field('Auto watch')}?.checked === true && ${field('Persist attempts')}?.checked === true && ${field('Poll interval (ms)')}?.value === '2000' && ${field('Poll timeout (ms)')}?.value === '60000'`,
  );
  await evaluate(`${field('Gateway slug')}.focus()`);
  await evaluate(`${field('Gateway slug')}.select()`);
  await window.webContents.insertText('customer-payments');
  await ready(`${field('Gateway slug')}?.getAttribute('data-editor-draft-pending') === 'true'`);
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  await ready(`${field('Gateway slug')}?.getAttribute('data-editor-draft-pending') !== 'true'`);
  await ready(`${field('Gateway slug')}?.value === 'customer-payments'`);
  await evaluate(
    `(() => { const input = ${field('Mode')}; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(input, 'subscription'); input.dispatchEvent(new Event('change', { bubbles: true })); })()`,
  );
  await ready(`${field('Mode')}?.value === 'subscription'`);
  await click('button[role="tab"][aria-label="Events"]');
  await ready(integrationWarning);
  await ready(
    `['OnPaymentSucceeded', 'OnSubscriptionActivated', 'OnSubscriptionCanceled', 'OnCheckoutCreated', 'OnCheckoutReady', 'OnCheckoutOpened', 'OnOperationChange', 'OnSynchronizationChange', 'OnHistoryChange', 'OnStateChange', 'OnRestored', 'OnError', 'OnRequestComplete'].every(name => [...document.querySelectorAll('.wr-inspector-event-row label')].some(e => e.textContent?.trim() === name))`,
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  const paymentsSession = await loadProjectFiles(options.projectPath);
  const payments = paymentsSession.project.pages
    .find((item) => item.id === page.id)
    ?.components.find((item) => item.id === paymentsId);
  if (
    payments?.type !== 'WebPayments' ||
    payments.props.gatewaySlug !== 'customer-payments' ||
    payments.props.mode !== 'subscription' ||
    payments.props.pollInterval !== 2000 ||
    payments.props.pollTimeout !== 60000 ||
    payments.props.autoResume !== true ||
    payments.props.autoWatch !== true ||
    payments.props.persistAttempts !== true ||
    payments.props.enabled !== true
  )
    throw new Error('Payments Inspector values were not saved.');
  const paymentsTree = `[role="treeitem"][data-component-id=${JSON.stringify(paymentsId)}]`;
  await click('button[role="tab"][aria-label="Builder"]');
  await click(paymentsTree);
  for (let index = 0; index < 3; index++) {
    await evaluate(
      `document.querySelector(${JSON.stringify(paymentsTree)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))`,
    );
    await evaluate(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
    );
  }
  await ready(`document.querySelector(${JSON.stringify(paymentsTree)}) === null`);
  await click(root);
  await click('button[role="tab"][aria-label="Properties"]');
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  options.log(
    'renderer Payments Inspector and Interact passed: integration warning, nonvisual palette, gateway, mode, automatic recovery and observation defaults, thirteen typed events, persistence and undo',
  );

  const fileDownloadPalette =
    "[...document.querySelectorAll('.wr-palette-item')].find(item => item.querySelector('.wr-palette-item-caption')?.textContent?.trim() === 'File Download')";
  await ready(`Boolean(${fileDownloadPalette})`);
  await click('#wr-sidebar-tab-nonvisual');
  const dropAccepted = await evaluate(`(() => {
    const item = ${fileDownloadPalette};
    const panel = document.querySelector('.wr-nonvisual-components');
    if (!(item instanceof HTMLButtonElement) || !(panel instanceof HTMLElement)) return false;
    const dataTransfer = new DataTransfer();
    item.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
    const accepted = !panel.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer }));
    if (accepted) panel.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
    item.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer }));
    return accepted;
  })()`);
  if (dropAccepted !== true)
    throw new Error('The Nonvisual Components tab rejected File Download.');
  await ready(
    `document.querySelector('.wr-inspector-selection strong')?.textContent === 'FileDownload1'`,
  );
  await click('button[role="tab"][aria-label="Events"]');
  await ready(
    `['OnStart', 'OnFinished', 'OnPercentChange'].every(name => [...document.querySelectorAll('.wr-inspector-event-row label')].some(label => label.textContent?.trim() === name))`,
  );
  const fileDownloadId = await evaluate(
    `document.querySelector('.wr-inspector-selection').getAttribute('title')`,
  );
  if (typeof fileDownloadId !== 'string') throw new Error('File Download has no stable ID.');
  const downloadItem = `.wr-nonvisual-item[data-nonvisual-component-id=${JSON.stringify(fileDownloadId)}]`;
  await click('button[role="tab"][aria-label="Builder"]');
  await click(root);
  await click('#wr-sidebar-tab-nonvisual');
  await click(downloadItem);
  await ready(
    `document.querySelector('#wr-sidebar-tab-nonvisual')?.getAttribute('aria-selected') === 'true' &&
      document.querySelector(${JSON.stringify(downloadItem)})?.getAttribute('aria-pressed') === 'true' &&
      document.querySelector('.wr-inspector-selection')?.getAttribute('title') === ${JSON.stringify(fileDownloadId)}`,
  );
  const deleteDialog = '.wr-delete-components-dialog[open]';
  const deleteButton = 'button[aria-label="Delete FileDownload1"]';
  const awaitDeleteConfirmation = () =>
    ready(`(() => {
    const dialog = document.querySelector(${JSON.stringify(deleteDialog)});
    if (!(dialog instanceof HTMLDialogElement)) return false;
    const title = dialog.querySelector('h2').getBoundingClientRect();
    const description = dialog.querySelector('.wr-modal-description').getBoundingClientRect();
    const buttons = [...dialog.querySelectorAll('.wr-modal-actions button')];
    return dialog.querySelector('.wr-modal-description strong')?.textContent === 'FileDownload1' &&
      getComputedStyle(dialog).boxShadow === 'none' &&
      Math.abs(title.left - description.left) < 1 &&
      buttons.length === 2 && buttons.every(button => button.getBoundingClientRect().height >= 34) &&
      document.activeElement === dialog.querySelector('button[type="button"]') &&
      document.querySelector(${JSON.stringify(downloadItem)}) !== null &&
      document.querySelector('.wr-ide-modal-host')?.inert === true;
  })()`);
  await click('button[role="tab"][aria-label="Builder"]');
  await click(root);
  await click('#wr-sidebar-tab-nonvisual');
  await click(deleteButton);
  await awaitDeleteConfirmation();
  await click(`${deleteDialog} button[type="button"]`);
  await ready(`document.activeElement === document.querySelector(${JSON.stringify(deleteButton)}) &&
    document.querySelector(${JSON.stringify(deleteDialog)}) === null`);

  await click(downloadItem);
  await evaluate(`document.querySelector(${JSON.stringify(downloadItem)}).focus()`);
  window.webContents.send('webrad:menu-command', 'edit.delete');
  await awaitDeleteConfirmation();
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  await ready(`document.activeElement === document.querySelector(${JSON.stringify(downloadItem)}) &&
    document.querySelector(${JSON.stringify(deleteDialog)}) === null`);

  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Delete' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Delete' });
  await awaitDeleteConfirmation();
  await click(`${deleteDialog} .wr-confirm-component-delete`);
  await ready(`document.querySelector(${JSON.stringify(downloadItem)}) === null`);
  await click('button[role="tab"][aria-label="Builder"]');
  await click(root);
  await click('button[role="tab"][aria-label="Properties"]');
  window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  options.log(
    'renderer File Download Inspector and Interact passed: Nonvisual Components drop, selection, three events and delete confirmation from icon, Edit menu and Delete key',
  );
}
