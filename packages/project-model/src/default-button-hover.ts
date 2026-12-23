import { resolveThemedStyle, type TailwindStyleProperties } from '@webrad/runtime/visual';
import { findDefaultComponentStyle } from './default-styles.js';
import {
  customThemeColorReference,
  resolveProjectColor,
  themeColorReference,
  type ProjectThemeSettings,
  type ResolvedThemeMode,
} from './project-themes.js';
import type {
  ComponentStyleModel,
  ComponentStyleProperties,
  ComponentStyleStates,
  StylePropertyValue,
  WebRadProject,
} from './types.js';

export const DEFAULT_BUTTON_LIGHT_HOVER = {
  webrad: '#f6f8fb',
  youtube: '#fafafa',
  flatCrm: '#684be4',
  vividCrm: '#38860e',
  marketplace: '#2d60dd',
} as const;

export const DEFAULT_BUTTON_FEEDBACK_BASE = {
  flatCrm: { light: '#5635cc', dark: '#5d41c4' },
  vividCrm: { light: '#286710', dark: '#2f6d23' },
  marketplace: { light: '#1d4ace', dark: '#2d4fc6' },
} as const;

const ORIGINAL_LIGHT_BUTTON_COLORS = [
  {
    base: themeColorReference('surface-muted'),
    hover: customThemeColorReference('webrad-button-hover'),
    baseColor: '#edf1f6',
    hoverColor: '#dfe6ef',
    next: DEFAULT_BUTTON_LIGHT_HOVER.webrad,
  },
  {
    base: customThemeColorReference('youtube-button'),
    hover: customThemeColorReference('youtube-button-hover'),
    baseColor: '#f2f2f2',
    hoverColor: '#e5e5e5',
    next: DEFAULT_BUTTON_LIGHT_HOVER.youtube,
  },
  {
    base: themeColorReference('primary'),
    hover: themeColorReference('primary-hover'),
    baseColor: '#5b3bd9',
    hoverColor: '#4d2fc0',
    next: DEFAULT_BUTTON_LIGHT_HOVER.flatCrm,
  },
  {
    base: customThemeColorReference('crm-action-fill'),
    hover: customThemeColorReference('crm-action-hover'),
    baseColor: '#33820d',
    hoverColor: '#2a7510',
    next: DEFAULT_BUTTON_LIGHT_HOVER.vividCrm,
  },
  {
    base: customThemeColorReference('market-action-fill'),
    hover: customThemeColorReference('market-action-hover'),
    baseColor: '#2254d6',
    hoverColor: '#1847bf',
    next: DEFAULT_BUTTON_LIGHT_HOVER.marketplace,
  },
] as const;

// Each row lists the original base, earlier hovers, current hover and, where
// needed, a deeper base that makes the change visible while retaining the button ink.
const STRONGER_HOVER_COLORS = [
  // Aurora Light and Dark, then Prism Light and Dark.
  ['#2563eb', '#3b82f6', '#3f86f8', '#448af9'],
  ['#7c3aed', '#8b5cf6', '#8f60f7', '#9465f8'],
  ['#60a5fa', '#93c5fd', '#9ccaff', '#a3ceff'],
  ['#a78bfa', '#c4b5fd', '#cbbdff', '#d1c5ff'],
  ['#be185d', '#d12d74', '#d43279', '#d8387e', '#b61959'],
  ['#c4b5fd', '#ddd6fe', '#e3ddff', '#e9e4ff'],
  ['#fda4af', '#fecdd3', '#ffd4db', '#ffdae1'],
  // Flat, WebRAD and YouTube.
  ['#3777da', '#5694e8', '#5c99eb', '#629eec'],
  ['#edf1f6', DEFAULT_BUTTON_LIGHT_HOVER.webrad, '#fcfdff', '#fefeff', '#d8e0ec'],
  ['#333333', '#454545', '#4d4d4d', '#535353'],
  ['#f2f2f2', DEFAULT_BUTTON_LIGHT_HOVER.youtube, '#fdfdfd', '#fefefe', '#dfdfdf'],
  ['#272727', '#3f3f3f', '#484848', '#4f4f4f'],
  // Flat CRM, Vivid CRM and Marketplace.
  [
    '#5b3bd9',
    DEFAULT_BUTTON_LIGHT_HOVER.flatCrm,
    '#7255e8',
    '#7859ec',
    DEFAULT_BUTTON_FEEDBACK_BASE.flatCrm.light,
  ],
  ['#674ad7', '#7557e1', '#7b5be6', '#7f5ee7', DEFAULT_BUTTON_FEEDBACK_BASE.flatCrm.dark],
  [
    '#33820d',
    DEFAULT_BUTTON_LIGHT_HOVER.vividCrm,
    '#3b870f',
    '#3c8710',
    DEFAULT_BUTTON_FEEDBACK_BASE.vividCrm.light,
  ],
  ['#357d26', '#397f2d', '#3c852f', '#3d8630', DEFAULT_BUTTON_FEEDBACK_BASE.vividCrm.dark],
  [
    '#2254d6',
    DEFAULT_BUTTON_LIGHT_HOVER.marketplace,
    '#3667e2',
    '#3c6ce6',
    DEFAULT_BUTTON_FEEDBACK_BASE.marketplace.light,
  ],
  ['#345cdc', '#3a62e5', '#416aec', '#446ded', DEFAULT_BUTTON_FEEDBACK_BASE.marketplace.dark],
] as const;

export function applyDefaultButtonLightHover(
  button: ComponentStyleModel,
  backgroundColor: string,
): ComponentStyleModel {
  const light = button.themeOverrides?.light;
  const hover = light?.hover;
  const sharedHoverFill = button.states.hover.backgroundColor;
  const borderFollowsFill =
    sharedHoverFill !== undefined &&
    button.states.hover.borderColor === sharedHoverFill &&
    hover?.borderColor === undefined &&
    hover?.borderGradient === undefined;
  return {
    ...button,
    themeOverrides: {
      ...button.themeOverrides,
      light: {
        ...light,
        hover: {
          ...hover,
          backgroundColor,
          ...(borderFollowsFill ? { borderColor: backgroundColor } : {}),
        },
      },
    },
  };
}

function correctOriginalLightHover(
  button: ComponentStyleModel,
  themes: ProjectThemeSettings,
): ComponentStyleModel {
  const light = button.themeOverrides?.light;
  if (
    light?.base?.backgroundColor !== undefined ||
    light?.base?.backgroundGradient !== undefined ||
    light?.hover?.backgroundColor !== undefined ||
    light?.hover?.backgroundGradient !== undefined
  ) {
    return button;
  }

  const correction = ORIGINAL_LIGHT_BUTTON_COLORS.find(
    ({ base, hover, baseColor, hoverColor }) =>
      button.states.base.backgroundColor === base &&
      button.states.hover.backgroundColor === hover &&
      resolveProjectColor(base, themes, 'light').toLowerCase() === baseColor &&
      resolveProjectColor(hover, themes, 'light').toLowerCase() === hoverColor,
  );
  return correction === undefined ? button : applyDefaultButtonLightHover(button, correction.next);
}

type ButtonFillAdjustment = Partial<Pick<ComponentStyleStates, 'base' | 'hover'>>;

function solidFillAdjustment(
  properties: TailwindStyleProperties,
  backgroundColor: string | undefined,
): ComponentStyleProperties | undefined {
  if (backgroundColor === undefined) return undefined;
  return {
    backgroundColor,
    ...(properties.borderColor === properties.backgroundColor
      ? { borderColor: backgroundColor }
      : {}),
  };
}

function buttonFillAdjustment(
  base: TailwindStyleProperties,
  hover: TailwindStyleProperties,
  themes: ProjectThemeSettings,
  mode: ResolvedThemeMode,
): ButtonFillAdjustment | undefined {
  const matchColors = (normal: string, highlighted: string) => {
    const baseColor = resolveProjectColor(normal, themes, mode).toLowerCase();
    const hoverColor = resolveProjectColor(highlighted, themes, mode).toLowerCase();
    const match = STRONGER_HOVER_COLORS.find(
      ([from, original, previous, current]) =>
        from === baseColor &&
        (hoverColor === original || hoverColor === previous || hoverColor === current),
    );
    if (match === undefined) return undefined;
    const [, , , nextHover, nextBase] = match;
    return { base: nextBase, hover: hoverColor === nextHover ? undefined : nextHover };
  };

  if (typeof base.backgroundColor === 'string' && typeof hover.backgroundColor === 'string') {
    const colors = matchColors(base.backgroundColor, hover.backgroundColor);
    if (colors === undefined) return undefined;
    return {
      base: solidFillAdjustment(base, colors.base),
      hover: solidFillAdjustment(hover, colors.hover),
    };
  }

  const normal = base.backgroundGradient;
  const gradient = hover.backgroundGradient;
  if (
    typeof normal !== 'object' ||
    !('from' in normal) ||
    typeof gradient !== 'object' ||
    !('from' in gradient) ||
    normal.direction !== gradient.direction
  ) {
    return undefined;
  }

  const from = matchColors(normal.from, gradient.from);
  const to = matchColors(normal.to, gradient.to);
  if (from === undefined || to === undefined) return undefined;
  return {
    base:
      from.base === undefined && to.base === undefined
        ? undefined
        : {
            backgroundGradient: {
              ...normal,
              from: from.base ?? normal.from,
              to: to.base ?? normal.to,
            },
          },
    hover:
      from.hover === undefined && to.hover === undefined
        ? undefined
        : {
            backgroundGradient: {
              ...gradient,
              from: from.hover ?? gradient.from,
              to: to.hover ?? gradient.to,
            },
          },
  };
}

function strengthenHover(
  button: ComponentStyleModel,
  themes: ProjectThemeSettings,
): ComponentStyleModel {
  const themeOverrides = { ...button.themeOverrides };
  let changed = false;
  for (const mode of ['light', 'dark'] as const) {
    const { states } = resolveThemedStyle(button, mode);
    const adjusted = buttonFillAdjustment(states.base, states.hover, themes, mode);
    if (adjusted === undefined || (adjusted.base === undefined && adjusted.hover === undefined)) {
      continue;
    }
    const current = themeOverrides[mode];
    themeOverrides[mode] = {
      ...current,
      ...(adjusted.base === undefined ? {} : { base: { ...current?.base, ...adjusted.base } }),
      ...(adjusted.hover === undefined ? {} : { hover: { ...current?.hover, ...adjusted.hover } }),
    };
    changed = true;
  }
  return changed ? { ...button, themeOverrides } : button;
}

const AURORA_DARK_BUTTON_GRADIENTS = [
  ['base', '#60a5fa', '#a78bfa', '#254bb6', '#5b36a0'],
  ['hover', '#a3ceff', '#d1c5ff', '#3569d4', '#774bcc'],
  ['active', '#3b82f6', '#8b5cf6', '#203f99', '#4e2c8b'],
] as const;

/** Keep the Aurora gradient while giving white captions and inherited icons contrast. */
function applyAuroraDarkButtonPaint(
  button: ComponentStyleModel,
  themes: ProjectThemeSettings,
): ComponentStyleModel {
  const { states } = resolveThemedStyle(button, 'dark');
  if (
    states.base.textColor !== themeColorReference('on-primary') ||
    themes.colors['on-primary'].dark.toLowerCase() !== '#0f172a'
  ) {
    return button;
  }

  const dark = { ...button.themeOverrides?.dark };
  for (const [state, oldFrom, oldTo, from, to] of AURORA_DARK_BUTTON_GRADIENTS) {
    const properties = states[state];
    const gradient = properties.backgroundGradient;
    if (
      typeof gradient !== 'object' ||
      !('from' in gradient) ||
      gradient.direction !== 'to-bottom-right' ||
      resolveProjectColor(gradient.from, themes, 'dark').toLowerCase() !== oldFrom ||
      resolveProjectColor(gradient.to, themes, 'dark').toLowerCase() !== oldTo ||
      properties.textGradient !== undefined ||
      (state !== 'base' && properties.textColor !== undefined) ||
      (properties.buttonIconColor !== undefined && properties.buttonIconColor !== 'current')
    ) {
      return button;
    }
    dark[state] = {
      ...dark[state],
      backgroundGradient: { ...gradient, from, to },
      ...(state === 'base' ? { textColor: '#ffffff' } : {}),
    };
  }
  return { ...button, themeOverrides: { ...button.themeOverrides, dark } };
}

export function applyStrongerDefaultButtonHover(
  styles: readonly ComponentStyleModel[],
  themes: ProjectThemeSettings,
): readonly ComponentStyleModel[] {
  const button = findDefaultComponentStyle(styles, 'WebButton');
  if (button === undefined) return styles;
  const updated = applyAuroraDarkButtonPaint(strengthenHover(button, themes), themes);
  if (updated === button) return styles;
  return styles.map((style) => (style.id === button.id ? updated : style));
}

const OUTLINE_PROPERTIES = [
  'outlineWidth',
  'outlineStyle',
  'outlineColor',
  'outlineOffset',
] as const;

function isPixelLength(value: StylePropertyValue | undefined, pixels: number): boolean {
  return (
    typeof value === 'object' && 'value' in value && value.value === pixels && value.unit === 'px'
  );
}

function removePreviousHoverOutline(button: ComponentStyleModel): ComponentStyleModel {
  const { hover, disabled } = button.states;
  if (
    hover.outlineStyle !== 'solid' ||
    hover.outlineColor !== 'current' ||
    !isPixelLength(hover.outlineWidth, 2) ||
    !isPixelLength(hover.outlineOffset, -3) ||
    disabled.outlineStyle !== 'none' ||
    !isPixelLength(disabled.outlineWidth, 0)
  ) {
    return button;
  }
  const hasModeOutline = (['light', 'dark'] as const).some((mode) =>
    (['hover', 'disabled'] as const).some((state) =>
      OUTLINE_PROPERTIES.some(
        (property) => button.themeOverrides?.[mode]?.[state]?.[property] !== undefined,
      ),
    ),
  );
  if (hasModeOutline) return button;

  const newHover = { ...hover };
  for (const property of OUTLINE_PROPERTIES) delete newHover[property];
  const newDisabled = { ...disabled };
  delete newDisabled.outlineWidth;
  delete newDisabled.outlineStyle;

  return {
    ...button,
    states: { ...button.states, hover: newHover, disabled: newDisabled },
  };
}

/** Update saved defaults while retaining authored hover effects and palette links on other styles. */
export function upgradeDefaultButtonHover(project: WebRadProject): WebRadProject {
  const button = findDefaultComponentStyle(project.styles, 'WebButton');
  if (button === undefined) return project;
  const themes = project.settings.themes;
  const updated = applyAuroraDarkButtonPaint(
    strengthenHover(correctOriginalLightHover(removePreviousHoverOutline(button), themes), themes),
    themes,
  );
  if (updated === button) return project;

  return {
    ...project,
    styles: project.styles.map((style) => (style.id === button.id ? updated : style)),
  };
}
