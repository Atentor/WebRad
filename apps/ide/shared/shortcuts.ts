import type { IdeCommand } from './contracts';

export type LocalShortcut =
  'edit.redoAlternate' | 'edit.rename' | 'edit.duplicate' | 'edit.reportDelete';

// Ctrl represents the primary modifier (Command on macOS). Empty means unassigned.
export const SHORTCUTS = {
  'file.newProject': ['File', 'New Project', 'Ctrl+N'],
  'file.openProject': ['File', 'Open Project', 'Ctrl+O'],
  'file.closeProject': ['File', 'Close Project', ''],
  'file.save': ['File', 'Save Project', 'Ctrl+S'],
  'file.saveAll': ['File', 'Save Project (alternate)', 'Ctrl+Shift+S'],
  'edit.undo': ['Designer', 'Undo', 'Ctrl+Z'],
  'edit.redo': ['Designer', 'Redo', 'Ctrl+Y'],
  'edit.redoAlternate': ['Designer', 'Redo (alternate)', 'Ctrl+Shift+Z'],
  'edit.cut': ['Designer', 'Cut', 'Ctrl+X'],
  'edit.copy': ['Designer', 'Copy', 'Ctrl+C'],
  'edit.paste': ['Designer', 'Paste', 'Ctrl+V'],
  'edit.delete': ['Edit', 'Delete Selection', 'Delete'],
  'edit.rename': ['Explorer', 'Rename Item', 'F2'],
  'edit.duplicate': ['Report', 'Duplicate Element', 'Ctrl+D'],
  'edit.reportDelete': ['Report', 'Delete Element (alternate)', 'Backspace'],
  'search.find': ['Search', 'Find', 'Ctrl+F'],
  'search.project': ['Search', 'Find in Project', 'Ctrl+Shift+F'],
  'code.suggest': ['Code', 'IntelliSense', 'Ctrl+Space'],
  'code.nextProblem': ['Code', 'Next Problem', 'F8'],
  'code.format': ['Code', 'Format Document', 'Alt+Shift+F'],
  'code.breakpoint': ['Code', 'Toggle Breakpoint', 'Ctrl+F9'],
  'view.toggleEditor': ['View', 'Switch Designer / Code', 'F12'],
  'view.design': ['View', 'Designer', 'Alt+1'],
  'view.code': ['View', 'Code', 'Alt+2'],
  'view.projectExplorer': ['View', 'Project Explorer', 'Ctrl+Shift+E'],
  'view.objectInspector': ['View', 'Object Inspector', 'Alt+3'],
  'view.toolPalette': ['View', 'Tool Palette', 'Alt+4'],
  'view.output': ['View', 'Output', 'Ctrl+J'],
  'view.debugger': ['View', 'Debugger', 'Alt+5'],
  'view.styles': ['View', 'Styles', 'Alt+6'],
  'view.restGo': ['View', 'RestGo Integration', 'Alt+7'],
  'view.codex': ['View', 'Codex Assistant', 'Alt+8'],
  'view.extensions': ['View', 'Extensions', 'Alt+9'],
  'tools.createExtension': ['Tools', 'Create Extension', ''],
  'tools.openExtension': ['Tools', 'Open Extension', ''],
  'tools.myExtensions': ['Tools', 'My Extensions', ''],
  'tools.publishExtension': ['Tools', 'Publish Extension', ''],
  'tools.githubAccount': ['Tools', 'GitHub Publisher Account', ''],
  'view.toggleTheme': ['View', 'Toggle Theme', 'Ctrl+Alt+T'],
  'project.addPage': ['Project', 'Add Page', 'Ctrl+Shift+N'],
  'project.addReusableElement': ['Project', 'Add Reusable Component', ''],
  'project.addModel': ['Project', 'Add Model', ''],
  'project.addUnit': ['Project', 'Add Unit', ''],
  'project.importAsset': ['Project', 'Import Asset', ''],
  'project.packages': ['Project', 'Packages', ''],
  'project.settings': ['Project', 'Project Settings', 'Ctrl+Alt+P'],
  'project.buildApplication': ['Project', 'Build Application', 'Ctrl+Shift+B'],
  'run.run': ['Run', 'Build and Run Preview', 'F9'],
  'run.page': ['Run', 'Preview Current Page', ''],
  'run.stop': ['Run', 'Stop Preview', 'Shift+F9'],
  'debug.start': ['Debug', 'Start / Continue Debugging', 'F5'],
  'debug.pause': ['Debug', 'Pause', 'F6'],
  'debug.stepOver': ['Debug', 'Step Over', 'F10'],
  'debug.stepInto': ['Debug', 'Step Into', 'F11'],
  'debug.stepOut': ['Debug', 'Step Out', 'Shift+F11'],
  'debug.stop': ['Debug', 'Stop Debugging', 'Shift+F5'],
  'debug.restart': ['Debug', 'Restart Debugging', 'Ctrl+Shift+F5'],
  'preferences.shortcuts': ['Preferences', 'Keyboard Shortcuts', 'Ctrl+Alt+K'],
  'preferences.fonts': ['Preferences', 'Fonts', ''],
  'help.checkUpdates': ['Help', 'Check for Updates', ''],
  'help.releaseNotes': ['Help', 'Release Notes', ''],
  'help.about': ['Help', 'About WebRAD', ''],
} as const satisfies Partial<Record<IdeCommand | LocalShortcut, readonly [string, string, string]>>;

export type ShortcutId = keyof typeof SHORTCUTS;

export function isEditShortcut(id: ShortcutId): id is Extract<ShortcutId, `edit.${string}`> {
  return id.startsWith('edit.');
}

export type ShortcutMap = Readonly<Record<ShortcutId, string>>;
export const shortcutIds = Object.keys(SHORTCUTS) as ShortcutId[];
export const defaultShortcuts = Object.fromEntries(
  shortcutIds.map((id) => [id, SHORTCUTS[id][2]]),
) as ShortcutMap;

type KeyInput = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

export function shortcutFromKey(event: KeyInput): string {
  if (event.ctrlKey && event.metaKey) return '';
  let key = event.key;
  if (key === ' ') key = 'Space';
  else if (/^[a-z]$/i.test(key)) key = key.toUpperCase();
  else if (/^Digit[0-9]$/.test(event.code)) key = event.code.slice(5);
  else if (event.altKey && /^Key[A-Z]$/.test(event.code)) key = event.code.slice(3);
  return [
    event.ctrlKey || event.metaKey ? 'Ctrl' : '',
    event.altKey ? 'Alt' : '',
    event.shiftKey ? 'Shift' : '',
    key,
  ]
    .filter(Boolean)
    .join('+');
}

export function isValidShortcut(id: ShortcutId, value: string): boolean {
  if (!value) return true;
  if (value === 'Delete') return id === 'edit.delete';
  if (value === 'Backspace') return id === 'edit.reportDelete';
  if (
    !/^(Ctrl\+)?(Alt\+)?(Shift\+)?(F[1-9]|F1[0-2]|[A-Z0-9]|Space|Delete|Backspace|Enter)$/.test(
      value,
    )
  )
    return false;
  if (!/^(Ctrl\+|Alt\+|(?:Shift\+)?F\d+$)/.test(value)) return false;
  return ![
    'Alt+F4',
    'Alt+Space',
    'Alt+Enter',
    'Ctrl+Q',
    'Ctrl+Alt+Delete',
    'Shift+F10',
    'Ctrl+Shift+I',
    'Ctrl+Alt+I',
    'Ctrl+Enter',
    'Ctrl+A',
  ].includes(value);
}

export function shortcutForKey(map: ShortcutMap, event: KeyInput): ShortcutId | undefined {
  if (
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    event.key !== 'Delete' &&
    event.key !== 'Backspace' &&
    !/^F\d+$/.test(event.key)
  )
    return undefined;
  const key = shortcutFromKey(event);
  return key ? shortcutIds.find((id) => map[id] === key) : undefined;
}

export function displayShortcut(value: string, mac: boolean): string {
  return mac ? value.replace(/^Ctrl\+/, 'Cmd+') : value;
}
