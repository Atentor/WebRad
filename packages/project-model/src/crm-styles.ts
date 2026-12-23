import { findDefaultComponentStyle } from './default-styles.js';
import { createComponentStyle } from './factories.js';
import { createCrmIconStyle, CRM_ICON_STYLE_NAME } from './crm-style-defaults.js';
import {
  customThemeColorReference,
  resolveProjectColor,
  themeColorReference,
  type ProjectThemeSettings,
  type ThemeColorName,
} from './project-themes.js';
import type {
  ComponentStyleModel,
  ComponentStyleProperties,
  ComponentStyleStates,
  StyleLengthValue,
  WebRadProject,
} from './types.js';

export const CRM_STYLE_NAMES = {
  buttonOutline: 'Button Outline',
  buttonQuiet: 'Button Quiet',
  buttonDestructive: 'Button Destructive',
  panelAccent: 'Panel Accent',
  panelSuccess: 'Panel Success',
  panelWarning: 'Panel Warning',
  labelNew: 'Label New',
  labelWon: 'Label Won',
  labelPending: 'Label Pending',
  labelLost: 'Label Lost',
  iconSoft: CRM_ICON_STYLE_NAME,
} as const;

const px = (value: number): StyleLengthValue => ({ value, unit: 'px' });
const role = themeColorReference;
const custom = customThemeColorReference;

const CRM_PANEL_TINTS = {
  panelAccent: 'crm-accent-surface',
  panelSuccess: 'crm-success-surface',
  panelWarning: 'crm-warning-surface',
} as const;

function withGraphitePanelDarkFill(style: ComponentStyleModel): ComponentStyleModel {
  const dark = style.themeOverrides?.dark;
  return {
    ...style,
    themeOverrides: {
      ...style.themeOverrides,
      dark: {
        ...dark,
        base: { ...dark?.base, backgroundColor: role('surface-end') },
      },
    },
  };
}

export function upgradeCrmPanelDarkSurfaces(
  project: WebRadProject,
  presetId: string,
  originalThemes: ProjectThemeSettings,
): readonly ComponentStyleModel[] {
  const prefix = `${project.id}:${presetId}-style:`;
  return project.styles.map((style) => {
    if (style.componentType !== 'WebPanel') return style;
    const panel = Object.entries(CRM_PANEL_TINTS).find(([key]) => style.id === prefix + key);
    if (panel === undefined) return style;
    const fill = custom(panel[1]);
    const dark = style.themeOverrides?.dark?.base;
    if (
      style.states.base.backgroundColor !== fill ||
      dark?.backgroundColor !== undefined ||
      dark?.backgroundGradient !== undefined ||
      resolveProjectColor(fill, project.settings.themes, 'dark').toLowerCase() !==
        resolveProjectColor(fill, originalThemes, 'dark')
    ) {
      return style;
    }
    return withGraphitePanelDarkFill(style);
  });
}

const CRM_DEFAULT_STATES: Readonly<Record<string, Partial<ComponentStyleStates>>> = {
  WebPanel: { base: { borderRadius: px(10), textColor: role('text') } },
  WebPopup: { base: { borderRadius: px(10) } },
  WebDataGrid: {
    base: {
      borderRadius: px(10),
      dataGridHeaderBackgroundColor: role('background'),
      dataGridHeaderTextColor: role('heading'),
      dataGridButtonBackgroundColor: role('surface-muted'),
      dataGridButtonBorderColor: role('border-accent'),
      dataGridButtonBorderRadius: px(6),
      toggleCheckedColor: custom('crm-toggle-track'),
    },
  },
  WebCharts: {
    base: {
      borderRadius: px(10),
      chartGridColor: role('border'),
      chartAxisColor: role('text-muted'),
      chartLineWidth: px(2.25),
      chartPointOpacity: 55,
    },
  },
  WebPageTabs: { base: { tabsIndicatorThickness: 3 } },
  WebProgressBar: { base: { progressColor: role('accent') } },
  WebToggle: { base: { toggleCheckedColor: custom('crm-toggle-track') } },
};

export function crmDefaultStyleStates(
  componentType: string,
  vivid: boolean,
): Partial<ComponentStyleStates> | undefined {
  if (componentType !== 'WebButton') return CRM_DEFAULT_STATES[componentType];
  const fill = vivid ? custom('crm-action-fill') : role('primary');
  const hover = vivid ? custom('crm-action-hover') : role('primary-hover');
  const pressed = vivid ? custom('crm-action-pressed') : role('primary-active');
  return {
    base: {
      backgroundColor: fill,
      borderColor: fill,
      textColor: vivid ? custom('crm-action-ink') : role('on-primary'),
      paddingLeft: px(14),
      paddingRight: px(14),
      transitionProperty: 'colors',
      transitionDuration: 140,
    },
    hover: { backgroundColor: hover, borderColor: hover, translateY: px(0) },
    active: { backgroundColor: pressed, borderColor: pressed },
    disabled: {
      backgroundColor: role('disabled-surface'),
      borderColor: role('border'),
      textColor: role('disabled-text'),
    },
  };
}

/** Add editable variants alongside the protected component defaults. */
export function createCrmStyles(
  projectId: string,
  presetId: string,
  defaults: readonly ComponentStyleModel[],
): readonly ComponentStyleModel[] {
  const button = findDefaultComponentStyle(defaults, 'WebButton');
  const panel = findDefaultComponentStyle(defaults, 'WebPanel');
  const label = findDefaultComponentStyle(defaults, 'WebLabel');
  if (button === undefined || panel === undefined || label === undefined) return [];

  const variant = (
    key: keyof typeof CRM_STYLE_NAMES,
    source: ComponentStyleModel,
    states: ComponentStyleStates,
  ): ComponentStyleModel =>
    createComponentStyle(CRM_STYLE_NAMES[key], source.componentType, {
      idFactory: () => `${projectId}:${presetId}-style:${key}`,
      states,
    });

  const quietButtonBase: ComponentStyleProperties = {
    ...button.states.base,
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    textColor: role('primary'),
  };
  const tonalButtonHover = { backgroundColor: role('surface-muted') };
  const tonalButtonActive = { backgroundColor: custom('crm-primary-pressed') };

  const highlightPanel = (
    key: keyof typeof CRM_PANEL_TINTS,
    color: ThemeColorName,
  ): ComponentStyleModel =>
    withGraphitePanelDarkFill(
      variant(key, panel, {
        ...panel.states,
        base: {
          ...panel.states.base,
          backgroundColor: custom(CRM_PANEL_TINTS[key]),
          panelProgressColor: role(color),
        },
      }),
    );

  const labelBase: ComponentStyleProperties = {
    ...label.states.base,
    borderRadius: px(16),
    fontSize: px(12),
    fontWeight: 'semibold',
    lineHeight: px(18),
    paddingLeft: px(10),
    paddingRight: px(10),
    textAlign: 'center',
  };
  const stageLabel = (
    key: 'labelNew' | 'labelWon' | 'labelPending' | 'labelLost',
    surface: string,
    color: ThemeColorName,
  ): ComponentStyleModel =>
    variant(key, label, {
      ...label.states,
      base: { ...labelBase, backgroundColor: surface, textColor: role(color) },
    });

  return [
    variant('buttonOutline', button, {
      ...button.states,
      base: { ...quietButtonBase, borderColor: role('primary') },
      hover: tonalButtonHover,
      active: tonalButtonActive,
    }),
    variant('buttonQuiet', button, {
      ...button.states,
      base: quietButtonBase,
      hover: tonalButtonHover,
      active: tonalButtonActive,
      disabled: {
        ...button.states.disabled,
        backgroundColor: 'transparent',
        borderColor: 'transparent',
      },
    }),
    variant('buttonDestructive', button, {
      ...button.states,
      base: {
        ...button.states.base,
        backgroundColor: custom('crm-danger-surface'),
        borderColor: 'transparent',
        textColor: role('danger'),
      },
      hover: { borderColor: role('danger') },
      active: {
        backgroundColor: custom('crm-danger-pressed'),
        borderColor: role('danger'),
      },
    }),
    highlightPanel('panelAccent', 'accent'),
    highlightPanel('panelSuccess', 'success'),
    highlightPanel('panelWarning', 'warning'),
    stageLabel('labelNew', role('surface-muted'), 'primary'),
    stageLabel('labelWon', custom('crm-success-surface'), 'success'),
    stageLabel('labelPending', custom('crm-warning-surface'), 'warning'),
    stageLabel('labelLost', custom('crm-danger-surface'), 'danger'),
    createCrmIconStyle(projectId, presetId),
  ];
}
