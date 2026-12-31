import type { IdeCommand } from '../../shared/contracts';
import { shortcutForKey, type ShortcutMap } from '../../shared/shortcuts';

export type DesignerEditCommand =
  'edit.delete' | 'edit.copy' | 'edit.cut' | 'edit.paste' | 'edit.undo' | 'edit.redo';

export const EDITOR_COMMAND_ACTIONS = {
  'edit.undo': 'undo',
  'edit.redo': 'redo',
  'edit.copy': 'editor.action.clipboardCopyAction',
  'edit.cut': 'editor.action.clipboardCutAction',
  'edit.paste': 'editor.action.clipboardPasteAction',
  'edit.delete': 'deleteRight',
} as const satisfies Record<DesignerEditCommand, string>;

export function isEditorEditCommand(command: unknown): command is DesignerEditCommand {
  return typeof command === 'string' && Object.hasOwn(EDITOR_COMMAND_ACTIONS, command);
}

export function designerEditCommandFromKey(
  event: KeyboardEvent,
  shortcuts: ShortcutMap,
): DesignerEditCommand | undefined {
  if (event.isComposing || event.getModifierState('AltGraph')) return undefined;
  const command = shortcutForKey(shortcuts, event);
  if (command === 'edit.redoAlternate') return 'edit.redo';
  return isEditorEditCommand(command) ? command : undefined;
}

export function isTextEditingElement(element: Element | null): boolean {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement ||
    (element instanceof HTMLElement && element.isContentEditable)
  );
}

/** Route native menu commands using the visible editor and the current focus. */
export function editCommandTarget(
  editorVisible: boolean,
  designerVisible: boolean,
  focusedElement: Element | null,
): 'editor' | 'designer' | 'text' {
  if (focusedElement?.closest('.wr-restgo-sql-input .monaco-editor')) return 'editor';
  if (isTextEditingElement(focusedElement) && !focusedElement?.closest('.monaco-editor')) {
    return 'text';
  }
  if (editorVisible) return 'editor';
  return designerVisible ? 'designer' : 'text';
}

export function executeTextEditingCommand(command: IdeCommand): void {
  const commandNames: Partial<Record<IdeCommand, string>> = {
    'edit.undo': 'undo',
    'edit.redo': 'redo',
    'edit.cut': 'cut',
    'edit.copy': 'copy',
    'edit.paste': 'paste',
    'edit.delete': 'delete',
  };
  const commandName = commandNames[command];
  if (commandName !== undefined) document.execCommand(commandName);
}
