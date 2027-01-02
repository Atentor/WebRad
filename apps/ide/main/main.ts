import { runToastSmoke } from './toast-smoke';
import { runMessageDialogInspectorSmoke } from './message-dialog-smoke';
import { runCrudToolbarInspectorSmoke } from './crud-toolbar-smoke';
import { runCodexPanelSmoke } from './codex-panel-smoke';
import { createProjectFromTemplate, defaultComponentRegistry } from '@webrad/component-registry';
import { parseWebFloatingMenuConfiguration } from '@webrad/runtime/floating-menu-model';
import { parseWebMenuConfiguration } from '@webrad/runtime/menu-model';
import {
  addComponent,
  ChartsConfigurationSchema,
  findDefaultComponentStyle,
  YOUTUBE_STYLE_NAMES,
} from '@webrad/project-model';
import { createUpdateSmokeService, runUpdateSmoke } from './update-smoke';
import { createApplicationUpdates, scheduleUpdateChecks } from './application-updates';
import { registerUpdateIpc } from './update-ipc';
import { requireTrustedSender, hasUnsavedProjectChanges } from './project-ipc';
import { runProjectResourcesSmoke } from './project-resources-smoke';
import { runPackagesSmoke } from './packages-smoke';
import { runDebuggerSmoke } from './debugger-smoke';
import { runDeploySmoke } from './deploy-smoke';
import { runNativeBuildSmoke } from './native-build-smoke';
import { runPageTitleSmoke } from './page-title-smoke';
import {
  assertModalPreviewSmoke,
  assertPreviewBrowserActionsSmoke,
  assertPreviewViewportsSmoke,
  assertPreviewRouteSmoke,
  assertPreviewBuildErrorSmoke,
  stopPreviewSmoke,
} from './preview-workspace-smoke';
import { runPanelFloatingSmoke } from './panel-floating-smoke';
import { execFile } from 'node:child_process';
import { appendFileSync, mkdirSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { inspect, promisify } from 'node:util';
import {
  app,
  BrowserWindow,
  Menu,
  nativeImage,
  net,
  powerSaveBlocker,
  session,
  type WebFrameMain,
} from 'electron';
import squirrelStartup from 'electron-squirrel-startup';
import { compileProject, stopCompilerService } from './compiler-service';
import { WEBRAD_FONT_FAMILIES } from '@webrad/runtime/fonts';
import { resolveCompilerEnvironment } from './compiler-environment';
import { synchronizeInstallationIcon } from './installation-icon';
import { synchronizeWindowsProjectAssociation } from './windows-project-association';
import { applicationWindowIconPath } from './application-icon';
import { presentMainWindow } from './main-window-presentation';
import {
  activateMenuItem,
  applicationMenuEntries,
  installApplicationMenu,
  setPreviewMenuMode,
} from './menu';
import { registerReleaseNotesIpc } from './release-notes-ipc';
import { registerExtensionAuthoringIpc } from './extension-authoring-ipc';
import { loadShortcutPreferences } from './shortcut-preferences';
import { closePreviewServer, publishPreviewHtml, revokePreview } from './preview-server';
import { closeRunPreview, previewContents } from './preview-run';
import { closeRendererServer, publishRenderer } from './renderer-server';
import { installReportPreviewWindows } from './report-preview-windows';
import { createProjectFiles, loadProjectFiles, saveProjectFiles } from './project-files';
import { LastProjectStore } from './last-project';
import { installDirtyGuard, registerIpcHandlers } from './project-ipc';
import { forgetDebuggerOwner } from './debugger-ipc';
import { ProjectOpenRequests, projectPathFromArguments } from './project-open-requests';
import {
  runRestGoBrowserSmoke,
  runRestGoPageEventsSmoke,
  runRestGoSettingsSmoke,
} from './restgo-smoke';
import { runChartsConfigurationSmoke, runDataGridConfigurationSmoke } from './data-grid-smoke';
import { runPageTabsConfigurationSmoke } from './page-tabs-smoke';
import { runRepeatingGroupCalculationSmoke } from './repeating-group-smoke';
import { runTimerSmoke } from './timer-smoke';
import { runIconSmoke, runLineSmoke } from './icon-smoke';
import { runHtmlSmoke } from './html-smoke';
import { runDateSmoke } from './date-smoke';
import { runEditMaskSmoke } from './edit-mask-smoke';
import { runLoginSmoke } from './login-smoke';
import { runMenuSmoke } from './menu-smoke';
import { profileMenuSmoke } from './smoke-cpu-profile';
import { checkExplorerIconSize, runIdeIconsSmoke } from './ide-icons-smoke';
import { runWorkbenchResizeSmoke } from './workbench-resize-smoke';
import { confirmInspectorDrafts, setInspectorLayoutOption } from './smoke-inspector-drafts';
import { applyFlatCrmInStylesSmoke, runStylesWorkspaceSmoke } from './styles-smoke';
import { runPopupLayoutSmoke } from './popup-smoke';
import { runBugReportSmoke } from './bug-report-smoke';
import { runApiClientBrowserSmoke, runApiClientDesignerSmoke } from './api-client-smoke';
import { runMonacoCaretSmoke } from './monaco-caret-smoke';
import {
  runEmptyEventCleanupSmoke,
  runTypedKeyboardInteractionSmoke,
} from './monaco-workspace-smoke';
import {
  assertAuroraStyleLibrary,
  assertDefaultButtonHover,
  assertDesignerDefaultButtonHover,
  assertPreviewButtonStyle,
  captureDesignerButtonStyle,
} from './component-style-smoke';
import type { WebRadBridge } from '../shared/contracts';
import { trackSmokeRendererHealth } from './smoke-renderer-health';
import { projectExplorerRowExpression } from './project-explorer-smoke';

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined;
declare const MAIN_WINDOW_VITE_NAME: string;

let mainWindow: BrowserWindow | null = null;
let pendingMainWindow: Promise<BrowserWindow> | null = null;
let mainWindowLifecycleStarted = false;
const smokeMode = process.argv.includes('--webrad-smoke');
const smokeStartupProject = smokeMode && process.argv.includes('--webrad-smoke-startup-project');
const desktopProjectSmokeName = 'DesktopProject';
if (process.platform === 'win32') {
  // Chromium's SO_RANDOMIZE_PORT can fail local IDE/Preview connections with
  // WSAENOBUFS even when ports remain available: https://crbug.com/572515601.
  // Use the Windows default allocator until the upstream socket issue is fixed.
  const disabledFeatures = app.commandLine.getSwitchValue('disable-features');
  app.commandLine.appendSwitch(
    'disable-features',
    [disabledFeatures, 'TcpPortRandomizationWin'].filter(Boolean).join(','),
  );
}
if (smokeMode) {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
}
const smokeAutoExit = process.argv.includes('--webrad-smoke-auto-exit');
let smokeActivity: number | undefined;
const smokeProjectArgument = process.argv.find((value) =>
  value.startsWith('--webrad-smoke-project='),
);
const smokeProjectPath = smokeProjectArgument?.slice('--webrad-smoke-project='.length);
const smokeScreenshotArgument = process.argv.find((value) =>
  value.startsWith('--webrad-smoke-screenshot='),
);
const smokeScreenshotPath = smokeMode
  ? smokeScreenshotArgument?.slice('--webrad-smoke-screenshot='.length)
  : undefined;

function verifyApplicationIconResource(): void {
  if (!smokeMode) return;
  const icon = nativeImage.createFromPath(applicationWindowIconPath());
  if (icon.isEmpty()) throw new Error('Packaged application icon could not be loaded.');
  const size = icon.getSize();
  smokeLog(`application icon resource passed: ${String(size.width)}x${String(size.height)}`);
}

function smokeLog(message: string, error?: unknown): void {
  if (!smokeMode) return;
  const detail =
    error === undefined
      ? ''
      : `\n${error instanceof Error ? (error.stack ?? error.message) : inspect(error, { depth: 4 })}`;
  try {
    appendFileSync(
      process.argv
        .find((value) => value.startsWith('--webrad-smoke-log='))
        ?.slice('--webrad-smoke-log='.length) ??
        path.join(path.dirname(process.execPath), 'webrad-smoke.log'),
      `${new Date().toISOString()} ${message}${detail}\n`,
      'utf8',
    );
  } catch {
    // Smoke logging must never affect normal startup.
  }
}

function stopSmokeActivity(): void {
  if (smokeActivity === undefined) return;
  powerSaveBlocker.stop(smokeActivity);
  smokeActivity = undefined;
  smokeLog('[IDE] Hidden macOS smoke activity released');
}

function installPermissionPolicy(): void {
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setPermissionRequestHandler((_source, _permission, callback) =>
    callback(false),
  );
  session.defaultSession.setDevicePermissionHandler(() => false);
}

async function runCompilerSmoke(): Promise<string | undefined> {
  if (!smokeMode || smokeProjectPath === undefined) return undefined;
  const session = await loadProjectFiles(smokeProjectPath);
  const outputDirectory = path.join(
    app.getPath('temp'),
    `webrad-compiler-smoke-${String(process.pid)}`,
  );
  try {
    const result = await compileProject(session.project, {
      outputDirectory,
      packageRoot: session.project.packages === undefined ? undefined : session.rootPath,
      userSources: session.userSources,
    });
    if (!result.success || result.previewHtml === undefined) {
      throw new Error(`Compiler smoke failed: ${JSON.stringify(result.diagnostics)}`);
    }
    smokeLog(`compiler passed: ${Object.keys(result.files).sort().join(', ')}`);
    return result.previewHtml;
  } finally {
    await fs.rm(outputDirectory, { recursive: true, force: true });
  }
}

async function runPreviewServerSmoke(previewHtml: string | undefined): Promise<void> {
  if (previewHtml === undefined) return;
  const smokeOwnerId = -1;
  const previewUrl = await publishPreviewHtml(smokeOwnerId, previewHtml);
  let previewWindow: BrowserWindow | null = null;
  try {
    const previewResponse = await net.fetch(previewUrl);
    const responseHtml = await previewResponse.text();
    const contentSecurityPolicy = previewResponse.headers.get('content-security-policy') ?? '';
    if (
      !previewResponse.ok ||
      responseHtml !==
        previewHtml.replace(
          '<head>',
          '<head><base href="' + new URL('./', previewUrl).pathname + '">',
        ) ||
      !contentSecurityPolicy.includes("script-src 'unsafe-inline'")
    ) {
      throw new Error(
        `Preview HTTP server smoke failed: status=${String(previewResponse.status)} csp=${JSON.stringify(contentSecurityPolicy)}`,
      );
    }
    smokeLog('preview HTTP server passed');

    previewWindow = new BrowserWindow({
      icon: applicationWindowIconPath(),
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });
    previewWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    await previewWindow.loadURL(previewUrl);
    const renderedPages = (await previewWindow.webContents.executeJavaScript(
      "document.querySelectorAll('[data-webrad-page-id]').length",
      true,
    )) as unknown;
    if (renderedPages !== 1) {
      throw new Error(`Preview renderer smoke failed: rendered pages=${String(renderedPages)}`);
    }
    smokeLog('preview renderer passed');
  } finally {
    if (previewWindow && !previewWindow.isDestroyed()) previewWindow.destroy();
    revokePreview(smokeOwnerId);
  }
}

function wait(delayMilliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, delayMilliseconds));
}

async function waitForRendererString(
  window: BrowserWindow,
  expression: string,
  description: string,
  timeoutMilliseconds = 20_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMilliseconds;
  while (Date.now() < deadline) {
    const value = (await window.webContents.executeJavaScript(expression, true)) as unknown;
    if (typeof value === 'string' && value.length > 0) return value;
    await wait(50);
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

async function waitForRendererResult(
  window: BrowserWindow,
  expression: string,
  description: string,
  isReady: (value: unknown) => boolean,
  timeoutMilliseconds = 20_000,
): Promise<unknown> {
  const deadline = Date.now() + timeoutMilliseconds;
  let lastResult: unknown;
  while (Date.now() < deadline) {
    lastResult = (await window.webContents.executeJavaScript(expression, true)) as unknown;
    if (isReady(lastResult)) return lastResult;
    await wait(50);
  }
  throw new Error(
    `Timed out waiting for ${description}. Last result: ${JSON.stringify(lastResult)}`,
  );
}

async function waitForSmokeWorkbench(
  contents: Electron.WebContents,
  assertRendererHealthy: () => void,
): Promise<void> {
  // Keep startup under the runner's deadline until React mounts the workbench,
  // including when the development renderer navigates again during startup.
  while (!contents.isDestroyed()) {
    assertRendererHealthy();
    if (!contents.isLoadingMainFrame()) {
      const frame = contents.mainFrame;
      const isCurrentFrame = () =>
        !contents.isDestroyed() &&
        !contents.isLoadingMainFrame() &&
        !frame.isDestroyed() &&
        contents.mainFrame === frame;
      try {
        const ready = await frame.executeJavaScript(
          "document.querySelector('.wr-ide-shell') !== null",
        );
        if (ready === true && isCurrentFrame()) return;
      } catch (error) {
        if (isCurrentFrame()) throw error;
      }
    }
    await wait(50);
  }
  throw new Error('The smoke renderer closed before its workbench mounted.');
}

function sendRendererKey(
  window: BrowserWindow,
  keyCode: string,
  modifiers: NonNullable<Electron.KeyboardInputEvent['modifiers']> = [],
): void {
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
}

async function exerciseFontPreferences(window: BrowserWindow): Promise<void> {
  const item = Menu.getApplicationMenu()
    ?.items.find((entry) => entry.label === 'Preferences')
    ?.submenu?.items.find((entry) => entry.label === 'Fonts');
  if (!item?.enabled || !item.visible) throw new Error('Missing Preferences > Fonts.');
  const ready = (expression: string, description: string) =>
    waitForRendererResult(window, expression, description, (value) => value === true);
  const open = async (): Promise<void> => {
    item.click(item, window, {});
    await ready(
      `document.querySelectorAll('.wr-fonts-dialog[open] [data-font-section]').length === 2`,
      'General and Script Editor font controls',
    );
  };
  const click = async (selector: string): Promise<void> => {
    await window.webContents.executeJavaScript(
      `document.querySelector(${JSON.stringify('.wr-fonts-dialog ' + selector)}).click()`,
      true,
    );
  };
  const applied = async (general: number, editor: number): Promise<void> => {
    await ready(
      `(() => {
        const bar = document.querySelector('.wr-code-breadcrumb');
        const line = document.querySelector('.wr-monaco-host .view-lines .view-line');
        return !document.querySelector('.wr-fonts-dialog') && !!bar && !!line &&
          getComputedStyle(bar).fontSize === '${general}px' &&
          getComputedStyle(line).fontSize === '${editor}px' &&
          getComputedStyle(bar).fontFamily.includes('${general === 14 ? 'Inter Variable' : 'Roboto Variable'}');
      })()`,
      'saved workbench and Monaco fonts',
    );
  };
  await applied(12, 13);
  await ready(
    `[...document.fonts].some(face =>
    face.family.includes('Roboto Variable') && face.style === 'normal' && face.status === 'loaded'
  )`,
    'bundled default UI face loaded independently of project Roboto',
  );
  await open();
  await window.webContents.executeJavaScript(
    `(() => {
    const change = (label, value) => {
      const field = document.querySelector('.wr-fonts-dialog select[aria-label="' + label + '"]');
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    change('General font family', 'Inter');
    change('General font size', '14');
    change('Script Editor font size', '16');
  })()`,
    true,
  );
  await ready(
    `getComputedStyle(document.querySelector('.wr-fonts-dialog pre')).fontSize === '16px' &&
      getComputedStyle(document.querySelector('.wr-code-breadcrumb')).fontSize === '12px'`,
    'isolated font preview before Save',
  );
  await click('.primary');
  await applied(14, 16);
  if (process.platform !== 'darwin') {
    await window.webContents.executeJavaScript(
      `[...document.querySelectorAll('.wr-window-menu button')].find(button => button.textContent === 'View').click()`,
      true,
    );
    await ready(
      `(() => {
      const shortcut = document.querySelector('.wr-window-dropdown:popover-open button span');
      return !!shortcut && [shortcut, shortcut.parentElement].every(node => {
        const style = getComputedStyle(node);
        return style.fontFamily.includes('Inter Variable') && style.fontSize === '14px';
      });
    })()`,
      'general font on View commands and shortcuts',
    );
    sendRendererKey(window, 'Escape');
    await ready("!document.querySelector('.wr-window-dropdown')", 'closed View menu');
  }
  await ready(
    `globalThis.webrad.commands.loadFonts().then(({ general, editor }) =>
      general.family === 'Inter' && general.size === 14 && editor.size === 16)`,
    'saved profile font preferences',
  );
  await open();
  await click('.wr-modal-actions button:first-child');
  await ready(
    `document.querySelector('.wr-fonts-dialog [aria-label="Script Editor font size"]').value === ''`,
    'default font draft',
  );
  await click('.primary');
  await applied(12, 13);
  smokeLog(
    'renderer font preferences passed: bundled Roboto Variable, preview, separate IDE and Monaco sizes, title bar menu fonts where supported, profile and reset',
  );
}

async function exerciseProjectSearch(window: BrowserWindow): Promise<void> {
  const items = Menu.getApplicationMenu()
    ?.items.find((entry) => entry.label === 'Search')
    ?.submenu?.items.filter((entry) => entry.visible);
  const item = items?.[0];
  if (items?.length !== 1 || !item?.enabled || item.label !== 'Find in Project…')
    throw new Error('Expected a single Search > Find in Project command.');
  const ready = (expression: string, description: string) =>
    waitForRendererResult(window, expression, description, (value) => value === true);
  const focused = `document.activeElement?.matches('.wr-project-search-dialog[open] input[aria-label="Search project"]')`;
  item.click(item, window, {});
  await ready(focused, 'focused project search');
  const centered = `(() => {
    const rect = document.querySelector('.wr-project-search-dialog[open]')?.getBoundingClientRect();
    return !!rect && Math.abs(rect.left + rect.right - innerWidth) <= 2 &&
      Math.abs(rect.top + rect.bottom - innerHeight) <= 2;
  })()`;
  await ready(centered, 'centered project search');
  await clickRendererControl(
    window,
    '.wr-project-search-dialog [data-option="regex"]',
    'regex mode',
  );
  await window.webContents.insertText('^(BTNMost.ar|WebButton|OnClick|visible)$');
  await ready(
    `document.querySelector('.wr-find-results [aria-selected="true"][data-field="Components"] mark')?.textContent === 'BTNMostrar' &&
      document.querySelectorAll('.wr-find-results mark').length === 1`,
    'highlighted component in project search',
  );
  await ready(centered, 'centered project search results');
  sendRendererKey(window, 'Enter');
  await ready(
    `document.querySelector('.wr-element-row[aria-label="BTNMostrar"][aria-selected="true"]') !== null &&
      document.querySelector('.wr-design-hit.selected[title^="BTNMostrar:"]') !== null &&
      document.querySelector('.wr-inspector-selection strong')?.textContent === 'BTNMostrar'`,
    'project search navigation to the component in Builder and Inspector',
  );
  sendRendererKey(window, 'F', [process.platform === 'darwin' ? 'meta' : 'control', 'shift']);
  await ready(
    `${focused} && document.activeElement.value === '^(BTNMost.ar|WebButton|OnClick|visible)$'`,
    'reopened project search',
  );
  await window.webContents.insertText('BTNMostrarClick');
  await ready(
    `document.querySelector('.wr-find-results [data-field="Code"] mark')?.textContent === 'BTNMostrarClick' &&
      document.querySelector('.wr-find-results [data-field="Events"] mark')?.textContent === 'BTNMostrarClick'`,
    'event binding and matching TypeScript handler',
  );
  await clickRendererControl(window, '.wr-find-results [data-field="Code"]', 'TypeScript result');
  await ready(
    `document.querySelector('.wr-code-workspace .monaco-editor.focused')?.dataset.selectionLength === '15'`,
    'selected TypeScript match in Monaco',
  );
  smokeLog(
    'renderer project search passed: regex, Designer selection, event and Monaco range, single menu and user content, centered dialog',
  );
}

async function runMonacoLanguageSmoke(window: BrowserWindow): Promise<void> {
  const fontEvidence = await waitForRendererResult(
    window,
    `(async () => {
      const [normalFaces, italicFaces] = await Promise.all([
        document.fonts.load("300 13px 'JetBrains Mono'", 'WebRAD'),
        document.fonts.load("italic 300 13px 'JetBrains Mono'", 'comment'),
      ]);
      const editorText = document.querySelector('.monaco-editor .view-lines .view-line');
      const fontFamily =
        editorText instanceof HTMLElement ? getComputedStyle(editorText).fontFamily : '';
      return {
        normal: normalFaces.filter(
          (face) =>
            face.status === 'loaded' &&
            face.family === 'JetBrains Mono' &&
            face.weight === '300' &&
            face.style === 'normal',
        ).length,
        italic: italicFaces.filter(
          (face) =>
            face.status === 'loaded' &&
            face.family === 'JetBrains Mono' &&
            face.weight === '300' &&
            face.style === 'italic',
        ).length,
        fontFamily,
      };
    })()`,
    'the packaged JetBrains Mono webfont in Monaco',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Number(Reflect.get(value, 'normal')) > 0 &&
      Number(Reflect.get(value, 'italic')) > 0 &&
      String(Reflect.get(value, 'fontFamily')).includes('JetBrains Mono'),
  );
  smokeLog(`renderer Monaco font passed: ${JSON.stringify(fontEvidence)}`);

  const isHighlightedTypeScript = (value: unknown): boolean => {
    if (typeof value !== 'object' || value === null) return false;
    const keywords = Reflect.get(value, 'keywords');
    return (
      Number(Reflect.get(value, 'lines')) >= 1 &&
      Number(Reflect.get(value, 'tokens')) >= 4 &&
      Number(Reflect.get(value, 'tokenClasses')) >= 3 &&
      Number(Reflect.get(value, 'colors')) >= 3 &&
      Reflect.get(value, 'languageId') === 'typescript' &&
      Array.isArray(keywords) &&
      keywords.includes('import') &&
      Reflect.get(value, 'pageClass') === true &&
      Reflect.get(value, 'inlayHintsHidden') === true
    );
  };
  const highlightingEvidence = await waitForRendererResult(
    window,
    `(() => {
      const editor = document.querySelector('.wr-code-workspace .wr-monaco-host .monaco-editor');
      if (!(editor instanceof HTMLElement)) return null;
      const modelHost = editor.closest('[data-mode-id]');
      const lines = [...editor.querySelectorAll('.view-lines .view-line')];
      const tokens = [...editor.querySelectorAll('.view-lines span[class*="mtk"]')]
        .filter((node) => node instanceof HTMLElement)
        .map((node) => ({
          text: node.textContent ?? '',
          tokenClass: [...node.classList].find((name) => /^mtk\\d+$/.test(name)) ?? '',
          color: getComputedStyle(node).color,
        }));
      const tokenClasses = [...new Set(tokens.map((token) => token.tokenClass).filter(Boolean))];
      const colors = [...new Set(tokens.map((token) => token.color).filter(Boolean))];
      const source = lines.map((line) => line.textContent ?? '').join('\\n');
      const expectedKeywords = ['import', 'export', 'class', 'extends', 'async'];
      const highlightedKeywords = expectedKeywords.filter((keyword) =>
        tokens.some((token) => token.text.trim() === keyword && token.tokenClass.length > 0),
      );
      return {
        languageId: modelHost?.getAttribute('data-mode-id') ?? null,
        resource: editor.getAttribute('data-uri'),
        visibility: {
          document: document.visibilityState,
          focused: document.hasFocus(),
          editorWidth: editor.clientWidth,
          editorHeight: editor.clientHeight,
          display: getComputedStyle(editor).display,
          visibility: getComputedStyle(editor).visibility,
        },
        lines: lines.length,
        tokens: tokens.length,
        tokenClasses: tokenClasses.length,
        colors: colors.length,
        keywords: highlightedKeywords,
        pageClass: source.includes('indexGenerated'),
        eventHandler: source.includes('BTNMostrarClick'),
        inlayHintsHidden: !source.includes('message:'),
        samples: tokens.slice(0, 12),
      };
    })()`,
    'TypeScript tokenization and syntax highlighting in Monaco',
    isHighlightedTypeScript,
  );
  const highlighting = JSON.stringify(highlightingEvidence);
  smokeLog(`renderer Monaco TypeScript highlight passed: ${highlighting}`);
  await exerciseFontPreferences(window);

  const debuggerSession = window.webContents.debugger;
  debuggerSession.attach('1.3');
  try {
    // The hidden smoke window needs page focus for native input and bracket painting.
    await debuggerSession.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    await exerciseProjectSearch(window);
    await runFocusedMonacoLanguageSmoke(window);
  } finally {
    if (debuggerSession.isAttached()) {
      try {
        await debuggerSession.sendCommand('Emulation.setFocusEmulationEnabled', {
          enabled: false,
        });
      } finally {
        debuggerSession.detach();
      }
    }
  }
  if (smokeProjectPath !== undefined) {
    await runEmptyEventCleanupSmoke(window, smokeProjectPath, smokeLog);
    await runTypedKeyboardInteractionSmoke(window, smokeLog);
  }
}

async function runFocusedMonacoLanguageSmoke(window: BrowserWindow): Promise<void> {
  const deadline = Date.now() + 10_000;
  window.webContents.focus();
  const editorExpression = `document.querySelector('.wr-code-workspace .wr-monaco-host .monaco-editor')`;
  const inputExpression = `editor?.querySelector('.native-edit-context, textarea.inputarea')`;
  const focused = (await window.webContents.executeJavaScript(
    `(() => {
      const editor = ${editorExpression};
      const input = ${inputExpression};
      if (!(input instanceof HTMLElement)) return false;
      input.focus();
      return true;
    })()`,
    true,
  )) as unknown;
  if (focused !== true) {
    throw new Error('Renderer Monaco autocomplete smoke could not find the input.');
  }
  await waitForRendererResult(
    window,
    `(() => {
      const editor = ${editorExpression};
      const input = ${inputExpression};
      return {
        documentFocused: document.hasFocus(),
        inputFocused: input instanceof HTMLElement && document.activeElement === input,
        editorFocused: editor?.classList.contains('focused') === true,
      };
    })()`,
    'the focused native Monaco input before Ctrl+Space',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Reflect.get(value, 'documentFocused') === true &&
      Reflect.get(value, 'inputFocused') === true &&
      Reflect.get(value, 'editorFocused') === true,
    deadline - Date.now(),
  );

  const commandModifier: NonNullable<Electron.KeyboardInputEvent['modifiers']>[number] =
    process.platform === 'darwin' ? 'meta' : 'control';
  // Place the cursor before the HelloWebRad handler's closing brace without editing it.
  sendRendererKey(window, process.platform === 'darwin' ? 'Down' : 'End', [commandModifier]);
  sendRendererKey(window, 'Up');
  sendRendererKey(window, 'Up');
  sendRendererKey(window, 'Home');
  const cursorExpression = `(() => {
    const editor = ${editorExpression};
    return {
      position: editor?.getAttribute('data-cursor-position'),
      focused: document.hasFocus() && editor?.classList.contains('focused') === true,
      activeInput: document.activeElement?.className,
    };
  })()`;
  await waitForRendererResult(
    window,
    cursorExpression,
    'the focused caret before the HelloWebRad handler closing brace',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Reflect.get(value, 'focused') === true &&
      /^Line 5, column [1-3]$/.test(String(Reflect.get(value, 'position'))),
    deadline - Date.now(),
  );
  sendRendererKey(window, 'Space', ['control']);

  const componentNames = ['LBLNome', 'EDTNome', 'BTNMostrar'];
  const suggestions = await waitForRendererResult(
    window,
    `(() => {
      const widget = document.querySelector('.wr-code-workspace .monaco-editor .suggest-widget');
      const visible = widget instanceof HTMLElement && widget.classList.contains('visible') &&
        getComputedStyle(widget).display !== 'none';
      const rows = visible ? [...widget.querySelectorAll('.monaco-list-row')]
        .filter((row) => row instanceof HTMLElement && row.offsetParent !== null) : [];
      const labels = rows
        .map((row) =>
          row.querySelector('.label-name, .monaco-highlighted-label')?.textContent?.trim() ?? '',
        )
        .filter(Boolean);
      return { cursor: ${cursorExpression}, visible, rows: rows.length, labels };
    })()`,
    'the visible Monaco autocomplete widget after Ctrl+Space',
    (value) => {
      if (typeof value !== 'object' || value === null || Reflect.get(value, 'visible') !== true)
        return false;
      const labels: unknown = Reflect.get(value, 'labels');
      return Array.isArray(labels) && componentNames.every((name) => labels.includes(name));
    },
    deadline - Date.now(),
  );
  smokeLog(`renderer Monaco autocomplete passed: ${JSON.stringify(suggestions)}`);
  await runIdeIconsSmoke(window, smokeLog);
  sendRendererKey(window, 'Escape');

  // Exercise the native TypeScript member provider on a bare component name.
  if (
    (await window.webContents.executeJavaScript(
      "document.querySelector('.wr-bottom-slot') !== null",
      true,
    )) === true
  )
    await clickRendererControl(
      window,
      'button[aria-label="Toggle output"]',
      'hide Problems while editing',
    );
  await window.webContents.insertText('EDTNome.va');
  await waitForRendererResult(
    window,
    "[...document.querySelectorAll('.monaco-editor .view-line')].some((line) => line.textContent?.includes('EDTNome.va'))",
    'the typed bare component member in Monaco',
    (value) => value === true,
  );
  await waitForRendererResult(
    window,
    "Number.parseInt(document.querySelector('[data-project-issue-count]')?.getAttribute('data-project-issue-count') ?? '0', 10) > 0 && document.querySelector('.wr-bottom-slot') === null",
    'live diagnostics without reopening Problems',
    (value) => value === true,
  );
  smokeLog('renderer Monaco nonintrusive Problems passed');
  sendRendererKey(window, 'Space', ['control']);
  const componentMembers = await waitForRendererString(
    window,
    `(() => {
      const widget = document.querySelector('.monaco-editor .suggest-widget.visible');
      if (!(widget instanceof HTMLElement)) return '';
      const labels = [...widget.querySelectorAll('.monaco-list-row')]
        .map((row) => row.querySelector('.label-name, .monaco-highlighted-label')?.textContent?.trim() ?? '');
      return labels.includes('value') ? JSON.stringify(labels.slice(0, 8)) : '';
    })()`,
    'native property completions for EDTNome without this',
    10_000,
  ).catch(async (error: unknown) => {
    const evidence = await window.webContents.executeJavaScript(`({
      source: [...document.querySelectorAll('.monaco-editor .view-line')].map((line) => line.textContent),
      widget: document.querySelector('.monaco-editor .suggest-widget')?.textContent,
      focused: document.activeElement?.className
    })()`);
    smokeLog(`renderer Monaco component member failure: ${JSON.stringify(evidence)}`);
    throw error;
  });
  smokeLog(`renderer Monaco component members passed: ${componentMembers}`);
  const memberPosition = await window.webContents.executeJavaScript(
    "document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position')",
    true,
  );
  sendRendererKey(window, 'Enter');
  await waitForRendererResult(
    window,
    `(() => {
      const position = document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position');
      return position?.split(',')[0] === ${JSON.stringify(String(memberPosition).split(',')[0])} &&
        [...document.querySelectorAll('.monaco-editor .view-line')].some(line => line.textContent?.includes('EDTNome.value')) &&
        document.querySelector('.monaco-editor .suggest-widget.visible') === null;
    })()`,
    'Enter accepting the member without inserting a line',
    (value) => value === true,
  );
  // Reopen on an already complete member: native smart mode used to insert a newline here.
  sendRendererKey(window, 'Space', ['control']);
  await waitForRendererString(
    window,
    `(() => {
      const widget = document.querySelector('.monaco-editor .suggest-widget.visible');
      return widget?.querySelector('.monaco-list-row.focused .label-name')?.textContent === 'value' ? 'value' : '';
    })()`,
    'the selected already complete member',
    10_000,
  );
  const completePosition = await window.webContents.executeJavaScript(
    "document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position')",
    true,
  );
  sendRendererKey(window, 'Enter');
  await waitForRendererResult(
    window,
    `document.querySelector('.monaco-editor')?.getAttribute('data-cursor-position') === ${JSON.stringify(completePosition)} && document.querySelector('.monaco-editor .suggest-widget.visible') === null`,
    'Enter closing unchanged completion without inserting a line',
    (value) => value === true,
  );
  smokeLog(
    'renderer Monaco context Enter passed: accepted member and unchanged completion without newline',
  );
  for (let index = 0; index < 'EDTNome.value'.length; index += 1) {
    sendRendererKey(window, 'Left', ['shift']);
  }
  sendRendererKey(window, 'Backspace');
  await runMonacoCaretSmoke(window, {
    log: smokeLog,
    sendKey: (keyCode, modifiers) => sendRendererKey(window, keyCode, modifiers),
    screenshotPath: smokeScreenshotPath,
  });
}

function findFrame(frame: WebFrameMain, url: string): WebFrameMain | undefined {
  if (frame.url === url) return frame;
  for (const child of frame.frames) {
    const match = findFrame(child, url);
    if (match !== undefined) return match;
  }
  return undefined;
}

async function waitForPreviewFrame(window: BrowserWindow, url: string): Promise<WebFrameMain> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const frame = findFrame(previewContents(window).mainFrame, url);
    if (frame !== undefined) return frame;
    await wait(50);
  }
  throw new Error(`Timed out waiting for Preview frame ${url}.`);
}

async function waitForPreviewFrameResult(
  frame: WebFrameMain,
  expression: string,
  description: string,
  timeoutMilliseconds = 20_000,
): Promise<unknown> {
  const deadline = Date.now() + timeoutMilliseconds;
  let lastResult: unknown;
  while (Date.now() < deadline) {
    try {
      lastResult = await frame.executeJavaScript(expression, true);
      if (lastResult === true) return lastResult;
    } catch {
      // The frame can briefly be unavailable while the isolated Preview navigates.
    }
    await wait(50);
  }
  throw new Error(
    `Timed out waiting for ${description}. Last result: ${JSON.stringify(lastResult)}`,
  );
}

async function clickRendererControl(
  window: BrowserWindow,
  selector: string,
  description: string,
): Promise<void> {
  await waitForRendererResult(
    window,
    `(() => {
      const control = document.querySelector(${JSON.stringify(selector)});
      if (!(control instanceof HTMLElement)) return false;
      if (control instanceof HTMLButtonElement && control.disabled) return false;
      control.click();
      return true;
    })()`,
    description,
    (value) => value === true,
  );
}

async function runDesignerThemeSmoke(window: BrowserWindow): Promise<void> {
  for (const [theme, sidebarColor, canvasColor] of [
    ['light', 'rgb(249, 250, 252)', 'rgb(238, 241, 245)'],
    ['dark', 'rgb(37, 37, 38)', 'rgb(30, 30, 30)'],
  ] as const) {
    window.webContents.send('webrad:menu-command', 'view.toggleTheme');
    const evidence = await waitForRendererResult(
      window,
      "(() => { const color = (selector) => { const node = document.querySelector(selector); return node instanceof HTMLElement ? getComputedStyle(node).backgroundColor : ''; }; return { theme: document.documentElement.dataset.theme, activity: color('.wr-activity-bar'), sidebar: color('.wr-left-rail'), canvas: color('.wr-designer-workspace') }; })()",
      'the ' + theme + ' workspace theme and computed colors',
      (value) =>
        typeof value === 'object' &&
        value !== null &&
        Reflect.get(value, 'theme') === theme &&
        Reflect.get(value, 'sidebar') === sidebarColor &&
        Reflect.get(value, 'activity') === sidebarColor &&
        Reflect.get(value, 'canvas') === canvasColor,
    );
    smokeLog('renderer ' + theme + ' theme passed: ' + JSON.stringify(evidence));
  }
}

async function runDesignerOverflowSmoke(window: BrowserWindow): Promise<void> {
  const labelId = 'hello-webrad-component-label-name-v1';
  const hit = `document.querySelector('.wr-design-hit[data-component-id="${labelId}"]')`;
  const field = (label: string): string =>
    `[...document.querySelectorAll('.wr-object-inspector label')].find(item => item.textContent.trim() === '${label}')?.control`;
  const position = `({ left: ${field('Left')}?.value, top: ${field('Top')}?.value })`;
  const setPosition = async (left: string, top: string): Promise<void> => {
    for (const [label, value] of [
      ['Left', left],
      ['Top', top],
    ] as const) {
      await window.webContents.executeJavaScript(`(() => {
        const input = ${field(label)};
        if (!(input instanceof HTMLInputElement)) throw new Error('Missing position field ${label}');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await confirmInspectorDrafts(window);
    }
  };
  const original = (await waitForRendererResult(
    window,
    `(() => {
      const surface = document.querySelector('.wr-page-surface');
      const bounds = surface?.getBoundingClientRect();
      const scroll = surface?.closest('.wr-designer-scroll');
      return { ...${position}, width: bounds?.width, height: bounds?.height,
        hostWidth: scroll?.clientWidth, scrollLeft: scroll?.scrollLeft, scrollTop: scroll?.scrollTop };
    })()`,
    'the Label position fields and original canvas dimensions',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      typeof Reflect.get(value, 'left') === 'string' &&
      typeof Reflect.get(value, 'top') === 'string' &&
      Number(Reflect.get(value, 'width')) > 0 &&
      Number(Reflect.get(value, 'height')) > 0,
  )) as {
    left: string;
    top: string;
    width: number;
    height: number;
    hostWidth: number;
    scrollLeft: number;
    scrollTop: number;
  };
  // A fixed-width root keeps its own width, so the page can be narrower than the scroll host.
  // The Label must sit past both the page and the visible host to need horizontal scrolling.
  const outsideLeft = String(
    Math.ceil(Math.max(original.width, Number(original.hostWidth) || 0)) + 32,
  );
  const outsideTop = String(Math.ceil(original.height) + 32);
  await setPosition(outsideLeft, outsideTop);
  await clickRendererControl(window, '.wr-designer-view-width', 'Responsive from the canvas width');
  await clickRendererControl(
    window,
    `.wr-responsive-overflow [data-overflow-id="${labelId}"] button`,
    'the overflowing Label responsive width',
  );
  await waitForRendererResult(
    window,
    `document.activeElement?.matches('.wr-object-inspector [data-property="itemWidth"] select') &&
      document.querySelector('.wr-responsive-overflow [data-overflow-id="${labelId}"]')?.textContent.includes('px right')`,
    'the measured overflow and the Inspector width field for the Label',
    (value) => value === true,
  );
  await clickRendererControl(window, '.wr-builder-tabs [aria-label="Builder"]', 'the Builder tree');
  await clickRendererControl(
    window,
    '[role="treeitem"][data-component-id="hello-webrad-component-form-main-v1"]',
    'the page root before selecting the overflowing Label',
  );
  const geometry = (await waitForRendererResult(
    window,
    `(() => {
      const hit = ${hit};
      const surface = hit?.closest('.wr-page-surface');
      const scroll = hit?.closest('.wr-designer-scroll');
      if (!(hit instanceof HTMLElement) || !surface || !scroll || hit.classList.contains('selected')) return null;
      hit.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const item = hit.getBoundingClientRect();
      const page = surface.getBoundingClientRect();
      const from = { x: Math.round(item.left + item.width / 2), y: Math.round(item.top + item.height / 2) };
      const to = { x: Math.round(page.right - 96), y: Math.round(page.bottom - 64) };
      return { from, to, scrollLeft: scroll.scrollLeft,
        outside: item.left > page.right && item.top > page.bottom,
        hittable: document.elementFromPoint(from.x, from.y)?.closest('.wr-design-hit') === hit,
        destinationVisible: document.elementFromPoint(to.x, to.y)?.closest('.wr-page-surface') === surface,
      };
    })()`,
    'the reachable Label beyond the right and bottom edges',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Number(Reflect.get(value, 'scrollLeft')) > 0 &&
      Reflect.get(value, 'outside') === true &&
      Reflect.get(value, 'hittable') === true &&
      Reflect.get(value, 'destinationVisible') === true,
  )) as { from: { x: number; y: number }; to: { x: number; y: number } };
  const pointer = window.webContents;
  pointer.focus();
  pointer.sendInputEvent({ type: 'mouseMove', ...geometry.from });
  pointer.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...geometry.from });
  pointer.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...geometry.from });
  await waitForRendererResult(
    window,
    `(${hit})?.classList.contains('selected') && (${position}).left === ${JSON.stringify(outsideLeft)} && (${position}).top === ${JSON.stringify(outsideTop)}`,
    'native canvas selection and Inspector position for the overflowing Label',
    (value) => value === true,
  );
  pointer.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...geometry.from });
  pointer.sendInputEvent({ type: 'mouseMove', modifiers: ['leftbuttondown'], ...geometry.to });
  pointer.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...geometry.to });
  const recovered = await waitForRendererResult(
    window,
    `(() => {
      const hit = ${hit};
      const item = hit?.getBoundingClientRect();
      const page = hit?.closest('.wr-page-surface')?.getBoundingClientRect();
      const position = ${position};
      return { ...position, inside: Boolean(item && page && item.left >= page.left && item.top >= page.top && item.right <= page.right && item.bottom <= page.bottom) };
    })()`,
    'native drag returning the Label to the page and updating the Inspector',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Reflect.get(value, 'inside') === true &&
      Number(Reflect.get(value, 'left')) < Number(outsideLeft) &&
      Number(Reflect.get(value, 'top')) < Number(outsideTop),
  );
  await setPosition(original.left, original.top);
  await waitForRendererResult(
    window,
    `JSON.stringify(${position})`,
    'the restored Label placement',
    (value) => value === JSON.stringify({ left: original.left, top: original.top }),
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-designer-scroll')?.scrollTo(${original.scrollLeft}, ${original.scrollTop})`,
  );
  smokeLog(
    `renderer Designer overflow recovery passed: ${JSON.stringify({ ...geometry, recovered })}`,
  );
}

async function exerciseBuilderControls(window: BrowserWindow, canvasBounds: string): Promise<void> {
  const expectState = (expression: string, description: string) =>
    waitForRendererResult(window, expression, description, (value) => value === true);
  const click = (label: string) =>
    clickRendererControl(window, `.wr-left-rail button[aria-label="${label}"]`, label);
  const search = async (label: string, query: string): Promise<void> => {
    await window.webContents.executeJavaScript(
      `document.querySelector('.wr-left-rail input[aria-label="${label}"]').focus()`,
    );
    await window.webContents.insertText(query);
  };
  const divider = `document.querySelector('[aria-label="Resize tree and palette"]')`;
  const initialHeight = await window.webContents.executeJavaScript(`(() => {
    const divider = ${divider};
    divider.focus();
    return divider.previousElementSibling.clientHeight;
  })()`);
  sendRendererKey(window, 'Down');
  await expectState(
    `${divider}.previousElementSibling.clientHeight === ${Number(initialHeight) + 10} &&
      JSON.stringify(document.querySelector('.wr-designer-scroll').getBoundingClientRect().toJSON()) === ${JSON.stringify(canvasBounds)}`,
    'more tree space without moving the canvas',
  );
  sendRendererKey(window, 'Enter');
  await expectState(
    `Math.abs(${divider}.previousElementSibling.clientHeight - ${divider}.nextElementSibling.clientHeight) <= 1`,
    'the restored even sidebar split',
  );

  await click('Collapse element tree');
  const treeFolded = `document.querySelectorAll('.wr-element-row').length === 1 &&
    document.querySelector('.wr-element-row[aria-expanded="false"] .wr-element-count') !== null`;
  await expectState(treeFolded, 'a collapsed root with its child count');
  await search('Search elements', 'weblabel LBLNome');
  await expectState(
    `document.querySelector('.wr-element-tree .wr-sidebar-match-count')?.textContent === '1' &&
      document.querySelector('.wr-element-row[data-context][aria-level="1"]') !== null &&
      document.querySelector('.wr-element-row[aria-label="LBLNome"]:not([data-context])') !== null`,
    'one Label search result with the page root shown as context',
  );
  await click('Clear element search');
  await expectState(treeFolded, 'the original tree folds after clearing search');
  await click('Expand element tree');

  await click('Collapse component categories');
  const paletteFolded = `document.querySelector('.wr-palette-category-header[aria-expanded="false"]') !== null &&
    document.querySelector('.wr-palette-item') === null`;
  await expectState(paletteFolded, 'collapsed component categories');
  await search('Search components', 'containers webpanel');
  await expectState(
    `document.querySelector('.wr-tool-palette .wr-sidebar-match-count')?.textContent === '1' &&
      document.querySelector('.wr-palette-entry button[aria-label="Insert Panel"]') !== null`,
    'one Panel result with a direct insert action',
  );
  sendRendererKey(window, 'Enter');
  await expectState(
    `document.activeElement?.getAttribute('data-palette-component-type') === 'WebPanel' &&
      document.querySelector('.wr-page-surface [data-component-type="WebPanel"]') === null`,
    'keyboard focus on the result without inserting a Panel',
  );
  await click('Clear component search');
  await expectState(paletteFolded, 'the original palette folds after clearing search');
  await click('Expand component categories');
}

async function runElementTreeReorderSmoke(window: BrowserWindow): Promise<void> {
  const rootId = 'hello-webrad-component-form-main-v1';
  const labelId = 'hello-webrad-component-label-name-v1';
  const editId = 'hello-webrad-component-edit-name-v1';
  const buttonId = 'hello-webrad-component-button-show-v1';
  const treeRow = (id: string): string => `.wr-element-row[data-component-id="${id}"]`;
  const originalOrder = [labelId, editId, buttonId];
  const readLayout = `(() => {
    const ids = ${JSON.stringify(originalOrder)};
    const host = document.querySelector('.wr-page-surface [data-designer-parent-id="${rootId}"]');
    if (!host) return null;
    const canvas = host.getBoundingClientRect();
    const positions = ids.map(id => {
      const child = [...host.children].find(node => node.dataset.designerNodeId === id);
      if (!child) return null;
      const bounds = child.getBoundingClientRect();
      return { x: bounds.left - canvas.left, y: bounds.top - canvas.top };
    });
    if (positions.some(position => position === null)) return null;
    const rows = [...document.querySelectorAll('.wr-element-row')];
    const order = rows.map(row => row.dataset.componentId).filter(id => ids.includes(id));
    const defaultCursor = rows.every(row =>
      [row, ...row.children].every(element => getComputedStyle(element).cursor === 'default'));
    return { order, positions, defaultCursor, direction: getComputedStyle(host).flexDirection,
      display: getComputedStyle(host).display };
  })()`;
  const readOrder = (
    order: readonly string[],
    flow: boolean,
    matches?: (value: object) => boolean,
  ) =>
    waitForRendererResult(
      window,
      readLayout,
      `the ${flow ? 'column' : 'fixed'} Designer layout with tree order ${order.join(', ')}`,
      (value) =>
        typeof value === 'object' &&
        value !== null &&
        Reflect.get(value, 'defaultCursor') === true &&
        JSON.stringify(Reflect.get(value, 'order')) === JSON.stringify(order) &&
        (Reflect.get(value, 'display') === 'flex' &&
          Reflect.get(value, 'direction') === 'column') === flow &&
        (matches?.(value) ?? true),
    );
  const undo = () =>
    window.webContents.executeJavaScript(`document.querySelector(${JSON.stringify(treeRow(rootId))})
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))`);
  const drag = (sourceId: string, targetId: string, fraction: number) =>
    window.webContents.executeJavaScript(`(() => {
      const source = document.querySelector(${JSON.stringify(treeRow(sourceId))});
      const target = document.querySelector(${JSON.stringify(treeRow(targetId))});
      if (!source?.draggable || !target) throw new Error('Missing draggable example tree rows.');
      const dataTransfer = new DataTransfer();
      const bounds = target.getBoundingClientRect();
      const drop = { bubbles: true, cancelable: true, dataTransfer,
        clientY: bounds.top + bounds.height * ${fraction} };
      source.dispatchEvent(new DragEvent('dragstart', drop));
      if (target.dispatchEvent(new DragEvent('dragover', drop))) {
        throw new Error('The element tree rejected the drop.');
      }
      target.dispatchEvent(new DragEvent('drop', drop));
      source.dispatchEvent(new DragEvent('dragend', drop));
    })()`);

  const fixedBefore = (await readOrder(originalOrder, false)) as { positions: unknown };
  for (const flow of [false, true]) {
    if (flow) {
      await clickRendererControl(window, treeRow(rootId), 'the page root for the column layout');
      await window.webContents.executeJavaScript(`(() => {
        const select = [...document.querySelectorAll('.wr-object-inspector label')]
          .find(label => label.textContent.trim() === 'Container layout')?.control;
        if (!(select instanceof HTMLSelectElement)) throw new Error('Missing Container layout field.');
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'column');
        select.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      await readOrder(originalOrder, true);
    }
    const movedOrder = flow ? [editId, buttonId, labelId] : [buttonId, labelId, editId];
    if (flow) await drag(labelId, buttonId, 0.75);
    else await drag(buttonId, labelId, 0.25);
    const moved = await readOrder(movedOrder, flow, (value) => {
      const positions = Reflect.get(value, 'positions') as { y: number }[];
      if (!flow) return JSON.stringify(positions) === JSON.stringify(fixedBefore.positions);
      const [label, edit, button] = positions;
      return !!(label && edit && button && edit.y < button.y && button.y < label.y);
    });
    await undo();
    await readOrder(originalOrder, flow, (value) => {
      if (!flow) return true;
      const [label, edit, button] = Reflect.get(value, 'positions') as { y: number }[];
      return !!(label && edit && button && label.y < edit.y && edit.y < button.y);
    });
    smokeLog(
      `renderer element tree ${flow ? 'column' : 'fixed'} reorder passed: ${JSON.stringify(moved)}`,
    );
  }
  await undo();
  await readOrder(originalOrder, false);
  await clickRendererControl(window, treeRow(rootId), 'the page for keyboard insertion');
  const added = `[...document.querySelectorAll('.wr-page-surface [data-designer-node-id]')]
    .filter(node => !${JSON.stringify(originalOrder)}.includes(node.dataset.designerNodeId))`;
  await window.webContents.executeJavaScript(
    `document.querySelector('button[data-palette-component-type="WebButton"]').focus()`,
  );
  for (const count of [1, 2, 3]) {
    sendRendererKey(window, 'Enter');
    await waitForRendererResult(
      window,
      `(() => {
        const nodes = ${added};
        const boxes = nodes.map(node => node.getBoundingClientRect());
        return nodes.length === ${count} &&
          document.querySelector('.wr-palette-target strong')?.textContent ===
            document.querySelector('.wr-element-row[aria-level="1"]')?.getAttribute('aria-label') &&
          boxes.every((box, i) => boxes.slice(0, i).every(other => box.left >= other.right ||
            box.right <= other.left || box.top >= other.bottom || box.bottom <= other.top));
      })()`,
      `${count} distinct keyboard placements in the indicated page`,
      (value) => value === true,
    );
  }
  for (const count of [2, 1, 0]) {
    await undo();
    await waitForRendererResult(
      window,
      `${added}.length === ${count}`,
      'undo of the keyboard placement',
      (value) => value === true,
    );
  }
  await window.webContents.executeJavaScript(
    `document.querySelector('button[data-palette-component-type="WebGroup"]').focus()`,
  );
  await clickRendererControl(
    window,
    '.wr-palette-insert[aria-label="Insert Group"]',
    'Insert Group',
  );
  const groupId = await waitForRendererString(
    window,
    `document.querySelector('.wr-page-surface [data-component-type="WebGroup"]')?.dataset.componentId`,
    'the empty Group inserted from the palette',
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('button[data-palette-component-type="WebPageTabs"]').focus()`,
  );
  sendRendererKey(window, 'Enter');
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-placement-warning')?.textContent.includes('exceeds') &&
      document.querySelector('.wr-page-surface [data-designer-parent-id="${groupId}"] [data-component-type="WebPageTabs"]') !== null`,
    'the oversized Page Tabs warning in the selected Group',
    (value) => value === true,
  );
  await undo();
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-page-surface [data-component-type="WebPageTabs"], .wr-placement-warning') === null`,
    'the restored empty Group after undo',
    (value) => value === true,
  );
  smokeLog(
    'renderer palette placement passed: keyboard destination, free space and container overflow',
  );
  await drag(labelId, groupId, 0.5);
  const nested = await waitForRendererResult(
    window,
    `(() => {
      const group = document.querySelector(${JSON.stringify(treeRow(groupId))});
      const label = document.querySelector(${JSON.stringify(treeRow(labelId))});
      const host = document.querySelector('.wr-page-surface [data-designer-node-id="${labelId}"]')
        ?.parentElement;
      return {
        nestedRow: group?.nextElementSibling === label &&
          group?.getAttribute('aria-expanded') === 'true' &&
          label?.getAttribute('aria-level') === '3',
        canvasParent: host?.dataset.designerParentId,
      };
    })()`,
    'the Label nested in the Group in the tree and canvas',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Reflect.get(value, 'nestedRow') === true &&
      Reflect.get(value, 'canvasParent') === groupId,
  );
  await clickRendererControl(window, treeRow(groupId), 'the nested Group layout');
  let changedLayout = await setInspectorLayoutOption(window, 'Container layout', 'column');
  changedLayout += await setInspectorLayoutOption(window, 'Responsive width', 'fit-content');
  await window.webContents.executeJavaScript(`(() => {
    const minimum = [...document.querySelectorAll('.wr-object-inspector label')]
      .find(label => label.textContent.trim() === 'Minimum width')?.control;
    if (!(minimum instanceof HTMLInputElement) || minimum.value !== '0')
      throw new Error('Missing default minimum width for the temporary Group');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(minimum, '280');
    minimum.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await confirmInspectorDrafts(window);
  changedLayout++;
  await clickRendererControl(window, treeRow(labelId), 'the nested Label layout');
  changedLayout += await setInspectorLayoutOption(window, 'Responsive width', 'stretch');
  changedLayout += await setInspectorLayoutOption(window, 'Item alignment', 'start');
  const fill = await waitForRendererResult(
    window,
    `(() => {
      const node = document.querySelector('.wr-page-surface [data-designer-node-id="${labelId}"]');
      const host = node?.parentElement;
      const group = host?.closest('[data-designer-node-id=${JSON.stringify(groupId)}]');
      if (!node || !host || !group) return null;
      return { group: group.offsetWidth, host: host.clientWidth, label: node.offsetWidth };
    })()`,
    'the nested Label filling the minimum width of its fit-content Group',
    (value) => {
      if (typeof value !== 'object' || value === null) return false;
      const hostWidth: unknown = Reflect.get(value, 'host');
      return (
        Reflect.get(value, 'group') === 280 &&
        typeof hostWidth === 'number' &&
        hostWidth >= 278 &&
        hostWidth <= 280 &&
        Reflect.get(value, 'label') === hostWidth
      );
    },
  );
  await drag(buttonId, groupId, 0.5);
  await clickRendererControl(window, treeRow(buttonId), 'the nested Button in the Element Tree');
  const checkbox = (caption: string): string =>
    `[...document.querySelectorAll('.wr-object-inspector label')].find(label => label.textContent.trim() === ${JSON.stringify(caption)})?.control`;
  const waitForButtonVisibility = async (
    visible: boolean,
    originalPosition?: readonly number[],
  ): Promise<number[]> =>
    (await waitForRendererResult(
      window,
      `(() => {
        const surface = document.querySelector('.wr-page-surface');
        const group = surface?.querySelector('[data-designer-parent-id=${JSON.stringify(groupId)}]');
        const label = group?.querySelector(':scope > [data-designer-node-id="${labelId}"]');
        const button = group?.querySelector(':scope > [data-designer-node-id="${buttonId}"]');
        const hit = surface?.querySelector('.wr-design-hit[data-component-id="${buttonId}"]');
        const inspector = document.querySelector('.wr-inspector-selection');
        const row = document.querySelector(${JSON.stringify(treeRow(buttonId))});
        const visible = ${checkbox('Visible')};
        const collapse = ${checkbox('Collapse when hidden')};
        if (!surface || !label || !button || button.previousElementSibling !== label ||
            row?.getAttribute('aria-selected') !== 'true' || inspector?.title !== '${buttonId}' ||
            !(visible instanceof HTMLInputElement) || visible.checked !== ${visible} ||
            !(collapse instanceof HTMLInputElement) || !collapse.checked) return null;
        if (visible.checked) {
          const bounds = button.getBoundingClientRect();
          if (!bounds.width || !bounds.height || !hit?.classList.contains('selected')) return null;
        } else if (button.getClientRects().length || hit) return null;
        const page = surface.getBoundingClientRect();
        const sibling = label.getBoundingClientRect();
        if (!page.width || !page.height || !sibling.width || !sibling.height) return null;
        return [page.left, page.top, sibling.left, sibling.top];
      })()`,
      `the selected nested Button ${visible ? 'visible' : 'collapsed'} with stable page and Label positions`,
      (value) =>
        Array.isArray(value) &&
        value.length === 4 &&
        (originalPosition?.every((coordinate, index) => Math.abs(value[index] - coordinate) < 1) ??
          true),
    )) as number[];
  const beforeHide = await waitForButtonVisibility(true);
  await window.webContents.executeJavaScript(`(${checkbox('Visible')}).click()`, true);
  const afterHide = await waitForButtonVisibility(false, beforeHide);
  await undo();
  await waitForButtonVisibility(true, beforeHide);
  await undo();
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-page-surface [data-designer-node-id="${buttonId}"]')?.parentElement?.dataset.designerParentId === '${rootId}'`,
    'the visible example Button restored to the page root',
    (value) => value === true,
  );
  smokeLog(
    `renderer Designer collapsed Button passed: ${JSON.stringify({ beforeHide, afterHide })}`,
  );
  for (let change = 0; change < changedLayout; change++) await undo();
  smokeLog(`renderer Designer nested responsive layout passed: ${JSON.stringify(fill)}`);
  await undo();
  await readOrder(originalOrder, false);
  await undo();
  await waitForRendererResult(
    window,
    `document.querySelector(${JSON.stringify(treeRow(groupId))}) === null`,
    'the temporary Group removed by Undo',
    (value) => value === true,
  );
  smokeLog(`renderer element tree reparent passed: ${JSON.stringify(nested)}`);
  await clickRendererControl(window, treeRow(labelId), 'the original Label selection');
}

async function selectDesignerZoom(
  window: BrowserWindow,
  percent: number,
  logicalWidth: number,
): Promise<void> {
  await window.webContents.executeJavaScript(
    `(() => {
      const select = document.querySelector('.wr-designer-view-controls select[aria-label="Canvas zoom"]');
      if (!(select instanceof HTMLSelectElement) || select.disabled)
        throw new Error('Missing Designer zoom selector');
      select.focus();
      select.value = '${percent}';
      if (!select.selectedOptions[0] || select.selectedOptions[0].disabled)
        throw new Error('Missing ${percent}% zoom option');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`,
    true,
  );
  await waitForRendererResult(
    window,
    `(() => {
      const select = document.querySelector('.wr-designer-view-controls select[aria-label="Canvas zoom"]');
      const surface = document.querySelector('.wr-page-surface');
      const fit = document.querySelector('.wr-designer-view-controls button[aria-label="Fit to width"]');
      return select?.value === '${percent}' && select.selectedOptions[0].textContent.includes('${percent}%') &&
        fit?.getAttribute('aria-pressed') === 'false' &&
        surface?.offsetWidth === ${logicalWidth} && Number(surface.dataset.viewportWidth) === ${logicalWidth} &&
        Math.abs(surface.getBoundingClientRect().width - ${(logicalWidth * percent) / 100}) < 1 &&
        document.querySelector('.wr-designer-view-width strong')?.textContent === '${logicalWidth} px';
    })()`,
    `the ${percent}% Designer projection with an unchanged ${logicalWidth}px logical page`,
    (value) => value === true,
  );
}

async function runDesignerWorkspaceSmoke(window: BrowserWindow): Promise<void> {
  await clickRendererControl(window, 'button[aria-label="Design"]', 'the Design activity');
  await waitForRendererResult(
    window,
    `(() => {
        const workspace = document.querySelector('.wr-editor-workspace');
        const tabs = workspace?.querySelector(':scope > .wr-view-tabs');
        const content = workspace?.querySelector(':scope > .wr-editor-content');
        const buttons = tabs?.querySelectorAll('button');
        if (!workspace || !tabs || !content || buttons?.length !== 2) return false;
        const outer = workspace.getBoundingClientRect();
        const bar = tabs.getBoundingClientRect();
        const body = content.getBoundingClientRect();
        const first = buttons[0].getBoundingClientRect();
        const last = buttons[1].getBoundingClientRect();
        const selected = tabs.querySelector('[aria-selected="true"]');
        const selectedStyle = getComputedStyle(selected);
        const inactiveStyle = getComputedStyle(buttons[1]);
        const contentStyle = getComputedStyle(content);
        const inspectorHeader = document.querySelector('.wr-inspector-selection');
        if (!(inspectorHeader instanceof HTMLElement)) return false;
        const inspectorBounds = inspectorHeader.getBoundingClientRect();
        const inspectorStyle = getComputedStyle(inspectorHeader);
        const tabsStyle = getComputedStyle(tabs);
        const alignedHeaders = Math.abs(inspectorBounds.top - bar.top) < 0.1 &&
          Math.abs(inspectorBounds.bottom - bar.bottom) < 0.1 &&
          inspectorStyle.borderBottomWidth === '1px' && tabsStyle.borderBottomWidth === '1px' &&
          inspectorStyle.borderBottomColor === tabsStyle.borderBottomColor;
        const sidebarTabsMatch = ['.wr-builder-tabs', '.wr-inspector-tabs'].every(selector => {
          const group = document.querySelector(selector);
          const controls = [...(group?.querySelectorAll(':scope > button[role="tab"]') ?? [])];
          const inspector = selector === '.wr-inspector-tabs';
          if (inspector && controls.some(button => button.querySelector('svg'))) return false;
          if (!(group instanceof HTMLElement) || controls.length !== (inspector ? 2 : 3) ||
            (!inspector && controls[2]?.id !== 'wr-sidebar-tab-nonvisual')) return false;
          const groupBounds = group.getBoundingClientRect();
          const active = controls.find(button => button.getAttribute('aria-selected') === 'true');
          if (!active) return false;
          const activeStyle = getComputedStyle(active);
          const content = group.nextElementSibling;
          if (!(content instanceof HTMLElement)) return false;
          const contentColor = getComputedStyle(content).backgroundColor;
          return controls.every((button, index) => {
              const style = getComputedStyle(button);
              const bounds = button.getBoundingClientRect();
              return (index === 0 || Math.abs(bounds.left - controls[index - 1].getBoundingClientRect().right) <= 1) &&
                bounds.height === 32 && Math.abs(bounds.bottom - groupBounds.bottom) < 0.1 &&
                parseFloat(style.borderTopLeftRadius) > 0 && parseFloat(style.borderTopRightRadius) > 0 &&
                parseFloat(style.borderBottomLeftRadius) === 0 && parseFloat(style.borderBottomRightRadius) === 0;
            }) && activeStyle.backgroundColor === contentColor &&
            activeStyle.borderBottomColor === contentColor && activeStyle.boxShadow !== 'none';
        });
        const roundedTop = parseFloat(selectedStyle.borderTopLeftRadius) > 0 &&
          parseFloat(selectedStyle.borderTopRightRadius) > 0;
        const squareBottom = parseFloat(selectedStyle.borderBottomLeftRadius) === 0 &&
          parseFloat(selectedStyle.borderBottomRightRadius) === 0;
        const joinedSurface = selectedStyle.backgroundColor === contentStyle.backgroundColor &&
          selectedStyle.borderBottomColor === contentStyle.backgroundColor &&
          inactiveStyle.backgroundColor !== selectedStyle.backgroundColor;
        const dirty = workspace.getAttribute('data-document-dirty') === 'true';
        const dots = [...tabs.querySelectorAll('.wr-unsaved-dot')];
        const dirtyDots = dots.length === (dirty ? 1 : 0) && dots.every(dot =>
          dot.closest('[aria-selected="true"]') !== null &&
          getComputedStyle(dot).fill === getComputedStyle(dot).color &&
          getComputedStyle(dot).stroke === 'none');
        const consistentDotSize = [...document.querySelectorAll(
          '.wr-view-tabs .wr-unsaved-dot, .wr-project-tree .wr-unsaved-dot',
        )].every(dot => {
          const style = getComputedStyle(dot);
          const bounds = dot.getBoundingClientRect();
          return style.width === '8px' && style.height === '8px' &&
            Math.abs(bounds.width - 8) < 0.1 && Math.abs(bounds.height - 8) < 0.1;
        });
        const explorerMatchesTabs = [...document.querySelectorAll('.wr-project-tree [data-project-resource-id]')]
          .every(row => {
            return row.getAttribute('data-project-resource-id') !== workspace.getAttribute('data-document-id') ||
              (row.querySelector('.wr-unsaved-dot') !== null) === dirty;
          });
        return sidebarTabsMatch && alignedHeaders && dirtyDots && consistentDotSize && explorerMatchesTabs && roundedTop && squareBottom && joinedSurface &&
          [...buttons].every((button, index) => {
            const bounds = button.getBoundingClientRect();
            return Math.abs(bounds.bottom - body.top) < 1 &&
              (index === 0 || Math.abs(bounds.left - buttons[index - 1].getBoundingClientRect().right) <= 1);
          }) &&
          parseFloat(selectedStyle.borderTopWidth) === 1 &&
          selectedStyle.boxShadow !== 'none' && Math.abs(bar.top - outer.top) < 1 && Math.abs(bar.bottom - body.top) < 1 &&
          Math.abs((first.left + last.right) / 2 - (bar.left + bar.right) / 2) < 1 &&
          tabs.querySelector('[aria-label="Design"][aria-selected="true"]') !== null &&
          document.querySelector('.wr-activity-bar [role="tab"]') === null;
      })()`,
    'Design and Code centered above the canvas with Nonvisual Components in the left sidebar',
    (value) => value === true,
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-builder-tabs [aria-label="Builder"]').focus()`,
    true,
  );
  const canvasBounds = await window.webContents.executeJavaScript(
    `JSON.stringify(document.querySelector('.wr-designer-scroll').getBoundingClientRect().toJSON())`,
    true,
  );
  sendRendererKey(window, 'End');
  await waitForRendererResult(
    window,
    `document.activeElement?.id === 'wr-sidebar-tab-nonvisual' &&
      document.activeElement.getAttribute('aria-selected') === 'true' &&
      document.querySelector('.wr-designer-sidebar [role="tabpanel"][aria-labelledby="wr-sidebar-tab-nonvisual"] .wr-nonvisual-components') !== null &&
      document.querySelector('#wr-document-view-panel .wr-nonvisual-components') === null &&
      document.querySelector('#wr-view-tab-design')?.getAttribute('aria-selected') === 'true' &&
      JSON.stringify(document.querySelector('.wr-designer-scroll')?.getBoundingClientRect().toJSON()) === ${JSON.stringify(canvasBounds)}`,
    'keyboard navigation to Nonvisual Components while the Design canvas stays visible',
    (value) => value === true,
  );
  sendRendererKey(window, 'Home');
  await waitForRendererResult(
    window,
    `document.activeElement?.getAttribute('aria-label') === 'Builder' &&
      document.activeElement.getAttribute('aria-selected') === 'true' &&
      document.querySelector('.wr-designer-scroll') !== null &&
      document.querySelector('.wr-nonvisual-components') === null`,
    'keyboard return to the Builder tab',
    (value) => value === true,
  );
  smokeLog('renderer document view navigation passed: Nonvisual in the left sidebar');
  await exerciseBuilderControls(window, canvasBounds);
  await clickRendererControl(
    window,
    '[role="treeitem"][data-component-id="hello-webrad-component-label-name-v1"]',
    'LBLNome in the element tree',
  );
  const selectionEvidence = await waitForRendererResult(
    window,
    `(() => {
      const treeItem = document.querySelector('[role="treeitem"][data-component-id="hello-webrad-component-label-name-v1"]');
      const inspector = document.querySelector('.wr-object-inspector');
      const name = inspector?.querySelector('.wr-inspector-selection strong')?.textContent?.trim();
      const nameEditor = [...(inspector?.querySelectorAll('input') ?? [])].some((input) => input.value === 'LBLNome');
      const selectedHit = document.querySelector('.wr-design-hit.selected[data-component-id="hello-webrad-component-label-name-v1"]');
      return {
        treeSelected: treeItem?.getAttribute('aria-selected') === 'true',
        inspectorName: name,
        nameEditor,
        styleOwnsColor: ![...(inspector?.querySelectorAll('label') ?? [])].some(
          (label) => label.textContent?.trim() === 'Color',
        ),
        canvasSelected: selectedHit !== null,
      };
    })()`,
    'shared element-tree, canvas, and Inspector selection',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Reflect.get(value, 'treeSelected') === true &&
      Reflect.get(value, 'inspectorName') === 'LBLNome' &&
      Reflect.get(value, 'nameEditor') === true &&
      Reflect.get(value, 'styleOwnsColor') === true &&
      Reflect.get(value, 'canvasSelected') === true,
  );
  smokeLog(`renderer element tree selection passed: ${JSON.stringify(selectionEvidence)}`);
  await clickRendererControl(window, 'button[aria-label="Collapse element tree"]', 'fold the tree');
  await clickRendererControl(
    window,
    'button[aria-label="Locate selected element"]',
    'locate LBLNome',
  );
  await waitForRendererResult(
    window,
    `document.activeElement?.matches('.wr-element-row[aria-label="LBLNome"][aria-selected="true"]')`,
    'focus on the selected Label after revealing its ancestors',
    (value) => value === true,
  );
  smokeLog('renderer Builder sidebar passed: split, filtered tree and palette, locate selection');
  for (const project of [true, false]) {
    sendRendererKey(window, 'E', [process.platform === 'darwin' ? 'meta' : 'control', 'shift']);
    await waitForRendererResult(
      window,
      `document.querySelector('button[aria-label="Project Explorer"]')?.getAttribute('aria-pressed') === '${String(project)}' &&
        !!document.querySelector('${project ? '.wr-project-tree' : '.wr-element-tree'}')`,
      'Explorer toggle and previous sidebar restoration',
      (value) => value === true,
    );
  }
  await clickRendererControl(window, 'button[aria-label="Builder"]', 'Builder after Explorer');
  smokeLog('renderer Explorer toggle passed: active icon and restored Builder tree');
  await runElementTreeReorderSmoke(window);
  await clickRendererControl(
    window,
    'button[aria-label="Project Explorer"]',
    'the Project Explorer',
  );
  const point = (await waitForRendererResult(
    window,
    `(() => {
      const hit = document.querySelector('.wr-design-hit[data-component-id="hello-webrad-component-label-name-v1"]');
      if (!(hit instanceof HTMLElement)) return null;
      hit.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const rect = hit.getBoundingClientRect();
      const x = Math.round((rect.left + rect.right) / 2);
      const y = Math.round((rect.top + rect.bottom) / 2);
      return document.elementFromPoint(x, y)?.closest('.wr-design-hit') === hit ? { x, y } : null;
    })()`,
    'the visible LBLNome Designer hit target',
    (value) => typeof value === 'object' && value !== null,
  )) as { x: number; y: number };
  window.webContents.focus();
  window.webContents.sendInputEvent({ type: 'mouseMove', ...point });
  window.webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point });
  window.webContents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point });
  const revealEvidence = await waitForRendererResult(
    window,
    `(() => {
      const item = document.querySelector('[role="treeitem"][data-component-id="hello-webrad-component-label-name-v1"]');
      const list = document.querySelector('.wr-element-list');
      if (!(item instanceof HTMLElement) || !(list instanceof HTMLElement)) return null;
      const row = item.getBoundingClientRect();
      const viewport = list.getBoundingClientRect();
      return {
        selected: item.getAttribute('aria-selected') === 'true',
        visible: row.top >= viewport.top - 1 && row.bottom <= viewport.bottom + 1,
        canvasFocus: document.activeElement?.classList.contains('wr-page-surface') === true,
      };
    })()`,
    'Designer selection revealed in the element tree',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Reflect.get(value, 'selected') === true &&
      Reflect.get(value, 'visible') === true &&
      Reflect.get(value, 'canvasFocus') === true,
  );
  smokeLog(`renderer Designer selection tree reveal passed: ${JSON.stringify(revealEvidence)}`);
  await runDesignerOverflowSmoke(window);
  for (const [mode, whiteSpace, wordBreak, overflowWrap] of [
    ['word', 'pre-wrap', 'normal', 'normal'],
    ['break-word', 'pre-wrap', 'normal', 'anywhere'],
    ['character', 'pre-wrap', 'break-all', 'normal'],
    ['none', 'nowrap', 'normal', 'normal'],
  ] as const) {
    await window.webContents.executeJavaScript(`(() => {
      const label = [...document.querySelectorAll('.wr-object-inspector label')]
        .find((item) => item.textContent.trim() === 'Text wrap');
      const select = label?.control;
      if (!(select instanceof HTMLSelectElement)) throw new Error('Missing Label Text wrap Inspector');
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(select, ${JSON.stringify(mode)});
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await waitForRendererResult(
      window,
      `(() => {
      const selectedId = document.querySelector('.wr-design-hit.selected')?.getAttribute('data-component-id');
      const label = [...document.querySelectorAll('.wr-page-surface .wr-weblabel')]
        .find(candidate => candidate.getAttribute('data-component-id') === selectedId);
      if (!label) return { passed: false, missingLabel: true };
      const style = getComputedStyle(label);
      return {
        passed: style.whiteSpace === ${JSON.stringify(whiteSpace)} &&
          style.wordBreak === ${JSON.stringify(wordBreak)} &&
          style.overflowWrap === ${JSON.stringify(overflowWrap)},
        whiteSpace: style.whiteSpace,
        wordBreak: style.wordBreak,
        overflowWrap: style.overflowWrap,
        inlineStyle: label.getAttribute('style'),
        inspectorValue: [...document.querySelectorAll('.wr-object-inspector label')]
          .find(item => item.textContent.trim() === 'Text wrap')?.control?.value,
      };
    })()`,
      `the ${mode} Label text wrapping`,
      (value) =>
        typeof value === 'object' && value !== null && Reflect.get(value, 'passed') === true,
    );
  }
  smokeLog('renderer Label text wrap Inspector passed: word, break-word, character, none');
  await clickRendererControl(
    window,
    'button[role="tab"][aria-label="Responsive"], button[role="tab"][data-sidebar-view="responsive"]',
    'the Responsive sidebar',
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-builder-tabs [aria-label="Responsive"]').focus()`,
  );
  for (const [key, label] of [
    ['Left', 'Builder'],
    ['Right', 'Responsive'],
  ] as const) {
    sendRendererKey(window, key);
    await waitForRendererResult(
      window,
      `document.activeElement?.matches('.wr-builder-tabs [aria-label="${label}"][aria-selected="true"]')`,
      `keyboard navigation to ${label}`,
      (value) => value === true,
    );
  }
  const viewportEvidence: string[] = [];
  for (const [label, viewport, width] of [
    ['Tablet', 'tablet', 768],
    ['Mobile', 'mobile', 390],
  ] as const) {
    await clickRendererControl(
      window,
      `button[aria-label="${label}"]`,
      `the ${label} responsive viewport`,
    );
    await waitForRendererResult(
      window,
      `(() => {
        const surface = document.querySelector('.wr-page-surface');
        const preset = document.querySelector('.wr-viewport-presets [aria-pressed="true"]');
        return preset?.getAttribute('aria-label') === '${label}' &&
          preset.querySelector('.wr-viewport-width')?.textContent === '${width} px' &&
          preset.querySelector('.wr-viewport-check') !== null &&
          surface instanceof HTMLElement && surface.dataset.viewport === ${JSON.stringify(viewport)} &&
          Number.parseFloat(surface.style.width) === ${String(width)};
      })()`,
      `the ${String(width)}px ${label} Designer projection`,
      (value) => value === true,
    );
    viewportEvidence.push(`${label}:${String(width)}`);
  }
  await clickRendererControl(
    window,
    '.wr-builder-tabs [aria-label="Builder"]',
    'Builder at Mobile',
  );
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-designer-view-width strong')?.textContent === '390 px' &&
      document.querySelector('.wr-element-tree') !== null`,
    'the persistent Mobile width in Builder',
    (value) => value === true,
  );
  await clickRendererControl(window, '.wr-designer-view-width', 'return to Responsive');
  await clickRendererControl(
    window,
    'button[aria-label="Default"]',
    'the restored Default viewport',
  );
  const originalSize = window.getSize();
  const originalWidth = originalSize[0];
  const originalHeight = originalSize[1];
  if (originalWidth === undefined || originalHeight === undefined)
    throw new Error('Missing window size.');
  // A fixed-width page root (the default, Delphi-style) owns the Default canvas width, so the
  // canvas keeps the page width while the window and Designer host resize.
  const fixedFrameWidth = (await waitForRendererResult(
    window,
    `(() => {
      const surface = document.querySelector('.wr-page-surface');
      const frame = document.querySelector('.wr-page-zoom-frame');
      if (!(surface instanceof HTMLElement) || !(frame instanceof HTMLElement)) return null;
      const page = surface.querySelector(':scope > .wr-designer-page-content > .wr-webpage');
      if (!page || [surface, page].some(node => getComputedStyle(node).borderRadius !== '0px')) return null;
      const preset = document.querySelector('.wr-viewport-presets [aria-label="Default"][aria-pressed="true"]');
      if (preset?.querySelector('.wr-viewport-width')?.textContent !== parseFloat(surface.style.width) + ' px') return null;
      return surface.dataset.viewport === 'desktop' ? parseFloat(frame.style.width) : null;
    })()`,
    'the Default canvas page width and square corners',
    (value) => typeof value === 'number' && value > 0,
  )) as number;
  for (const width of [originalWidth - 120, originalWidth]) {
    window.setSize(width, originalHeight);
    await waitForRendererResult(
      window,
      `(() => {
        const host = document.querySelector('.wr-designer-scroll');
        const surface = document.querySelector('.wr-page-surface');
        const frame = document.querySelector('.wr-page-zoom-frame');
        if (!(host instanceof HTMLElement) || !(surface instanceof HTMLElement) || !(frame instanceof HTMLElement)) return false;
        const width = document.querySelector('.wr-designer-view-width')?.getBoundingClientRect();
        const zoom = document.querySelector('.wr-designer-view-controls [role="group"]')?.getBoundingClientRect();
        const design = document.querySelector('#wr-view-tab-design')?.getBoundingClientRect();
        const code = document.querySelector('#wr-view-tab-code')?.getBoundingClientRect();
        if (!width || !zoom || !design || !code || width.right > design.left || zoom.left < code.right) return false;
        return surface.dataset.viewport === 'desktop' && host.clientWidth > 0 && Math.abs(parseFloat(frame.style.width) - ${String(fixedFrameWidth)}) < 1;
      })()`,
      'the fixed Default page width and unobstructed view tabs while the Designer host resizes',
      (value) => value === true,
    );
  }
  viewportEvidence.push('Default:fixed page width (window resize verified), square canvas corners');
  // The fixture fits at actual size in a wide window. Narrow the host to exercise real scaling.
  try {
    window.setSize(1100, originalHeight);
    await clickRendererControl(
      window,
      '.wr-designer-view-controls button[aria-label="Fit to width"]',
      'Fit to width on an overflowing page',
    );
    await waitForRendererResult(
      window,
      `(() => {
        const surface = document.querySelector('.wr-page-surface');
        const host = document.querySelector('.wr-designer-scroll');
        const fit = document.querySelector('.wr-designer-view-controls button[aria-label="Fit to width"]');
        const zoom = document.querySelector('.wr-designer-view-controls select[aria-label="Canvas zoom"]');
        if (!surface || !host || !fit?.disabled || fit.getAttribute('aria-pressed') !== 'true') return false;
        const width = surface.getBoundingClientRect().width;
        const label = zoom?.selectedOptions[0]?.textContent ?? '';
        return parseFloat(surface.style.width) === ${fixedFrameWidth} && width < ${fixedFrameWidth} &&
          Math.abs(width - host.clientWidth) < 1 && zoom?.value === 'fit' &&
          label.startsWith('Fit ') && label.endsWith('%') &&
          Math.abs(parseFloat(label.slice(4)) - width / ${fixedFrameWidth} * 100) <= 0.51;
      })()`,
      'visual fit with a visible percentage, disabled repeat action and unchanged page width',
      (value) => value === true,
    );
    await selectDesignerZoom(window, 100, fixedFrameWidth);
  } finally {
    window.setSize(originalWidth, originalHeight);
  }
  await clickRendererControl(window, '.wr-inspector-tabs [aria-label="Events"]', 'Interaction');
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-inspector-tabs [aria-label="Events"][aria-selected="true"]') !== null`,
    'Interaction before navigating to page layout',
    (value) => value === true,
  );
  await clickRendererControl(window, '.wr-responsive-page button', 'Edit page layout');
  await waitForRendererResult(
    window,
    `document.activeElement?.matches('.wr-object-inspector [data-property="containerMode"] select') &&
      document.querySelector('.wr-inspector-tabs [aria-label="Properties"][aria-selected="true"]') !== null &&
      document.querySelector('.wr-inspector-selection strong')?.textContent ===
        document.querySelector('.wr-responsive-root strong')?.textContent`,
    'the page root and focused Container layout in Visual',
    (value) => value === true,
  );
  viewportEvidence.push('Page layout:focused in Visual');
  smokeLog(`renderer responsive viewport passed: ${viewportEvidence.join(', ')}`);
  await setInspectorLayoutOption(window, 'Responsive width', 'stretch');
  const stretchWidth = (await waitForRendererResult(
    window,
    `(() => {
      const surface = document.querySelector('.wr-page-surface');
      const host = document.querySelector('.wr-designer-scroll');
      const fit = document.querySelector('.wr-designer-view-controls button[aria-label="Fit to width"]');
      if (!surface || !host || !fit?.disabled || !fit.textContent.includes('Page fits')) return null;
      if (document.querySelector('[data-property="itemWidth"] select')?.value !== 'stretch') return null;
      return surface.offsetWidth === host.clientWidth &&
        Number(surface.dataset.viewportWidth) === host.clientWidth ? surface.offsetWidth : null;
    })()`,
    'an already fitting stretch page with a disabled Fit action',
    (value) => typeof value === 'number' && value > 0,
  )) as number;
  for (const percent of [50, 75, 125, 150, 100]) {
    await selectDesignerZoom(window, percent, stretchWidth);
  }
  await window.webContents.executeJavaScript(`document.querySelector('.wr-page-surface').focus()`);
  window.webContents.send('webrad:menu-command', 'edit.undo');
  await waitForRendererResult(
    window,
    `document.querySelector('[data-property="itemWidth"] select')?.value === 'fixed' &&
      document.querySelector('.wr-page-surface')?.getBoundingClientRect().width === ${fixedFrameWidth}`,
    'Undo restoring the original page width without Designer zoom changes in the history',
    (value) => value === true,
  );
  smokeLog(
    'renderer Designer zoom and overflow passed: fit, actual size, Mobile width and Inspector, disabled fit and 50/75/100/125/150% on stretch',
  );
  const toolbarEvidence = await waitForRendererResult(
    window,
    `(() => {
    const workspace = document.querySelector('.wr-editor-workspace');
    const surface = document.querySelector('.wr-page-surface');
    return {
      currentDocument: workspace?.getAttribute('aria-label'),
      singleDocument: Boolean(workspace?.getAttribute('data-document-id')),
      simplifiedControls: document.querySelector('.wr-toolbar, .wr-document-tabs') === null,
      designerScale: surface instanceof HTMLElement ? surface.style.transform : '',
    };
  })()`,
    'the removed toolbar and default Designer scale',
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      Reflect.get(value, 'singleDocument') === true &&
      Reflect.get(value, 'simplifiedControls') === true &&
      Reflect.get(value, 'designerScale') === 'scale(1)',
  );
  await clickRendererControl(window, 'button[aria-label="Design"]', 'the restored Builder sidebar');
  smokeLog(`renderer Designer toolbar removal passed: ${JSON.stringify(toolbarEvidence)}`);

  await runDesignerThemeSmoke(window);
}

async function captureDesignerSmokeScreenshot(window: BrowserWindow): Promise<void> {
  if (smokeScreenshotPath === undefined) return;
  if (!path.isAbsolute(smokeScreenshotPath)) {
    throw new Error('Smoke screenshot destination must be an absolute path.');
  }
  await clickRendererControl(window, 'button[aria-label="Design"]', 'Design before screenshot');
  await waitForRendererString(
    window,
    `document.querySelector('.wr-designer-workspace') === null ? '' : 'ready'`,
    'the Designer screenshot surface',
  );
  const outputOpen = await window.webContents.executeJavaScript(
    `(document.querySelector('.wr-bottom-slot')?.getBoundingClientRect().height ?? 0) > 0`,
    true,
  );
  if (outputOpen === true) {
    await clickRendererControl(
      window,
      'button[aria-label="Toggle output"]',
      'collapse Output before screenshot',
    );
  }
  await clickRendererControl(
    window,
    '[role="treeitem"][data-component-id="hello-webrad-component-button-show-v1"]',
    'BTNMostrar before screenshot',
  );

  await waitForRendererResult(
    window,
    `(() => {
    const inspector = document.querySelector('.wr-inspector-selection strong')?.textContent?.trim();
    const surface = document.querySelector('.wr-page-surface');
    const output = document.querySelector('.wr-bottom-slot');
    return inspector === 'BTNMostrar' && surface?.style.transform === 'scale(1)' && (output === null || output.getBoundingClientRect().height === 0);
  })()`,
    'the selected component and default-scale Designer screenshot',
    (value) => value === true,
  );
  await window.webContents.executeJavaScript(
    `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
    true,
  );
  await fs.mkdir(path.dirname(smokeScreenshotPath), { recursive: true });
  const screenshot = await window.webContents.capturePage();
  if (screenshot.isEmpty()) throw new Error('Designer screenshot was empty.');
  await fs.writeFile(smokeScreenshotPath, screenshot.toPNG());
  const size = screenshot.getSize();
  smokeLog(
    `renderer Designer screenshot saved: ${smokeScreenshotPath} (${String(size.width)}x${String(size.height)})`,
  );
}

async function runApiClientAndPopupSmoke(
  window: BrowserWindow,
  projectPath: string,
): Promise<void> {
  await runApiClientDesignerSmoke(window, {
    projectPath,
    log: smokeLog,
    screenshotPath: smokeScreenshotPath,
  });
  await runApiClientBrowserSmoke(smokeLog);
  await runPopupLayoutSmoke(smokeLog, smokeScreenshotPath);
}

async function waitForDesktopSmokeProject(
  window: BrowserWindow,
  description: string,
): Promise<void> {
  await waitForRendererResult(
    window,
    "document.querySelector('.wr-page-surface') !== null",
    description,
    (value) => value === true,
  );
  await clickRendererControl(
    window,
    'button[aria-label="Project Explorer"]',
    'the Project Explorer activity',
  );
  const projectLabel = await waitForRendererString(
    window,
    `document.querySelector('.wr-project-tree')?.getAttribute('aria-label') ?? ''`,
    `the Project Explorer label for ${description}`,
  );
  if (projectLabel !== `${desktopProjectSmokeName} project`) {
    throw new Error(`Expected ${desktopProjectSmokeName} project, received ${projectLabel}.`);
  }
}

async function runDesktopProjectSmoke(window: BrowserWindow, originalPath: string): Promise<void> {
  const fixtureRoot = path.dirname(path.dirname(originalPath));
  const document = await createProjectFiles(
    path.join(fixtureRoot, 'Desktop Project'),
    desktopProjectSmokeName,
    'blank',
    'vivid-crm',
  );
  const page = document.project.pages.find(({ id }) => id === document.project.entryPage);
  const defaultButton = findDefaultComponentStyle(document.project.styles, 'WebButton');
  if (page === undefined || defaultButton === undefined)
    throw new Error('The Desktop Project is missing its entry page or Default Button style.');
  const hoverButton = defaultComponentRegistry.createComponent('WebButton', {
    name: 'HoverButton',
    parentId: page.rootComponentId,
    x: 64,
    y: 48,
    width: 168,
    height: 44,
    props: { caption: 'Hover example' },
  });
  await saveProjectFiles({
    rootPath: document.rootPath,
    userSources: document.userSources,
    project: {
      ...document.project,
      pages: document.project.pages.map((item) =>
        item.id === page.id
          ? addComponent(item, { ...hoverButton, styleId: defaultButton.id })
          : item,
      ),
    },
  });
  const profile = path.join(fixtureRoot, 'startup-document-profile');
  const logPath = path.join(profile, 'startup-document.log');
  const lastProject = new LastProjectStore(profile);
  await lastProject.remember(originalPath);
  if ((await lastProject.restore())?.projectFilePath !== originalPath) {
    throw new Error('Could not seed the last project for the startup document smoke.');
  }
  const runElectron = promisify(execFile);
  try {
    await runElectron(
      process.execPath,
      [
        ...process.argv.slice(1, process.defaultApp ? 2 : 1),
        '--webrad-smoke',
        '--webrad-smoke-auto-exit',
        '--webrad-smoke-startup-project',
        `--user-data-dir=${profile}`,
        `--webrad-smoke-log=${logPath}`,
        document.projectFilePath,
      ],
      { windowsHide: true, timeout: 30_000 },
    );
    const evidence = await fs.readFile(logPath, 'utf8');
    if (
      !evidence.includes('renderer startup project passed:') ||
      !evidence.includes('renderer workflow completed')
    ) {
      throw new Error(`The startup document was not verified.\n${evidence}`);
    }
  } catch (error) {
    smokeLog('startup document child output', await fs.readFile(logPath, 'utf8').catch(() => ''));
    throw error;
  }
  smokeLog('renderer startup project passed: explicit path before last project');

  await runElectron(process.execPath, [...process.argv.slice(1), document.projectFilePath], {
    windowsHide: true,
    timeout: 10_000,
  });
  await waitForDesktopSmokeProject(window, 'the project forwarded by a second WebRAD process');
  try {
    const hover = await assertDesignerDefaultButtonHover(
      window,
      hoverButton.id,
      defaultButton,
      document.project.settings.themes,
      (expression, description, isReady) =>
        waitForRendererResult(window, expression, description, isReady),
    );
    smokeLog(`renderer Designer Default Button hover passed: ${JSON.stringify(hover)}`);
    const beforeSwitch = await loadProjectFiles(document.projectFilePath);
    await applyFlatCrmInStylesSmoke(window);
    const afterSwitch = await loadProjectFiles(document.projectFilePath);
    const beforeTheme = beforeSwitch.project.settings.themes;
    const afterTheme = afterSwitch.project.settings.themes;
    const afterButton = findDefaultComponentStyle(afterSwitch.project.styles, 'WebButton');
    const savedStyles = new Map(afterSwitch.project.styles.map((style) => [style.id, style]));
    const savedColors = new Map(afterTheme.customColors.map((color) => [color.id, color]));
    if (
      afterTheme.presetId !== 'flat-crm' ||
      afterTheme.initialMode !== beforeTheme.initialMode ||
      afterTheme.rememberChoice !== beforeTheme.rememberChoice ||
      afterButton === undefined ||
      afterButton.id !== defaultButton.id ||
      JSON.stringify(afterButton.states) === JSON.stringify(defaultButton.states) ||
      !savedColors.has('flat-crm-crm-toggle-track') ||
      beforeTheme.customColors.some(
        (color) => JSON.stringify(savedColors.get(color.id)) !== JSON.stringify(color),
      ) ||
      beforeSwitch.project.styles.some(
        (style) =>
          style.preset !== 'default' &&
          JSON.stringify(savedStyles.get(style.id)) !== JSON.stringify(style),
      ) ||
      JSON.stringify(afterSwitch.project.pages) !== JSON.stringify(beforeSwitch.project.pages) ||
      JSON.stringify(afterSwitch.userSources) !== JSON.stringify(beforeSwitch.userSources)
    ) {
      throw new Error(
        'The saved theme switch did not preserve the fixture documents, styles or colors.',
      );
    }
    smokeLog(
      'renderer existing project theme switch passed: cancel, palette only, preset styles and saved bindings',
    );
  } finally {
    window.webContents.send('webrad:menu-command', 'file.closeProject');
  }
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-welcome-action[aria-label="Open Project"]') !== null`,
    'the Welcome after closing the forwarded project',
    (value) => value === true,
  );
  smokeLog('renderer system project open passed: second instance, path with spaces');
}

async function runComponentInspectorSmokes(
  window: BrowserWindow,
  projectPath: string,
): Promise<void> {
  const options = { projectPath, log: smokeLog };
  await runDataGridConfigurationSmoke(window, options);
  await runPageTabsConfigurationSmoke(window, options);
  await runRepeatingGroupCalculationSmoke(window, options);
  await runChartsConfigurationSmoke(window, options);
  await runTimerSmoke(window, options);
  await runToastSmoke(window, options);
  await runMessageDialogInspectorSmoke(window, options);
  await runCrudToolbarInspectorSmoke(window, options);
  await runLineSmoke(window, options);
  await runIconSmoke(window, options);
  await runHtmlSmoke(window, options);
  await runDateSmoke(window, options);
  await runEditMaskSmoke(window, options);
  await runLoginSmoke(window, options);
}

async function runRendererWorkflowSmoke(window: BrowserWindow): Promise<void> {
  if (smokeStartupProject) {
    await waitForDesktopSmokeProject(window, 'the project passed to a fresh WebRAD process');
    smokeLog('renderer startup project passed: the requested project is open');
    return;
  }
  if (process.argv.includes('--webrad-smoke-packages') && smokeProjectPath !== undefined) {
    await runPackagesSmoke(window, smokeProjectPath, smokeLog);
    return;
  }
  if (process.argv.includes('--webrad-smoke-updates')) {
    await runUpdateSmoke(window, smokeLog);
    return;
  }
  if (process.argv.includes('--webrad-smoke-deploy') && smokeProjectPath !== undefined) {
    await runDeploySmoke(window, smokeProjectPath, smokeLog, smokeScreenshotPath);
    return;
  }
  if (process.argv.includes('--webrad-smoke-debugger') && smokeProjectPath !== undefined) {
    await runDebuggerSmoke(window, smokeProjectPath, smokeLog);
    return;
  }
  if (process.argv.includes('--webrad-smoke-resources') && smokeProjectPath !== undefined) {
    await runProjectResourcesSmoke(window, smokeProjectPath, smokeLog, smokeScreenshotPath);
    return;
  }
  const nativeBuildOnly = process.argv.includes('--webrad-smoke-native-build');
  const smokePartPrefix = app.isPackaged
    ? '--webrad-smoke-packaged='
    : '--webrad-smoke-development=';
  const ideOnly = process.argv.includes(`${smokePartPrefix}ide`);
  const integrationsOnly = process.argv.includes(`${smokePartPrefix}integrations`);
  const menuOnly = process.argv.includes('--webrad-smoke-packaged=menu');
  const componentsOnly = process.argv.includes('--webrad-smoke-packaged=components');
  if (
    (nativeBuildOnly || integrationsOnly || menuOnly || componentsOnly) &&
    smokeProjectPath !== undefined
  ) {
    await clickRendererControl(window, 'button[aria-label="Open Project"]', 'Open project');
    await waitForRendererResult(
      window,
      "document.querySelector('.wr-page-surface') !== null",
      'the opened project Designer',
      (value) => value === true,
    );
    if (componentsOnly) {
      // Monaco needs the original model before OnCalcCell can be undone as one edit.
      await clickRendererControl(window, 'button[aria-label="Code"]', 'Open index source');
      await waitForRendererResult(
        window,
        `document.querySelector('.wr-code-workspace .monaco-editor .view-lines')
          ?.textContent?.includes('BTNMostrarClick') === true`,
        'the original HelloWebRad source before Data Grid event generation',
        (value) => value === true,
      );
      await runComponentInspectorSmokes(window, smokeProjectPath);
      return;
    }
    if (menuOnly) {
      await profileMenuSmoke(
        () => runMenuSmoke(window, { projectPath: smokeProjectPath, log: smokeLog }),
        smokeLog,
      );
      return;
    }
    await runNativeBuildSmoke(window, {
      projectPath: smokeProjectPath,
      log: smokeLog,
      ...(nativeBuildOnly && smokeScreenshotPath !== undefined
        ? { screenshotPath: smokeScreenshotPath }
        : {}),
    });
    if (!nativeBuildOnly) await runApiClientAndPopupSmoke(window, smokeProjectPath);
    return;
  }
  if (releaseNotesStartupSmoke) {
    const notesVisible = `globalThis.webrad.releaseNotes.load().then(({ version }) =>
      document.querySelector('#wr-release-project-tab')?.textContent?.trim() === 'Workspace' &&
      document.querySelector('#wr-release-notes-panel:not([hidden]) h1')?.textContent === 'WebRAD ' + version)`;
    await waitForRendererResult(
      window,
      notesVisible,
      'release notes on launch',
      (value) => value === true,
    );
    await waitForRendererResult(
      window,
      'globalThis.webrad.releaseNotes.load().then(({ showOnStartup }) => !showOnStartup)',
      'the remembered release notes version',
      (value) => value === true,
    );
    await clickRendererControl(
      window,
      'button[aria-label="Close Release Notes"]',
      'Close Release Notes',
    );
    const entry = applicationMenuEntries(window, 'Help').find(
      (item) => item.label === 'Release Notes',
    );
    if (!entry) throw new Error('Missing Help Release Notes command.');
    activateMenuItem(window, 'Help', entry.index);
    await waitForRendererResult(
      window,
      notesVisible,
      'release notes from Help',
      (value) => value === true,
    );
    await clickRendererControl(window, '#wr-release-project-tab', 'Workspace tab');
    await waitForRendererResult(
      window,
      'document.querySelector("#wr-release-project-panel:not([hidden]) .wr-welcome") !== null',
      'the Welcome after switching back to Workspace',
      (value) => value === true,
    );
    await clickRendererControl(
      window,
      'button[aria-label="Close Release Notes"]',
      'Close Release Notes',
    );
    smokeLog(
      'renderer release notes passed: startup, version acknowledgement, Help and workspace tab',
    );
  }
  const shellResult = (await window.webContents.executeJavaScript(
    `(() => ({
      shell: Boolean(document.querySelector('.wr-ide-shell')) && Boolean(document.querySelector('.wr-activity-bar')),
      toolbar: Boolean(document.querySelector('.wr-toolbar')),
      toolbarActions: document.querySelector('.wr-toolbar button') === null,
      workspaceNavigation: ['Build and run (F9)', 'Project Explorer', 'Styles', 'Project Settings', 'RestGo integration', 'Codex assistant', 'Extensions', 'Toggle output']
      .every(label => document.querySelector('.wr-activity-bar button[aria-label="' + label + '"]') instanceof HTMLButtonElement)
      && document.querySelector('.wr-activity-bar [role="tablist"]') === null
      && document.querySelector('.wr-activity-bar')?.firstElementChild?.getAttribute('aria-label') === 'Build and run (F9)'
      && document.querySelector('.wr-activity-bar button[aria-label="Build and run (F9)"]')?.disabled === true
      && document.querySelector('.wr-toolbar button[aria-label="Build and run (F9)"]') === null
      && document.querySelector('.wr-view-tabs') === null,
      toolbarBrandIcon: Boolean(document.querySelector('img.wr-toolbar-mark')),
      toolbarThemeToggle: Boolean(document.querySelector('.wr-theme-toggle')),
      welcomeIcon: document.querySelector('img.wr-welcome-mark')?.src ?? '',
      favicon: document.querySelector('link[rel~="icon"]')?.href ?? '',
      bridge: Object.keys(globalThis.webrad ?? {}).sort()
    }))()`,
    true,
  )) as unknown;
  if (typeof shellResult !== 'object' || shellResult === null) {
    throw new Error('Renderer shell smoke returned no result.');
  }
  const shell = Reflect.get(shellResult, 'shell');
  const toolbar = Reflect.get(shellResult, 'toolbar');
  const toolbarActions = Reflect.get(shellResult, 'toolbarActions');
  const workspaceNavigation = Reflect.get(shellResult, 'workspaceNavigation');
  const toolbarBrandIcon = Reflect.get(shellResult, 'toolbarBrandIcon');
  const toolbarThemeToggle = Reflect.get(shellResult, 'toolbarThemeToggle');
  const welcomeIcon = Reflect.get(shellResult, 'welcomeIcon');
  const favicon = Reflect.get(shellResult, 'favicon');
  const bridge = Reflect.get(shellResult, 'bridge');
  const expectedBridge = Object.keys({
    codex: true,
    nativeBuild: true,
    updates: true,
    releaseNotes: true,
    debugger: true,
    deploy: true,
    build: true,
    commands: true,
    files: true,
    lifecycle: true,
    links: true,
    platform: true,
    project: true,
    packages: true,
    extensionAuthoring: true,
    restgoAdmin: true,
    restgoDevelopment: true,
    styles: true,
    chrome: true,
  } satisfies Record<keyof WebRadBridge, true>).sort();
  if (
    shell !== true ||
    toolbar !== false ||
    toolbarActions !== true ||
    workspaceNavigation !== true ||
    toolbarBrandIcon !== false ||
    toolbarThemeToggle !== false ||
    typeof welcomeIcon !== 'string' ||
    welcomeIcon.length === 0 ||
    favicon !== welcomeIcon ||
    !Array.isArray(bridge) ||
    JSON.stringify(bridge) !== JSON.stringify(expectedBridge)
  ) {
    throw new Error(`Renderer shell smoke failed: ${JSON.stringify(shellResult)}`);
  }
  await waitForRendererResult(
    window,
    `(() => {
      const shell = document.querySelector('.wr-ide-shell');
      const workbench = shell?.querySelector('.wr-workbench');
      return shell instanceof HTMLElement && workbench instanceof HTMLElement &&
        shell.querySelector('footer, .wr-status-bar') === null &&
        Math.abs(shell.getBoundingClientRect().bottom - workbench.getBoundingClientRect().bottom) < 1;
    })()`,
    'the full-height workbench without a footer status bar',
    (value) => value === true,
  );
  smokeLog('renderer footer removal passed: full-height workbench');
  const applicationMenu = Menu.getApplicationMenu();
  if (
    applicationMenu === null ||
    applicationMenu.items.some((item) => item.label === 'Component')
  ) {
    throw new Error('The application menu must omit the unused Component section.');
  }
  smokeLog('renderer application menu cleanup passed: Component absent');
  smokeLog('renderer shell passed');
  await clickRendererControl(window, '.wr-activity-bar [aria-label="Extensions"]', 'Extensions');
  await waitForRendererResult(
    window,
    `(() => {
      const store = document.querySelector('[data-extension-store][open]');
      return store?.querySelector('[aria-label="Search extensions"]') === document.activeElement &&
        store.querySelector('[data-install-extension-file]')?.disabled === true &&
        store.querySelector('[data-extension-section="discover"]')?.getAttribute('aria-pressed') === 'true';
    })()`,
    'extension discovery without an open project',
    (value) => value === true,
  );
  const waitForGitHubSignIn = (view: 'mine' | 'account') =>
    waitForRendererResult(
      window,
      `(() => {
        const panel = document.querySelector('[data-extension-authoring][data-view="${view}"]');
        const clientId = panel?.querySelector('[data-extension-client-id]');
        return clientId instanceof HTMLInputElement && clientId.type === 'text' &&
          !clientId.disabled && panel.querySelector('[data-extension-sign-in]') instanceof HTMLButtonElement &&
          !panel.querySelector('input[type="password"]');
      })()`,
      'the signed-out GitHub publisher panel in ' + view,
      (value) => value === true,
    );
  await clickRendererControl(window, '[data-store-my-extensions]', 'My Extensions from the store');
  await waitForGitHubSignIn('mine');
  await clickRendererControl(window, '[data-extension-close]', 'Close My Extensions');
  await clickRendererControl(
    window,
    '[data-extension-store][open] [data-create-extension]',
    'Create Extension',
  );
  await clickRendererControl(window, '[data-extension-kind="nonvisual"]', 'Nonvisual Component');
  await waitForRendererResult(
    window,
    `document.querySelector('[data-extension-kind="nonvisual"]')?.getAttribute('aria-pressed') === 'true'`,
    'the nonvisual template selection',
    (value) => value === true,
  );
  await clickRendererControl(window, '[data-extension-close]', 'Close extension wizard');
  await clickRendererControl(
    window,
    '[data-extension-store][open] [aria-label="Close Extensions"]',
    'Close Extensions',
  );
  await waitForRendererResult(
    window,
    `document.querySelector('[data-extension-store]') === null`,
    'extension store closed',
    (value) => value === true,
  );
  const tools = applicationMenuEntries(window, 'Tools');
  for (const label of [
    'Open Extension',
    'My Extensions',
    'Publish Extension',
    'GitHub Publisher Account',
  ]) {
    if (!tools.some((entry) => entry.label.startsWith(label)))
      throw new Error('Missing Tools > ' + label + '.');
  }
  const createExtension = tools.find((entry) => entry.label.startsWith('Create Extension'));
  if (!createExtension) throw new Error('Missing Tools > Create Extension.');
  activateMenuItem(window, 'Tools', createExtension.index);
  await clickRendererControl(
    window,
    '[data-extension-kind="visual"][aria-pressed="true"]',
    'the default visual component template from Tools',
  );
  await clickRendererControl(window, '[data-extension-account]', 'GitHub Publisher Account');
  await waitForGitHubSignIn('account');
  await clickRendererControl(window, '[data-extension-publish]', 'Publish Extension');
  await waitForRendererResult(
    window,
    `document.querySelector('[data-extension-authoring][data-view="publish"] [data-extension-open]') instanceof HTMLButtonElement`,
    'opening a source folder from Publish Extension',
    (value) => value === true,
  );
  await clickRendererControl(window, '[data-extension-close]', 'Close extension wizard from Tools');
  smokeLog(
    'renderer GitHub publisher navigation passed: My Extensions, account and publish controls',
  );
  smokeLog('renderer Extensions navigation passed: activity bar, store, Tools and both templates');
  await waitForRendererResult(
    window,
    `(() => {
    const bar = document.querySelector('.wr-window-titlebar');
    const content = document.querySelector('.wr-window-content');
    const toolbar = document.querySelector('.wr-workbench');
    if (!(bar instanceof HTMLElement) || !(content instanceof HTMLElement) || !(toolbar instanceof HTMLElement)) return false;
    const bounds = bar.getBoundingClientRect();
    const menu = bar.querySelector('.wr-window-menu');
    const buttons = [...bar.querySelectorAll('[role="menuitem"]')];
    const rightEdge = bounds.right - parseFloat(getComputedStyle(bar).paddingRight);
    return bounds.top === 0 && bounds.height === 32 &&
      bar.querySelector('.wr-window-caption') === null &&
      getComputedStyle(bar).getPropertyValue('-webkit-app-region') === 'drag' &&
      Math.abs(toolbar.getBoundingClientRect().top - bounds.bottom) < 1 &&
      Math.abs(content.getBoundingClientRect().bottom - innerHeight) < 1 &&
      (globalThis.webrad.platform === 'darwin' ? menu === null :
        menu instanceof HTMLElement && getComputedStyle(menu).getPropertyValue('-webkit-app-region') === 'no-drag' &&
        buttons.map(button => button.textContent).join(',') === 'File,Edit,Search,View,Project,Run,Tools,Preferences,Help' &&
        buttons.every(button => button.getBoundingClientRect().right <= rightEdge &&
          ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']
            .every(corner => parseFloat(getComputedStyle(button)[corner]) === 0)));
  })()`,
    'the compact title bar and native controls clearance',
    (value) => value === true,
  );
  if (process.platform !== 'darwin') {
    if (window.isMenuBarVisible()) throw new Error('The native menu must not occupy a second row.');
    window.webContents.focus();
    sendRendererKey(window, 'Alt');
    await waitForRendererResult(
      window,
      `document.activeElement?.closest('.wr-window-menu') !== null`,
      'keyboard access to the title bar menu',
      (value) => value === true,
    );
    sendRendererKey(window, 'End');
    await waitForRendererResult(
      window,
      `document.activeElement?.textContent === 'Help'`,
      'keyboard navigation to the last menu, Help',
      (value) => value === true,
    );
    sendRendererKey(window, 'Left');
    await waitForRendererResult(
      window,
      `document.activeElement?.textContent === 'Preferences'`,
      'keyboard navigation to Preferences',
      (value) => value === true,
    );
    const submenu = applicationMenu.items.find((item) => item.label === 'Help')?.submenu;
    if (submenu === undefined) throw new Error('Missing native Help menu.');
    const point = (await window.webContents.executeJavaScript(
      `(() => {
      const button = document.querySelector('.wr-window-menu button:last-child');
      if (!(button instanceof HTMLButtonElement) || button.disabled) throw new Error('Help menu unavailable.');
      const rect = button.getBoundingClientRect();
      const x = Math.round(rect.left + rect.width / 2);
      const y = Math.round(rect.top + rect.height / 2);
      if (!button.contains(document.elementFromPoint(x, y))) throw new Error('Help menu is obscured.');
      return { x, y };
    })()`,
      true,
    )) as { x: number; y: number };
    window.webContents.sendInputEvent({ type: 'mouseMove', ...point });
    window.webContents.sendInputEvent({
      type: 'mouseDown',
      ...point,
      button: 'left',
      clickCount: 1,
    });
    window.webContents.sendInputEvent({
      type: 'mouseUp',
      ...point,
      button: 'left',
      clickCount: 1,
    });
    await waitForRendererResult(
      window,
      `document.querySelector('.wr-window-dropdown:popover-open')?.textContent.includes('Documentation')`,
      'visible Help menu',
      (value) => value === true,
    );
    sendRendererKey(window, 'Escape');
    await waitForRendererResult(
      window,
      `document.querySelector('.wr-window-dropdown') === null`,
      'title bar menu dismissal',
      (value) => value === true,
    );
    sendRendererKey(window, 'Escape');
  }
  smokeLog(
    'renderer compact title bar passed: 32px, native controls clearance, menu and keyboard access',
  );

  const shortcutItem = applicationMenu.items
    .find((item) => item.label === 'Preferences')
    ?.submenu?.items.find((item) => item.label === 'Keyboard Shortcuts');
  if (!shortcutItem?.enabled || !shortcutItem.visible)
    throw new Error('Missing Keyboard Shortcuts menu.');
  if (process.platform === 'darwin') {
    shortcutItem.click(shortcutItem, window, {});
  } else {
    await clickRendererControl(window, '.wr-window-menu button:nth-last-child(2)', 'Preferences');
    await waitForRendererResult(
      window,
      `document.querySelector('.wr-window-dropdown:popover-open button')?.textContent.startsWith('Keyboard Shortcuts')`,
      'Keyboard Shortcuts menu item',
      (value) => value === true,
    );
    await clickRendererControl(
      window,
      '.wr-window-dropdown button:first-child',
      'Keyboard Shortcuts',
    );
  }
  const shortcutButton = `document.querySelector('.wr-shortcuts [data-shortcut="preferences.shortcuts"] .wr-shortcut-key')`;
  const shortcutReady = (expression: string, description: string) =>
    waitForRendererResult(window, expression, description, (value) => value === true);
  await shortcutReady(`${shortcutButton} != null`, 'shortcut preferences');
  await window.webContents.executeJavaScript(
    `${shortcutButton}.focus(); ${shortcutButton}.click()`,
    true,
  );
  await shortcutReady(`${shortcutButton}.getAttribute('aria-pressed') === 'true'`, 'key recording');
  window.webContents.focus();
  sendRendererKey(window, 'F9');
  await shortcutReady(
    `document.querySelector('.wr-shortcuts [role="status"]')?.textContent.includes('Build and Run Preview')`,
    'conflicting shortcut warning',
  );
  sendRendererKey(window, 'F7');
  await shortcutReady(`${shortcutButton}.textContent === 'F7'`, 'shortcut reassignment');
  const saveShortcuts = async (): Promise<void> => {
    await window.webContents.executeJavaScript(
      `document.querySelector('.wr-shortcuts .primary').click()`,
      true,
    );
    await shortcutReady(`!document.querySelector('.wr-shortcuts')`, 'shortcut preferences save');
  };
  await saveShortcuts();
  sendRendererKey(window, 'F7');
  await shortcutReady(
    `${shortcutButton}?.textContent === 'F7'`,
    'reopening preferences with the saved shortcut',
  );
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-shortcuts [aria-label="Reset Keyboard Shortcuts shortcut"]').click()`,
    true,
  );
  await shortcutReady(`${shortcutButton}.textContent.endsWith('+Alt+K')`, 'restored shortcut');
  await saveShortcuts();
  smokeLog('renderer keyboard shortcuts passed: conflict, rebind, reopen and reset');

  await runBugReportSmoke(window);
  smokeLog('renderer bug report and documentation browser links passed');
  const loadedIcon = await waitForRendererString(
    window,
    `(() => {
      const icon = document.querySelector('img.wr-welcome-mark');
      return icon instanceof HTMLImageElement && icon.complete && icon.naturalWidth > 0 ? icon.src : '';
    })()`,
    'the WebRAD application icon',
  );
  if (loadedIcon !== welcomeIcon) throw new Error('Renderer application icons do not match.');
  smokeLog('renderer application icon passed');

  window.webContents.send('webrad:menu-command', 'help.about');
  await waitForRendererResult(
    window,
    `(() => {
const dialog = document.querySelector('[role="dialog"]');
const icon = dialog?.querySelector('img');
const bounds = dialog?.getBoundingClientRect();
const website = dialog?.querySelector('a.wr-about-website');
const address = website?.querySelector('span');
const websiteBounds = website?.getBoundingClientRect();
const addressBounds = address?.getBoundingClientRect();
return dialog?.textContent?.includes('About WebRAD') === true &&
dialog.textContent.includes('Powered by') && dialog.textContent.includes('Atentor') &&
dialog.querySelector('a[href="https://atentor.com"]') !== null &&
dialog.querySelector('a.wr-about-website[href="https://webrad.atentor.com"]') !== null &&
websiteBounds !== undefined && addressBounds !== undefined &&
Math.abs((websiteBounds.left + websiteBounds.right) - (addressBounds.left + addressBounds.right)) < 2 &&
dialog.textContent.includes('Version ') && bounds !== undefined && bounds.width > 0 && bounds.height > 0 &&
getComputedStyle(dialog).boxShadow === 'none' &&
icon instanceof HTMLImageElement && icon.complete && icon.naturalWidth > 0 &&
document.querySelector('.wr-ide-modal-host')?.inert === true && dialog.contains(document.activeElement);
})()`,
    'the visible About WebRAD modal',
    (value) => value === true,
  );
  await clickRendererControl(window, '[aria-label="Close About WebRAD"]', 'Close About WebRAD');
  await waitForRendererResult(
    window,
    `document.querySelector('[role="dialog"]') === null && document.querySelector('.wr-ide-modal-host')?.inert === false`,
    'the closed About WebRAD modal',
    (value) => value === true,
  );
  smokeLog('renderer About WebRAD modal passed');
  await clickRendererControl(window, 'button[aria-label="Project Explorer"]', 'Empty Explorer');
  await waitForRendererResult(
    window,
    `document.querySelector('button[aria-label="Delete selected project item"]')?.disabled === true`,
    'disabled Explorer deletion without a project',
    (value) => value === true,
  );
  await clickRendererControl(window, 'button[aria-label="Builder"]', 'Return to Builder');
  smokeLog('renderer empty Explorer passed: deletion disabled without a project');
  window.webContents.send('webrad:menu-command', 'project.addPage');
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-new-project-dialog')?.textContent.includes('requires a project')`,
    'Add Page guidance before opening a project',
    (value) => value === true,
  );
  await clickRendererControl(
    window,
    '[aria-label="Close new project dialog"]',
    'Cancel guided creation',
  );
  await clickRendererControl(window, '[aria-label="Explore an example"]', 'Explore an example');
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-new-project-dialog input[value="aurora-workspace"]')?.checked === true`,
    'the preselected tutorial',
    (value) => value === true,
  );
  await clickRendererControl(
    window,
    '[aria-label="Close new project dialog"]',
    'Cancel example creation',
  );
  smokeLog('renderer Welcome guidance passed: Add Page and preselected example');
  await clickRendererControl(
    window,
    '.wr-welcome-action[aria-label="New Project"]',
    'New Project welcome action',
  );
  smokeLog('renderer welcome project actions passed: New Project click');
  await waitForRendererResult(
    window,
    `(() => {
      const dialog = document.querySelector('.wr-new-project-dialog');
      const blank = dialog?.querySelector('input[value="blank"]');
      const template = dialog?.querySelector('input[value="aurora-workspace"]');
      const cards = [...(dialog?.querySelectorAll('.wr-project-template-grid .wr-project-template-card') ?? [])];
      const theme = dialog?.querySelector('select[name="project-theme"]');
      const bounds = dialog?.getBoundingClientRect();
      const options = dialog?.querySelector('.wr-new-project-options');
      const optionsBounds = options?.getBoundingClientRect();
      const details = dialog?.querySelector('.wr-new-project-details');
      const detailsBounds = details?.getBoundingClientRect();
      const name = details?.querySelector('input[type="text"]');
      const actions = details?.querySelector('.wr-modal-actions')?.getBoundingClientRect();
      const nameBounds = name?.getBoundingClientRect();
      const themeBounds = theme?.getBoundingClientRect();
      const previewBounds = details?.querySelector('.wr-project-theme-preview')?.getBoundingClientRect();
      if (!dialog || !bounds || !options || !optionsBounds || !detailsBounds ||
          !actions || !nameBounds || !themeBounds || !previewBounds) return { mounted: false };
      const templateText = dialog.textContent;
      const themeValues = theme instanceof HTMLSelectElement ? Array.from(theme.options, option => option.value) : [];
      const boxShadow = getComputedStyle(dialog).boxShadow;
      const checks = {
        shadowFree: boxShadow === 'none',
        templates: blank instanceof HTMLInputElement && blank.checked && template instanceof HTMLInputElement &&
          cards.length === 2 && cards.every(card => card.getBoundingClientRect().width > 100) &&
          dialog.querySelector('.wr-template-sidebar .wr-template-user') !== null &&
          ['Examples & Tutorial', 'Learn WebRAD with editable examples', 'API requests', '13 pages',
            'RestGO accounts', 'reusable menus'].every(text => templateText.includes(text)),
        combobox: theme instanceof HTMLSelectElement &&
          theme.labels[0]?.querySelector('span')?.textContent === 'Application theme' &&
          themeValues.join(',') === 'aurora,prism,flat,webrad,youtube,flat-crm,vivid-crm,marketplace' && theme.value === 'aurora' &&
          [...theme.options].find(option => option.value === 'flat-crm')?.textContent === 'Flat CRM' &&
          [...theme.options].find(option => option.value === 'vivid-crm')?.textContent === 'Vivid CRM' &&
          [...theme.options].find(option => option.value === 'marketplace')?.textContent === 'Marketplace',
        previews: dialog.querySelectorAll('.wr-project-theme-sample').length === 2 &&
          dialog.querySelectorAll('.wr-project-template-preview[data-theme="aurora"]').length === 2,
        viewport: bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 &&
          bounds.bottom <= innerHeight && bounds.width <= 600,
        fullTemplates: getComputedStyle(options).overflowY === 'visible' &&
          options.scrollHeight === options.clientHeight &&
          cards.every(card => card.getBoundingClientRect().bottom <= optionsBounds.bottom) &&
          optionsBounds.bottom <= detailsBounds.top,
        enlargedThemePreview: previewBounds.height >= 58 && previewBounds.width >= 140 &&
          previewBounds.left >= themeBounds.right && previewBounds.right <= detailsBounds.right &&
          previewBounds.bottom < actions.top,
        actions: actions.height > 0 && actions.bottom <= bounds.bottom,
        fields: nameBounds.top > bounds.top && nameBounds.bottom < actions.top &&
          themeBounds.height === nameBounds.height && themeBounds.bottom < actions.top &&
          (innerWidth <= 480 ? themeBounds.top > nameBounds.bottom : Math.abs(themeBounds.top - nameBounds.top) < 1),
        focus: name instanceof HTMLInputElement && name.getAttribute('aria-invalid') === 'false' &&
          name === document.activeElement && document.querySelector('.wr-ide-modal-host')?.inert === true,
      };
      return Object.values(checks).every(Boolean) || {
        checks, boxShadow, themeValues, viewport: [innerWidth, innerHeight], dialog: bounds.toJSON(),
        options: optionsBounds.toJSON(), details: detailsBounds.toJSON(), preview: previewBounds.toJSON(),
        name: nameBounds.toJSON(), theme: themeBounds.toJSON(), actions: actions.toJSON(),
      };
    })()`,
    'the scroll-free project chooser with full template cards and a larger theme preview',
    (value) => value === true,
  );
  const flatProject = createProjectFromTemplate('FlatThemeSmoke', 'blank', 'flat').project;
  const flatColors = flatProject.settings.themes.colors;
  if (
    flatColors.primary.light !== '#3777da' ||
    flatColors['primary-hover'].light !== '#5694e8' ||
    flatColors.primary.dark !== '#3777da' ||
    flatColors['primary-hover'].dark !== '#5694e8' ||
    flatColors['primary-active'].dark !== flatColors['primary-active'].light ||
    flatColors['on-primary'].light !== '#ffffff' ||
    flatColors['on-primary'].dark !== '#ffffff' ||
    flatColors['on-accent'].light !== '#ffffff' ||
    flatColors['on-accent'].dark !== '#ffffff'
  ) {
    throw new Error('Flat did not materialize its blue button fills and brighter hover colors.');
  }
  for (const style of flatProject.styles) {
    if (style.componentType === 'WebButton' && style.states.base.fontWeight !== 'normal') {
      throw new Error('Flat buttons did not materialize their normal text weight.');
    }
    const buttonIconSize = style.states.base.buttonIconSize;
    if (
      style.componentType === 'WebButton' &&
      (typeof buttonIconSize !== 'object' ||
        !('value' in buttonIconSize) ||
        buttonIconSize.value !== 22 ||
        buttonIconSize.unit !== 'px')
    ) {
      throw new Error('Flat buttons did not materialize their 22px icons.');
    }
    for (const properties of [
      ...Object.values(style.states),
      ...Object.values(style.themeOverrides ?? {}).flatMap((states) =>
        states === undefined ? [] : Object.values(states),
      ),
    ]) {
      if (properties === undefined) continue;
      for (const [radius, expectedRadius] of [
        [properties.borderRadius, ['WebPanel', 'WebButton'].includes(style.componentType) ? 8 : 6],
        [properties.dataGridButtonBorderRadius, 8],
      ] as const) {
        if (
          radius !== undefined &&
          (typeof radius !== 'object' ||
            !('value' in radius) ||
            radius.value !== expectedRadius ||
            radius.unit !== 'px')
        ) {
          throw new Error('Flat card/button corners must be 8px and other control corners 6px.');
        }
      }
    }
  }
  const tutorial = createProjectFromTemplate('TutorialSmoke', 'aurora-workspace');
  const htmlExample = tutorial.project.pages
    .find((page) => page.name === 'Media')
    ?.components.find((component) => component.name === 'EmbeddedHtml');
  if (
    htmlExample?.type !== 'WebHtml' ||
    typeof htmlExample.props.html !== 'string' ||
    !htmlExample.props.html.includes('Make this space your own.')
  ) {
    throw new Error('Examples & Tutorial did not materialize its editable HTML example.');
  }
  const graphQLExample = tutorial.project.pages
    .find((page) => page.name === 'RestGoSession')
    ?.components.find((component) => component.name === 'DemoGraphQLClient');
  if (graphQLExample?.type !== 'WebGraphQLClient') {
    throw new Error('Examples & Tutorial did not include the RestGo GraphQL Client.');
  }
  const filesExample = tutorial.project.pages.find((page) => page.name === 'Files');
  const downloadService = filesExample?.components.find(
    (component) => component.name === 'DownloadService',
  );
  const downloadButton = filesExample?.components.find(
    (component) => component.name === 'DownloadSampleButton',
  );
  if (
    downloadService?.type !== 'WebFileDownload' ||
    downloadService.events.OnPercentChange !== 'DownloadProgressChanged' ||
    downloadButton?.events.OnClick !== 'DownloadSample'
  ) {
    throw new Error('Examples & Tutorial did not wire its local File Download example.');
  }
  smokeLog('renderer Aurora File Download example passed: button and progress bindings');
  const timerExample = tutorial.project.pages.find((page) => page.name === 'Timer');
  const demoDialog = timerExample?.components.find(
    (component) => component.name === 'DemoMessageDialog',
  );
  const demoDialogButton = timerExample?.components.find(
    (component) => component.name === 'ShowConfirmation',
  );
  if (
    demoDialog?.type !== 'WebMessageDialog' ||
    demoDialog.props.buttonSet !== 'yes-no-cancel' ||
    demoDialogButton?.events.OnClick !== 'ConfirmMessage' ||
    !tutorial.project.styles.some(
      (style) => style.id === demoDialog.styleId && style.componentType === 'WebMessageDialog',
    )
  ) {
    throw new Error('Examples & Tutorial did not wire its styled Message Dialog example.');
  }
  smokeLog(
    'renderer Aurora Message Dialog example passed: Warning preset, launcher and Default style',
  );
  const dataExample = tutorial.project.pages.find((page) => page.name === 'Data');
  const quickLinksAnchor = dataExample?.components.find((node) => node.name === 'OpenQuickLinks');
  const quickLinksMenu = dataExample?.components.find((node) => node.name === 'QuickLinksMenu');
  if (quickLinksAnchor?.type !== 'WebButton' || quickLinksMenu?.type !== 'WebFloatingMenu') {
    throw new Error('Examples & Tutorial did not include its Floating Menu and anchor button.');
  }
  const quickLinks = parseWebFloatingMenuConfiguration(quickLinksMenu.props.configuration);
  if (
    dataExample?.components.find((node) => node.name === 'DemoPageTabs')?.props
      .openHostMenuInTabs !== false
  )
    throw new Error('The tutorial must preserve full-page host navigation.');
  const formsPage = tutorial.project.pages.find((page) => page.name === 'Forms');
  if (
    quickLinks.anchorComponentId !== quickLinksAnchor.id ||
    !quickLinks.items.some((item) => item.page === formsPage?.id)
  ) {
    throw new Error('Examples & Tutorial did not wire its Floating Menu anchor and page links.');
  }
  smokeLog('renderer Aurora Floating Menu example passed: anchor button and project page link');
  for (const themeId of [
    'prism',
    'flat',
    'webrad',
    'youtube',
    'flat-crm',
    'vivid-crm',
    'marketplace',
    'aurora',
  ] as const) {
    const crm = themeId === 'flat-crm' || themeId === 'vivid-crm';
    for (const templateId of ['blank', 'aurora-workspace'] as const) {
      const project = createProjectFromTemplate('AlignmentSmoke', templateId, themeId).project;
      if (themeId === 'aurora')
        assertAuroraStyleLibrary(project, templateId === 'aurora-workspace');
      const { colors: themeColors } = project.settings.themes;
      if (
        themeColors.background.dark !== '#17181b' ||
        themeColors['background-end'].dark !== '#17181b' ||
        themeColors.surface.dark !== '#222326' ||
        themeColors['surface-end'].dark !== '#292a2e' ||
        themeColors.input.dark !== '#1d1f23' ||
        themeColors['input-end'].dark !== '#1d1f23' ||
        themeColors.border.dark !== '#3b3d42' ||
        themeColors.overlay.dark !== '#111216' ||
        themeColors['media-background'].dark !== '#111216' ||
        themeColors['media-background-end'].dark !== '#111216' ||
        themeColors['scrollbar-track'].dark !== '#17181b'
      ) {
        throw new Error(`${themeId}/${templateId} must use the shared Dark graphite surfaces.`);
      }
      const button = project.styles.find(
        (style) => style.componentType === 'WebButton' && style.preset === 'default',
      );
      if (
        button?.states.base.justifyContent !== 'center' ||
        button.states.base.textAlign !== 'center' ||
        button.states.base.buttonIconPosition !== 'left'
      ) {
        throw new Error('Project templates must center button icons and text.');
      }
      const iconSize = button.states.base.buttonIconSize;
      if (
        button.states.base.fontWeight !== 'normal' ||
        button.states.base.fontFamily !== 'roboto' ||
        typeof button.states.base.fontSize !== 'object' ||
        !('value' in button.states.base.fontSize) ||
        button.states.base.fontSize.value !== 15 ||
        button.states.base.fontSize.unit !== 'px' ||
        typeof button.states.base.lineHeight !== 'object' ||
        !('value' in button.states.base.lineHeight) ||
        button.states.base.lineHeight.value !== 20 ||
        button.states.base.lineHeight.unit !== 'px' ||
        typeof iconSize !== 'object' ||
        !('value' in iconSize) ||
        iconSize.value !== 22 ||
        iconSize.unit !== 'px'
      ) {
        throw new Error('All themes must keep normal button text and 22px icons.');
      }
      assertDefaultButtonHover(button, project.settings.themes, themeId, templateId);
      if (
        themeId === 'prism' &&
        (project.settings.themes.colors['primary-hover'].light !== '#8b5cf6' ||
          project.settings.themes.colors['accent-hover'].light !== '#d12d74')
      ) {
        throw new Error('Prism Light must brighten its violet and coral hover colors.');
      }
      if (
        themeId === 'webrad' &&
        (button.states.active.backgroundColor === button.states.hover.backgroundColor ||
          button.states.active.backgroundColor === button.states.base.backgroundColor)
      ) {
        throw new Error('WebRAD buttons must distinguish pressed, hover and normal fills.');
      }
      if (themeId === 'youtube') {
        const colors = project.settings.themes.colors;
        const defaultIcon = project.styles.find(
          (style) => style.componentType === 'WebIcon' && style.preset === 'default',
        );
        const tonalIcon = project.styles.find(
          (style) => style.name === YOUTUBE_STYLE_NAMES.tonalIcon,
        );
        const tonalChart = project.styles.find(
          (style) => style.name === YOUTUBE_STYLE_NAMES.tonalCharts,
        );
        if (
          defaultIcon?.states.base.textColor !== 'var(--wr-theme-text)' ||
          tonalIcon?.states.hover.backgroundColor === undefined ||
          tonalChart?.states.base.chartPointOpacity !== 30
        ) {
          throw new Error('YouTube must seed reusable icon and chart styles.');
        }
        const buttonFills = [button.states.base, button.states.hover, button.states.active].map(
          (state) => state.backgroundColor,
        );
        if (
          colors.background.light !== '#ffffff' ||
          colors.primary.light !== '#065fd4' ||
          colors.primary.dark !== '#3ea6ff' ||
          buttonFills.some((fill) => fill === undefined) ||
          new Set(buttonFills).size !== 3
        ) {
          throw new Error(
            'YouTube projects must materialize both palettes and three button fills.',
          );
        }
        if (templateId === 'aurora-workspace') {
          const menu = project.reusableElements
            .find((definition) => definition.name === 'AuroraMenu')
            ?.components.find((node) => node.type === 'WebMenu');
          const { appearance, items } = parseWebMenuConfiguration(menu?.props.configuration);
          if (
            appearance.background !== 'var(--wr-theme-background)' ||
            appearance.activeForeground !== 'var(--wr-theme-text)' ||
            appearance.accent !== 'var(--wr-theme-text-muted)' ||
            items[2]?.icon !== 'chart-no-axes-column'
          ) {
            throw new Error('The YouTube tutorial menu must use neutral project colors.');
          }
          const data = project.pages.find((page) => page.name === 'Data');
          const line = data?.components.find((node) => node.name === 'ProjectsChart');
          const bars = data?.components.find((node) => node.name === 'ProjectsBarChart');
          const favorite = project.pages
            .find((page) => page.name === 'Media')
            ?.components.find((node) => node.name === 'FavoriteIcon');
          const lineConfig = ChartsConfigurationSchema.parse(line?.props.chartsConfig);
          const barConfig = ChartsConfigurationSchema.parse(bars?.props.chartsConfig);
          if (
            lineConfig.type !== 'line' ||
            barConfig.type !== 'bar' ||
            barConfig.series[0]?.color !== '#615bff' ||
            bars?.styleId !== tonalChart.id ||
            favorite?.styleId !== tonalIcon.id
          ) {
            throw new Error(
              'The YouTube tutorial must demonstrate both chart plots and the icon style.',
            );
          }
        }
      }
      if (crm) {
        const variants = new Map(
          project.styles
            .filter((style) => style.preset === undefined)
            .map((style) => [style.name, style] as const),
        );
        for (const [name, componentType] of [
          ['Button Outline', 'WebButton'],
          ['Button Quiet', 'WebButton'],
          ['Button Destructive', 'WebButton'],
          ['Panel Accent', 'WebPanel'],
          ['Panel Success', 'WebPanel'],
          ['Panel Warning', 'WebPanel'],
          ['Label New', 'WebLabel'],
          ['Label Won', 'WebLabel'],
          ['Label Pending', 'WebLabel'],
          ['Label Lost', 'WebLabel'],
        ] as const) {
          if (variants.get(name)?.componentType !== componentType) {
            throw new Error(`${themeId} must seed an editable ${name} style for ${componentType}.`);
          }
        }
        for (const [name, tint] of [
          ['Panel Accent', 'accent'],
          ['Panel Success', 'success'],
          ['Panel Warning', 'warning'],
        ] as const) {
          const panel = variants.get(name);
          if (
            panel?.states.base.backgroundColor !== `var(--wr-theme-custom-crm-${tint}-surface)` ||
            panel.themeOverrides?.dark?.base?.backgroundColor !== 'var(--wr-theme-surface-end)'
          ) {
            throw new Error(
              `${themeId} ${name} must use its Light tint and the raised Dark surface.`,
            );
          }
        }
        for (const [name, tint, flatColor, vividColor] of [
          ['Label Won', 'success', '#1a3a35', '#1e4130'],
          ['Label Pending', 'warning', '#3d3027', '#493723'],
          ['Label Lost', 'danger', '#44243a', '#462737'],
        ] as const) {
          const label = variants.get(name);
          const tintId = `crm-${tint}-surface`;
          const color = project.settings.themes.customColors.find((entry) => entry.id === tintId);
          if (
            label?.states.base.backgroundColor !== `var(--wr-theme-custom-${tintId})` ||
            color?.dark !== (themeId === 'flat-crm' ? flatColor : vividColor)
          ) {
            throw new Error(`${themeId} ${name} must retain its Dark status tint.`);
          }
        }
        const outline = variants.get('Button Outline');
        const outlineRing = outline?.states.focus.ringWidth;
        const buttonFills = [button.states.base, button.states.hover, button.states.active].map(
          (state) => state.backgroundColor,
        );
        const { colors, customColors } = project.settings.themes;
        if (
          buttonFills.some((fill) => fill === undefined || fill === 'transparent') ||
          new Set(buttonFills).size !== 3 ||
          button.states.base.backgroundGradient !== undefined ||
          button.states.base.buttonIconColor !== undefined ||
          outline?.states.base.backgroundColor !== 'transparent' ||
          outline.states.base.borderColor !== 'var(--wr-theme-primary)' ||
          outline.states.focus.ringColor === undefined ||
          typeof outlineRing !== 'object' ||
          !('value' in outlineRing) ||
          outlineRing.value <= 0
        ) {
          throw new Error(
            `${themeId} must have distinct filled action states and an outline focus ring.`,
          );
        }
        if (themeId === 'vivid-crm') {
          const actionFill = customColors.find((color) => color.id === 'crm-action-fill');
          const actionInk = customColors.find((color) => color.id === 'crm-action-ink');
          if (
            colors.text.light !== '#323c32' ||
            colors.heading.light !== '#323c32' ||
            colors['text-muted'].light !== '#5a645a' ||
            actionFill?.light !== '#33820d' ||
            actionFill.dark !== '#357d26' ||
            actionInk?.light !== '#ffffff' ||
            actionInk.dark !== '#ffffff' ||
            button.states.base.textColor !== 'var(--wr-theme-custom-crm-action-ink)' ||
            buttonFills[0] !== 'var(--wr-theme-custom-crm-action-fill)' ||
            buttonFills[1] !== 'var(--wr-theme-custom-crm-action-hover)' ||
            buttonFills[2] !== 'var(--wr-theme-custom-crm-action-pressed)'
          ) {
            throw new Error(
              'Vivid CRM must keep neutral Light text and white button captions and icons.',
            );
          }
        } else {
          const darkButton = button.themeOverrides?.dark;
          if (
            colors.primary.light !== '#5b3bd9' ||
            colors.primary.dark !== '#b8a7ff' ||
            colors['on-primary'].light !== '#ffffff' ||
            colors['on-primary'].dark !== '#201644' ||
            button.states.base.textColor !== 'var(--wr-theme-on-primary)' ||
            buttonFills[0] !== 'var(--wr-theme-primary)' ||
            darkButton?.base?.textColor !== '#ffffff' ||
            darkButton.base.buttonIconColor !== undefined ||
            darkButton.base.backgroundColor !== '#5d41c4' ||
            darkButton.base.borderColor !== darkButton.base.backgroundColor ||
            darkButton.hover?.backgroundColor !== '#7f5ee7' ||
            darkButton.hover.borderColor !== darkButton.hover.backgroundColor ||
            darkButton.active?.backgroundColor !== '#5638bd' ||
            darkButton.active.borderColor !== darkButton.active.backgroundColor
          ) {
            throw new Error(
              'Flat CRM must keep white button captions and icons with violet Dark action fills.',
            );
          }
        }
        const softIcon = variants.get('Icon Soft');
        const [softLight, softDark] =
          themeId === 'vivid-crm' ? ['#e9f6de', '#263b25'] : ['#eeebff', '#28234a'];
        if (
          softIcon?.componentType !== 'WebIcon' ||
          softIcon.states.base.backgroundColor !== 'var(--wr-theme-surface-muted)' ||
          softIcon.states.base.textColor !== 'var(--wr-theme-primary)' ||
          colors['surface-muted'].light !== softLight ||
          colors['surface-muted'].dark !== softDark
        ) {
          throw new Error(`${themeId} must seed Icon Soft with its palette-linked fill and glyph.`);
        }
        const { borderRadius, paddingTop, paddingRight, paddingBottom, paddingLeft } =
          softIcon.states.base;
        for (const [length, pixels] of [
          [borderRadius, 8],
          [paddingTop, 6],
          [paddingRight, 6],
          [paddingBottom, 6],
          [paddingLeft, 6],
        ] as const) {
          if (
            typeof length !== 'object' ||
            !('value' in length) ||
            length.value !== pixels ||
            length.unit !== 'px'
          ) {
            throw new Error(`${themeId} Icon Soft must have 8px corners and 6px inset.`);
          }
        }
        if (templateId === 'aurora-workspace') {
          const cardIcon = project.reusableElements
            .find((definition) => definition.name === 'FeatureCard')
            ?.components.find((node) => node.name === 'CardIcon');
          if (cardIcon?.styleId !== softIcon.id) {
            throw new Error(`${themeId} must demonstrate Icon Soft in the Overview feature cards.`);
          }
          const overview = project.pages.find((page) => page.id === project.entryPage);
          for (const [name, style] of [
            ['ExploreForms', button],
            ['ExploreData', outline],
            ['ExploreMedia', variants.get('Button Quiet')],
            [
              'WelcomePanel',
              variants.get(themeId === 'vivid-crm' ? 'Panel Success' : 'Panel Accent'),
            ],
            ['NewLeadBadge', variants.get('Label New')],
            ['WonDealBadge', variants.get('Label Won')],
            ['FollowUpBadge', variants.get('Label Pending')],
            ['LostDealBadge', variants.get('Label Lost')],
          ] as const) {
            if (
              style === undefined ||
              overview?.components.find((node) => node.name === name)?.styleId !== style.id
            ) {
              throw new Error(`The ${themeId} tutorial must apply its style to ${name}.`);
            }
          }
        }
      }
      if (themeId === 'marketplace') {
        const { colors, customColors } = project.settings.themes;
        const actionFill = customColors.find((color) => color.id === 'market-action-fill');
        if (
          actionFill?.light !== '#2254d6' ||
          actionFill.dark !== '#345cdc' ||
          colors.primary.dark !== '#a9c2ff' ||
          button.states.base.backgroundColor !== 'var(--wr-theme-custom-market-action-fill)' ||
          button.states.hover.backgroundColor !== 'var(--wr-theme-custom-market-action-hover)' ||
          button.states.active.backgroundColor !== 'var(--wr-theme-custom-market-action-pressed)' ||
          button.states.base.textColor !== '#ffffff' ||
          button.states.base.buttonIconColor !== undefined
        ) {
          throw new Error(
            'Marketplace must keep distinct blue action states and white button content.',
          );
        }
        const variants = new Map(
          project.styles
            .filter((style) => style.preset === undefined)
            .map((style) => [style.name, style] as const),
        );
        for (const [name, componentType] of [
          ['Button Outline', 'WebButton'],
          ['Button Offer', 'WebButton'],
          ['Panel Product', 'WebPanel'],
          ['Label New', 'WebLabel'],
          ['Label Sale', 'WebLabel'],
          ['Label Low Stock', 'WebLabel'],
          ['Label In Stock', 'WebLabel'],
          ['Icon Tile', 'WebIcon'],
        ] as const) {
          if (variants.get(name)?.componentType !== componentType) {
            throw new Error(
              `Marketplace must seed an editable ${name} style for ${componentType}.`,
            );
          }
        }
        const tile = variants.get('Icon Tile');
        if (
          tile?.states.base.backgroundColor !== 'var(--wr-theme-surface-muted)' ||
          tile.states.base.textColor !== 'var(--wr-theme-primary)'
        ) {
          throw new Error(
            'Marketplace Icon Tile must use the theme surface and primary icon color.',
          );
        }
        const { borderRadius, paddingTop, paddingRight, paddingBottom, paddingLeft } =
          tile.states.base;
        for (const [length, pixels] of [
          [borderRadius, 10],
          [paddingTop, 7],
          [paddingRight, 7],
          [paddingBottom, 7],
          [paddingLeft, 7],
        ] as const) {
          if (
            typeof length !== 'object' ||
            !('value' in length) ||
            length.value !== pixels ||
            length.unit !== 'px'
          ) {
            throw new Error('Marketplace Icon Tile must have 10px corners and 7px inset.');
          }
        }
        if (templateId === 'aurora-workspace') {
          const overview = project.pages.find((page) => page.id === project.entryPage);
          for (const [name, style, handler] of [
            ['WelcomePanel', variants.get('Panel Product')],
            ['ExploreForms', button, 'OpenForm'],
            ['ExploreData', variants.get('Button Outline'), 'OpenData'],
            ['ExploreMedia', variants.get('Button Offer'), 'OpenMedia'],
            ['NewProductBadge', variants.get('Label New')],
            ['SaleBadge', variants.get('Label Sale')],
            ['LowStockBadge', variants.get('Label Low Stock')],
            ['InStockBadge', variants.get('Label In Stock')],
          ] as const) {
            const component = overview?.components.find((node) => node.name === name);
            if (
              style === undefined ||
              component?.styleId !== style.id ||
              (handler !== undefined && component.events.OnClick !== handler)
            ) {
              throw new Error(
                `The Marketplace tutorial must bind its style and action for ${name}.`,
              );
            }
          }
          const cardIcon = project.reusableElements
            .find((definition) => definition.name === 'FeatureCard')
            ?.components.find((node) => node.name === 'CardIcon');
          if (cardIcon?.styleId !== tile.id || cardIcon.props.icon !== 'shopping-bag') {
            throw new Error(
              'Marketplace must show its shopping bag Icon Tile in the reusable cards.',
            );
          }
        }
      }
      const card = project.styles.find(
        (style) => style.componentType === 'WebPanel' && style.preset === 'default',
      );
      const grid = project.styles.find(
        (style) => style.componentType === 'WebDataGrid' && style.preset === 'default',
      );
      for (const [radius, expectedRadius] of [
        [button.states.base.borderRadius, themeId === 'youtube' ? 24 : 8],
        [
          card?.states.base.borderRadius,
          themeId === 'youtube' || themeId === 'marketplace' ? 12 : crm ? 10 : 8,
        ],
        [
          grid?.states.base.dataGridButtonBorderRadius,
          themeId === 'youtube' ? 18 : crm || themeId === 'marketplace' ? 6 : 8,
        ],
      ] as const) {
        if (
          typeof radius !== 'object' ||
          !('value' in radius) ||
          radius.value !== expectedRadius ||
          radius.unit !== 'px'
        ) {
          throw new Error(
            'Project templates must use the card and button radii of the selected preset.',
          );
        }
      }
    }
    await window.webContents.executeJavaScript(`(() => {
      const select = document.querySelector('.wr-project-creation-dialog select[name="project-theme"]');
      if (!(select instanceof HTMLSelectElement) || select.disabled) {
        throw new Error('Missing enabled Application theme combobox.');
      }
      select.focus();
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${JSON.stringify(themeId)});
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await waitForRendererResult(
      window,
      `(() => {
        const dialog = document.querySelector('.wr-project-creation-dialog');
        const theme = dialog?.querySelector('select[name="project-theme"]');
        const previews = [...(dialog?.querySelectorAll('.wr-project-template-preview') ?? [])];
        const themePreview = dialog?.querySelector('.wr-project-theme-preview');
        const samples = [...(themePreview?.querySelectorAll('.wr-project-theme-sample') ?? [])];
        const surfaces = samples.map(sample => sample.querySelector('.wr-project-theme-surface'));
        const sample = surfaces[0]?.querySelector('i');
        const user = dialog?.querySelector('.wr-template-user');
        const options = dialog?.querySelector('.wr-new-project-options');
        const details = dialog?.querySelector('.wr-new-project-details')?.getBoundingClientRect();
        const actions = dialog?.querySelector('.wr-modal-actions')?.getBoundingClientRect();
        if (!(options instanceof HTMLElement) || !(sample instanceof HTMLElement) || !(user instanceof HTMLElement)
          || theme?.value !== ${JSON.stringify(themeId)} || themePreview?.dataset.theme !== theme.value
          || samples.length !== 2 || surfaces.some(surface => !(surface instanceof HTMLElement))) return false;
        const darkSample = getComputedStyle(samples[1]);
        return previews.length === 2 && previews.every(preview => preview.dataset.theme === theme.value)
          && options.scrollHeight === options.clientHeight
          && samples[0].textContent.includes('Light') && samples[1].textContent.includes('Dark')
          && getComputedStyle(samples[0]).color !== darkSample.color
          && darkSample.backgroundColor === 'rgb(23, 24, 27)' && darkSample.backgroundImage === 'none'
          && getComputedStyle(surfaces[1]).backgroundColor === 'rgb(34, 35, 38)'
          && surfaces.every(surface => surface.getBoundingClientRect().width > 20 && getComputedStyle(surface).borderRadius === '8px')
          && (!['flat', 'webrad', 'youtube', 'flat-crm', 'vivid-crm', 'marketplace'].includes(theme.value) || surfaces.every(surface => getComputedStyle(surface).boxShadow === 'none'))
          && (theme.value !== 'youtube' || (
            getComputedStyle(samples[0]).backgroundColor === 'rgb(255, 255, 255)'
            && getComputedStyle(surfaces[1].querySelector('i')).backgroundColor === 'rgb(62, 166, 255)'
            && getComputedStyle(dialog.querySelector('.wr-template-hero i')).backgroundColor === 'rgb(204, 0, 39)'
          ))
          && (['flat-crm', 'vivid-crm', 'marketplace'].includes(theme.value) || getComputedStyle(user).backgroundColor === getComputedStyle(sample).backgroundColor)
          && (theme.value !== 'flat' || (
            previews.every(preview => getComputedStyle(preview).getPropertyValue('--wr-template-radius').trim() === '8px')
            && getComputedStyle(sample).backgroundColor === 'rgb(55, 119, 218)'
            && getComputedStyle(surfaces[0].querySelectorAll('i')[1]).backgroundColor === 'rgb(0, 133, 119)'
            && getComputedStyle(surfaces[1].querySelector('i')).backgroundColor === 'rgb(55, 119, 218)'
            && getComputedStyle(samples[0]).backgroundColor === 'rgb(250, 251, 252)'
            && getComputedStyle(surfaces[0]).backgroundColor === 'rgb(255, 255, 255)'
          ))
          && (theme.value !== 'flat-crm' || (
            previews.every(preview => getComputedStyle(preview).getPropertyValue('--wr-template-radius').trim() === '10px')
            && getComputedStyle(samples[0]).backgroundColor === 'rgb(243, 245, 251)'
            && getComputedStyle(surfaces[0]).backgroundColor === 'rgb(255, 255, 255)'
            && getComputedStyle(sample).backgroundColor === 'rgb(86, 53, 204)'
            && getComputedStyle(surfaces[1].querySelector('i')).backgroundColor === 'rgb(93, 65, 196)'
            && getComputedStyle(surfaces[0].querySelectorAll('i')[1]).backgroundColor === 'rgb(0, 125, 120)'
            && getComputedStyle(surfaces[1].querySelectorAll('i')[1]).backgroundColor === 'rgb(82, 226, 194)'
            && getComputedStyle(user).backgroundColor === 'rgb(91, 59, 217)'
            && getComputedStyle(dialog.querySelector('.wr-template-hero i')).backgroundColor === 'rgb(86, 53, 204)'
          ))
          && (theme.value !== 'vivid-crm' || (
            previews.every(preview => getComputedStyle(preview).getPropertyValue('--wr-template-radius').trim() === '10px')
            && getComputedStyle(samples[0]).backgroundColor === 'rgb(243, 248, 238)'
            && getComputedStyle(samples[0]).color === 'rgb(50, 60, 50)'
            && getComputedStyle(samples[1]).color === 'rgb(227, 235, 226)'
            && getComputedStyle(surfaces[0]).backgroundColor === 'rgb(255, 255, 255)'
            && getComputedStyle(sample).backgroundColor === 'rgb(40, 103, 16)'
            && getComputedStyle(surfaces[1].querySelector('i')).backgroundColor === 'rgb(47, 109, 35)'
            && getComputedStyle(surfaces[0].querySelectorAll('i')[1]).backgroundColor === 'rgb(77, 99, 11)'
            && getComputedStyle(surfaces[1].querySelectorAll('i')[1]).backgroundColor === 'rgb(211, 239, 113)'
            && getComputedStyle(user).backgroundColor === 'rgb(39, 111, 32)'
            && getComputedStyle(dialog.querySelector('.wr-template-hero i')).backgroundColor === 'rgb(40, 103, 16)'
          ))
          && (theme.value !== 'marketplace' || (
            previews.every(preview => getComputedStyle(preview).getPropertyValue('--wr-template-radius').trim() === '12px')
            && getComputedStyle(samples[0]).backgroundColor === 'rgb(245, 247, 252)'
            && getComputedStyle(samples[0]).color === 'rgb(39, 51, 71)'
            && getComputedStyle(samples[1]).color === 'rgb(237, 242, 251)'
            && getComputedStyle(surfaces[0]).backgroundColor === 'rgb(255, 255, 255)'
            && getComputedStyle(sample).backgroundColor === 'rgb(29, 74, 206)'
            && getComputedStyle(surfaces[1].querySelector('i')).backgroundColor === 'rgb(45, 79, 198)'
            && getComputedStyle(surfaces[0].querySelectorAll('i')[1]).backgroundColor === 'rgb(162, 66, 14)'
            && getComputedStyle(surfaces[1].querySelectorAll('i')[1]).backgroundColor === 'rgb(255, 193, 141)'
            && getComputedStyle(user).backgroundColor === 'rgb(34, 84, 214)'
            && getComputedStyle(dialog.querySelector('.wr-template-hero i')).backgroundColor === 'rgb(29, 74, 206)'
          ))
          && details !== undefined && actions !== undefined && actions.height > 0
          && details.top >= 0 && details.bottom <= innerHeight && actions.bottom <= details.bottom;
      })()`,
      `the ${themeId} combobox selection, updated theme previews and visible creation actions`,
      (value) => value === true,
    );
  }
  await clickRendererControl(
    window,
    'input[value="aurora-workspace"]',
    'Examples & Tutorial template',
  );
  await waitForRendererResult(
    window,
    'document.querySelector(\'input[value="aurora-workspace"]\')?.checked === true && document.querySelector(\'input[value="blank"]\')?.checked === false',
    'the selected tutorial template',
    (value) => value === true,
  );
  await clickRendererControl(window, 'input[value="blank"]', 'Blank project');
  await waitForRendererResult(
    window,
    'document.querySelector(\'input[value="blank"]\')?.checked === true',
    'the selected blank project',
    (value) => value === true,
  );
  await clickRendererControl(
    window,
    '[aria-label="Close new project dialog"]',
    'Cancel new project',
  );
  await waitForRendererResult(
    window,
    "document.querySelector('.wr-new-project-dialog') === null && document.querySelector('.wr-ide-modal-host')?.inert === false",
    'the dismissed project chooser',
    (value) => value === true,
  );
  smokeLog(
    'renderer New Project template chooser passed: blank and Aurora Workspace / all visual components / Default styles / vertical left sidebar / progress bars, rings and circles / visible user profile / Nonvisual and PokeAPI / RestGO account lifecycle / shared AuroraMenu / Aurora, Prism, Flat, WebRAD and YouTube Light/Dark themes / WebRAD square controls / theme-aware previews / visible creation actions / HTML example / Flat white and graphite surfaces, softer blue and 8px cards/buttons / Flat brighter blue hover / centered template buttons / all-theme Roboto 15px normal button text and 22px icons / Prism brighter hover / WebRAD pressed state / scroll-free templates, enlarged theme preview and theme combobox / YouTube rounded controls / Flat CRM swatches, style variants and Overview bindings / Vivid CRM swatches, style variants and Overview bindings',
  );
  smokeLog(
    'renderer CRM buttons and icons passed: white Default Button and Icon Soft in both presets',
  );
  smokeLog(
    'renderer Default Button hover passed: at least 9 CIE L* between base and hover in Light and Dark across both templates',
  );
  smokeLog('renderer shared Dark graphite surfaces passed: all eight presets and both templates');
  smokeLog('renderer Aurora style library passed: editable variants and tutorial bindings');
  smokeLog(
    'renderer Marketplace template chooser passed: palettes, white Default Button, product styles and tutorial bindings',
  );

  if (smokeProjectPath === undefined) return;
  await runDesktopProjectSmoke(window, smokeProjectPath);
  const opened = (await window.webContents.executeJavaScript(
    `(() => {
      const button = document.querySelector('.wr-welcome-action[aria-label="Open Project"]');
      if (!(button instanceof HTMLButtonElement)) return false;
      button.click();
      return true;
    })()`,
    true,
  )) as unknown;
  if (opened !== true) throw new Error('Renderer smoke could not invoke Open Project.');
  smokeLog('renderer welcome Open Project action passed');
  await waitForRendererResult(
    window,
    "document.querySelector('.wr-designer-workspace') !== null",
    'the loaded project Designer before switching sidebar',
    (value) => value === true,
  );
  const preference = JSON.parse(
    await fs.readFile(
      path.join(path.dirname(smokeProjectPath), '.webrad-smoke-preferences', 'last-project.json'),
      'utf8',
    ),
  ) as unknown;
  if (
    typeof preference !== 'object' ||
    preference === null ||
    Reflect.get(preference, 'formatVersion') !== 1 ||
    Reflect.get(preference, 'projectFilePath') !== path.resolve(smokeProjectPath)
  ) {
    throw new Error('Renderer smoke did not persist the last opened project.');
  }
  await new Promise<void>((resolve) => {
    window.webContents.once('did-finish-load', () => resolve());
    window.webContents.reload();
  });
  await waitForRendererResult(
    window,
    "document.querySelector('.wr-page-surface') !== null && document.querySelector('.wr-welcome-mark') === null",
    'the last saved project restored automatically after renderer startup',
    (value) => value === true,
  );
  smokeLog('renderer last project restore passed');
  await runCodexPanelSmoke(window, smokeScreenshotPath);
  smokeLog('renderer Codex large active document and canvas MCP image passed');
  smokeLog(
    'renderer Codex automatic focus, field update, image reuse, reviewed proposal reference and request usage passed',
  );
  smokeLog(
    'renderer Codex panel passed: native context, model and reasoning controls, suggestions, project context, draft recovery, connection settings, live transcript, visual preview and close',
  );
  await clickRendererControl(
    window,
    'button[aria-label="Project Explorer"]',
    'the Project Explorer activity',
  );
  await waitForRendererString(
    window,
    `document.querySelector('[role="tree"][aria-label="HelloWebRad project"]')?.getAttribute('aria-label') ?? ''`,
    'the HelloWebRad project in Project Explorer',
  );

  await clickRendererControl(
    window,
    'button[aria-label="Toggle output"]',
    'the expanded Output dock',
  );
  await waitForRendererResult(
    window,
    "(document.querySelector('.wr-bottom-slot')?.getBoundingClientRect().height ?? 0) > 0",
    'the visible Output dock',
    (value) => value === true,
  );
  const bottomDock = (await window.webContents.executeJavaScript(
    `(() => {
      const editor = document.querySelector('.wr-editor-slot');
      const canvas = document.querySelector('.wr-designer-scroll');
      const bottom = document.querySelector('.wr-bottom-slot');
      if (!(editor instanceof HTMLElement) || !(canvas instanceof HTMLElement) || !(bottom instanceof HTMLElement)) {
        return { ready: false };
      }
      const editorBounds = editor.getBoundingClientRect();
      const canvasBounds = canvas.getBoundingClientRect();
      const bottomBounds = bottom.getBoundingClientRect();
      return {
        ready: true,
        belowCanvas: bottomBounds.top >= canvasBounds.bottom,
        canvasFillsEditor: Math.abs(editorBounds.bottom - canvasBounds.bottom) < 1,
        alignedWithEditor:
          Math.abs(bottomBounds.left - editorBounds.left) <= 1 &&
          Math.abs(bottomBounds.right - editorBounds.right) <= 1
      };
    })()`,
    true,
  )) as unknown;
  if (
    typeof bottomDock !== 'object' ||
    bottomDock === null ||
    Reflect.get(bottomDock, 'ready') !== true ||
    Reflect.get(bottomDock, 'belowCanvas') !== true ||
    Reflect.get(bottomDock, 'canvasFillsEditor') !== true ||
    Reflect.get(bottomDock, 'alignedWithEditor') !== true
  ) {
    throw new Error(`Renderer bottom dock smoke failed: ${JSON.stringify(bottomDock)}`);
  }
  smokeLog('renderer bottom dock passed');
  const sidebarWidth = (await window.webContents.executeJavaScript(
    `(() => {
    const splitter = document.querySelector('.wr-splitter-left');
    if (!(splitter instanceof HTMLElement) || splitter.tabIndex !== 0) throw new Error('Sidebar splitter is not keyboard accessible.');
    splitter.focus();
    return Number(splitter.getAttribute('aria-valuenow'));
  })()`,
    true,
  )) as unknown;
  if (typeof sidebarWidth !== 'number') throw new Error('Sidebar width is unavailable.');
  sendRendererKey(window, 'Right');
  await waitForRendererResult(
    window,
    `Number(document.querySelector('.wr-splitter-left')?.getAttribute('aria-valuenow')) === ${sidebarWidth + 10}`,
    'keyboard sidebar resize',
    (value) => value === true,
  );
  sendRendererKey(window, 'Left');
  await waitForRendererResult(
    window,
    `Number(document.querySelector('.wr-splitter-left')?.getAttribute('aria-valuenow')) === ${sidebarWidth}`,
    'keyboard sidebar resize restoration',
    (value) => value === true,
  );
  smokeLog('renderer workbench keyboard resizing passed');
  await runWorkbenchResizeSmoke(window, {
    log: smokeLog,
    waitFor: (expression, description) =>
      waitForRendererResult(window, expression, description, (value) => value === true),
  });
  await clickRendererControl(
    window,
    'button[aria-label="Toggle output"]',
    'the collapsed Output dock',
  );
  await waitForRendererResult(
    window,
    "(document.querySelector('.wr-bottom-slot')?.getBoundingClientRect().height ?? 0) === 0",
    'the collapsed Output dock',
    (value) => value === true,
  );

  const stylesOpened = (await window.webContents.executeJavaScript(
    `(() => {
      const item = document.querySelector('.wr-project-tool-row');
      if (!(item instanceof HTMLElement)) return false;
      item.click();
      return true;
    })()`,
    true,
  )) as unknown;
  if (stylesOpened !== true) throw new Error('Renderer smoke could not open Styles.');
  const stylesWorkspace = await waitForRendererString(
    window,
    `(() => {
      const workspace = document.querySelector('[aria-label="Styles editor"]');
      const viewTabs = document.querySelector('.wr-view-tabs');
      return workspace !== null && viewTabs === null ? 'ready' : '';
    })()`,
    'the visual Styles workspace',
  );
  if (stylesWorkspace !== 'ready')
    throw new Error('Styles workspace did not open without the removed guidance banner.');
  await clickRendererControl(
    window,
    '[data-style-component-type="WebButton"]',
    'Button style component',
  );
  await waitForRendererString(
    window,
    `Array.from(document.querySelectorAll('.wr-style-list strong')).some((item) => item.textContent?.trim() === 'PrimaryButton') ? 'ready' : ''`,
    'the persisted PrimaryButton style',
  );
  await runStylesWorkspaceSmoke(window, { log: smokeLog });
  await clickRendererControl(
    window,
    'button[aria-label="Project Explorer"]',
    'Project Explorer after Styles',
  );
  const projectAfterStyles = await loadProjectFiles(smokeProjectPath);
  const entryPageRow = projectExplorerRowExpression({ id: projectAfterStyles.project.entryPage });
  await waitForRendererResult(
    window,
    `${entryPageRow} instanceof HTMLElement`,
    'the entry page in Project Explorer after Styles',
    (value) => value === true,
  );
  await checkExplorerIconSize(window);
  const pageReopened = (await window.webContents.executeJavaScript(
    `(() => {
      const page = ${entryPageRow};
      if (!(page instanceof HTMLElement)) return false;
      page.click();
      return true;
    })()`,
    true,
  )) as unknown;
  if (pageReopened !== true) throw new Error('Renderer smoke could not return from Styles.');
  await waitForRendererResult(
    window,
    `${entryPageRow}?.getAttribute('aria-selected') === 'true'`,
    'the selected entry page after Styles',
    (value) => value === true,
  );
  await waitForRendererString(
    window,
    `document.querySelector('.wr-designer-workspace') === null ? '' : 'ready'`,
    'the Designer after Styles',
  );
  await waitForRendererString(
    window,
    `document.querySelector('[data-component-type="WebButton"]')?.classList.contains('bg-[#0284c7]') === true ? 'ready' : ''`,
    'the selected visual style in the Designer',
  );
  const compiledStylesState = await waitForRendererString(
    window,
    `(() => {
      const styleSheets = Array.from(document.querySelectorAll('style[data-webrad-project-styles]'));
      if (styleSheets.some((style) => style.textContent?.includes('background-color: #0284c7'))) return 'ready';
      const error = Array.from(document.querySelectorAll('.wr-output-line span'))
        .map((item) => item.textContent?.trim() ?? '')
        .find((message) => message.includes('Could not compile the live style preview'));
      return error === undefined ? '' : 'error:' + error;
    })()`,
    'the compiled Tailwind CSS in the Designer',
  );
  if (compiledStylesState !== 'ready') {
    throw new Error(`Renderer live Tailwind compilation failed: ${compiledStylesState}`);
  }
  smokeLog('renderer Styles workspace passed');
  smokeLog('renderer project open passed');
  await runDesignerWorkspaceSmoke(window);

  if (!ideOnly) {
    await runNativeBuildSmoke(window, { projectPath: smokeProjectPath, log: smokeLog });
  }

  await runPageTitleSmoke(window, { projectPath: smokeProjectPath, log: smokeLog });
  await runPanelFloatingSmoke(window, smokeProjectPath, smokeLog);

  await runRestGoSettingsSmoke(window, { projectPath: smokeProjectPath, log: smokeLog });
  const styledSession = await loadProjectFiles(smokeProjectPath);
  const styledButton = styledSession.project.pages
    .flatMap((page) => page.components)
    .find((node) => node.name === 'BTNMostrar');
  const fontId =
    styledSession.project.styles.find((style) => style.id === styledButton?.styleId)?.states.base
      .fontFamily ?? 'roboto';
  const expectedFontFamily =
    WEBRAD_FONT_FAMILIES.find((family) => family.id === fontId)?.label ??
    (fontId === 'mono' ? 'JetBrains Mono' : fontId === 'serif' ? 'serif' : 'Inter');
  const designerButtonStyle = await captureDesignerButtonStyle(window, expectedFontFamily);

  const codeDispatched = (await window.webContents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F12', bubbles: true, cancelable: true }))`,
    true,
  )) as unknown;
  if (codeDispatched !== false) {
    throw new Error('Renderer F12 smoke event was not handled and canceled.');
  }
  await waitForRendererString(
    window,
    `document.querySelector('.monaco-editor') === null ? '' : 'ready'`,
    'the Monaco editor after F12',
  );
  smokeLog('renderer Monaco passed');
  await runMonacoLanguageSmoke(window);
  if (smokeProjectPath !== undefined) {
    await assertPreviewBuildErrorSmoke(window, smokeProjectPath, (key, modifiers) =>
      sendRendererKey(window, key, modifiers),
    );
    smokeLog(
      'renderer Preview build error recovery passed: diagnostics, Stop, source navigation, restored authored source and isolated document dirty indicators, alternate Save Project shortcut',
    );
  }
  await waitForRendererResult(
    window,
    "(() => { const node = document.querySelector('.monaco-editor .monaco-editor-background'); return node instanceof HTMLElement && getComputedStyle(node).backgroundColor === 'rgb(30, 30, 30)'; })()",
    'the graphite Monaco editor background',
    (value) => value === true,
  );
  smokeLog('renderer Monaco graphite passed');

  const dispatched = (await window.webContents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F9', bubbles: true, cancelable: true }))`,
    true,
  )) as unknown;
  if (dispatched !== false) {
    throw new Error('Renderer F9 smoke event was not handled and canceled.');
  }
  const previewUrl = await waitForRendererString(
    window,
    `document.querySelector('.wr-preview-viewport[data-preview-url]')?.dataset.previewUrl ?? ''`,
    'PreviewPane after F9',
  );
  const previewFrame = await waitForPreviewFrame(window, previewUrl);
  await assertModalPreviewSmoke(window);
  await waitForPreviewFrameResult(
    previewFrame,
    `(() =>
      document.querySelector('[data-webrad-name="EDTNome"] input') instanceof HTMLInputElement &&
      document.querySelector('[data-webrad-name="BTNMostrar"]') instanceof HTMLButtonElement
    )()`,
    'the mounted Preview controls after F9',
  );
  await assertPreviewButtonStyle(previewFrame, designerButtonStyle);
  smokeLog(
    'renderer Designer/Preview button style parity passed / page available width / centered button content / 8px button corners / normal button text',
  );
  const interaction = (await previewFrame.executeJavaScript(
    `(() => {
      globalThis.__webradSmokeMessage = '';
      globalThis.alert = (message) => { globalThis.__webradSmokeMessage = String(message); };
      const edit = document.querySelector('[data-webrad-name="EDTNome"] input');
      const button = document.querySelector('[data-webrad-name="BTNMostrar"]');
      if (!(edit instanceof HTMLInputElement)) return { error: 'EDTNome was not mounted.' };
      if (!(button instanceof HTMLButtonElement)) return { error: 'BTNMostrar was not mounted.' };
      edit.value = 'Ada';
      button.click();
      const computedButton = getComputedStyle(button);
      return {
        message: globalThis.__webradSmokeMessage,
        styled:
          button.classList.contains('bg-[#0284c7]') &&
          button.classList.contains('hover:bg-[#0369a1]') &&
          computedButton.color === 'rgb(255, 255, 255)' &&
          computedButton.borderRadius === '8px' &&
          computedButton.boxShadow !== 'none' &&
          computedButton.transitionDuration !== '0s'
      };
    })()`,
    true,
  )) as unknown;
  const message =
    typeof interaction === 'object' && interaction !== null
      ? Reflect.get(interaction, 'message')
      : undefined;
  const styled =
    typeof interaction === 'object' && interaction !== null
      ? Reflect.get(interaction, 'styled')
      : undefined;
  if (message !== 'Olá Ada' || styled !== true) {
    throw new Error(`Renderer F9 Preview interaction failed: ${JSON.stringify(interaction)}`);
  }
  smokeLog('renderer F9 preview passed: Olá Ada; Tailwind style applied');
  const keyboardInteraction = await previewFrame.executeJavaScript(
    `(() => {
    const edit = document.querySelector('[data-webrad-name="EDTNome"] input');
    if (!(edit instanceof HTMLInputElement)) return false;
    const event = new KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true });
    const dispatched = edit.dispatchEvent(event);
    const passed = dispatched === false && event.defaultPrevented && edit.value === 'typed keyboard';
    edit.value = 'Ada';
    return passed;
  })()`,
    true,
  );
  if (keyboardInteraction !== true)
    throw new Error(
      'Compiled typed keyboard Interaction did not receive its native event and sender.',
    );
  smokeLog(
    'renderer typed Interaction Preview passed: key, preventDefault and sender executed after F9',
  );
  const isolation = (await previewFrame.executeJavaScript(
    `(() => {
      return {
        origin: location.origin,
        standalone: parent === window && opener === null && !document.referrer,
        noBridge: typeof globalThis.webrad === 'undefined',
        noNode: typeof globalThis.require === 'undefined' && typeof globalThis.process === 'undefined',
      };
    })()`,
    true,
  )) as unknown;
  if (
    typeof isolation !== 'object' ||
    isolation === null ||
    Reflect.get(isolation, 'origin') !== new URL(previewUrl).origin ||
    Reflect.get(isolation, 'standalone') !== true ||
    previewContents(window).session === window.webContents.session ||
    Reflect.get(isolation, 'noBridge') !== true ||
    Reflect.get(isolation, 'noNode') !== true
  ) {
    throw new Error(`Renderer Preview isolation failed: ${JSON.stringify(isolation)}`);
  }
  smokeLog(
    `renderer Preview isolation passed: native project partition, ${JSON.stringify(isolation)}`,
  );
  await assertPreviewViewportsSmoke(window, previewFrame);
  smokeLog(
    'renderer Preview viewports passed: live dimensions, corner drag and rotation, native Desktop/Tablet/Mobile controls, 520x420 to 620x380 to 380x620, native media queries and application state preserved',
  );
  await assertPreviewRouteSmoke(window, previewFrame);
  smokeLog('renderer Preview route address synchronization passed');
  await assertPreviewBrowserActionsSmoke(window, previewFrame);
  smokeLog(
    'renderer Preview browser actions passed: Blob and redirected HTTP attachment contents, external link and new-window dispatch, Preview retained',
  );
  await stopPreviewSmoke(window);
  await waitForRendererResult(
    window,
    `document.querySelector('.wr-view-tabs [aria-selected="true"]')?.getAttribute('aria-label') === 'Code'`,
    'the original Code workspace after Stop preview',
    (value) => value === true,
  );
  smokeLog(
    'renderer modal Preview and Stop passed: centered modal, blocked IDE commands/F12, native Stop click, native view released and Code restored',
  );
  await runRestGoBrowserSmoke(smokeLog, window);
  await captureDesignerSmokeScreenshot(window);
  await runRestGoPageEventsSmoke(window, { projectPath: smokeProjectPath, log: smokeLog });
  if (app.isPackaged && ideOnly) return;
  await runComponentInspectorSmokes(window, smokeProjectPath);
  await profileMenuSmoke(
    () => runMenuSmoke(window, { projectPath: smokeProjectPath, log: smokeLog }),
    smokeLog,
  );
  if (!ideOnly) {
    await runApiClientAndPopupSmoke(window, smokeProjectPath);
  }
}
try {
  synchronizeInstallationIcon({
    platform: process.platform,
    packaged: app.isPackaged,
    executablePath: process.execPath,
    resourcesPath: process.resourcesPath,
    arguments: process.argv,
  });
} catch (error: unknown) {
  console.warn('[IDE] Failed to synchronize the Windows installation icon.', error);
}

// Vite can wrap this CommonJS boolean in a default-export object.
const squirrelValue: unknown = squirrelStartup;
const started =
  squirrelValue === true ||
  (typeof squirrelValue === 'object' &&
    squirrelValue !== null &&
    Reflect.get(squirrelValue, 'default') === true);
smokeLog(`startup: squirrel=${String(started)} argv=${JSON.stringify(process.argv)}`);

if (started && process.platform === 'win32' && app.isPackaged) {
  try {
    synchronizeWindowsProjectAssociation(process.execPath, process.argv[1]);
  } catch (error) {
    console.warn('[IDE] Failed to synchronize the Windows project association.', error);
  }
}

const projectOpenRequests = new ProjectOpenRequests();
const startupProjectPath = projectPathFromArguments(
  process.argv.slice(process.defaultApp ? 2 : 1),
  process.cwd(),
);
const isolatedSmokeProfile = smokeMode ? app.commandLine.getSwitchValue('user-data-dir') : '';
const releaseNotesStartupSmoke =
  smokeMode &&
  smokeProjectPath !== undefined &&
  !smokeStartupProject &&
  !process.argv.some(
    (arg) =>
      /^--webrad-smoke-(?:native-build|packages|updates|deploy|debugger|resources)$/.test(arg) ||
      /^--webrad-smoke-(?:development|packaged)=(?:integrations|menu|components)$/.test(arg),
  );
if (isolatedSmokeProfile) {
  mkdirSync(isolatedSmokeProfile, { recursive: true });
  app.setPath('userData', isolatedSmokeProfile);
}
const primaryInstance =
  !started &&
  ((smokeMode && !isolatedSmokeProfile) || app.requestSingleInstanceLock({ startupProjectPath }));
if (!primaryInstance) {
  app.quit();
} else {
  if (startupProjectPath !== undefined) projectOpenRequests.request(startupProjectPath);
  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    const projectPath = projectPathFromArguments([filePath], process.cwd());
    if (projectPath !== undefined) receiveProjectOpenRequest(projectPath);
  });
  app.on('second-instance', (_event, _argv, _workingDirectory, data) => {
    const projectPath: unknown =
      typeof data === 'object' && data !== null
        ? Reflect.get(data, 'startupProjectPath')
        : undefined;
    if (typeof projectPath === 'string' && path.isAbsolute(projectPath)) {
      const validatedPath = projectPathFromArguments([projectPath], process.cwd());
      if (validatedPath !== undefined) receiveProjectOpenRequest(validatedPath);
    } else if (mainWindowLifecycleStarted) {
      void focusMainWindow().catch(reportProjectOpenFailure);
    }
  });
}

Object.assign(
  process.env,
  resolveCompilerEnvironment({
    packaged: app.isPackaged,
    resourcesPath: process.resourcesPath,
    developmentRoot: path.resolve(__dirname, '..', '..'),
    platform: process.platform,
    architecture: process.arch,
  }),
);

async function createWindow(): Promise<BrowserWindow> {
  smokeLog('creating BrowserWindow');
  const rendererDirectory = path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}`);
  const rendererUrl = new URL(
    MAIN_WINDOW_VITE_DEV_SERVER_URL ?? (await publishRenderer(rendererDirectory)),
  ).href;
  const window = new BrowserWindow({
    width: smokeMode ? 1600 : 1440,
    height: smokeMode ? 950 : 920,
    minWidth: 1000,
    minHeight: 680,
    backgroundColor: '#1e1e1e',
    titleBarStyle: 'hidden',
    ...(process.platform === 'darwin'
      ? { trafficLightPosition: { x: 12, y: 9 } }
      : { titleBarOverlay: { color: '#1e1e1e', symbolColor: '#cccccc', height: 32 } }),
    icon: applicationWindowIconPath(),
    show: false,
    ...(smokeMode ? { opacity: 0, skipTaskbar: true } : {}),
    webPreferences: {
      // Chromium 156 keeps the native alpha color picker behind this specific feature.
      enableBlinkFeatures: 'InputTypeColorEnhancements',
      preload: path.join(__dirname, 'preload.cjs'),
      // Keep renderer timers alive during smoke tests for debounced
      // live style compilation while preserving normal Electron throttling.
      backgroundThrottling: !smokeMode,
      // The smoke workbench needs a compositor surface. Without offscreen
      // rendering Chromium can reduce Monaco's animation frames to 1 Hz even
      // with backgroundThrottling disabled, exhausting the functional deadline.
      offscreen: smokeMode,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  if (smokeMode) {
    // Offscreen bitmap delivery competes with compilation even without a paint
    // subscriber. Keep real animation frames and presented-frame screenshots,
    // but avoid producing 60 full-window bitmaps per second on software CI GPUs.
    window.webContents.setFrameRate(30);
    // The native Preview view needs a mapped parent for requestAnimationFrame.
    // Offscreen rendering on the child itself would ignore its viewport bounds.
    window.setIgnoreMouseEvents(true);
    window.showInactive();
    smokeLog('[IDE] Smoke compositor frame rate: ' + window.webContents.getFrameRate() + 'fps');
  }

  let rendererSmokeStarted = false;
  const assertRendererHealthy = smokeAutoExit
    ? trackSmokeRendererHealth(window.webContents)
    : undefined;

  installApplicationMenu(window);
  if (process.platform !== 'darwin') {
    let altOnly = false;
    window.webContents.on('before-input-event', (event, input) => {
      if (input.key !== 'Alt') {
        if (input.type === 'keyDown') altOnly = false;
        return;
      }
      // Cancel only the release: cancelling Alt's press makes Chromium consume
      // its release too, so the custom menu never receives its focus request.
      // Prevent the native menu's second row while keeping F10 for Step Over.
      if (input.type === 'keyDown') altOnly = !input.control && !input.meta && !input.shift;
      else if (input.type === 'keyUp') {
        event.preventDefault();
        if (altOnly) window.webContents.send('webrad:chrome:focus-menu');
        altOnly = false;
      }
    });
  }
  const releasePreviews = (): void => {
    closeRunPreview(window.webContents.id);
    forgetDebuggerOwner(window.webContents.id);
    setPreviewMenuMode(window, false);
  };
  window.webContents.on('render-process-gone', releasePreviews);
  window.webContents.on('did-start-navigation', (event) => {
    if (event.isMainFrame && !event.isSameDocument && window.webContents.getURL())
      releasePreviews();
  });
  installDirtyGuard(window, rendererUrl);
  installReportPreviewWindows(window.webContents);
  const rendererOrigin = new URL(rendererUrl).origin;
  window.webContents.on('will-attach-webview', (event) => event.preventDefault());
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });
  window.once('ready-to-show', () => {
    presentMainWindow(window, { hidden: smokeMode });
  });

  const protectRendererNavigation = (
    event: Electron.Event<Electron.WebContentsWillFrameNavigateEventParams>,
  ): void => {
    const target = URL.parse(event.url);
    if (
      target === null ||
      (event.isMainFrame ? target.href !== rendererUrl : target.origin === rendererOrigin)
    ) {
      event.preventDefault();
    }
  };
  window.webContents.on('will-frame-navigate', protectRendererNavigation);
  window.webContents.on('will-redirect', (event) => {
    const target = URL.parse(event.url);
    if (target?.protocol !== 'http:' && target?.protocol !== 'https:') {
      event.preventDefault();
      return;
    }
    protectRendererNavigation(event);
  });
  window.webContents.on('did-finish-load', () => {
    smokeLog(`renderer loaded: ${rendererUrl}`);
    if (assertRendererHealthy === undefined || rendererSmokeStarted) return;
    rendererSmokeStarted = true;
    void waitForSmokeWorkbench(window.webContents, assertRendererHealthy)
      .then(() => {
        smokeLog('renderer workbench ready');
        return runRendererWorkflowSmoke(window);
      })
      .then(() => {
        assertRendererHealthy();
        smokeLog('renderer workflow completed');

        stopSmokeActivity();
        stopCompilerService();
        app.exit(0);
      })
      .catch((error: unknown) => {
        smokeLog('renderer workflow failed', error);
        stopSmokeActivity();
        stopCompilerService();
        app.exit(1);
      });
  });
  window.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) =>
    smokeLog(
      `renderer failed: ${String(code)} ${description}; frame=${isMainFrame ? 'main' : 'child'}; url=${url}`,
    ),
  );
  void window.loadURL(rendererUrl).catch((error: unknown) => smokeLog('loadURL rejected', error));
  smokeLog('BrowserWindow created');

  return window;
}

function ensureMainWindow(): Promise<BrowserWindow> {
  if (mainWindow !== null && !mainWindow.isDestroyed()) return Promise.resolve(mainWindow);
  if (pendingMainWindow === null) {
    pendingMainWindow = createWindow()
      .then((window) => {
        mainWindow = window;
        return window;
      })
      .finally(() => {
        pendingMainWindow = null;
      });
  }
  return pendingMainWindow;
}

async function focusMainWindow(): Promise<BrowserWindow> {
  const window = await ensureMainWindow();
  if (smokeMode) return window;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
  return window;
}

function reportProjectOpenFailure(error: unknown): void {
  console.error('[PROJECT] Failed to open a project from the operating system.', error);
}

function receiveProjectOpenRequest(filePath: string): void {
  projectOpenRequests.request(filePath);
  if (!mainWindowLifecycleStarted) return;
  void focusMainWindow()
    .then((window) => {
      const id = projectOpenRequests.pendingId;
      if (id !== undefined) window.webContents.send('webrad:project:open-requested', id);
    })
    .catch(reportProjectOpenFailure);
}

app
  .whenReady()
  .then(async () => {
    if (!primaryInstance) return;
    smokeLog('app ready');
    // Offscreen rendering keeps Chromium active, but does not declare the main
    // process/native bundler's hidden work to macOS power management.
    if (process.platform === 'darwin' && smokeMode && smokeAutoExit) {
      smokeActivity = powerSaveBlocker.start('prevent-app-suspension');
      smokeLog('[IDE] Hidden macOS smoke activity started: prevent-app-suspension');
    }
    app.dock?.setIcon(applicationWindowIconPath());
    verifyApplicationIconResource();
    installPermissionPolicy();
    if (!smokeStartupProject) {
      const previewHtml = await runCompilerSmoke();
      await runPreviewServerSmoke(previewHtml);
    }
    const smokePreferences =
      smokeMode && smokeProjectPath !== undefined
        ? path.join(path.dirname(smokeProjectPath), '.webrad-smoke-preferences')
        : undefined;
    if (smokePreferences || !smokeMode || isolatedSmokeProfile)
      await loadShortcutPreferences(smokePreferences ?? app.getPath('userData'));
    registerIpcHandlers(
      smokeMode && smokeProjectPath !== undefined
        ? {
            projectOpenRequests,
            disableCodexConnection: true,
            automatedOpenProjectPath: smokeProjectPath,
            nativeInspectionLog: smokeLog,
            compilationLog: smokeLog,
            // Smoke fixtures use isolated preferences and never read or overwrite real user state.
            userDataPath: smokePreferences,
          }
        : {
            projectOpenRequests,
            ...((!smokeMode || smokeStartupProject || isolatedSmokeProfile) && {
              userDataPath: app.getPath('userData'),
            }),
            ...(smokeStartupProject && { disableCodexConnection: true }),
          },
    );
    const updates = (
      smokeMode && process.argv.includes('--webrad-smoke-updates')
        ? createUpdateSmokeService
        : createApplicationUpdates
    )(() => !hasUnsavedProjectChanges());
    registerUpdateIpc(updates, requireTrustedSender);
    registerExtensionAuthoringIpc(requireTrustedSender);
    registerReleaseNotesIpc({
      profilePath: smokeMode ? smokePreferences : app.getPath('userData'),
      installedVersion: app.getVersion(),
      packaged: app.isPackaged,
      smoke: smokeMode,
      smokeFirstLaunch: releaseNotesStartupSmoke,
      requireTrustedSender,
    });
    const stopUpdateChecks = scheduleUpdateChecks(updates);
    app.once('will-quit', stopUpdateChecks);
    await ensureMainWindow();
    mainWindowLifecycleStarted = true;

    app.on('activate', () => {
      if (mainWindow === null) {
        void ensureMainWindow().catch((error: unknown) => {
          console.error('[IDE] Failed to create the application window.', error);
        });
      }
    });
  })
  .catch((error: unknown) => {
    smokeLog('startup failed', error);
    console.error('WebRAD failed to start.', error);
    if (smokeAutoExit) {
      stopSmokeActivity();
      stopCompilerService();
      app.exit(1);
      return;
    }
    process.exitCode = 1;
    app.quit();
  });

app.on('window-all-closed', () => {
  if (!mainWindowLifecycleStarted) return;
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  stopSmokeActivity();
  stopCompilerService();
  mainWindow = null;
  void Promise.all([closePreviewServer(), closeRendererServer()]).catch((error: unknown) => {
    console.error('[IDE] Failed to close the local application servers.', error);
  });
});
