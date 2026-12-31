export const APPLICATION_MENU_LABELS = [
  'File',
  'Edit',
  'Search',
  'View',
  'Project',
  'Run',
  'Tools',
  'Preferences',
  'Help',
] as const;

export type ApplicationMenuLabel = (typeof APPLICATION_MENU_LABELS)[number];

export interface ApplicationMenuEntry {
  index: number;
  label: string;
  shortcut: string;
  separator: boolean;
  enabled: boolean;
}
