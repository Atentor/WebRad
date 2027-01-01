import { app, type BrowserWindow, Menu, type MenuItemConstructorOptions, shell } from 'electron';
import { displayShortcut, type LocalShortcut, type ShortcutId } from '../shared/shortcuts';
import { currentShortcuts } from './shortcut-preferences';
import { EXTERNAL_LINKS } from '../shared/external-links';
import type { ApplicationMenuEntry, ApplicationMenuLabel } from '../shared/window-chrome';

const applicationMenus = new WeakMap<BrowserWindow, Menu>();
const previewMenuModes = new WeakMap<BrowserWindow, boolean>();

export function setPreviewMenuMode(window: BrowserWindow, preview: boolean): void {
  const menu = applicationMenus.get(window);
  if (menu === undefined || window.isDestroyed()) return;
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(preview ? null : menu);
  } else {
    // Detach it as well as hiding it, so Alt cannot reveal the menu in Preview.
    window.setMenu(preview ? null : menu);
    window.setMenuBarVisibility(false);
  }
  previewMenuModes.set(window, preview);
}

export function isPreviewMenuMode(window: BrowserWindow, preview: boolean): boolean {
  return previewMenuModes.get(window) === preview;
}

function submenuItems(window: BrowserWindow, label: ApplicationMenuLabel) {
  if (window.isDestroyed() || previewMenuModes.get(window)) return [];
  return (
    applicationMenus.get(window)?.items.find((item) => item.label === label)?.submenu?.items ?? []
  );
}

export function applicationMenuEntries(
  window: BrowserWindow,
  label: ApplicationMenuLabel,
): ApplicationMenuEntry[] {
  return submenuItems(window, label).flatMap((item, index) =>
    item.visible
      ? [
          {
            index,
            label: item.label,
            shortcut:
              item.role?.toLowerCase() === 'toggledevtools'
                ? 'Ctrl+Shift+I'
                : (item.accelerator ?? ''),
            separator: item.type === 'separator',
            enabled: item.enabled,
          },
        ]
      : [],
  );
}

export function activateMenuItem(
  window: BrowserWindow,
  label: ApplicationMenuLabel,
  index: number,
): void {
  const item = submenuItems(window, label)[index];
  if (!item?.visible || !item.enabled || item.type === 'separator')
    throw new Error('Unavailable menu item.');
  item.click(item, window, {});
}

function commandItem(
  window: BrowserWindow,
  label: string,
  command: Exclude<ShortcutId, LocalShortcut>,
): MenuItemConstructorOptions {
  const key = currentShortcuts()[command];
  // Renderer capture owns dispatch (including recording and contextual editing).
  // Electron only supports registerAccelerator on Windows and Linux.
  const mac = process.platform === 'darwin';
  return {
    label,
    sublabel: mac && key ? displayShortcut(key, true) : undefined,
    toolTip: mac && key ? displayShortcut(key, true) : undefined,
    accelerator: !mac && key ? key : undefined,
    registerAccelerator: false,
    click: () => window.webContents.send('webrad:menu-command', command),
  };
}

export function installApplicationMenu(window: BrowserWindow): void {
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        commandItem(window, 'New Project', 'file.newProject'),
        commandItem(window, 'Open Project…', 'file.openProject'),
        commandItem(window, 'Close Project', 'file.closeProject'),
        { type: 'separator' },
        commandItem(window, 'Save Project', 'file.save'),
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Alt+F4',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        commandItem(window, 'Undo', 'edit.undo'),
        commandItem(window, 'Redo', 'edit.redo'),
        { type: 'separator' },
        commandItem(window, 'Cut', 'edit.cut'),
        commandItem(window, 'Copy', 'edit.copy'),
        commandItem(window, 'Paste', 'edit.paste'),
        commandItem(window, 'Delete', 'edit.delete'),
      ],
    },
    {
      label: 'Search',
      submenu: [commandItem(window, 'Find in Project…', 'search.project')],
    },
    {
      label: 'View',
      submenu: [
        commandItem(window, 'Designer', 'view.design'),
        commandItem(window, 'Code', 'view.code'),
        commandItem(window, 'Switch Designer / Code', 'view.toggleEditor'),
        commandItem(window, 'Preview', 'run.run'),
        { type: 'separator' },
        commandItem(window, 'Project Explorer', 'view.projectExplorer'),
        commandItem(window, 'Object Inspector', 'view.objectInspector'),
        commandItem(window, 'Tool Palette', 'view.toolPalette'),
        commandItem(window, 'Output', 'view.output'),
        commandItem(window, 'Debugger', 'view.debugger'),
        commandItem(window, 'Styles', 'view.styles'),
        commandItem(window, 'RestGo Integration', 'view.restGo'),
        commandItem(window, 'Codex Assistant', 'view.codex'),
        commandItem(window, 'Extensions', 'view.extensions'),
        { type: 'separator' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Project',
      submenu: [
        commandItem(window, 'Add Page', 'project.addPage'),
        commandItem(window, 'Add Reusable Component', 'project.addReusableElement'),
        commandItem(window, 'Add Model', 'project.addModel'),
        commandItem(window, 'Add Unit', 'project.addUnit'),
        commandItem(window, 'Import Asset\u2026', 'project.importAsset'),
        commandItem(window, 'Packages', 'project.packages'),
        commandItem(window, 'Project Settings', 'project.settings'),
        { type: 'separator' },
        commandItem(window, 'Build Application…', 'project.buildApplication'),
      ],
    },
    {
      label: 'Run',
      submenu: [
        commandItem(window, 'Run', 'run.run'),
        commandItem(window, 'Preview Current Page', 'run.page'),
        commandItem(window, 'Stop Preview', 'run.stop'),
        { type: 'separator' },
        commandItem(window, 'Start / Continue Debugging', 'debug.start'),
        commandItem(window, 'Pause', 'debug.pause'),
        commandItem(window, 'Step Over', 'debug.stepOver'),
        commandItem(window, 'Step Into', 'debug.stepInto'),
        commandItem(window, 'Step Out', 'debug.stepOut'),
        commandItem(window, 'Stop Debugging', 'debug.stop'),
        commandItem(window, 'Restart Debugging', 'debug.restart'),
      ],
    },
    {
      label: 'Tools',
      submenu: [
        commandItem(window, 'Create Extension…', 'tools.createExtension'),
        commandItem(window, 'Open Extension…', 'tools.openExtension'),
        commandItem(window, 'My Extensions', 'tools.myExtensions'),
        commandItem(window, 'Publish Extension…', 'tools.publishExtension'),
        commandItem(window, 'GitHub Publisher Account…', 'tools.githubAccount'),
        { type: 'separator' },
        commandItem(window, 'Toggle Theme', 'view.toggleTheme'),
      ],
    },
    {
      label: 'Preferences',
      submenu: [
        commandItem(window, 'Keyboard Shortcuts', 'preferences.shortcuts'),
        commandItem(window, 'Fonts', 'preferences.fonts'),
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Documentation',
          click: () => {
            void shell.openExternal(EXTERNAL_LINKS.documentation).catch((error: unknown) => {
              console.error('[IDE] Failed to open documentation:', error);
            });
          },
        },
        commandItem(window, 'Check for Updates...', 'help.checkUpdates'),
        commandItem(window, 'Release Notes', 'help.releaseNotes'),
        {
          label: 'Report a bug',
          click: () => {
            void shell.openExternal(EXTERNAL_LINKS.issues).catch((error: unknown) => {
              console.error('[IDE] Failed to open bug reports:', error);
            });
          },
        },
        commandItem(window, 'About WebRAD', 'help.about'),
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  applicationMenus.set(window, menu);
  const preview = previewMenuModes.get(window) === true;
  Menu.setApplicationMenu(preview && process.platform === 'darwin' ? null : menu);
  if (preview) setPreviewMenuMode(window, true);
  else {
    previewMenuModes.set(window, false);
    if (process.platform !== 'darwin') window.setMenuBarVisibility(false);
  }
}
