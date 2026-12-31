import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import {
  defaultFonts,
  fontPreferencesSchema,
  type FontPreferences,
} from '../shared/font-preferences';

const profile = z.object({ version: z.literal(1), fonts: fontPreferencesSchema }).strict();

export async function loadFontPreferences(directory?: string): Promise<FontPreferences> {
  if (!directory) return defaultFonts;
  try {
    const json = await readFile(path.join(directory, 'fonts.json'), 'utf8');
    return profile.parse(JSON.parse(json) as unknown).fonts;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      console.warn('[IDE] Could not load font preferences. Using defaults.', error);
    return defaultFonts;
  }
}

export async function saveFontPreferences(directory: string, input: unknown): Promise<void> {
  const fonts = fontPreferencesSchema.parse(input);
  const temporary = path.join(directory, `fonts-${randomUUID()}.tmp`);
  await mkdir(directory, { recursive: true });
  try {
    await writeFile(temporary, JSON.stringify({ version: 1, fonts }, null, 2) + '\n', {
      flag: 'wx',
    });
    await rename(temporary, path.join(directory, 'fonts.json'));
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined);
  }
}
