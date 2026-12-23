import { findDefaultComponentStyle } from './default-styles.js';
import { portableFileNameKey } from './naming.js';
import { themeColorReference, type ProjectThemeSettings } from './project-themes.js';
import {
  EMPTY_COMPONENT_STYLE_STATES,
  type ComponentStyleModel,
  type WebRadProject,
  type StyleLengthValue,
} from './types.js';

export const CRM_ICON_STYLE_NAME = 'Icon Soft';

const px = (value: number): StyleLengthValue => ({ value, unit: 'px' });

export function createCrmIconStyle(projectId: string, presetId: string): ComponentStyleModel {
  return {
    id: `${projectId}:${presetId}-style:iconSoft`,
    name: CRM_ICON_STYLE_NAME,
    componentType: 'WebIcon',
    states: {
      ...EMPTY_COMPONENT_STYLE_STATES,
      base: {
        backgroundColor: themeColorReference('surface-muted'),
        textColor: themeColorReference('primary'),
        borderRadius: px(8),
        paddingTop: px(6),
        paddingRight: px(6),
        paddingBottom: px(6),
        paddingLeft: px(6),
      },
      focus: { ringWidth: px(2), ringColor: themeColorReference('focus') },
      disabled: { opacity: 60, cursor: 'not-allowed' },
    },
  };
}

export function addCrmIconStyle(
  styles: readonly ComponentStyleModel[],
  iconStyle: ComponentStyleModel,
): readonly ComponentStyleModel[] {
  const name = portableFileNameKey(iconStyle.name);
  const exists = styles.some(
    (style) => style.id === iconStyle.id || portableFileNameKey(style.name) === name,
  );
  return exists ? styles : [...styles, iconStyle];
}

export const FLAT_CRM_DARK_BUTTON_FILL = '#674ad7';
const FLAT_CRM_DARK_BUTTON_HOVER = '#7557e1';
const FLAT_CRM_DARK_BUTTON_PRESSED = '#5638bd';

/** Preserve the pastel primary role for dark links and secondary controls. */
export function applyFlatCrmDarkButtonPaint(style: ComponentStyleModel): ComponentStyleModel {
  const dark = style.themeOverrides?.dark;
  return {
    ...style,
    themeOverrides: {
      ...style.themeOverrides,
      dark: {
        ...dark,
        base: {
          ...dark?.base,
          backgroundColor: FLAT_CRM_DARK_BUTTON_FILL,
          borderColor: FLAT_CRM_DARK_BUTTON_FILL,
          textColor: '#ffffff',
        },
        hover: {
          ...dark?.hover,
          backgroundColor: FLAT_CRM_DARK_BUTTON_HOVER,
          borderColor: FLAT_CRM_DARK_BUTTON_HOVER,
        },
        active: {
          ...dark?.active,
          backgroundColor: FLAT_CRM_DARK_BUTTON_PRESSED,
          borderColor: FLAT_CRM_DARK_BUTTON_PRESSED,
        },
      },
    },
  };
}

const ORIGINAL_FLAT_CRM_DARK_BUTTON_COLORS = {
  base: { role: 'primary', color: '#b8a7ff' },
  hover: { role: 'primary-hover', color: '#ccbeff' },
  active: { role: 'primary-active', color: '#a28dfa' },
} as const;

function usesOriginalFlatCrmButtonPaint(
  button: ComponentStyleModel,
  colors: ProjectThemeSettings['colors'],
): boolean {
  const dark = button.themeOverrides?.dark;
  return (
    button.states.base.textColor === themeColorReference('on-primary') &&
    colors['on-primary'].dark.toLowerCase() === '#201644' &&
    dark?.base?.textColor === undefined &&
    dark?.base?.textGradient === undefined &&
    (['base', 'hover', 'active'] as const).every((state) => {
      const { role, color } = ORIGINAL_FLAT_CRM_DARK_BUTTON_COLORS[state];
      const originalColor = themeColorReference(role);
      return (
        colors[role].dark.toLowerCase() === color &&
        button.states[state].backgroundColor === originalColor &&
        button.states[state].borderColor === originalColor &&
        dark?.[state]?.backgroundColor === undefined &&
        dark?.[state]?.backgroundGradient === undefined &&
        dark?.[state]?.borderColor === undefined &&
        dark?.[state]?.borderGradient === undefined
      );
    })
  );
}

/** Update saved Flat CRM defaults once while retaining authored paint and bindings. */
export function upgradeFlatCrmDefaults(project: WebRadProject): WebRadProject {
  const prefix = `${project.id}:flat-crm-style:`;
  if (!project.styles.some((style) => style.id.startsWith(prefix))) return project;
  const button = findDefaultComponentStyle(project.styles, 'WebButton');
  if (
    button === undefined ||
    !usesOriginalFlatCrmButtonPaint(button, project.settings.themes.colors)
  ) {
    return project;
  }

  const styles = project.styles.map((style) =>
    style.id === button.id ? applyFlatCrmDarkButtonPaint(style) : style,
  );
  return {
    ...project,
    styles: addCrmIconStyle(styles, createCrmIconStyle(project.id, 'flat-crm')),
  };
}
