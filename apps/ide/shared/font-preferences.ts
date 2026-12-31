import { z } from 'zod';

export const fontFamilySchema = z
  .string()
  .trim()
  .min(1)
  .max(96)
  .regex(/^[\p{L}\p{N} _.-]+$/u);

const face = z
  .object({
    family: fontFamilySchema,
    size: z.number().int().min(10).max(16).nullable(),
    weight: z.union([
      z.literal(300),
      z.literal(400),
      z.literal(500),
      z.literal(600),
      z.literal(700),
    ]),
  })
  .strict();

export const fontPreferencesSchema = z
  .object({
    general: face,
    editor: face.extend({
      size: z.number().int().min(10).max(32).nullable(),
      ligatures: z.boolean(),
    }),
  })
  .strict();

export type FontPreferences = z.infer<typeof fontPreferencesSchema>;

// A null size preserves the original theme and editor-specific defaults.
export const defaultFonts: FontPreferences = {
  general: { family: 'Default', size: null, weight: 400 },
  editor: { family: 'JetBrains Mono', size: null, weight: 300, ligatures: false },
};
