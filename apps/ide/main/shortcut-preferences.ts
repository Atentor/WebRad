import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import {
  defaultShortcuts,
  isValidShortcut,
  shortcutIds,
  type ShortcutMap,
} from '../shared/shortcuts';

const binding = z.string().max(32);
const command = z.enum(shortcutIds);
const preferences = z
  .object({
    version: z.literal(1),
    overrides: z.partialRecord(command, binding),
  })
  .strict();

function parseShortcuts(input: unknown): ShortcutMap {
  const map = z.record(command, binding).parse(input);
  const assigned = Object.values(map).filter(Boolean);
  if (assigned.length !== new Set(assigned).size) throw new Error('Duplicate keyboard shortcut.');
  if (shortcutIds.some((id) => !isValidShortcut(id, map[id])))
    throw new Error('Invalid keyboard shortcut.');
  return map;
}

let current = defaultShortcuts;
let saving = false;

export function currentShortcuts(): ShortcutMap {
  return current;
}

export async function loadShortcutPreferences(directory: string): Promise<void> {
  try {
    const json = await readFile(path.join(directory, 'shortcuts.json'), 'utf8');
    const { overrides } = preferences.parse(JSON.parse(json) as unknown);
    const map = { ...defaultShortcuts, ...overrides };
    // Older profiles may already use a newly introduced default for another action.
    for (const id of shortcutIds) {
      if (!(id in overrides) && Object.values(overrides).includes(map[id])) map[id] = '';
    }
    current = parseShortcuts(map);
  } catch (error) {
    current = defaultShortcuts;
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      console.warn('[IDE] Could not load keyboard shortcuts. Using defaults.', error);
  }
}

export async function saveShortcutPreferences(directory: string, input: unknown): Promise<void> {
  const next = parseShortcuts(input);
  const overrides = Object.fromEntries(
    shortcutIds.filter((id) => next[id] !== defaultShortcuts[id]).map((id) => [id, next[id]]),
  );
  if (saving) throw new Error('Already saving keyboard shortcuts.');
  const temporary = path.join(directory, `shortcuts-${randomUUID()}.tmp`);
  saving = true;
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(temporary, JSON.stringify({ version: 1, overrides }, null, 2) + '\n', {
      flag: 'wx',
    });
    await rename(temporary, path.join(directory, 'shortcuts.json'));
    current = next;
  } finally {
    saving = false;
    await rm(temporary, { force: true }).catch(() => undefined);
  }
}
