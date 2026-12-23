export const PROJECT_THEME_PRESET_IDS = [
  'aurora',
  'prism',
  'flat',
  'webrad',
  'youtube',
  'flat-crm',
  'vivid-crm',
  'marketplace',
] as const;

export type ProjectThemePresetId = (typeof PROJECT_THEME_PRESET_IDS)[number];
