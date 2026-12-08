import type { BrowserWindow, KeyboardInputEvent } from 'electron';
import { loadProjectFiles } from './project-files';

interface MonacoWorkspaceSmokeOptions {
  readonly log: (message: string) => void;
  readonly sendKey: (
    keyCode: string,
    modifiers?: NonNullable<KeyboardInputEvent['modifiers']>,
  ) => void;
}

async function settle(window: BrowserWindow): Promise<void> {
  await window.webContents.executeJavaScript(
    'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
    true,
  );
}

async function waitFor(
  window: BrowserWindow,
  expression: string,
  description: string,
): Promise<void> {
  const deadline = Date.now() + 15_000;
  let lastResult: unknown;
  while (Date.now() < deadline) {
    lastResult = await window.webContents.executeJavaScript(expression, true);
    if (lastResult === true) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const evidence: unknown = await window.webContents.executeJavaScript(
    `({
      view: ${viewSnapshotExpression},
      source: [...document.querySelectorAll('.monaco-editor .view-lines .view-line')].sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top).map(line => line.textContent),
      focused: document.activeElement?.className,
      undoDisabled: document.querySelector('button[aria-label="Undo (Ctrl+Z)"]')?.disabled,
      redoDisabled: document.querySelector('button[aria-label="Redo (Ctrl+Y)"]')?.disabled,
      activeView: document.querySelector('.wr-view-tabs [aria-selected="true"]')?.getAttribute('aria-label'),
    })`,
    true,
  );
  throw new Error(
    `Timed out waiting for Monaco ${description}: ${JSON.stringify({ expression, lastResult, evidence })}`,
  );
}

const viewSnapshotExpression = `(() => {
  const editor = document.querySelector('.monaco-editor');
  const cursor = editor?.querySelector('.cursors-layer > .cursor');
  if (!(editor instanceof HTMLElement) || !(cursor instanceof HTMLElement)) return null;
  const bounds = editor.getBoundingClientRect();
  const firstLine = [...editor.querySelectorAll('.view-lines .view-line')].sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top).find(
    (line) => line.getBoundingClientRect().top >= bounds.top,
  );
  return {
    editorWidth: bounds.width,
    editorHeight: bounds.height,
    columnRulers: editor.querySelectorAll('.view-ruler').length,
    activeFunction: editor.querySelector('.wr-monaco-active-function')?.getBoundingClientRect().toJSON(),
    scrollWidth: Number.parseFloat(editor.querySelector('.view-lines')?.style.width ?? '0'),
    scrollHeight: Number.parseFloat(editor.querySelector('.view-lines')?.style.height ?? '0'),

    position: document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position'),
    firstLine: firstLine?.textContent,
    caretTop: cursor.getBoundingClientRect().top - bounds.top,
    scrollTop: Number.parseFloat(
      editor.querySelector('.scrollbar.vertical .slider')?.style.top ?? '0',
    ),
  };
})()`;

/** Exercise Save against an empty handler created through the actual Inspector. */
export async function runEmptyEventCleanupSmoke(
  window: BrowserWindow,
  projectPath: string,
  log: (message: string) => void,
): Promise<void> {
  const row = `[...document.querySelectorAll('.wr-inspector-event-row')].find(row => row.querySelector('label')?.textContent === 'OnFocus')`;
  await waitFor(window, `${row} !== undefined`, 'the focus event row');
  await window.webContents.executeJavaScript(
    `${row}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
    true,
  );
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.textContent?.includes('BTNMostrarFocus') === true && ${row}?.querySelector('input')?.value === 'BTNMostrarFocus'`,
    'the created empty focus handler and binding',
  );
  await window.webContents.send('webrad:menu-command', 'file.save');
  await waitFor(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved' && !document.querySelector('.monaco-editor')?.textContent?.includes('BTNMostrarFocus') && ${row}?.querySelector('input')?.value === ''`,
    'Save removing the empty method and Inspector binding',
  );
  const saved = await loadProjectFiles(projectPath);
  const button = saved.project.pages
    .flatMap((page) => page.components)
    .find((component) => component.name === 'BTNMostrar');
  const source = saved.userSources['pages/index.ts'];
  if (
    !button ||
    button.events.OnFocus !== null ||
    button.events.OnClick !== 'BTNMostrarClick' ||
    !source?.includes('Message(') ||
    source.includes('BTNMostrarFocus')
  ) {
    throw new Error(
      'Save cleanup did not persist the removed empty handler and preserve the working click handler.',
    );
  }
  log(
    'renderer empty event save cleanup passed: source, Inspector, persisted bindings and working handler',
  );
}

/** Create the keyboard Interaction through the real Inspector for compiled Preview execution. */
export async function runTypedKeyboardInteractionSmoke(
  window: BrowserWindow,
  log: (message: string) => void,
): Promise<void> {
  await window.webContents.executeJavaScript(
    `
    document.querySelector('[role="treeitem"][aria-label="EDTNome"]')?.click();
    document.querySelector('button[role="tab"][aria-label="Properties"]')?.click();
  `,
    true,
  );
  await waitFor(
    window,
    `document.querySelector('.wr-inspector-selection strong')?.textContent === 'EDTNome' && document.querySelector('.wr-inspector-search input') !== null && document.querySelector('.wr-inspector-row .wr-inspector-input') !== null`,
    'the visual Inspector',
  );
  await window.webContents.executeJavaScript(
    `(() => {
      const grid = document.querySelector('.wr-inspector-grid');
      const label = grid?.querySelector('.wr-inspector-name');
      const input = grid?.querySelector('.wr-inspector-input');
      const search = grid?.querySelector('.wr-inspector-search input');
      const category = grid?.querySelector('.wr-inspector-category-title');
      const readable = element => element && parseFloat(getComputedStyle(element).fontSize) >= 12;
      if (!grid || !readable(label) || !readable(input) || !readable(search) || !readable(category)
        || input.getBoundingClientRect().height < 28 || grid.scrollWidth > grid.clientWidth + 1) {
        throw new Error('Visual Inspector typography, control size or horizontal layout failed.');
      }
      document.querySelector('button[role="tab"][aria-label="Events"]')?.click();
    })()`,
    true,
  );
  const row = `[...document.querySelectorAll('.wr-inspector-event-row')].find(row => row.querySelector('label')?.textContent === 'OnKeyDown')`;
  await waitFor(window, `${row} !== undefined`, 'the keyboard Interaction');
  await window.webContents.executeJavaScript(
    `(() => {
      const grid = document.querySelector('.wr-inspector-grid');
      const row = ${row};
      const label = row?.querySelector('label');
      const input = row?.querySelector('input');
      if (!grid || !label || !input || parseFloat(getComputedStyle(label).fontSize) < 12
        || parseFloat(getComputedStyle(input).fontSize) < 12 || input.getBoundingClientRect().height < 28
        || grid.scrollWidth > grid.clientWidth + 1) {
        throw new Error('Interaction Inspector typography, control size or horizontal layout failed.');
      }
    })()`,
    true,
  );
  log(
    'renderer Inspector visual polish passed: readable Visual and Interaction rows and bounded layout',
  );
  await window.webContents.executeJavaScript(
    `${row}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
    true,
  );
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.textContent?.replaceAll(String.fromCharCode(160), ' ').includes('sender: WebEdit, event: KeyboardEvent') === true`,
    'the typed keyboard event parameter',
  );
  await window.webContents.insertText(
    `if (event.key === 'F2') { event.preventDefault(); sender.value = 'typed keyboard'; }`,
  );
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.textContent?.replaceAll(String.fromCharCode(160), ' ').includes('typed keyboard') === true`,
    'the authored keyboard handler',
  );
  log(
    'renderer typed Interaction authoring passed: sender and KeyboardEvent inserted through Inspector',
  );
}

/** Exercise real editor state and undo across the Designer/Code lifecycle. */
export async function runMonacoWorkspaceSmoke(
  window: BrowserWindow,
  { log, sendKey }: MonacoWorkspaceSmokeOptions,
): Promise<void> {
  const command: NonNullable<KeyboardInputEvent['modifiers']>[number] =
    process.platform === 'darwin' ? 'meta' : 'control';
  sendKey('Escape');
  sendKey(process.platform === 'darwin' ? 'Down' : 'End', [command]);
  await settle(window);
  const originalEnd: unknown = await window.webContents.executeJavaScript(
    "document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position')",
    true,
  );
  if (typeof originalEnd !== 'string') throw new Error('Monaco original cursor was unavailable.');
  const originalLines: unknown = await window.webContents.executeJavaScript(
    "[...document.querySelectorAll('.monaco-editor .view-lines .view-line')].sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top).map(line => line.textContent)",
    true,
  );
  if (!Array.isArray(originalLines)) throw new Error('Monaco original source was unavailable.');
  log(`renderer Monaco workspace original: ${JSON.stringify({ originalEnd, originalLines })}`);
  const originalPosition = /^Line (\d+), column (\d+)$/.exec(originalEnd);
  if (originalPosition === null) throw new Error(`Unexpected Monaco cursor label: ${originalEnd}`);
  const originalLine = Number(originalPosition[1]);
  const originalColumn = Number(originalPosition[2]);
  const commentCount = 40;
  const marker = 'workspaceUndoMarker';
  const comments = Array.from(
    { length: commentCount },
    (_, index) => `// workspaceSmoke_${String(index)}`,
  ).join('\n');
  await window.webContents.insertText(`\n${comments}`);
  await waitFor(
    window,
    `[...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes('workspaceSmoke_${String(commentCount - 1)}'))`,
    'the temporary source block',
  );
  // Cursor movement separates the short edit from native multiline input's undo groups.
  sendKey(process.platform === 'darwin' ? 'Down' : 'End', [command]);
  sendKey('Left');
  sendKey('Right');
  await settle(window);
  const blockEnd: unknown = await window.webContents.executeJavaScript(
    "document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position')",
    true,
  );
  if (typeof blockEnd !== 'string')
    throw new Error('Monaco temporary block cursor was unavailable.');
  const markerLine = originalLine + commentCount;
  await window.webContents.insertText(marker);
  await waitFor(
    window,
    `[...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes(${JSON.stringify(marker)}))`,
    'the single undo marker',
  );
  for (let index = 0; index < 8; index += 1) sendKey('Up');
  sendKey('Home');
  for (let index = 0; index < 5; index += 1) sendKey('Right');
  await settle(window);
  const before: unknown = await window.webContents.executeJavaScript(viewSnapshotExpression, true);
  if (
    typeof before !== 'object' ||
    before === null ||
    Number(Reflect.get(before, 'scrollTop')) <= 0
  ) {
    throw new Error(`Monaco scroll state was unavailable: ${JSON.stringify(before)}`);
  }

  await waitFor(
    window,
    "document.activeElement instanceof HTMLElement && document.activeElement.closest('.monaco-editor') !== null",
    'editor focus before F12',
  );
  sendKey('F12');
  await waitFor(
    window,
    "document.querySelector('.wr-page-surface') !== null && document.querySelector('.monaco-editor') === null",
    'the Designer view',
  );
  sendKey('F12');
  await waitFor(
    window,
    `(() => {
      const view = ${viewSnapshotExpression};
      return view !== null &&
        view.position === ${JSON.stringify(Reflect.get(before, 'position'))} &&
        view.firstLine === ${JSON.stringify(Reflect.get(before, 'firstLine'))} &&
        Math.abs(view.caretTop - ${JSON.stringify(Reflect.get(before, 'caretTop'))}) <= 1.5;
    })()`,
    'the restored cursor and painted viewport',
  );
  // A logical cursor notification can precede Monaco's remount paint.
  const after: unknown = await window.webContents.executeJavaScript(viewSnapshotExpression, true);
  if (
    typeof after !== 'object' ||
    after === null ||
    Reflect.get(after, 'position') !== Reflect.get(before, 'position') ||
    Reflect.get(after, 'firstLine') !== Reflect.get(before, 'firstLine') ||
    Reflect.get(after, 'scrollHeight') !== Reflect.get(before, 'scrollHeight') ||
    Math.abs(Number(Reflect.get(after, 'caretTop')) - Number(Reflect.get(before, 'caretTop'))) >
      1.5 ||
    Math.abs(Number(Reflect.get(after, 'scrollTop')) - Number(Reflect.get(before, 'scrollTop'))) >
      1.5
  ) {
    throw new Error(
      `Monaco view state changed across Design/Code: ${JSON.stringify({ before, after })}`,
    );
  }
  if (Reflect.get(before, 'columnRulers') !== 0 || Reflect.get(after, 'columnRulers') !== 0) {
    throw new Error(`Monaco rendered a column ruler: ${JSON.stringify({ before, after })}`);
  }
  log(`renderer Monaco workspace restored view: ${JSON.stringify({ before, after })}`);

  sendKey('Z', [command]);
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === ${JSON.stringify(blockEnd)}`,
    'the cursor after undoing the single marker',
  );
  await settle(window);
  sendKey(process.platform === 'darwin' ? 'Down' : 'End', [command]);
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === ${JSON.stringify(blockEnd)} && [...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes('workspaceSmoke_${String(commentCount - 1)}')) && ![...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes(${JSON.stringify(marker)}))`,
    'undo after remount',
  );
  sendKey(
    process.platform === 'darwin' ? 'Z' : 'Y',
    process.platform === 'darwin' ? [command, 'shift'] : [command],
  );
  await settle(window);
  sendKey(process.platform === 'darwin' ? 'Down' : 'End', [command]);
  await waitFor(
    window,
    `[...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes(${JSON.stringify(marker)})) && document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position')?.startsWith('Line ${String(markerLine)},') === true`,
    'redo after remount',
  );
  sendKey('Z', [command]);
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === ${JSON.stringify(blockEnd)}`,
    'the cursor after final marker undo',
  );
  await settle(window);
  sendKey(process.platform === 'darwin' ? 'Down' : 'End', [command]);
  sendKey('Home', ['shift']);
  for (let index = 0; index < commentCount; index += 1) sendKey('Up', ['shift']);
  for (let index = 1; index < originalColumn; index += 1) sendKey('Right', ['shift']);
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === ${JSON.stringify(originalEnd)} && Number(document.querySelector('.monaco-editor')?.getAttribute('data-selection-length')) > 0`,
    'the temporary block selection',
  );
  sendKey('Backspace');
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === ${JSON.stringify(originalEnd)} && JSON.stringify([...document.querySelectorAll('.monaco-editor .view-lines .view-line')].sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top).map(line => line.textContent)) === ${JSON.stringify(JSON.stringify(originalLines))}`,
    'the restored authored source',
  );
  log(
    `renderer Monaco workspace state passed: ${JSON.stringify({ before, after, undo: true, redo: true, restoredSource: true })}`,
  );

  for (const entry of ['Designer', 'Inspector']) {
    sendKey(process.platform === 'darwin' ? 'Down' : 'End', [command]);
    await settle(window);
    await window.webContents.executeJavaScript(
      'document.querySelector(\'button[aria-label="Design"]\')?.click()',
      true,
    );
    await waitFor(window, "document.querySelector('.wr-design-hit') !== null", 'event Designer');
    await window.webContents.executeJavaScript(
      entry === 'Designer'
        ? `document.querySelector('.wr-design-hit[title^="BTNMostrar:"]')
            .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`
        : `document.querySelector('[role="treeitem"][aria-label="BTNMostrar"]')?.click();
            document.querySelector('button[role="tab"][aria-label="Events"]')?.click()`,
      true,
    );
    if (entry === 'Inspector') {
      await waitFor(
        window,
        `[...document.querySelectorAll('.wr-inspector-event-row')].some(row =>
          row.querySelector('label')?.textContent === 'OnClick' &&
          row.querySelector('input')?.value === 'BTNMostrarClick')`,
        'the bound Inspector event',
      );
      await window.webContents.executeJavaScript(
        `[...document.querySelectorAll('.wr-inspector-event-row')]
          .find(row => row.querySelector('label')?.textContent === 'OnClick')
          .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
        true,
      );
    }
    await waitFor(window, "document.querySelector('.monaco-editor') !== null", 'event editor');
    await window.webContents.executeJavaScript('document.fonts.ready', true);
    await settle(window);
    await waitFor(
      window,
      `(() => {
        const editor = document.querySelector('.monaco-editor');
        const cursor = editor?.querySelector('.cursors-layer > .cursor');
        const lines = [...(editor?.querySelectorAll('.view-lines .view-line') ?? [])]
          .sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top);
        const bodyIndex = lines.findIndex(
          line => cursor && Math.abs(line.getBoundingClientRect().top - cursor.getBoundingClientRect().top) < 1,
        );
        const signature = lines[bodyIndex - 1];
        const closingBrace = lines[bodyIndex + 1];
        const highlight = editor?.querySelector('.wr-monaco-active-function');
        if (!signature?.textContent?.includes('BTNMostrarClick(') ||
            closingBrace?.textContent?.trim() !== '}' || !highlight) return false;
        const bounds = highlight.getBoundingClientRect();
        let left = Infinity;
        let right = -Infinity;
        for (const line of [signature, lines[bodyIndex], closingBrace]) {
          const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const node = walker.currentNode;
            const content = node.textContent;
            if (!content?.trim()) continue;
            const range = document.createRange();
            range.setStart(node, content.length - content.trimStart().length);
            range.setEnd(node, content.trimEnd().length);
            const glyphs = range.getBoundingClientRect();
            left = Math.min(left, glyphs.left);
            right = Math.max(right, glyphs.right);
          }
        }
        const leftPadding = left - bounds.left;
        const rightPadding = bounds.right - right;
        // Monaco gives the decoration a width that ends at the minimap or scrollbar.
        const contentRight = highlight.parentElement.getBoundingClientRect().left +
          parseFloat(highlight.style.left) + parseFloat(highlight.style.width);
        const rightFits = right + 6 <= contentRight;
        const rightEdgeMatches = rightFits
          ? rightPadding >= 4 && rightPadding <= 9
          : Math.abs(bounds.right - contentRight) < 1;
        const topPadding = signature.getBoundingClientRect().top - bounds.top;
        const bottomPadding = bounds.bottom - closingBrace.getBoundingClientRect().bottom;
        const { borderTopWidth, mixBlendMode } = getComputedStyle(highlight);
        const cursorPosition = editor.getAttribute('data-cursor-position');
        const selectionLength = editor.getAttribute('data-selection-length');
        const currentLine = editor.querySelector('.view-overlays .current-line, .margin-view-overlays .current-line-margin') !== null;
        const focused = editor.contains(document.activeElement);
        const body = lines[bodyIndex]?.textContent;
        const passed = body?.includes('Message(') === true &&
          Math.abs(topPadding - 4) < 1 && Math.abs(bottomPadding - 4) < 1 &&
          !currentLine && leftPadding >= 4 && leftPadding <= 9 &&
          rightEdgeMatches && borderTopWidth === '1px' &&
          mixBlendMode === 'soft-light' && cursorPosition?.endsWith('column 5') === true &&
          selectionLength === '0' && focused;
        return passed || { body, topPadding, bottomPadding, leftPadding, rightPadding, contentRight, rightEdgeMatches,
          borderTopWidth, mixBlendMode, cursorPosition, selectionLength, currentLine, focused };
      })()`,
      `the ${entry} event body and active function bounds after font/layout restoration`,
    );
  }
  sendKey('Up');
  sendKey('End');
  await waitFor(
    window,
    `(() => {
      const editor = document.querySelector('.monaco-editor');
      const block = editor?.querySelector('.wr-monaco-active-function')?.getBoundingClientRect();
      const brackets = [...(editor?.querySelectorAll('.bracket-match') ?? [])]
        .map(bracket => {
          const { top, bottom } = bracket.getBoundingClientRect();
          const { borderRadius, borderTopWidth, boxShadow } = getComputedStyle(bracket);
          return { top, bottom, borderRadius, borderTopWidth, boxShadow };
        })
        .sort((left, right) => left.top - right.top);
      const passed = block && brackets.length === 2 &&
        Math.abs(brackets[0].top - block.top - (4 + 2)) < 1 &&
        Math.abs(block.bottom - brackets[1].bottom - (4 + 2)) < 1 &&
        brackets.every(({ borderRadius, borderTopWidth, boxShadow }) =>
          borderRadius === '3px' && borderTopWidth === '0px' && boxShadow.includes('inset'));
      return passed || { block: block?.toJSON(), brackets, documentFocused: document.hasFocus(),
        editorFocused: editor?.classList.contains('focused') };
    })()`,
    'both matching braces with rounded highlights at the active function boundaries',
  );
  const checkbox = `document.querySelector('.wr-code-block-highlight input[type="checkbox"]')`;
  await waitFor(window, `${checkbox}?.checked === true`, 'the enabled block highlight checkbox');
  await window.webContents.executeJavaScript(`${checkbox}.focus()`, true);
  sendKey('Space');
  await waitFor(
    window,
    `${checkbox}?.checked === false && localStorage.getItem('webrad:ide:active-function-highlight') === 'off' && document.querySelector('.monaco-editor .wr-monaco-active-function') === null`,
    'the disabled block highlight and saved checkbox preference',
  );
  sendKey('Space');
  await waitFor(
    window,
    `${checkbox}?.checked === true && localStorage.getItem('webrad:ide:active-function-highlight') === 'on' && document.querySelector('.monaco-editor .wr-monaco-active-function') !== null`,
    'the restored block highlight after re-enabling the checkbox',
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('.monaco-editor .native-edit-context, .monaco-editor textarea.inputarea')?.focus()`,
    true,
  );
  sendKey(process.platform === 'darwin' ? 'Down' : 'End', [command]);
  await waitFor(
    window,
    `document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === ${JSON.stringify(originalEnd)} && document.querySelector('.monaco-editor .wr-monaco-active-function') === null`,
    'the caret outside the active function and the cleared highlight',
  );
  log(
    'renderer Monaco event navigation passed: Designer and Inspector, existing handler body, column 5, active function bounds, styled brace pair, persisted block highlight checkbox, clear on exit and no current-line highlight',
  );
}
