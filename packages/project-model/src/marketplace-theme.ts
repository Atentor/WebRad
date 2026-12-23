import { findDefaultComponentStyle } from './default-styles.js';
import { DEFAULT_BUTTON_LIGHT_HOVER } from './default-button-hover.js';
import { createComponentStyle } from './factories.js';
import {
  DEFAULT_PROJECT_THEMES,
  customThemeColorReference,
  themeColorReference,
  type ProjectThemeColor,
  type ProjectThemeSettings,
  type ThemeColorName,
} from './project-themes.js';
import type { ComponentStyleModel, ComponentStyleStates, StyleLengthValue } from './types.js';

export const MARKETPLACE_STYLE_NAMES = {
  buttonOutline: 'Button Outline',
  buttonOffer: 'Button Offer',
  panelProduct: 'Panel Product',
  labelNew: 'Label New',
  labelSale: 'Label Sale',
  labelLowStock: 'Label Low Stock',
  labelInStock: 'Label In Stock',
  iconTile: 'Icon Tile',
} as const;

const pair = (light: string, dark: string): ProjectThemeColor => ({ light, dark });
const px = (value: number): StyleLengthValue => ({ value, unit: 'px' });
const role = themeColorReference;
const custom = customThemeColorReference;

export const MARKETPLACE_ACTION_FILL = pair('#2254d6', '#345cdc');

export const MARKETPLACE_THEMES: ProjectThemeSettings = {
  ...DEFAULT_PROJECT_THEMES,
  colors: {
    background: pair('#f5f7fc', '#111827'),
    'background-end': pair('#f5f7fc', '#111827'),
    surface: pair('#ffffff', '#1a2539'),
    'surface-end': pair('#ffffff', '#1a2539'),
    'surface-muted': pair('#eaf0ff', '#253552'),
    input: pair('#ffffff', '#1e2a42'),
    'input-end': pair('#ffffff', '#1e2a42'),
    'control-thumb': pair('#ffffff', '#eff4ff'),
    text: pair('#273347', '#edf2fb'),
    'text-muted': pair('#59667e', '#b8c4da'),
    heading: pair('#202e47', '#f1f4ff'),
    border: pair('#dbe4f2', '#3a4964'),
    'border-accent': pair('#b6c8f7', '#536da4'),
    primary: pair('#2254d6', '#a9c2ff'),
    'primary-hover': pair('#1847bf', '#c2d3ff'),
    'primary-active': pair('#153694', '#8eacfa'),
    'on-primary': pair('#ffffff', '#182a51'),
    accent: pair('#a2420e', '#ffc18d'),
    'accent-hover': pair('#8c3509', '#ffd4ab'),
    'accent-active': pair('#702b0b', '#f6a966'),
    'on-accent': pair('#ffffff', '#49240e'),
    focus: pair('#4775f1', '#a8c3ff'),
    'disabled-surface': pair('#e9eef7', '#2b374e'),
    'disabled-text': pair('#67748d', '#a8b6d0'),
    success: pair('#167052', '#7eebc0'),
    warning: pair('#805004', '#ffd278'),
    danger: pair('#aa2a51', '#ffa2ba'),
    overlay: pair('#1c2844', '#0b1120'),
    'scrollbar-track': pair('#f5f7fc', '#111827'),
    'scrollbar-thumb': pair('#c3cfe5', '#4b5e83'),
    'scrollbar-thumb-hover': pair('#9cafda', '#677da4'),
    'scrollbar-thumb-active': pair('#4775f1', '#a8c3ff'),
    'media-background': pair('#24335b', '#141e31'),
    'media-background-end': pair('#24335b', '#141e31'),
    'on-media': pair('#ffffff', '#edf2fb'),
  },
  customColors: [
    { id: 'market-action-fill', name: 'Purchase action', ...MARKETPLACE_ACTION_FILL },
    {
      id: 'market-action-hover',
      name: 'Purchase action hover',
      ...pair(DEFAULT_BUTTON_LIGHT_HOVER.marketplace, '#3a62e5'),
    },
    { id: 'market-action-pressed', name: 'Purchase action pressed', ...pair('#153694', '#2a4abc') },
    { id: 'market-outline-pressed', name: 'Pressed blue tint', ...pair('#dce7ff', '#304269') },
    { id: 'market-offer-fill', name: 'Offer action', ...pair('#ffcb90', '#ffb969') },
    { id: 'market-offer-hover', name: 'Offer action hover', ...pair('#ffd6a8', '#ffc786') },
    { id: 'market-offer-pressed', name: 'Offer action pressed', ...pair('#ffb465', '#f8a955') },
    { id: 'market-offer-ink', name: 'Offer action text', ...pair('#592909', '#46240b') },
    { id: 'market-sale-surface', name: 'Sale tint', ...pair('#ffeeda', '#513320') },
    { id: 'market-low-stock-surface', name: 'Low stock tint', ...pair('#fff3d1', '#473924') },
    { id: 'market-in-stock-surface', name: 'In stock tint', ...pair('#e1f7ed', '#1e403a') },
  ],
};

export const MARKETPLACE_DEFAULT_STATES: Readonly<Record<string, Partial<ComponentStyleStates>>> = {
  WebButton: {
    base: {
      backgroundColor: custom('market-action-fill'),
      borderColor: custom('market-action-fill'),
      textColor: '#ffffff',
      paddingLeft: px(14),
      paddingRight: px(14),
      transitionProperty: 'colors',
      transitionDuration: 150,
    },
    hover: {
      backgroundColor: custom('market-action-hover'),
      borderColor: custom('market-action-hover'),
      translateY: px(0),
    },
    active: {
      backgroundColor: custom('market-action-pressed'),
      borderColor: custom('market-action-pressed'),
    },
    disabled: {
      backgroundColor: role('disabled-surface'),
      borderColor: role('border'),
      textColor: role('disabled-text'),
    },
  },
  WebPanel: { base: { borderRadius: px(12), textColor: role('text') } },
  WebPopup: { base: { borderRadius: px(12) } },
  WebDataGrid: {
    base: {
      borderRadius: px(12),
      dataGridHeaderBackgroundColor: role('background'),
      dataGridHeaderTextColor: role('heading'),
      dataGridButtonBorderRadius: px(6),
      dataGridButtonBorderColor: role('border-accent'),
      toggleCheckedColor: custom('market-action-fill'),
    },
  },
  WebCharts: {
    base: {
      borderRadius: px(12),
      chartGridColor: role('border'),
      chartAxisColor: role('text-muted'),
    },
  },
  WebPageTabs: { base: { tabsIndicatorThickness: 3 } },
  WebToggle: { base: { toggleCheckedColor: custom('market-action-fill') } },
};

export function createMarketplaceStyles(
  projectId: string,
  defaults: readonly ComponentStyleModel[],
): readonly ComponentStyleModel[] {
  const button = findDefaultComponentStyle(defaults, 'WebButton');
  const panel = findDefaultComponentStyle(defaults, 'WebPanel');
  const label = findDefaultComponentStyle(defaults, 'WebLabel');
  const icon = findDefaultComponentStyle(defaults, 'WebIcon');
  if (button === undefined || panel === undefined || label === undefined || icon === undefined) {
    return [];
  }

  const variant = (
    key: keyof typeof MARKETPLACE_STYLE_NAMES,
    source: ComponentStyleModel,
    states: ComponentStyleStates,
  ): ComponentStyleModel =>
    createComponentStyle(MARKETPLACE_STYLE_NAMES[key], source.componentType, {
      idFactory: () => `${projectId}:marketplace-style:${key}`,
      states,
    });

  const badge = (
    key: 'labelNew' | 'labelSale' | 'labelLowStock' | 'labelInStock',
    surface: string,
    color: ThemeColorName,
  ): ComponentStyleModel =>
    variant(key, label, {
      ...label.states,
      base: {
        ...label.states.base,
        backgroundColor: surface,
        textColor: role(color),
        borderRadius: px(16),
        fontSize: px(12),
        fontWeight: 'semibold',
        lineHeight: px(18),
        paddingLeft: px(10),
        paddingRight: px(10),
        textAlign: 'center',
      },
    });

  return [
    variant('buttonOutline', button, {
      ...button.states,
      base: {
        ...button.states.base,
        backgroundColor: 'transparent',
        borderColor: role('primary'),
        textColor: role('primary'),
      },
      hover: { backgroundColor: role('surface-muted') },
      active: { backgroundColor: custom('market-outline-pressed') },
    }),
    variant('buttonOffer', button, {
      ...button.states,
      base: {
        ...button.states.base,
        backgroundColor: custom('market-offer-fill'),
        borderColor: custom('market-offer-fill'),
        textColor: custom('market-offer-ink'),
      },
      hover: {
        backgroundColor: custom('market-offer-hover'),
        borderColor: custom('market-offer-hover'),
      },
      active: {
        backgroundColor: custom('market-offer-pressed'),
        borderColor: custom('market-offer-pressed'),
      },
    }),
    variant('panelProduct', panel, {
      ...panel.states,
      base: { ...panel.states.base, borderColor: role('border-accent') },
      hover: { borderColor: role('primary') },
    }),
    badge('labelNew', role('surface-muted'), 'primary'),
    badge('labelSale', custom('market-sale-surface'), 'accent'),
    badge('labelLowStock', custom('market-low-stock-surface'), 'warning'),
    badge('labelInStock', custom('market-in-stock-surface'), 'success'),
    variant('iconTile', icon, {
      ...icon.states,
      base: {
        ...icon.states.base,
        backgroundColor: role('surface-muted'),
        textColor: role('primary'),
        borderRadius: px(10),
        paddingTop: px(7),
        paddingRight: px(7),
        paddingBottom: px(7),
        paddingLeft: px(7),
      },
      focus: { ringWidth: px(2), ringColor: role('focus') },
    }),
  ];
}
