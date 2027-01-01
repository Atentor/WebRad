import { createContext, useContext } from 'react';
import {
  defaultShortcuts,
  displayShortcut,
  shortcutForKey,
  type ShortcutId,
} from '../../shared/shortcuts';

export const ShortcutContext = createContext(defaultShortcuts);

export function useShortcuts() {
  const map = useContext(ShortcutContext);
  const mac = typeof window !== 'undefined' && window.webrad?.platform === 'darwin';
  const key = (id: ShortcutId): string => displayShortcut(map[id], mac);
  const title = (label: string, id: ShortcutId): string =>
    map[id] ? `${label} (${key(id)})` : label;
  const aria = (id: ShortcutId): string | undefined =>
    map[id].replace(/^Ctrl\+/, mac ? 'Meta+' : 'Control+') || undefined;
  const match = (event: KeyboardEvent): ShortcutId | undefined =>
    event.isComposing || event.getModifierState('AltGraph')
      ? undefined
      : shortcutForKey(map, event);
  return { map, key, title, aria, match };
}
