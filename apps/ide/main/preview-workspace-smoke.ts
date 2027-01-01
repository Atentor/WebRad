import { promises as fs } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  Menu,
  shell,
  type BrowserWindow,
  type DownloadItem,
  type KeyboardInputEvent,
  type WebContents,
  type WebFrameMain,
} from 'electron';
import { isPreviewMenuMode } from './menu';
import { hasRunPreview, previewContents } from './preview-run';
import { loadProjectFiles } from './project-files';

async function waitForPreviewState(window: BrowserWindow, expression: string): Promise<void> {
  const deadline = Date.now() + 15000;
  for (;;) {
    if ((await window.webContents.executeJavaScript(expression, true)) === true) return;
    if (Date.now() >= deadline) throw new Error('Preview recovery smoke timed out: ' + expression);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** Author a real compiler error, review it through Stop, then restore the source through Monaco. */
export async function assertPreviewBuildErrorSmoke(
  window: BrowserWindow,
  projectPath: string,
  sendKey: (key: string, modifiers?: NonNullable<KeyboardInputEvent['modifiers']>) => void,
): Promise<void> {
  window.webContents.send('webrad:menu-command', 'file.save');
  await waitForPreviewState(
    window,
    "document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'",
  );
  const original = await loadProjectFiles(projectPath);
  const entry = original.project.pages.find((page) => page.name === 'index');
  if (!entry) throw new Error('Missing index document for Preview recovery.');
  const assertDocumentIndicators = async (dirtyId: string | null): Promise<void> => {
    await waitForPreviewState(
      window,
      `(() => {
      const expectedId = ${JSON.stringify(dirtyId)};
      const rows = [...document.querySelectorAll('.wr-project-tree [data-project-resource-id]')];
      const tabs = [...document.querySelectorAll('.wr-editor-workspace[data-document-id]')];
      return rows.some(row => row.getAttribute('data-project-resource-id') === ${JSON.stringify(entry.id)}) &&
        rows.every(row => (row.querySelector('.wr-unsaved-dot') !== null) ===
          (row.getAttribute('data-project-resource-id') === expectedId)) &&
        tabs.every(tab => (tab.getAttribute('data-document-dirty') === 'true') ===
          (tab.getAttribute('data-document-id') === expectedId)) &&
        document.querySelectorAll('.wr-view-tabs .wr-unsaved-dot').length === (expectedId === null ? 0 : 1);
    })()`,
    );
  };
  await interactWithPreviewControl(window, 'button[aria-label="Project Explorer"]');
  const pagesCollapsed = (await window.webContents.executeJavaScript(
    `document.querySelector('.wr-project-tree button[aria-label="Expand Pages"]') !== null`,
    true,
  )) as boolean;
  if (pagesCollapsed)
    await interactWithPreviewControl(window, '.wr-project-tree button[aria-label="Expand Pages"]');
  await assertDocumentIndicators(null);
  const focusEditor = async (): Promise<void> => {
    await window.webContents.executeJavaScript(
      `document.querySelector('.monaco-editor .native-edit-context, .monaco-editor textarea.inputarea')?.focus()`,
      true,
    );
    await waitForPreviewState(window, "document.activeElement?.closest('.monaco-editor') !== null");
  };
  const command = process.platform === 'darwin' ? 'meta' : 'control';
  await focusEditor();
  sendKey(process.platform === 'darwin' ? 'Up' : 'Home', [command]);
  await waitForPreviewState(
    window,
    "document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === 'Line 1, column 1'",
  );
  await window.webContents.insertText("const uxPreviewFailure: number = 'ux-preview-error';\n");
  await waitForPreviewState(
    window,
    "[...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes('uxPreviewFailure'))",
  );
  await assertDocumentIndicators(entry.id);
  await interactWithPreviewControl(window, 'button[aria-label="Build and run (F9)"]');
  await waitForPreviewState(
    window,
    "document.querySelector('.wr-preview-state')?.textContent?.includes('Preview build failed') === true && document.querySelector('.wr-preview-diagnostics button code')?.textContent?.includes('index.ts') === true",
  );
  await stopPreviewSmoke(window);
  await waitForPreviewState(
    window,
    "document.querySelector('.wr-view-tabs [aria-selected=\"true\"]')?.getAttribute('aria-label') === 'Code' && document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position')?.startsWith('Line 1,') === true && document.querySelector('.wr-bottom-slot') !== null",
  );
  await waitForPreviewState(
    window,
    `(() => {
    const message = document.querySelector('.wr-problem-error .wr-problem-message');
    const path = document.querySelector('.wr-problem-error .wr-problem-location');
    const file = document.querySelector('.wr-code-breadcrumb nav > span:last-child');
    return message?.clientWidth > 100 && message.getBoundingClientRect().bottom <= path?.getBoundingClientRect().top &&
      path.title.includes('index.ts') && file?.scrollWidth <= file?.clientWidth &&
      !!document.querySelector('.wr-problem-copy');
  })()`,
  );
  await focusEditor();
  sendKey(process.platform === 'darwin' ? 'Up' : 'Home', [command]);
  sendKey('Down', ['shift']);
  sendKey('Backspace');
  await waitForPreviewState(
    window,
    "![...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes('uxPreviewFailure'))",
  );
  await assertDocumentIndicators(entry.id);
  sendKey('S', [command, 'shift']);
  await waitForPreviewState(
    window,
    "document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'",
  );
  const restored = await loadProjectFiles(projectPath);
  await assertDocumentIndicators(null);
  if (
    Object.entries(original.userSources).some(
      ([key, source]) => restored.userSources[key] !== source,
    )
  )
    throw new Error('Preview recovery smoke did not restore the authored source exactly.');
}

function nativeMenuMatchesPreviewMode(window: BrowserWindow, preview: boolean): boolean {
  if (!isPreviewMenuMode(window, preview)) return false;
  if (process.platform === 'darwin') return (Menu.getApplicationMenu() === null) === preview;
  // The custom title bar keeps the second native menu row hidden in both modes.
  return !window.isMenuBarVisible();
}

async function interactWithPreviewControl(
  window: BrowserWindow,
  selector: string,
  drag?: { dx: number; dy: number },
): Promise<{ x: number; y: number }> {
  const position: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const button = document.querySelector(${JSON.stringify(selector)});
      if (!(button instanceof ${drag ? 'HTMLDivElement' : 'HTMLButtonElement'}))
        throw new Error('Missing Preview control: ' + ${JSON.stringify(selector)});
      const rect = button.getBoundingClientRect();
      const x = Math.round(rect.left + rect.width / 2);
      const y = Math.round(rect.top + rect.height / 2);
      if (rect.width <= 0 || rect.height <= 0 || !button.contains(document.elementFromPoint(x, y)))
        throw new Error('Preview control is not visible or reachable: ' + ${JSON.stringify(selector)});
      return { x, y };
    })()`,
    true,
  );
  if (
    typeof position !== 'object' ||
    position === null ||
    !('x' in position) ||
    !('y' in position) ||
    typeof position.x !== 'number' ||
    typeof position.y !== 'number'
  )
    throw new Error('Invalid Preview control coordinates.');
  const coordinates = { x: position.x, y: position.y };
  window.webContents.sendInputEvent({
    type: 'mouseDown',
    ...coordinates,
    button: 'left',
    clickCount: 1,
  });
  const end = drag ? { x: coordinates.x + drag.dx, y: coordinates.y + drag.dy } : coordinates;
  if (drag)
    window.webContents.sendInputEvent({
      type: 'mouseMove',
      ...end,
      button: 'left',
      modifiers: ['leftbuttondown'],
    });
  window.webContents.sendInputEvent({
    type: 'mouseUp',
    ...end,
    button: 'left',
    clickCount: 1,
  });
  return coordinates;
}

/** Exercise the Preview toolbar without reloading the compiled application. */
export async function assertPreviewViewportsSmoke(
  window: BrowserWindow,
  frame: WebFrameMain,
): Promise<void> {
  const stateExpression = `JSON.stringify({
    timeOrigin: performance.timeOrigin,
    url: location.href,
    value: document.querySelector('[data-webrad-name="EDTNome"] input')?.value
  })`;
  const initialState: unknown = await frame.executeJavaScript(stateExpression, true);
  const desktopWidth: unknown = await window.webContents.executeJavaScript(
    "document.querySelector('.wr-preview-viewport')?.clientWidth",
    true,
  );
  if (typeof initialState !== 'string' || typeof desktopWidth !== 'number')
    throw new Error('Missing initial Preview viewport state.');
  const deadline = Date.now() + 10000;
  for (const [label, name, width, height] of [
    ['Tablet', 'tablet', 768, null],
    ['Mobile', 'mobile', 390, null],
    ['Custom', 'custom', 520, 420],
    ['Drag', 'custom', 620, 380],
    ['Swap', 'custom', 380, 620],
    ['Desktop', 'desktop', desktopWidth, null],
  ] as const) {
    if (label === 'Custom') {
      const session = window.webContents.debugger;
      session.attach('1.3');
      try {
        await session.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
        for (const [axis, value] of [
          ['width', width],
          ['height', height],
        ] as const) {
          await window.webContents.executeJavaScript(
            `document.querySelector('input[aria-label="Preview ${axis} in pixels"]').focus()`,
            true,
          );
          await session.sendCommand('Input.insertText', { text: String(value) });
          await session.sendCommand('Input.dispatchKeyEvent', {
            type: 'keyDown',
            key: 'Enter',
            code: 'Enter',
            windowsVirtualKeyCode: 13,
          });
          await session.sendCommand('Input.dispatchKeyEvent', {
            type: 'keyUp',
            key: 'Enter',
            code: 'Enter',
            windowsVirtualKeyCode: 13,
          });
        }
      } finally {
        if (session.isAttached()) session.detach();
      }
    } else if (label === 'Drag') {
      await interactWithPreviewControl(window, '.wr-preview-handle[data-edge="bottom-right"]', {
        dx: 50,
        dy: -40,
      });
    } else if (label === 'Swap') {
      await interactWithPreviewControl(
        window,
        'button[aria-label="Swap preview width and height"]',
      );
    } else {
      await interactWithPreviewControl(
        window,
        '.wr-preview-viewports button[aria-label="' + label + '"]',
      );
    }
    let geometry: unknown;
    let application: unknown;
    for (;;) {
      geometry = await window.webContents.executeJavaScript(
        `(() => {
          const content = document.querySelector('.wr-preview-content');
          const viewport = document.querySelector('.wr-preview-viewport');
          const frame = viewport?.matches('[data-preview-url]') ? viewport : null;
          const selected = [...document.querySelectorAll('.wr-preview-viewports [aria-pressed="true"]')];
          if (!(content instanceof HTMLElement) || !(viewport instanceof HTMLElement) || !frame) return false;
          const rect = frame.getBoundingClientRect();
          return viewport.dataset.viewport === ${JSON.stringify(name)} &&
            document.querySelector('.wr-preview-size input')?.value === String(${width}) &&
            document.querySelector('input[aria-label="Preview height in pixels"]')?.value === String(Math.round(rect.height)) &&
            document.querySelector('button[aria-label="Copy preview route"]') !== null &&
            (${name === 'custom'} ? selected.length === 0 :
              selected.length === 1 && selected[0].getAttribute('aria-label') === ${JSON.stringify(label)}) &&
            Math.abs(rect.width - ${width}) <= 1 &&
            Math.abs(rect.left - content.getBoundingClientRect().left - Math.max(14, (content.clientWidth - ${width}) / 2)) <= 1;
        })()`,
        true,
      );
      application = await frame.executeJavaScript(
        `innerWidth === ${width} &&
          ${height === null ? 'true' : `innerHeight === ${height}`} &&
          matchMedia('(max-width: 600px)').matches === ${width <= 600} &&
          (${stateExpression}) === ${JSON.stringify(initialState)}`,
        true,
      );
      if (geometry === true && application === true) break;
      if (Date.now() >= deadline)
        throw new Error(
          'Preview viewport did not preserve geometry, media queries or application state: ' +
            JSON.stringify({
              label,
              width,
              height,
              geometry,
              application,
              inputs: await window.webContents.executeJavaScript(
                "[...document.querySelectorAll('.wr-preview-size input')].map(input => input.value)",
              ),
              actual: await frame.executeJavaScript('[innerWidth, innerHeight]'),
            }),
        );
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
}

/** Follow real router changes while retaining the same compiled application document. */
export async function assertPreviewRouteSmoke(
  window: BrowserWindow,
  frame: WebFrameMain,
): Promise<void> {
  const timeOrigin: unknown = await frame.executeJavaScript('performance.timeOrigin', true);
  for (const route of ['404', 'index']) {
    await frame.executeJavaScript(`Navigate(${JSON.stringify(route)}, { replace: true })`, true);
    const deadline = Date.now() + 10000;
    for (;;) {
      const synchronized: unknown = await window.webContents.executeJavaScript(
        `document.querySelector('input[aria-label="Preview URL"]')?.value === ${JSON.stringify('/' + route)}`,
        true,
      );
      if (synchronized === true) break;
      if (Date.now() >= deadline) throw new Error('Preview address did not follow route /' + route);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if ((await frame.executeJavaScript('performance.timeOrigin', true)) !== timeOrigin)
      throw new Error('Preview route synchronization reloaded the application.');
  }
}

async function waitForBrowserAction(
  condition: () => boolean,
  failure: () => string,
): Promise<void> {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    if (Date.now() >= deadline) throw new Error(failure());
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export async function assertDownloadedFile(
  contents: WebContents,
  fileName: string,
  fileContent: string,
  start: () => Promise<unknown>,
): Promise<void> {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'webrad-preview-download-'));
  const savePath = path.join(directory, fileName);
  const downloadSession = contents.session;
  let download: DownloadItem | undefined;
  let downloadState: string | undefined;
  const onDownload = (_event: Electron.Event, item: DownloadItem, source: WebContents): void => {
    if (source !== contents || item.getFilename() !== fileName) return;
    download = item;
    item.setSavePath(savePath);
    item.once('done', (_doneEvent, state) => {
      downloadState = state;
    });
  };
  downloadSession.on('will-download', onDownload);
  try {
    await start();
    await waitForBrowserAction(
      () => downloadState !== undefined,
      () => `Preview did not complete ${fileName} (started=${download !== undefined}).`,
    );
    if (downloadState !== 'completed' || (await fs.readFile(savePath, 'utf8')) !== fileContent) {
      throw new Error(
        `Preview download did not save the expected contents of ${fileName} (state=${downloadState}).`,
      );
    }
  } finally {
    downloadSession.off('will-download', onDownload);
    if (downloadState === undefined) download?.cancel();
    await fs.rm(directory, { recursive: true, force: true });
  }
}

async function assertPreviewDownloadSmoke(
  contents: WebContents,
  frame: WebFrameMain,
  downloadHref: string,
  fileName: string,
  fileContent: string,
): Promise<void> {
  try {
    await assertDownloadedFile(contents, fileName, fileContent, () =>
      frame.executeJavaScript(
        `(() => {
          const anchor = document.createElement('a');
          anchor.href = ${downloadHref};
          anchor.download = ${JSON.stringify(fileName)};
          anchor.dataset.previewSmokeDownload = '';
          document.body.append(anchor);
          anchor.click();
        })()`,
        true,
      ),
    );
  } finally {
    if (!frame.isDestroyed() && !frame.detached) {
      await frame.executeJavaScript(`(() => {
        const anchor = document.querySelector('[data-preview-smoke-download]');
        if (!anchor) return;
        if (anchor.href.startsWith('blob:')) URL.revokeObjectURL(anchor.href);
        anchor.remove();
      })()`);
    }
  }
}

/** Exercise downloads and external navigation from the isolated, compiled F9 page. */
export async function assertPreviewBrowserActionsSmoke(
  window: BrowserWindow,
  frame: WebFrameMain,
): Promise<void> {
  const contents = previewContents(window);
  const initialUrl = frame.url;
  const ideUrl = window.webContents.getURL();
  const blobContent = 'Blob downloaded from the compiled WebRAD Preview.\n';
  await assertPreviewDownloadSmoke(
    contents,
    frame,
    `URL.createObjectURL(new Blob([${JSON.stringify(blobContent)}], { type: 'text/plain' }))`,
    'webrad-preview-blob.txt',
    blobContent,
  );

  const attachmentName = 'webrad-preview-attachment.txt';
  const attachmentContent = 'HTTP attachment downloaded after a redirect.\n';
  const server = createServer((request, response) => {
    if (request.url === '/download') response.writeHead(302, { Location: '/attachment' }).end();
    else if (request.url === '/attachment') {
      response
        .writeHead(200, {
          'Content-Type': 'text/plain',
          'Content-Disposition': `attachment; filename="${attachmentName}"`,
        })
        .end(attachmentContent);
    } else response.writeHead(404).end();
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const address = server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('Preview download fixture has no loopback address.');
    }
    await assertPreviewDownloadSmoke(
      contents,
      frame,
      JSON.stringify(`http://127.0.0.1:${address.port}/download`),
      attachmentName,
      attachmentContent,
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error === undefined ? resolve() : reject(error)));
      server.closeAllConnections();
    });
  }
  if (frame.url !== initialUrl || window.webContents.getURL() !== ideUrl) {
    throw new Error('Preview download changed the active page.');
  }

  const originalOpen = shell.openExternal;
  const opened: string[] = [];
  shell.openExternal = async (url) => {
    opened.push(url);
  };
  try {
    const link = 'https://example.invalid/webrad-preview?source=anchor#external-link';
    const newWindow = 'https://example.invalid/webrad-preview?source=navigate#external-link';
    const actions = [
      {
        url: link,
        script: `(() => {
          const anchor = document.createElement('a');
          anchor.href = ${JSON.stringify(link)};
          anchor.textContent = 'Open external link';
          document.body.append(anchor);
          anchor.click();
          anchor.remove();
        })()`,
      },
      {
        url: newWindow,
        script: `Navigate(${JSON.stringify(newWindow)}, { newWindow: true })`,
      },
    ];
    for (const [index, { url, script }] of actions.entries()) {
      await frame.executeJavaScript(script, true);
      await waitForBrowserAction(
        () => opened.length > index,
        () => `Preview did not hand ${url} to the system browser.`,
      );
      if (
        opened.length !== index + 1 ||
        opened[index] !== url ||
        frame.url !== initialUrl ||
        window.webContents.getURL() !== ideUrl
      ) {
        throw new Error(
          `Preview navigation changed the active page or opened an unexpected destination: ${JSON.stringify(opened)}`,
        );
      }
    }
  } finally {
    shell.openExternal = originalOpen;
  }
}

/** Stop through the visible control, including when the native application owns focus. */
export async function stopPreviewSmoke(window: BrowserWindow): Promise<void> {
  const coordinates = await interactWithPreviewControl(window, 'button[aria-label="Stop preview"]');
  const deadline = Date.now() + 15000;
  for (;;) {
    if (
      (await window.webContents.executeJavaScript(
        `(() => {
          const host = document.querySelector('.wr-ide-modal-host');
          return host instanceof HTMLElement && getComputedStyle(host).visibility === 'visible' && !host.inert &&
            host.getBoundingClientRect().width > 0 &&
            document.querySelector('.wr-preview-workspace') === null &&
            document.querySelector('[data-preview-url]') === null;
        })()`,
        true,
      )) === true &&
      nativeMenuMatchesPreviewMode(window, false) &&
      !hasRunPreview(window)
    )
      return;
    if (Date.now() >= deadline) {
      const renderer = await window.webContents.executeJavaScript(
        `(() => {
          const host = document.querySelector('.wr-ide-modal-host');
          const stop = document.querySelector('button[aria-label="Stop preview"]');
          return {
            host: host instanceof HTMLElement ? {
              visibility: getComputedStyle(host).visibility, inert: host.inert,
              width: host.getBoundingClientRect().width
            } : null,
            preview: document.querySelector('.wr-preview-workspace') !== null,
            frame: document.querySelector('[data-preview-url]') !== null,
            focus: document.activeElement?.outerHTML?.slice(0, 500),
            stop: stop?.getBoundingClientRect().toJSON(),
            viewport: { width: innerWidth, height: innerHeight }
          };
        })()`,
        true,
      );
      throw new Error(
        `Stop preview did not restore the IDE: ${JSON.stringify({
          renderer,
          expectedPreviewMenuMode: false,
          previewMenuModeApplied: isPreviewMenuMode(window, false),
          menuVisible: window.isMenuBarVisible(),
          windowVisible: window.isVisible(),
          applicationMenu: Menu.getApplicationMenu() !== null,
          coordinates,
        })}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export async function assertModalPreviewSmoke(window: BrowserWindow): Promise<void> {
  if (!nativeMenuMatchesPreviewMode(window, true))
    throw new Error('The native IDE menu is visible during Preview.');
  const before: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('.wr-view-tabs [aria-selected="true"]')?.getAttribute('aria-label')`,
    true,
  );
  for (const command of ['view.design', 'edit.delete', 'file.newProject', 'run.run'])
    window.webContents.send('webrad:menu-command', command);
  const evidence: unknown = await window.webContents.executeJavaScript(
    `(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F12', bubbles: true, cancelable: true }));
      const host = document.querySelector('.wr-ide-modal-host');
      const frame = document.querySelector('.wr-preview-viewport[data-preview-url]');
      const stop = document.querySelector('button[aria-label="Stop preview"]');
      const address = document.querySelector('input[aria-label="Preview URL"]');
      const titlebar = document.querySelector('.wr-window-titlebar');
      if (!(host instanceof HTMLElement) || !(frame instanceof HTMLElement) || frame.querySelector('iframe') ||
          !(stop instanceof HTMLButtonElement) || !(address instanceof HTMLInputElement)) return false;
      const rect = frame.getBoundingClientRect();
      const dialog = frame.closest('dialog.wr-preview-workspace[open][data-mode="preview"]');
      const modal = dialog?.getBoundingClientRect();
      const toolbar = dialog?.querySelector('.wr-preview-toolbar')?.getBoundingClientRect();
      return dialog?.matches(':modal') && modal && toolbar &&
        getComputedStyle(host).visibility === 'visible' && host.inert && host.getAttribute('aria-hidden') === 'true' &&
        host.getBoundingClientRect().width > 0 &&
        modal.left > 0 && modal.top > 32 && modal.right < innerWidth && modal.bottom < innerHeight &&
        Math.abs(modal.left + modal.right - innerWidth) <= 1 &&
        Math.abs(modal.top + modal.bottom - innerHeight - 32) <= 1 &&
        Math.abs(rect.left - modal.left - 15) <= 1 && Math.abs(rect.width - dialog.clientWidth + 28) <= 1 &&
        Math.abs(rect.bottom - modal.bottom + 15) <= 1 && Math.abs(rect.top - toolbar.bottom) <= 1 &&
        toolbar.height === 42 &&
        titlebar instanceof HTMLElement && titlebar.getBoundingClientRect().height === 32 &&
        titlebar.querySelector('.wr-window-menu') === null &&
        stop.getBoundingClientRect().width > 0 &&
        address.readOnly && address.value === '/index' && address.title === '/index' &&
        address.getBoundingClientRect().width > 0 &&
        document.querySelectorAll('dialog:modal').length === 1 &&
        document.querySelector('.wr-view-tabs [aria-selected="true"]')?.getAttribute('aria-label') === ${JSON.stringify(before)};
    })()`,
    true,
  );
  if (evidence !== true)
    throw new Error('Preview did not open in a centered modal or allowed background IDE commands.');
}
