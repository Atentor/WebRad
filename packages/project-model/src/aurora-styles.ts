import { findDefaultComponentStyle } from './default-styles.js';
import { createComponentStyle, type CreateComponentStyleOptions } from './factories.js';
import { portableFileNameKey } from './naming.js';
import {
  MAX_PROJECT_CUSTOM_THEME_COLORS,
  customThemeColorReference,
  themeColorReference,
  type ThemeColorName,
} from './project-themes.js';
import type {
  ComponentStyleModel,
  ComponentStyleProperties,
  ComponentStyleStates,
  StyleLengthValue,
  WebRadProject,
} from './types.js';

export const AURORA_STYLE_NAMES = {
  buttonOutline: 'Button Outline',
  buttonQuiet: 'Button Quiet',
  buttonAccent: 'Button Accent',
  panelRaised: 'Panel Raised',
  panelAccent: 'Panel Accent',
  labelInfo: 'Label Info',
  labelSuccess: 'Label Success',
  labelWarning: 'Label Warning',
  labelDanger: 'Label Danger',
  iconSoft: 'Icon Soft',
  iconAccent: 'Icon Accent',
  chartsTonal: 'Charts Tonal',
} as const;

const VIOLET_TINT = {
  id: 'aurora-variant-violet-tint',
  name: 'Aurora Violet Tint',
  light: '#f1ebff',
  dark: '#372c51',
} as const;

const role = themeColorReference;
const px = (value: number): StyleLengthValue => ({ value, unit: 'px' });

function solidPaint(properties: ComponentStyleProperties): ComponentStyleProperties {
  const solid = { ...properties };
  delete solid.backgroundGradient;
  delete solid.borderGradient;
  return solid;
}

/** Add Aurora's editable library to a new or existing project. */
export function addAuroraStyleLibrary<T extends Pick<WebRadProject, 'id' | 'styles' | 'settings'>>(
  project: T,
): T {
  const prefix = `${project.id}:aurora-style:`;
  const { styles, settings } = project;
  const { themes } = settings;
  if (
    styles.some((style) => style.id.startsWith(prefix)) ||
    themes.customColors.some((color) => color.id === VIOLET_TINT.id)
  ) {
    return project;
  }

  const button = findDefaultComponentStyle(styles, 'WebButton');
  const panel = findDefaultComponentStyle(styles, 'WebPanel');
  const label = findDefaultComponentStyle(styles, 'WebLabel');
  const icon = findDefaultComponentStyle(styles, 'WebIcon');
  const charts = findDefaultComponentStyle(styles, 'WebCharts');
  if (
    button === undefined ||
    panel === undefined ||
    label === undefined ||
    icon === undefined ||
    charts === undefined
  ) {
    return project;
  }

  const tintFits = themes.customColors.length < MAX_PROJECT_CUSTOM_THEME_COLORS;
  const violetTint = tintFits ? customThemeColorReference(VIOLET_TINT.id) : VIOLET_TINT.light;
  const variant = (
    key: keyof typeof AURORA_STYLE_NAMES,
    source: ComponentStyleModel,
    states: ComponentStyleStates,
    themeOverrides?: CreateComponentStyleOptions['themeOverrides'],
  ): ComponentStyleModel =>
    createComponentStyle(AURORA_STYLE_NAMES[key], source.componentType, {
      idFactory: () => prefix + key,
      states,
      themeOverrides,
    });

  const quietButtonBase: ComponentStyleProperties = {
    ...solidPaint(button.states.base),
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    textColor: role('primary'),
    boxShadow: 'none',
  };
  const mutedHover = { backgroundColor: role('surface-muted') };
  const mutedActive = { backgroundColor: role('border') };
  const violetButton = (color: string) => ({ backgroundColor: color, borderColor: color });
  const panelBase = {
    ...solidPaint(panel.states.base),
    borderColor: role('border'),
    boxShadow: 'none',
  };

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
  const badge = (
    key: 'labelSuccess' | 'labelWarning' | 'labelDanger',
    light: ComponentStyleProperties,
    dark: ComponentStyleProperties,
  ): ComponentStyleModel =>
    variant(
      key,
      label,
      { ...label.states, base: { ...labelBase, ...light } },
      { dark: { base: dark } },
    );

  const iconTile = (
    key: 'iconSoft' | 'iconAccent',
    backgroundColor: string,
    foreground: ThemeColorName,
    darkBackground?: string,
  ): ComponentStyleModel =>
    variant(
      key,
      icon,
      {
        ...icon.states,
        base: {
          ...icon.states.base,
          backgroundColor,
          textColor: role(foreground),
          borderRadius: px(8),
          paddingTop: px(6),
          paddingRight: px(6),
          paddingBottom: px(6),
          paddingLeft: px(6),
        },
        focus: { ringWidth: px(2), ringColor: role('focus') },
      },
      darkBackground === undefined
        ? undefined
        : { dark: { base: { backgroundColor: darkBackground } } },
    );

  const variants = [
    variant('buttonOutline', button, {
      ...button.states,
      base: { ...quietButtonBase, borderColor: role('primary') },
      hover: mutedHover,
      active: mutedActive,
    }),
    variant('buttonQuiet', button, {
      ...button.states,
      base: quietButtonBase,
      hover: mutedHover,
      active: mutedActive,
      disabled: {
        ...button.states.disabled,
        backgroundColor: 'transparent',
        borderColor: 'transparent',
      },
    }),
    variant('buttonAccent', button, {
      ...button.states,
      base: { ...quietButtonBase, ...violetButton('#6d42c9'), textColor: '#ffffff' },
      hover: violetButton('#7950d6'),
      active: violetButton('#5934a9'),
    }),
    variant('panelRaised', panel, {
      ...panel.states,
      base: { ...panelBase, backgroundColor: role('surface-end') },
      hover: {},
    }),
    variant(
      'panelAccent',
      panel,
      {
        ...panel.states,
        base: {
          ...panelBase,
          backgroundColor: violetTint,
          borderColor: role('border-accent'),
          panelProgressColor: role('accent'),
        },
        hover: {},
      },
      { dark: { base: { backgroundColor: role('surface-end') } } },
    ),
    variant('labelInfo', label, {
      ...label.states,
      base: { ...labelBase, backgroundColor: role('surface-muted'), textColor: role('primary') },
    }),
    badge(
      'labelSuccess',
      { backgroundColor: '#e8f8ef', textColor: '#166044' },
      { backgroundColor: '#1c3c34', textColor: role('success') },
    ),
    badge(
      'labelWarning',
      { backgroundColor: '#fff2d8', textColor: '#805008' },
      { backgroundColor: '#463922', textColor: role('warning') },
    ),
    badge(
      'labelDanger',
      { backgroundColor: '#fcebf0', textColor: '#9b294a' },
      { backgroundColor: '#3d2531', textColor: role('danger') },
    ),
    iconTile('iconSoft', role('surface-muted'), 'primary'),
    iconTile('iconAccent', violetTint, 'accent', tintFits ? undefined : VIOLET_TINT.dark),
    variant('chartsTonal', charts, {
      ...charts.states,
      base: {
        ...charts.states.base,
        backgroundColor: role('surface-end'),
        chartGridColor: role('border'),
        chartAxisColor: role('text-muted'),
        boxShadow: 'none',
      },
    }),
  ];
  const existingNames = new Set(styles.map((style) => portableFileNameKey(style.name)));
  const additions = variants.filter((style) => !existingNames.has(portableFileNameKey(style.name)));
  if (additions.length === 0) return project;

  const usesTint = additions.some((style) => style.states.base.backgroundColor === violetTint);
  return {
    ...project,
    styles: [...styles, ...additions],
    settings:
      tintFits && usesTint
        ? {
            ...settings,
            themes: { ...themes, customColors: [...themes.customColors, VIOLET_TINT] },
          }
        : settings,
  };
}
