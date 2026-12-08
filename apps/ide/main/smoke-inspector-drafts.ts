import type { BrowserWindow } from 'electron';

/** Applies a layout select and returns the number of changes added to Undo. */
export async function setInspectorLayoutOption(
  window: BrowserWindow,
  label: string,
  value: string,
): Promise<number> {
  const changed: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const select = [...document.querySelectorAll('.wr-object-inspector label')]
        .find(label => label.textContent.trim() === ${JSON.stringify(label)})?.control;
      if (!(select instanceof HTMLSelectElement)) throw new Error('Missing layout field ' + ${JSON.stringify(label)});
      if (select.value === ${JSON.stringify(value)}) return false;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${JSON.stringify(value)});
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`,
    true,
  );
  return Number(changed === true);
}

/** Confirm edited Inspector fields before a synthetic click can unmount them. */
export async function confirmInspectorDrafts(window: BrowserWindow): Promise<void> {
  await window.webContents.executeJavaScript(
    `(() => {
      const inputs = document.querySelectorAll('.wr-object-inspector [data-editor-draft-pending="true"]');
      for (const input of inputs) {
        input.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Enter', ctrlKey: input instanceof HTMLTextAreaElement,
          bubbles: true, cancelable: true,
        }));
      }
    })()`,
    true,
  );
}
