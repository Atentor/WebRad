import { previewContents } from './preview-run';
import { projectExplorerRowExpression } from './project-explorer-smoke';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { BrowserWindow, WebContents } from 'electron';
import { loadProjectFiles } from './project-files';
import { inspectHtmlSmokeDocument, type HtmlSmokeDocument } from './html-smoke-document';
import { stopPreviewSmoke } from './preview-workspace-smoke';

const html = `<style>
body { margin: 0; color: rgb(17, 34, 51); background: rgb(240, 245, 250); }
article { padding: 12px; font: 16px sans-serif; }

</style>
<article id="html-smoke"><strong>HTML &amp; CSS</strong>
<pre>&lt;/script&gt; "quotes" &amp; accents: olá</pre></article>`;

// Assert browser projection without depending on an external provider or playback.
const embedSource = 'https://embed.webrad.invalid/player?video=1&mode=embedded';
const embedAllow = 'autoplay; encrypted-media; picture-in-picture';
const embedHtml = `<iframe width="560" height="315" src="${embedSource}"
  allow="${embedAllow}" referrerpolicy="strict-origin-when-cross-origin"
  allowfullscreen loading="lazy"></iframe>`;

function embedProjection(selector: string, designTime: boolean): string {
  return `(() => {
    const frame = document.querySelector(${JSON.stringify(selector)});
    return frame instanceof HTMLIFrameElement && frame.src === ${JSON.stringify(embedSource)}
      && !frame.hasAttribute('srcdoc')
      && frame.getAttribute('sandbox') === 'allow-scripts allow-same-origin allow-presentation'
      && frame.getAttribute('allow') === ${JSON.stringify(embedAllow)}
      && frame.allowFullscreen && frame.loading === 'lazy'
      && frame.referrerPolicy === 'strict-origin-when-cross-origin'
      && frame.inert === ${String(designTime)};
  })()`;
}

async function ready(window: BrowserWindow, expression: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    if ((await window.webContents.executeJavaScript(expression, true)) === true) return;
    if (Date.now() >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`HTML smoke timed out: ${expression}`);
}

async function click(window: BrowserWindow, selector: string): Promise<void> {
  await ready(window, `document.querySelector(${JSON.stringify(selector)}) instanceof HTMLElement`);
  await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(selector)}).click()`,
    true,
  );
}

function inspectorField(label: string): string {
  return `(() => {
    const label = [...document.querySelectorAll('.wr-object-inspector label')]
      .find(item => item.textContent?.trim() === ${JSON.stringify(label)});
    return label?.control;
  })()`;
}

async function configureAspectRatio(
  window: BrowserWindow,
  id: string,
  ratio: '1:1' | '4:3' | '3:4',
): Promise<void> {
  const selector = `[data-designer-node-id=${JSON.stringify(id)}]`;
  const original: unknown = await window.webContents.executeJavaScript(
    `(() => { const bounds = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [bounds.width, bounds.height]; })()`,
    true,
  );
  await ready(window, `${inspectorField('Aspect ratio')}?.value === 'none'`);
  for (const value of [ratio, 'none', ratio]) {
    await window.webContents.executeJavaScript(
      `(() => {
        const input = ${inspectorField('Aspect ratio')};
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event('change', { bubbles: true }));
      })()`,
      true,
    );
    const [width = 1, height = 1] = ratio.split(':').map(Number);
    await ready(
      window,
      `(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        const bounds = node?.getBoundingClientRect();
        const original = ${JSON.stringify(original)};
        const fixed = ${JSON.stringify(value)} !== 'none';
        const handles = [...document.querySelectorAll('[data-resize-handle]')];
        return bounds?.width > 0 && bounds?.height > 0
          && ${inspectorField('Aspect ratio')}?.value === ${JSON.stringify(value)}
          && ${inspectorField('Height')}?.readOnly === fixed
          && (fixed
            ? Math.abs(bounds.width / bounds.height - ${String(width / height)}) < 0.02
              && handles.length > 0 && handles.every(handle => ['e', 'w'].includes(handle.dataset.resizeHandle))
            : Math.abs(bounds.width - original[0]) < 1 && Math.abs(bounds.height - original[1]) < 1);
      })()`,
    );
  }
}

async function htmlDocument(contents: WebContents): Promise<HtmlSmokeDocument> {
  let lastInspection: unknown;
  const deadline = Date.now() + 10_000;
  for (;;) {
    const document = await inspectHtmlSmokeDocument(contents, (detail) => {
      lastInspection = detail;
    });
    if (document?.heading === 'HTML & CSS') return document;
    if (Date.now() >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(
    'HTML smoke document did not render inside its isolated frame: ' +
      JSON.stringify(lastInspection),
  );
}

async function runDesignerEditingSmoke(
  window: BrowserWindow,
  projectPath: string,
  root: string,
  log: (message: string) => void,
): Promise<void> {
  const undo = async (): Promise<void> => {
    await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify(root)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))`,
      true,
    );
    await window.webContents.executeJavaScript(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
      true,
    );
  };
  await click(window, 'button[role="tab"][aria-label="Builder"]');
  await click(window, root);
  const originalBackground: unknown = await window.webContents.executeJavaScript(
    `${inspectorField('Background Color')}?.value`,
    true,
  );
  if (typeof originalBackground !== 'string')
    throw new Error('Page background color is unavailable.');
  const pickerSelector = 'input[type="color"][aria-label="Background Color color picker"]';
  const colorRowContract = `(() => {
    const picker = document.querySelector(${JSON.stringify(pickerSelector)});
    const row = picker?.closest('.wr-inspector-color-control');
    const editor = row?.querySelector('.wr-inspector-color-editor');
    const text = editor?.querySelector('input[type="text"]');
    const palette = row?.querySelector('.wr-theme-color-trigger');
    if (!(picker instanceof HTMLInputElement) || !(text instanceof HTMLInputElement) ||
        !(palette instanceof HTMLButtonElement)) return false;
    const swatchBounds = picker.getBoundingClientRect();
    const textBounds = text.getBoundingClientRect();
    const paletteBounds = palette.getBoundingClientRect();
    return row.querySelectorAll('input[type="color"]').length === 1 &&
      editor.querySelectorAll('input[type="text"]').length === 1 &&
      row.querySelectorAll('.wr-theme-color-trigger').length === 1 &&
      editor.querySelectorAll('button').length === 0 &&
      !text.hasAttribute('data-editor-draft-pending') &&
      swatchBounds.width === 28 && textBounds.width > 28 &&
      Math.abs(swatchBounds.top - textBounds.top) < 1 &&
      textBounds.left >= swatchBounds.right - 1 &&
      paletteBounds.left >= textBounds.right - 1;
  })()`;
  for (const colorText of ['#f', '#ff0000']) {
    await window.webContents.executeJavaScript(
      `(() => {
        const input = ${inspectorField('Background Color')};
        input.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(colorText)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`,
      true,
    );
    await ready(
      window,
      `${inspectorField('Background Color')}?.value === ${JSON.stringify(colorText)}`,
    );
    await ready(window, colorRowContract);
  }
  await undo();
  await undo();
  await ready(
    window,
    `${inspectorField('Background Color')}?.value === ${JSON.stringify(originalBackground)}`,
  );
  await ready(window, colorRowContract);
  await ready(
    window,
    `(() => {
      const input = document.querySelector(${JSON.stringify(pickerSelector)});
      return input instanceof HTMLInputElement && input.hasAttribute('alpha') &&
        !input.closest('.wr-inspector-color-control')?.querySelector('.wr-color-opacity-trigger');
    })()`,
  );
  // The isolated components window starts inactive. Native popups require an active owner.
  window.focus();
  window.webContents.focus();
  await ready(window, 'document.hasFocus()');
  const point: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const input = document.querySelector(${JSON.stringify(pickerSelector)});
      input.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const rect = input.getBoundingClientRect();
      const x = Math.round((rect.left + rect.right) / 2);
      const y = Math.round((rect.top + rect.bottom) / 2);
      return document.elementFromPoint(x, y) === input ? { x, y } : null;
    })()`,
    true,
  );
  if (
    typeof point !== 'object' ||
    point === null ||
    typeof Reflect.get(point, 'x') !== 'number' ||
    typeof Reflect.get(point, 'y') !== 'number'
  )
    throw new Error('Page background color picker is not visible.');
  const pickerPoint = point as { x: number; y: number };
  const debuggerWasAttached = window.webContents.debugger.isAttached();
  if (!debuggerWasAttached) window.webContents.debugger.attach('1.3');
  try {
    await window.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', {
      enabled: true,
    });
    window.webContents.focus();
    window.webContents.sendInputEvent({ type: 'mouseMove', ...pickerPoint });
    window.webContents.sendInputEvent({
      type: 'mouseDown',
      button: 'left',
      clickCount: 1,
      ...pickerPoint,
    });
    window.webContents.sendInputEvent({
      type: 'mouseUp',
      button: 'left',
      clickCount: 1,
      ...pickerPoint,
    });
    await ready(
      window,
      `document.querySelector(${JSON.stringify(pickerSelector)})?.matches(':open') === true`,
    );
    await window.webContents.executeJavaScript(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
      true,
    );
    const press = async (
      key: string,
      code: string,
      windowsVirtualKeyCode: number,
      modifiers = 0,
    ): Promise<void> => {
      const event = { key, code, windowsVirtualKeyCode, modifiers };
      await window.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        ...event,
      });
      await window.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
        type: 'keyUp',
        ...event,
      });
    };
    // Chromium 156 focuses the color well first; reverse tabbing passes the
    // format control, RGB channels, and alpha slider to reach alpha percentage.
    for (let index = 0; index < 6; index += 1) await press('Tab', 'Tab', 9, 8);
    // CDP key events bypass Cocoa's Cmd+A -> SelectAll translation. The popup
    // handles Home/Shift+End inside Blink on every platform, so select the
    // existing percentage before typing instead of appending to it.
    await press('Home', 'Home', 36);
    await press('End', 'End', 35, 8);
    // Page popups receive keyboard events through the owning renderer; IME
    // insertion targets the page instead of the popup.
    await window.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: '5',
      code: 'Digit5',
      windowsVirtualKeyCode: 53,
      text: '50',
      unmodifiedText: '50',
    });
    await window.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: '5',
      code: 'Digit5',
      windowsVirtualKeyCode: 53,
    });
    try {
      await ready(
        window,
        `(() => {
        const input = ${inspectorField('Background Color')};
        const picker = document.querySelector(${JSON.stringify(pickerSelector)});
        const page = document.querySelector('.wr-page-surface .wr-webpage');
        if (!(input instanceof HTMLInputElement) || !(page instanceof HTMLElement)) return false;
        const alpha = Number.parseFloat(getComputedStyle(page).backgroundColor.split(',').at(-1));
        return picker?.matches(':open') === true && /^#[a-f0-9]{6}80$/i.test(input.value) &&
          Math.abs(alpha - 0.502) < 0.01;
      })()`,
      );
    } catch (error) {
      const state: unknown = await window.webContents
        .executeJavaScript(
          `(() => {
            const input = ${inspectorField('Background Color')};
            const picker = document.querySelector(${JSON.stringify(pickerSelector)});
            const page = document.querySelector('.wr-page-surface .wr-webpage');
            return {
              textValue: input?.value ?? null,
              pickerValue: picker?.value ?? null,
              pickerOpen: picker?.matches(':open') ?? null,
              backgroundColor: page ? getComputedStyle(page).backgroundColor : null,
              activeElement: document.activeElement?.outerHTML?.slice(0, 500) ?? null,
              documentFocused: document.hasFocus(),
            };
          })()`,
          true,
        )
        .catch((inspectionError: unknown) => ({
          inspectionError: String(inspectionError),
        }));
      log(`renderer native color picker opacity state: ${JSON.stringify(state)}`);
      throw error;
    }
    await ready(window, colorRowContract);
    await press('Enter', 'Enter', 13);
    await ready(
      window,
      `document.querySelector(${JSON.stringify(pickerSelector)})?.matches(':open') === false`,
    );
  } finally {
    await window.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', {
      enabled: false,
    });
    if (!debuggerWasAttached) window.webContents.debugger.detach();
  }
  await undo();
  await ready(
    window,
    `${inspectorField('Background Color')}?.value === ${JSON.stringify(originalBackground)}`,
  );
  const temporaryPageStyle =
    (await window.webContents.executeJavaScript(`${inspectorField('Style')}?.value`, true)) === '';
  if (temporaryPageStyle) {
    await click(window, 'button[aria-label="Styles"]');
    await click(window, '.wr-style-section-heading button');
    await window.webContents.executeJavaScript(
      `(() => {
      const select = document.querySelector('.wr-style-create-form select');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'WebPage');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`,
      true,
    );
    await window.webContents.executeJavaScript(
      `(() => {
      const input = document.querySelector('.wr-style-create-form input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Inspector Reset Smoke');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`,
      true,
    );
    await click(window, '.wr-style-create-form button[type="submit"]');
    await click(window, 'button[aria-label="Project Explorer"]');
    const pageRow = projectExplorerRowExpression({ name: 'index' });
    await ready(window, `${pageRow} instanceof HTMLElement`);
    await window.webContents.executeJavaScript(`${pageRow}.click()`, true);
    await click(window, 'button[aria-label="Design"]');
    await click(window, root);
    await window.webContents.executeJavaScript(
      `(() => {
      const select = ${inspectorField('Style')};
      const option = [...select.options].find(option => option.textContent.trim() === 'Inspector Reset Smoke');
      if (!option) throw new Error('Temporary page Style is unavailable.');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, option.value);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`,
      true,
    );
    await ready(window, `${inspectorField('Style')}?.value !== ''`);
  }
  const styleBackground = await window.webContents.executeJavaScript(
    `${inspectorField('Background Color')}?.value`,
    true,
  );
  const originalStyle: unknown = await window.webContents.executeJavaScript(
    `${inspectorField('Style')}?.value`,
    true,
  );
  if (typeof originalStyle !== 'string' || originalStyle.length === 0)
    throw new Error('Style reset smoke requires the original page style.');
  const originalCanvas: unknown = await window.webContents.executeJavaScript(
    `getComputedStyle(document.querySelector('.wr-page-surface .wr-webpage')).backgroundColor`,
    true,
  );
  const selectStyle = async (value: string): Promise<void> => {
    await window.webContents.executeJavaScript(
      `(() => {
        const select = ${inspectorField('Style')};
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${JSON.stringify(value)});
        select.dispatchEvent(new Event('change', { bubbles: true }));
      })()`,
      true,
    );
    await ready(window, `${inspectorField('Style')}?.value === ${JSON.stringify(value)}`);
  };
  await selectStyle('');
  await window.webContents.executeJavaScript(
    `(() => {
      const input = ${inspectorField('Background Color')};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '#ff000080');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`,
    true,
  );
  await ready(window, `${inspectorField('Background Color')}?.value === '#ff000080'`);
  await selectStyle(originalStyle);
  await ready(
    window,
    `${inspectorField('Background Color')}?.value !== '#ff000080' && getComputedStyle(document.querySelector('.wr-page-surface .wr-webpage')).backgroundColor === ${JSON.stringify(originalCanvas)}`,
  );
  await undo();
  await ready(
    window,
    `${inspectorField('Style')}?.value === '' && ${inspectorField('Background Color')}?.value === '#ff000080' && getComputedStyle(document.querySelector('.wr-page-surface .wr-webpage')).backgroundColor === (() => { const expected = document.createElement('div'); expected.style.backgroundColor = '#ff000080'; return expected.style.backgroundColor; })()`,
  );
  await undo();
  await undo();
  await ready(
    window,
    `${inspectorField('Style')}?.value === ${JSON.stringify(originalStyle)} && ${inspectorField('Background Color')}?.value === ${JSON.stringify(styleBackground)}`,
  );
  if (temporaryPageStyle) {
    await undo();
    await undo();
    await ready(
      window,
      `${inspectorField('Style')}?.value === '' && ${inspectorField('Background Color')}?.value === ${JSON.stringify(originalBackground)}`,
    );
  }
  log(
    'renderer Inspector color opacity passed: original color row, native picker, 50% canvas alpha, style reset and undo',
  );
  const insertListBox = async (): Promise<string> => {
    await click(window, root);
    const palette = '[data-palette-component-type="WebListBox"]';
    await ready(
      window,
      `document.querySelector(${JSON.stringify(palette)}) instanceof HTMLButtonElement`,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify(palette)}).focus()`,
      true,
    );
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await ready(
      window,
      `document.querySelector('.wr-inspector-selection strong')?.textContent?.startsWith('ListBox') === true`,
    );
    const id: unknown = await window.webContents.executeJavaScript(
      `document.querySelector('.wr-inspector-selection')?.getAttribute('title')`,
      true,
    );
    if (typeof id !== 'string') throw new Error('Keyboard palette insertion has no component ID.');
    return id;
  };
  const firstId = await insertListBox();
  const canvasNode = `[data-designer-node-id=${JSON.stringify(firstId)}]`;
  const widthBefore: unknown = await window.webContents.executeJavaScript(
    `Number(${inspectorField('Width')}.value)`,
    true,
  );
  if (typeof widthBefore !== 'number' || !Number.isFinite(widthBefore))
    throw new Error('ListBox Inspector width is unavailable.');
  const canvasWidthBefore: unknown = await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(canvasNode)}).getBoundingClientRect().width`,
    true,
  );
  if (typeof canvasWidthBefore !== 'number' || !Number.isFinite(canvasWidthBefore))
    throw new Error('ListBox canvas width is unavailable.');
  const enterInspectorNumber = async (label: string, value: string): Promise<void> => {
    await window.webContents.executeJavaScript(
      `(() => { const input = ${inspectorField(label)}; input.focus(); input.select(); })()`,
      true,
    );
    await window.webContents.insertText(value);
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  };
  await enterInspectorNumber('Width', '0');
  await ready(
    window,
    `(() => {
      const width = ${inspectorField('Width')};
      return width?.value === '0' && width.getAttribute('aria-invalid') === 'true'
        && Number(width.getAttribute('aria-valuenow')) === ${widthBefore}
        && document.querySelector(${JSON.stringify(canvasNode)}).getBoundingClientRect().width === ${canvasWidthBefore};
    })()`,
  );
  const canvasWidthDuring: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const input = ${inspectorField('Width')}; input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(String(widthBefore + 37))});
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return document.querySelector(${JSON.stringify(canvasNode)}).getBoundingClientRect().width;
    })()`,
    true,
  );
  if (canvasWidthDuring !== canvasWidthBefore)
    throw new Error('Inspector typing changed the canvas before the editing pause.');
  await ready(
    window,
    `${inspectorField('Width')}?.dataset.editorDraftPending !== 'true' && Math.abs(document.querySelector(${JSON.stringify(canvasNode)}).getBoundingClientRect().width - ${JSON.stringify(canvasWidthBefore)}) > 1`,
  );
  const canvasWidthAfterPause: unknown = await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(canvasNode)}).getBoundingClientRect().width`,
    true,
  );
  if (typeof canvasWidthAfterPause !== 'number')
    throw new Error('ListBox canvas width after the editing pause is unavailable.');
  await window.webContents.executeJavaScript(
    `(() => {
      const input = ${inspectorField('Width')};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(String(widthBefore + 55))});
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.blur();
    })()`,
    true,
  );
  await ready(
    window,
    `${inspectorField('Width')}?.dataset.editorDraftPending !== 'true' && Math.abs(document.querySelector(${JSON.stringify(canvasNode)}).getBoundingClientRect().width - ${JSON.stringify(canvasWidthAfterPause)}) > 1`,
  );
  await undo();
  await undo();
  await ready(
    window,
    `${inspectorField('Width')}?.value === ${JSON.stringify(String(widthBefore))}`,
  );
  await enterInspectorNumber('Minimum width', '-1');
  await ready(
    window,
    `(() => {
      const minimum = ${inspectorField('Minimum width')};
      const name = document.querySelector('.wr-inspector-selection strong')?.textContent;
      return minimum?.getAttribute('aria-invalid') === 'true'
        && minimum.getAttribute('aria-valuenow') === '0'
        && [...document.querySelectorAll('.wr-problem-error .wr-problem-message')].some(row =>
          row.textContent.includes('Could not change Minimum width on ' + name + '.')
          && row.textContent.includes('layout.item.minWidth'));
    })()`,
  );
  await window.webContents.executeJavaScript(`${inspectorField('Minimum width')}.blur()`, true);
  await ready(
    window,
    `${inspectorField('Minimum width')}?.value === '0' && ${inspectorField('Minimum width')}?.dataset.editorDraftPending !== 'true'`,
  );
  window.webContents.send('webrad:menu-command', 'edit.redo');
  await ready(
    window,
    `${inspectorField('Width')}?.value === ${JSON.stringify(String(widthBefore + 37))}
      && document.querySelector(${JSON.stringify(canvasNode)}).getBoundingClientRect().width === ${canvasWidthAfterPause}`,
  );
  await undo();
  await ready(
    window,
    `${inspectorField('Width')}?.value === ${JSON.stringify(String(widthBefore))}`,
  );
  await ready(window, `${inspectorField('Selected Index')}?.getAttribute('role') === 'spinbutton'`);
  const selectedIndex: unknown = await window.webContents.executeJavaScript(
    `${inspectorField('Selected Index')}.value`,
    true,
  );
  await window.webContents.executeJavaScript(
    `(() => {
    const input = ${inspectorField('Selected Index')};
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`,
    true,
  );
  await window.webContents.insertText('-');
  await ready(
    window,
    `${inspectorField('Selected Index')}?.value === '-' && ${inspectorField('Selected Index')}?.dataset.editorDraftPending === 'true'`,
  );
  const invalidDraftBlocked: unknown = await window.webContents.executeJavaScript(
    `(() => {
    const input = ${inspectorField('Selected Index')};
    return !window.dispatchEvent(new Event('webrad:commit-editor-drafts', { cancelable: true }))
      && document.activeElement === input;
  })()`,
    true,
  );
  if (invalidDraftBlocked !== true)
    throw new Error('Invalid numeric draft did not block confirmation while preserving focus.');
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  await ready(
    window,
    `${inspectorField('Selected Index')}?.value === ${JSON.stringify(selectedIndex)}`,
  );
  await ready(window, `${inspectorField('Items')} instanceof HTMLTextAreaElement`);
  await window.webContents.executeJavaScript(
    `(() => {
    const input = ${inspectorField('Items')}; input.focus(); input.select();
  })()`,
    true,
  );
  await window.webContents.insertText('First');
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
  // Text insertion requires the native character event as well as key transitions.
  window.webContents.sendInputEvent({ type: 'char', keyCode: '\r' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  await ready(window, `${inspectorField('Items')}?.value === 'First\\n'`);
  await window.webContents.insertText('Second');
  await ready(window, `${inspectorField('Items')}?.value === 'First\\nSecond'`);
  await window.webContents.executeJavaScript(
    `(() => {
    const input = ${inspectorField('Items')};
    window.dispatchEvent(new Event('webrad:commit-editor-drafts', { cancelable: true }));
    if (document.activeElement !== input) throw new Error('Draft commit stole the Inspector focus.');
  })()`,
    true,
  );
  const secondId = await insertListBox();
  const firstRow = `[role="treeitem"][data-component-id=${JSON.stringify(firstId)}]`;
  const secondRow = `[role="treeitem"][data-component-id=${JSON.stringify(secondId)}]`;
  await click(window, firstRow);
  await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(secondRow)}).dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }))`,
    true,
  );
  await ready(
    window,
    `document.querySelector('.wr-inspector-selection strong')?.textContent === '2 components'`,
  );
  await click(window, 'button[role="tab"][aria-label="Events"]');
  await ready(window, `${inspectorField('OnChange')} instanceof HTMLInputElement`);
  await window.webContents.executeJavaScript(
    `(() => {
    const input = ${inspectorField('OnChange')};
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'UxSharedChange');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`,
    true,
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  const saved = await loadProjectFiles(projectPath);
  const nodes = saved.project.pages.flatMap((page) => page.components);
  const first = nodes.find((node) => node.id === firstId);
  const second = nodes.find((node) => node.id === secondId);
  if (
    JSON.stringify(first?.props.items) !== JSON.stringify(['First', 'Second']) ||
    first?.bounds.width !== widthBefore ||
    first?.layout.item.minWidth !== 0 ||
    first?.events.OnChange !== 'UxSharedChange' ||
    second?.events.OnChange !== 'UxSharedChange'
  ) {
    throw new Error(
      'Saved ListBox width, items or selected-component event bindings differ from the Inspector edits.',
    );
  }
  log('renderer Inspector rejected zero width and saved later edits');
  log('renderer Inspector redo after rejected minimum width passed');
  await click(window, root);
  await undo();
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  const undone = await loadProjectFiles(projectPath);
  if (
    undone.project.pages
      .flatMap((page) => page.components)
      .some((node) => [firstId, secondId].includes(node.id) && node.events.OnChange != null)
  ) {
    throw new Error('Selected-component event binding did not undo atomically.');
  }
  for (let index = 0; index < 3; index++) await undo();
  await ready(
    window,
    `document.querySelector(${JSON.stringify(firstRow)}) === null && document.querySelector(${JSON.stringify(secondRow)}) === null`,
  );
  await click(window, root);
  await click(window, 'button[role="tab"][aria-label="Properties"]');
  const originalPageHeight: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-page-surface')?.style.height`,
    true,
  );
  if (typeof originalPageHeight !== 'string') throw new Error('Page height is unavailable.');
  await window.webContents.executeJavaScript(
    `(() => {
      const input = ${inspectorField('Height')};
      if (!(input instanceof HTMLInputElement) || input.readOnly) throw new Error('Page height is not editable.');
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '2400');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.blur();
    })()`,
    true,
  );
  await ready(window, `document.querySelector('.wr-page-surface')?.style.height === '2400px'`);
  const insertFromPalette = async (type: string): Promise<void> => {
    const selector = `[data-palette-component-type=${JSON.stringify(type)}]`;
    await ready(
      window,
      `document.querySelector(${JSON.stringify(selector)}) instanceof HTMLButtonElement`,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify(selector)}).focus()`,
      true,
    );
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  };
  const popupPalette = '[data-palette-component-type="WebPopup"]';
  await ready(
    window,
    `document.querySelector(${JSON.stringify(popupPalette)}) instanceof HTMLButtonElement`,
  );
  await window.webContents.executeJavaScript(
    `(() => {
      const item = document.querySelector(${JSON.stringify(popupPalette)});
      const canvas = document.querySelector('.wr-designer-scroll');
      const overlay = canvas?.querySelector('.wr-design-overlay');
      if (!item || !canvas || !overlay) throw new Error('Popup palette item or Designer canvas is missing.');
      const rect = canvas.getBoundingClientRect();
      const dataTransfer = new DataTransfer();
      const drop = {
        bubbles: true,
        cancelable: true,
        dataTransfer,
        clientX: rect.left + canvas.clientWidth / 2,
        clientY: rect.top + canvas.clientHeight / 2,
      };
      item.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
      const accepted = !overlay.dispatchEvent(new DragEvent('dragover', drop));
      if (accepted) overlay.dispatchEvent(new DragEvent('drop', drop));
      item.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer }));
      if (!accepted) throw new Error('The Designer rejected a Popup drop.');
    })()`,
    true,
  );
  await ready(
    window,
    `(() => {
      const editor = document.querySelector('.wr-popup-designer-editor');
      const hit = document.querySelector('.wr-design-hit.selected');
      return Boolean(editor?.querySelector('[data-component-type="WebPopup"]')) &&
        editor.dataset.designerNodeId === hit?.dataset.componentId &&
        document.querySelector('#wr-view-tab-design')?.getAttribute('aria-selected') === 'true';
    })()`,
  );
  const droppedPopupId: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-popup-designer-editor')?.dataset.designerNodeId`,
    true,
  );
  if (typeof droppedPopupId !== 'string') throw new Error('Popup drop has no component ID.');
  const droppedPopupRow = `[role="treeitem"][data-component-id=${JSON.stringify(droppedPopupId)}]`;
  await click(window, root);
  await undo();
  await ready(
    window,
    `document.querySelector('.wr-popup-designer-editor') === null &&
      document.querySelector(${JSON.stringify(droppedPopupRow)}) === null`,
  );
  await insertFromPalette('WebPopup');
  await ready(
    window,
    `document.querySelector('#wr-sidebar-tab-nonvisual')?.getAttribute('aria-selected') === 'true' &&
      document.querySelector('.wr-nonvisual-item[aria-label$=", Popup"][aria-pressed="true"]') !== null &&
      document.querySelector('.wr-popup-designer-editor [data-component-type="WebPopup"]') !== null`,
  );
  const popupId: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-popup-designer-editor')?.dataset.designerNodeId`,
    true,
  );
  if (typeof popupId !== 'string') throw new Error('Popup editor has no component ID.');
  await click(window, 'button[role="tab"][aria-label="Builder"]');
  const popupRow = `[role="treeitem"][data-component-id=${JSON.stringify(popupId)}]`;
  const popupHit = `.wr-design-hit.selected[data-component-id=${JSON.stringify(popupId)}]`;
  const popupGeometry = `(() => {
    const canvas = document.querySelector('.wr-designer-scroll');
    const backdrop = canvas?.querySelector('.wr-designer-popup-backdrop');
    const editor = canvas?.querySelector('.wr-popup-designer-editor');
    const hit = canvas?.querySelector(${JSON.stringify(popupHit)});
    if (!canvas || !backdrop || !editor || !hit) return null;
    const canvasRect = canvas.getBoundingClientRect();
    const left = canvasRect.left + canvas.clientLeft;
    const top = canvasRect.top + canvas.clientTop;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const popup = editor.getBoundingClientRect();
    const shade = backdrop.getBoundingClientRect();
    const selection = hit.getBoundingClientRect();
    const style = getComputedStyle(backdrop);
    return {
      scrollTop: canvas.scrollTop,
      coversCanvas: Math.abs(left - shade.left) < 1 && Math.abs(top - shade.top) < 1 &&
        Math.abs(width - shade.width) < 1 && Math.abs(height - shade.height) < 1,
      centered: Math.abs(popup.left + popup.width / 2 - (left + width / 2)) < 1 &&
        Math.abs(popup.top + popup.height / 2 - (top + height / 2)) < 1,
      selectionAligned: ['top', 'left', 'width', 'height'].every(key => Math.abs(popup[key] - selection[key]) < 1),
      hasBackdrop: style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.pointerEvents === 'none',
    };
  })()`;
  const popupCenteredAt = (scrollTop: number): string => `(() => {
    const evidence = ${popupGeometry};
    return evidence?.scrollTop === ${scrollTop} && evidence.coversCanvas && evidence.centered &&
      evidence.selectionAligned && evidence.hasBackdrop;
  })()`;
  await ready(window, popupCenteredAt(0));
  const backgroundEdit = '[data-designer-node-id="hello-webrad-component-edit-name-v1"]';
  const backgroundHit = '.wr-design-hit[data-component-id="hello-webrad-component-edit-name-v1"]';
  window.webContents.focus();
  const backgroundPoint: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const background = document.querySelector(${JSON.stringify(backgroundEdit)});
      const editor = document.querySelector('.wr-popup-designer-editor');
      const surface = document.querySelector('.wr-page-surface');
      const input = background?.querySelector('input');
      if (!(input instanceof HTMLInputElement) || !editor || !(surface instanceof HTMLElement))
        throw new Error('Popup or background edit control is missing.');
      surface.focus({ preventScroll: true });
      input.focus({ preventScroll: true });
      if (document.activeElement !== surface || document.querySelector(${JSON.stringify(backgroundHit)}))
        throw new Error('The page behind the open Popup can receive focus or selection.');
      document.querySelector(${JSON.stringify(popupRow)}).focus({ preventScroll: true });
      const rect = background.getBoundingClientRect();
      const x = Math.round(rect.left + rect.width / 2);
      const y = Math.round(rect.top + rect.height / 2);
      const popup = editor.getBoundingClientRect();
      if (x >= popup.left && x <= popup.right && y >= popup.top && y <= popup.bottom) return null;
      return document.elementFromPoint(x, y)?.matches('.wr-design-overlay') ? { x, y } : null;
    })()`,
    true,
  );
  const clickCanvasPoint = (point: unknown, error: string): { x: number; y: number } => {
    if (
      typeof point !== 'object' ||
      point === null ||
      !('x' in point) ||
      !('y' in point) ||
      typeof point.x !== 'number' ||
      typeof point.y !== 'number'
    ) {
      throw new Error(error);
    }
    const position = { x: point.x, y: point.y };
    window.webContents.sendInputEvent({ type: 'mouseMove', ...position });
    window.webContents.sendInputEvent({
      type: 'mouseDown',
      button: 'left',
      clickCount: 1,
      ...position,
    });
    window.webContents.sendInputEvent({
      type: 'mouseUp',
      button: 'left',
      clickCount: 1,
      ...position,
    });
    return position;
  };
  const backdropPoint = clickCanvasPoint(
    backgroundPoint,
    'The Designer background edit control is outside the visible canvas.',
  );
  await ready(
    window,
    `document.activeElement?.matches('.wr-page-surface') === true && ${popupCenteredAt(0)}`,
  );
  await click(window, root);
  await ready(window, `document.querySelector('.wr-designer-popup-backdrop') === null`);
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-designer-scroll').scrollTop = 240`,
    true,
  );
  await click(window, popupRow);
  await ready(window, popupCenteredAt(240));
  const scrollCanvasUp = async (): Promise<void> => {
    await window.webContents.executeJavaScript(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
      true,
    );
    const debuggerSession = window.webContents.debugger;
    const wasAttached = debuggerSession.isAttached();
    if (!wasAttached) debuggerSession.attach('1.3');
    try {
      await debuggerSession.sendCommand('Input.dispatchMouseEvent', {
        type: 'mouseWheel',
        ...backdropPoint,
        deltaX: 0,
        deltaY: -120,
      });
    } finally {
      if (!wasAttached && debuggerSession.isAttached()) debuggerSession.detach();
    }
  };
  await window.webContents.executeJavaScript(
    `(() => {
      const canvas = document.querySelector('.wr-designer-scroll');
      canvas.addEventListener('wheel', () => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          canvas.dataset.smokeWheelOffset = String(canvas.scrollTop);
        }));
      }, { capture: true, once: true, passive: true });
    })()`,
    true,
  );
  await scrollCanvasUp();
  await ready(
    window,
    `document.querySelector('.wr-designer-scroll')?.dataset.smokeWheelOffset === '240' &&
      ${popupCenteredAt(240)}`,
  );
  const popupEvidence: unknown = await window.webContents.executeJavaScript(popupGeometry, true);
  await insertFromPalette('WebButton');
  const childSelected = `(() => {
    const button = document.querySelector('.wr-popup-designer-editor [data-component-type="WebButton"]');
    const selected = document.querySelector('.wr-design-hit.selected');
    return button !== null && button.dataset.componentId === selected?.dataset.componentId &&
      document.querySelector('.wr-designer-popup-backdrop') !== null;
  })()`;
  await ready(window, childSelected);
  const childId: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-design-hit.selected')?.dataset.componentId`,
    true,
  );
  if (typeof childId !== 'string') throw new Error('The selected Popup child has no component ID.');
  const closePoint: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const canvas = document.querySelector('.wr-designer-scroll');
      const editor = document.querySelector('.wr-popup-designer-editor');
      const close = document.querySelector('button.wr-designer-popup-close[aria-label="Close popup editor"]');
      if (!canvas || !editor || !close || close.disabled || editor.contains(close)) return null;
      const bounds = canvas.getBoundingClientRect();
      const popup = editor.getBoundingClientRect();
      const rect = close.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0 || rect.left < bounds.left || rect.right > bounds.right ||
          rect.top < bounds.top || rect.bottom > bounds.bottom) return null;
      if (rect.right > popup.left && rect.left < popup.right &&
          rect.bottom > popup.top && rect.top < popup.bottom) return null;
      const x = Math.round(rect.left + rect.width / 2);
      const y = Math.round(rect.top + rect.height / 2);
      return close.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    })()`,
    true,
  );
  clickCanvasPoint(closePoint, 'The external Popup close button is not usable on the canvas.');
  const popupDismissed = `document.querySelector('.wr-designer-popup-backdrop, .wr-popup-designer-editor, .wr-designer-popup-close') === null &&
    document.querySelector(${JSON.stringify(root)})?.getAttribute('aria-selected') === 'true' &&
    document.querySelector(${JSON.stringify(backgroundHit)}) !== null &&
    document.querySelector(${JSON.stringify(backgroundEdit)})?.closest('[inert]') === null &&
    document.querySelector('.wr-designer-scroll')?.scrollTop === 240`;
  await ready(window, popupDismissed);
  await click(window, `[role="treeitem"][data-component-id=${JSON.stringify(childId)}]`);
  await ready(window, childSelected);
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-page-surface').focus({ preventScroll: true })`,
    true,
  );
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  await ready(window, popupDismissed);
  await scrollCanvasUp();
  await ready(window, `document.querySelector('.wr-designer-scroll')?.scrollTop < 240`);
  await window.webContents.executeJavaScript(
    `(() => {
      const input = document.querySelector(${JSON.stringify(backgroundEdit)})?.querySelector('input');
      input?.focus({ preventScroll: true });
      if (document.activeElement !== input) throw new Error('The page stayed inert after the Popup closed.');
      document.querySelector('.wr-page-surface').focus({ preventScroll: true });
    })()`,
    true,
  );
  await undo();
  await undo();
  await ready(
    window,
    `document.querySelector('[data-designer-node-id=${JSON.stringify(popupId)}]') === null && document.querySelector(${JSON.stringify(popupRow)}) === null`,
  );
  await undo();
  await ready(
    window,
    `document.querySelector('.wr-page-surface')?.style.height === ${JSON.stringify(originalPageHeight)}`,
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  log(
    `renderer UX Designer editing passed: native Enter palette insertion, Inspector width applied after pause and blur with canvas and undo evidence, multiline ListBox draft persisted, incomplete numeric draft canceled, multi-selection events saved for both IDs and undone atomically; Popup drop opens its editor in Design; Popup centered in visible canvas after scrolling and reopening, with backdrop, selection alignment, child insertion and dismissal; Popup blocks canvas background focus and selection; Popup locks and restores canvas scrolling; Popup external close button and Escape restore page selection ${JSON.stringify(popupEvidence)}`,
  );
}

/** Exercise the real palette, multiline Inspector, persistence and compiled Preview. */
export async function runHtmlSmoke(
  window: BrowserWindow,
  { projectPath, log }: { readonly projectPath: string; readonly log: (message: string) => void },
): Promise<void> {
  const original = await loadProjectFiles(projectPath);
  const page = original.project.pages.find((item) => item.name === 'index');
  if (page === undefined) throw new Error('HTML smoke requires the index page.');
  const root = `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`;
  await click(window, 'button[aria-label="Design"]');
  await click(window, root);
  await click(window, 'button[role="tab"][aria-label="Properties"]');
  await runDesignerEditingSmoke(window, projectPath, root, log);
  const palette = `Array.from(document.querySelectorAll('.wr-palette-item')).find(e => e.querySelector('.wr-palette-item-caption')?.textContent?.trim() === 'HTML')`;
  await ready(window, `${palette} instanceof HTMLElement`);
  await window.webContents.executeJavaScript(
    `${palette}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
    true,
  );
  await ready(
    window,
    `document.querySelector('.wr-inspector-selection strong')?.textContent?.startsWith('Html') === true`,
  );
  const id: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-inspector-selection')?.getAttribute('title')`,
    true,
  );
  if (typeof id !== 'string') throw new Error('HTML insertion has no stable component ID.');
  await ready(
    window,
    `(() => {
    const handle = document.querySelector('.wr-design-hit.selected [data-resize-handle]');
    const surface = document.querySelector('.wr-page-surface');
    if (!(handle instanceof HTMLElement) || !(surface instanceof HTMLElement)) return false;
    const scale = Number(getComputedStyle(surface).getPropertyValue('--wr-designer-scale'));
    const bounds = handle.getBoundingClientRect();
    const marker = getComputedStyle(handle, '::after');
    return scale > 0 && Math.abs(bounds.width - 24) < 1 && Math.abs(bounds.height - 24) < 1
      && Math.abs(parseFloat(marker.width) * scale - 7) < 1;
  })()`,
  );
  const tree = `[role="treeitem"][data-component-id=${JSON.stringify(id)}]`;
  const designer = `[data-component-type="WebHtml"][data-component-id=${JSON.stringify(id)}]`;
  const field = `(() => {
    const label = [...document.querySelectorAll('.wr-object-inspector label')]
      .find(item => item.textContent?.trim() === 'HTML');
    return label?.control;
  })()`;
  await ready(window, `${field} instanceof HTMLTextAreaElement`);
  await window.webContents.executeJavaScript(
    `(() => {
      const input = ${field};
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, ${JSON.stringify(html)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`,
    true,
  );
  await ready(
    window,
    `(() => {
      const frame = document.querySelector(${JSON.stringify(designer)});
      return frame instanceof HTMLIFrameElement && frame.srcdoc === ${JSON.stringify(html)}
        && frame.getAttribute('sandbox') === '' && frame.inert && frame.tabIndex === -1
        && getComputedStyle(frame).pointerEvents === 'none'
        && document.querySelector('.wr-workbench')?.getBoundingClientRect().height > 0;
    })()`,
  );
  const designerFrame = await htmlDocument(window.webContents);
  const paint = (document: HtmlSmokeDocument): boolean =>
    document.width > 0 &&
    document.height > 0 &&
    document.color === 'rgb(17, 34, 51)' &&
    document.backgroundColor === 'rgb(240, 245, 250)' &&
    document.padding.every((side) => side === '12px') &&
    document.text === '</script> "quotes" & accents: olá';
  if (paint(designerFrame) !== true)
    throw new Error('HTML Designer content, CSS or geometry differs from the authored markup.');
  const screenshotPath = path.resolve('node_modules', '.cache', 'webrad-html-designer.png');
  await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
  window.webContents.invalidate();
  const capture = await window.webContents.capturePage(undefined, {
    stayHidden: true,
    stayAwake: true,
  });
  if (capture.isEmpty()) throw new Error('HTML Designer screenshot was empty.');
  await fs.writeFile(screenshotPath, capture.toPNG());
  await configureAspectRatio(window, id, '4:3');
  const ratios: { id: string; type: string; ratio: '1:1' | '4:3' | '3:4'; height: number }[] = [
    { id, type: 'WebHtml', ratio: '4:3', height: 180 },
  ];
  for (const [caption, type, ratio] of [
    ['Panel', 'WebPanel', '1:1'],
    ['Group', 'WebGroup', '3:4'],
  ] as const) {
    await click(window, root);
    await window.webContents.executeJavaScript(
      `Array.from(document.querySelectorAll('.wr-palette-item'))
        .find(item => item.querySelector('.wr-palette-item-caption')?.textContent?.trim() === ${JSON.stringify(caption)})
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
      true,
    );
    await ready(
      window,
      `document.querySelector('.wr-inspector-selection strong')?.textContent?.startsWith(${JSON.stringify(caption)}) === true`,
    );
    const componentId: unknown = await window.webContents.executeJavaScript(
      `document.querySelector('.wr-inspector-selection')?.getAttribute('title')`,
      true,
    );
    if (typeof componentId !== 'string') throw new Error(`${caption} insertion has no stable ID.`);
    await configureAspectRatio(window, componentId, ratio);
    ratios.push({ id: componentId, type, ratio, height: 160 });
  }
  await click(window, root);
  await window.webContents.executeJavaScript(
    `${palette}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
    true,
  );
  await ready(
    window,
    `document.querySelector('.wr-inspector-selection strong')?.textContent?.startsWith('Html') === true
      && document.querySelector('.wr-inspector-selection')?.getAttribute('title') !== ${JSON.stringify(id)}`,
  );
  const embedId: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-inspector-selection')?.getAttribute('title')`,
    true,
  );
  if (typeof embedId !== 'string') throw new Error('HTML embed insertion has no stable ID.');
  const embedDesigner = `[data-component-type="WebHtml"][data-component-id=${JSON.stringify(embedId)}]`;
  await ready(window, `${field} instanceof HTMLTextAreaElement`);
  await window.webContents.executeJavaScript(
    `(() => {
      const input = ${field};
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, ${JSON.stringify(embedHtml)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`,
    true,
  );
  await ready(window, embedProjection(embedDesigner, true));
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  const saved = await loadProjectFiles(projectPath);
  for (const expected of ratios) {
    const node = saved.project.pages
      .flatMap((item) => item.components)
      .find((item) => item.id === expected.id);
    if (
      node?.type !== expected.type ||
      node.props.aspectRatio !== expected.ratio ||
      node.bounds.height !== expected.height
    )
      throw new Error(`${expected.type} lost its ratio or changed the saved free height.`);
  }
  const component = saved.project.pages
    .flatMap((item) => item.components)
    .find((item) => item.id === id);
  if (component?.type !== 'WebHtml' || component.props.html !== html)
    throw new Error('Saved HTML was altered or lost its component identity.');
  const embedComponent = saved.project.pages
    .flatMap((item) => item.components)
    .find((item) => item.id === embedId);
  if (embedComponent?.type !== 'WebHtml' || embedComponent.props.html !== embedHtml)
    throw new Error('Saved iframe embed markup was altered or lost its identity.');
  await ready(
    window,
    `document.querySelector('button[aria-label="Build and run (F9)"]')?.disabled === false
      && document.querySelector('[role="dialog"]') === null`,
  );
  await window.webContents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F9', bubbles: true, cancelable: true }))`,
    true,
  );
  const previewSelector = '.wr-preview-viewport[data-preview-url]';
  await ready(
    window,
    `Boolean(document.querySelector(${JSON.stringify(previewSelector)})?.getAttribute('data-preview-url'))`,
  );
  const url: unknown = await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(previewSelector)}).getAttribute('data-preview-url')`,
    true,
  );
  if (typeof url !== 'string') throw new Error('HTML F9 has no Preview URL.');
  const contents = previewContents(window);
  if (contents.session === window.webContents.session)
    throw new Error('HTML F9 did not use the isolated project session.');
  const deadline = Date.now() + 10_000;
  for (;;) {
    if (
      contents.getURL() === url &&
      contents.mainFrame.frames.some((frame) => frame.url === 'about:srcdoc')
    )
      break;
    if (Date.now() >= deadline) throw new Error('HTML compiled Preview did not mount.');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const preview = contents.mainFrame;
  const frame = await htmlDocument(contents);
  if (paint(frame) !== true)
    throw new Error('HTML compiled content or CSS differs from the Designer.');
  const isolated: unknown = await preview.executeJavaScript(
    `(() => {
      const frame = document.querySelector(${JSON.stringify(`[data-webrad-id=${JSON.stringify(id)}]`)});
      const bounds = frame?.getBoundingClientRect();
      return frame instanceof HTMLIFrameElement && frame.srcdoc === ${JSON.stringify(html)}
        && frame.getAttribute('sandbox') === '' && frame.contentDocument === null
        && frame.title === 'HTML content' && !frame.inert
        && bounds?.width > 0 && bounds?.height > 0;
    })()`,
    true,
  );
  if (isolated !== true)
    throw new Error('Compiled HTML lost its isolated origin or saved properties.');
  const embedRuntime = `[data-webrad-id=${JSON.stringify(embedId)}]`;
  if ((await preview.executeJavaScript(embedProjection(embedRuntime, false), true)) !== true)
    throw new Error('Compiled HTTPS embed lost its source, sandbox, permissions or referrer.');
  const ratioGeometry: unknown = await preview.executeJavaScript(
    `(async () => {
      const specifications = ${JSON.stringify(ratios)};
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
      for (const specification of specifications) {
        const element = [...document.querySelectorAll('[data-webrad-id]')]
          .find(item => item.dataset.webradId === specification.id);
        if (!(element instanceof HTMLElement)) return false;
        const [width, height] = specification.ratio.split(':').map(Number);
        const proportional = () => {
          const bounds = element.getBoundingClientRect();
          return bounds.width > 0 && bounds.height > 0 && Math.abs(bounds.width / bounds.height - width / height) < 0.02;
        };
        if (!proportional()) return false;
        const original = [element.style.getPropertyValue('width'), element.style.getPropertyPriority('width')];
        try {
          element.style.setProperty('width', '192px', 'important');
          await nextFrame(); await nextFrame();
          if (!proportional() || Math.abs(element.getBoundingClientRect().width - 192) > 1) return false;
        } finally {
          element.style.setProperty('width', original[0], original[1]);
        }
      }
      return true;
    })()`,
    true,
  );
  if (ratioGeometry !== true)
    throw new Error('Panel/Group/HTML lost their ratios after runtime width changes.');
  await stopPreviewSmoke(window);
  await click(window, 'button[aria-label="Design"]');
  await click(window, tree);
  // Four insertions, two textarea edits and three ratio edits for each of three components.
  for (let index = 0; index < 15; index++) {
    await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify(tree)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))`,
      true,
    );
    await window.webContents.executeJavaScript(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
      true,
    );
  }
  await ready(window, `document.querySelector(${JSON.stringify(tree)}) === null`);
  await ready(window, `document.querySelector(${JSON.stringify(embedDesigner)}) === null`);
  await click(window, root);
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  log(
    `renderer HTML Inspector and F9 passed: palette, exact multiline persistence, isolated Designer/CSS, compiled sandbox and geometry; screenshot ${screenshotPath}`,
  );
  log(
    'renderer HTML HTTPS embed projection passed: exact saved markup, direct remote source, scripts/same-origin sandbox, media permissions, strict-origin referrer, inert Designer and compiled F9; provider playback not exercised',
  );
  log(
    'renderer component aspect ratios Inspector and F9 passed: Panel/Group/HTML presets, free restore, saved height preservation, horizontal resize handles, compiled geometry and runtime width changes',
  );
  log(
    'renderer UX resize targets passed: measured 24px interactive area and 7px visual marker with Designer zoom compensation',
  );
}
