import type { IdeCommand } from '../../shared/contracts';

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

export function designerEditCommandFromKey({
  key,
  ctrlKey,
  metaKey,
  shiftKey,
}: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey'>):
  DesignerEditCommand | undefined {
  if (key === 'Delete') return 'edit.delete';
  if (!ctrlKey && !metaKey) return undefined;
  const editKeys: Readonly<Record<string, DesignerEditCommand>> = {
    c: 'edit.copy',
    x: 'edit.cut',
    v: 'edit.paste',
    z: shiftKey ? 'edit.redo' : 'edit.undo',
    y: 'edit.redo',
  };
  return editKeys[key.toLocaleLowerCase()];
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
