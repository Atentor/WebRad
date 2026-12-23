import { addCrmIconStyle, createCrmIconStyle } from './crm-style-defaults.js';
import { DEFAULT_BUTTON_LIGHT_HOVER } from './default-button-hover.js';
import type { ProjectThemeColor } from './project-themes.js';
import type { WebRadProject } from './types.js';

export const VIVID_CRM_ACTION_FILL = {
  id: 'crm-action-fill',
  name: 'Leaf button',
  light: '#33820d',
  dark: '#357d26',
};

export const VIVID_CRM_ACTION_COLORS = [
  VIVID_CRM_ACTION_FILL,
  {
    id: 'crm-action-hover',
    name: 'Leaf button hover',
    light: DEFAULT_BUTTON_LIGHT_HOVER.vividCrm,
    dark: '#397f2d',
  },
  { id: 'crm-action-pressed', name: 'Leaf button pressed', light: '#225f11', dark: '#2d6b21' },
  { id: 'crm-action-ink', name: 'Leaf button text', light: '#ffffff', dark: '#ffffff' },
] as const;

const PREVIOUS_ACTION_COLORS: ReadonlyMap<string, ProjectThemeColor> = new Map([
  ['crm-action-fill', { light: '#65c43e', dark: '#a0dc8c' }],
  ['crm-action-hover', { light: '#79d64d', dark: '#b8ec9f' }],
  ['crm-action-pressed', { light: '#58bc37', dark: '#86cf6e' }],
  ['crm-action-ink', { light: '#323c32', dark: '#27332a' }],
]);

/** Upgrade prior Vivid CRM defaults on load while retaining authored color values. */
export function upgradeVividCrmDefaults(project: WebRadProject): WebRadProject {
  const { themes } = project.settings;
  if (!themes.customColors.some((entry) => entry.id === 'crm-action-ink')) return project;
  const iconStyle = createCrmIconStyle(project.id, 'vivid-crm');
  if (project.styles.some((style) => style.id === iconStyle.id)) return project;

  let changed = false;
  const customColors = themes.customColors.map((entry) => {
    const previous = PREVIOUS_ACTION_COLORS.get(entry.id);
    const next = VIVID_CRM_ACTION_COLORS.find((color) => color.id === entry.id);
    if (previous === undefined || next === undefined) return entry;
    const light = entry.light.toLowerCase() === previous.light ? next.light : entry.light;
    const dark = entry.dark.toLowerCase() === previous.dark ? next.dark : entry.dark;
    if (light === entry.light && dark === entry.dark) return entry;
    changed = true;
    return { ...entry, light, dark };
  });
  if (!changed) return project;

  return {
    ...project,
    styles: addCrmIconStyle(project.styles, iconStyle),
    settings: { ...project.settings, themes: { ...themes, customColors } },
  };
}
