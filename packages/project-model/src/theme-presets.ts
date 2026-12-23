import {
  DEFAULT_PROJECT_THEMES,
  GRAPHITE_DARK_SURFACES,
  MAX_PROJECT_CUSTOM_THEME_COLORS,
  ORIGINAL_AURORA_THEMES,
  bindDefaultStylesToTheme,
  customThemeColorId,
  themeColorReference,
  customThemeColorReference,
  withGraphiteDarkSurfaces,
  type ProjectThemeColor,
  type ProjectThemeSettings,
  type ResolvedThemeMode,
} from './project-themes.js';
import { parseProject } from './schemas.js';
import { createComponentStyle, createDefaultComponentStyles } from './factories.js';
import { portableFileNameKey } from './naming.js';
import type { ProjectThemePresetId } from './theme-preset-ids.js';
import { addAuroraStyleLibrary } from './aurora-styles.js';
import {
  createCrmStyles,
  crmDefaultStyleStates,
  upgradeCrmPanelDarkSurfaces,
} from './crm-styles.js';
import { applyFlatCrmDarkButtonPaint, upgradeFlatCrmDefaults } from './crm-style-defaults.js';
import {
  applyDefaultButtonLightHover,
  applyStrongerDefaultButtonHover,
  DEFAULT_BUTTON_FEEDBACK_BASE,
  DEFAULT_BUTTON_LIGHT_HOVER,
  upgradeDefaultButtonHover,
} from './default-button-hover.js';
import {
  createMarketplaceStyles,
  MARKETPLACE_DEFAULT_STATES,
  MARKETPLACE_THEMES,
} from './marketplace-theme.js';
import { upgradeVividCrmDefaults, VIVID_CRM_ACTION_COLORS } from './vivid-crm-styles.js';
import {
  COMPONENT_STYLE_STATE_NAMES,
  type ComponentStyleModel,
  type ComponentStyleProperties,
  type ComponentStyleStateName,
  type WebRadProject,
} from './types.js';

export { CRM_STYLE_NAMES, CRM_STYLE_NAMES as FLAT_CRM_STYLE_NAMES } from './crm-styles.js';
export { AURORA_STYLE_NAMES } from './aurora-styles.js';
export { MARKETPLACE_STYLE_NAMES } from './marketplace-theme.js';
export { PROJECT_THEME_PRESET_IDS, type ProjectThemePresetId } from './theme-preset-ids.js';

export function isCrmThemePreset(presetId: ProjectThemePresetId): boolean {
  return presetId === 'flat-crm' || presetId === 'vivid-crm';
}

export const YOUTUBE_STYLE_NAMES = {
  tonalCharts: 'YouTube Charts Tonal',
  tonalIcon: 'YouTube Icon Button',
} as const;

const pair = (light: string, dark: string): ProjectThemeColor => ({ light, dark });

const PRISM_THEMES: ProjectThemeSettings = {
  ...DEFAULT_PROJECT_THEMES,
  colors: {
    background: pair('#faf5ff', '#171225'),
    'background-end': pair('#fff1f2', '#25172c'),
    surface: pair('#ffffff', '#261e38'),
    'surface-end': pair('#fdf2f8', '#30233e'),
    'surface-muted': pair('#f3e8ff', '#392a50'),
    input: pair('#ffffff', '#211a30'),
    'input-end': pair('#faf5ff', '#2b203c'),
    'control-thumb': pair('#ffffff', '#ffffff'),
    text: pair('#281b3d', '#faf5ff'),
    'text-muted': pair('#746382', '#c4b5d4'),
    heading: pair('#4c1d95', '#e9d5ff'),
    border: pair('#e9d5ff', '#504063'),
    'border-accent': pair('#fecdd3', '#72445f'),
    primary: pair('#7c3aed', '#c4b5fd'),
    'primary-hover': pair('#8b5cf6', '#ddd6fe'),
    'primary-active': pair('#5b21b6', '#a78bfa'),
    'on-primary': pair('#ffffff', '#231238'),
    accent: pair('#be185d', '#fda4af'),
    'accent-hover': pair('#d12d74', '#fecdd3'),
    'accent-active': pair('#831843', '#fb7185'),
    'on-accent': pair('#ffffff', '#361421'),
    focus: pair('#a78bfa', '#c4b5fd'),
    'disabled-surface': pair('#f3edf7', '#362c43'),
    'disabled-text': pair('#7c6e88', '#b7a7c7'),
    success: pair('#047857', '#6ee7b7'),
    warning: pair('#a16207', '#fcd34d'),
    danger: pair('#be123c', '#fda4af'),
    overlay: pair('#281b3d', '#100c1a'),
    'scrollbar-track': pair('#faf5ff', '#171225'),
    'scrollbar-thumb': pair('#d8b4fe', '#665080'),
    'scrollbar-thumb-hover': pair('#c084fc', '#8666a3'),
    'scrollbar-thumb-active': pair('#a855f7', '#c4b5fd'),
    'media-background': pair('#4c1d95', '#302044'),
    'media-background-end': pair('#281b3d', '#171225'),
    'on-media': pair('#ffffff', '#faf5ff'),
  },
  customColors: [
    { id: 'prism-coral', name: 'Coral', ...pair('#be185d', '#fda4af') },
    { id: 'prism-mint', name: 'Mint', ...pair('#047857', '#6ee7b7') },
    { id: 'prism-sunshine', name: 'Sunshine', ...pair('#a16207', '#fcd34d') },
  ],
};

const FLAT_THEMES: ProjectThemeSettings = {
  ...DEFAULT_PROJECT_THEMES,
  colors: {
    background: pair('#fafbfc', '#202124'),
    'background-end': pair('#fafbfc', '#202124'),
    surface: pair('#ffffff', '#292a2e'),
    'surface-end': pair('#ffffff', '#292a2e'),
    'surface-muted': pair('#f3f5f7', '#34363b'),
    input: pair('#ffffff', '#242529'),
    'input-end': pair('#ffffff', '#242529'),
    'control-thumb': pair('#ffffff', '#f0f7ff'),
    text: pair('#172c48', '#edf0f4'),
    'text-muted': pair('#526784', '#b7bec9'),
    heading: pair('#17335b', '#e8ecf2'),
    border: pair('#d7dfe8', '#45474f'),
    'border-accent': pair('#93b8f5', '#586576'),
    primary: pair('#3777da', '#3777da'),
    'primary-hover': pair('#5694e8', '#5694e8'),
    'primary-active': pair('#1e4fb0', '#1e4fb0'),
    'on-primary': pair('#ffffff', '#ffffff'),
    accent: pair('#008577', '#2dd4bf'),
    'accent-hover': pair('#006e63', '#5eead4'),
    'accent-active': pair('#00594f', '#14b8a6'),
    'on-accent': pair('#ffffff', '#ffffff'),
    focus: pair('#4385e5', '#85beff'),
    'disabled-surface': pair('#eef1f5', '#303238'),
    'disabled-text': pair('#667b96', '#9aafcc'),
    success: pair('#16a34a', '#34d399'),
    warning: pair('#b45309', '#fbbf24'),
    danger: pair('#e11d48', '#fb7185'),
    overlay: pair('#172c48', '#111214'),
    'scrollbar-track': pair('#fafbfc', '#202124'),
    'scrollbar-thumb': pair('#becbdb', '#50535c'),
    'scrollbar-thumb-hover': pair('#9cbbdf', '#6b707b'),
    'scrollbar-thumb-active': pair('#4385e5', '#85beff'),
    'media-background': pair('#17335b', '#25262a'),
    'media-background-end': pair('#17335b', '#25262a'),
    'on-media': pair('#ffffff', '#edf0f4'),
  },
};

/** Matches the Light/Dark IDE palette in apps/ide/renderer/src/theme.css. */
const WEBRAD_THEMES: ProjectThemeSettings = {
  ...DEFAULT_PROJECT_THEMES,
  colors: {
    background: pair('#eef1f5', '#1e1e1e'),
    'background-end': pair('#eef1f5', '#1e1e1e'),
    surface: pair('#f9fafc', '#252526'),
    'surface-end': pair('#f1f3f7', '#2d2d2d'),
    'surface-muted': pair('#edf1f6', '#333333'),
    input: pair('#ffffff', '#3c3c3c'),
    'input-end': pair('#ffffff', '#3c3c3c'),
    'control-thumb': pair('#ffffff', '#cccccc'),
    text: pair('#202936', '#cccccc'),
    'text-muted': pair('#657184', '#a6a6a6'),
    heading: pair('#202936', '#cccccc'),
    border: pair('#cbd2dc', '#333333'),
    'border-accent': pair('#9da9b8', '#6b6b6b'),
    primary: pair('#1479d3', '#007acc'),
    'primary-hover': pair('#1479d3', '#007acc'),
    'primary-active': pair('#1479d3', '#007acc'),
    'on-primary': pair('#ffffff', '#ffffff'),
    accent: pair('#1479d3', '#007acc'),
    'accent-hover': pair('#1479d3', '#007acc'),
    'accent-active': pair('#1479d3', '#007acc'),
    'on-accent': pair('#ffffff', '#ffffff'),
    focus: pair('#1479d3', '#007acc'),
    'disabled-surface': pair('#edf1f6', '#333333'),
    'disabled-text': pair('#657184', '#a6a6a6'),
    success: pair('#188656', '#66d19e'),
    warning: pair('#a66a00', '#f0bd56'),
    danger: pair('#c93748', '#ff6b78'),
    overlay: pair('#1f2a39', '#000000'),
    'scrollbar-track': pair('#eef1f5', '#1e1e1e'),
    'scrollbar-thumb': pair('#b1b8c2', '#656565'),
    'scrollbar-thumb-hover': pair('#9da9b8', '#6b6b6b'),
    'scrollbar-thumb-active': pair('#1479d3', '#007acc'),
    'media-background': pair('#f1f3f7', '#252526'),
    'media-background-end': pair('#f1f3f7', '#252526'),
    'on-media': pair('#202936', '#cccccc'),
  },
  customColors: [
    {
      id: 'webrad-button-hover',
      name: 'Button hover',
      ...pair(DEFAULT_BUTTON_LIGHT_HOVER.webrad, '#454545'),
    },
    { id: 'webrad-selection', name: 'Selection', ...pair('#d6e6f5', '#094771') },
  ],
};

const YOUTUBE_THEMES: ProjectThemeSettings = {
  ...DEFAULT_PROJECT_THEMES,
  colors: {
    background: pair('#ffffff', '#0f0f0f'),
    'background-end': pair('#ffffff', '#0f0f0f'),
    surface: pair('#ffffff', '#272727'),
    'surface-end': pair('#ffffff', '#272727'),
    'surface-muted': pair('#f2f2f2', '#272727'),
    input: pair('#ffffff', '#121212'),
    'input-end': pair('#ffffff', '#121212'),
    'control-thumb': pair('#ffffff', '#f1f1f1'),
    text: pair('#0f0f0f', '#f1f1f1'),
    'text-muted': pair('#606060', '#aaaaaa'),
    heading: pair('#0f0f0f', '#f1f1f1'),
    border: pair('#d9d9d9', '#303030'),
    'border-accent': pair('#909090', '#717171'),
    primary: pair('#065fd4', '#3ea6ff'),
    'primary-hover': pair('#0555bf', '#65b8ff'),
    'primary-active': pair('#03499f', '#2b98ee'),
    'on-primary': pair('#ffffff', '#0f0f0f'),
    accent: pair('#cc0027', '#ff335c'),
    'accent-hover': pair('#b50023', '#ff6684'),
    'accent-active': pair('#a0001f', '#ff1a47'),
    'on-accent': pair('#ffffff', '#0f0f0f'),
    focus: pair('#065fd4', '#3ea6ff'),
    'disabled-surface': pair('#f2f2f2', '#282828'),
    'disabled-text': pair('#606060', '#aaaaaa'),
    success: pair('#087443', '#61d994'),
    warning: pair('#865400', '#ffca67'),
    danger: pair('#b50023', '#ff6684'),
    overlay: pair('#0f0f0f', '#000000'),
    'scrollbar-track': pair('#ffffff', '#0f0f0f'),
    'scrollbar-thumb': pair('#909090', '#717171'),
    'scrollbar-thumb-hover': pair('#717171', '#909090'),
    'scrollbar-thumb-active': pair('#606060', '#aaaaaa'),
    'media-background': pair('#0f0f0f', '#0f0f0f'),
    'media-background-end': pair('#0f0f0f', '#0f0f0f'),
    'on-media': pair('#ffffff', '#ffffff'),
  },
  customColors: [
    { id: 'youtube-red', name: 'YouTube red', ...pair('#ff0033', '#ff0033') },
    { id: 'youtube-chart-grid', name: 'Chart grid', ...pair('#dddddd', '#343434') },
    { id: 'youtube-button', name: 'Button fill', ...pair('#f2f2f2', '#272727') },
    { id: 'youtube-button-hover', name: 'Button hover', ...pair('#e5e5e5', '#3f3f3f') },
    { id: 'youtube-button-active', name: 'Button pressed', ...pair('#d9d9d9', '#515151') },
    { id: 'youtube-button-emphasis', name: 'Emphasized action', ...pair('#0f0f0f', '#f1f1f1') },
    {
      id: 'youtube-button-emphasis-text',
      name: 'Emphasized action text',
      ...pair('#ffffff', '#0f0f0f'),
    },
  ],
};

const FLAT_CRM_THEMES: ProjectThemeSettings = {
  ...DEFAULT_PROJECT_THEMES,
  colors: {
    background: pair('#f3f5fb', '#101526'),
    'background-end': pair('#f3f5fb', '#101526'),
    surface: pair('#ffffff', '#191f34'),
    'surface-end': pair('#ffffff', '#191f34'),
    'surface-muted': pair('#eeebff', '#28234a'),
    input: pair('#ffffff', '#1e253c'),
    'input-end': pair('#ffffff', '#1e253c'),
    'control-thumb': pair('#ffffff', '#ede9ff'),
    text: pair('#202746', '#f2f1ff'),
    'text-muted': pair('#53607b', '#b2bdd9'),
    heading: pair('#25204a', '#ede9ff'),
    border: pair('#dce2ef', '#38425f'),
    'border-accent': pair('#c9bef7', '#564980'),
    primary: pair('#5b3bd9', '#b8a7ff'),
    'primary-hover': pair('#4d2fc0', '#ccbeff'),
    'primary-active': pair('#40269e', '#a28dfa'),
    'on-primary': pair('#ffffff', '#201644'),
    accent: pair('#007d78', '#52e2c2'),
    'accent-hover': pair('#006965', '#7aefd6'),
    'accent-active': pair('#005652', '#2ac6a4'),
    'on-accent': pair('#ffffff', '#102b2e'),
    focus: pair('#7255e8', '#c4b3ff'),
    'disabled-surface': pair('#e9edf5', '#272f46'),
    'disabled-text': pair('#666e87', '#a0a9c1'),
    success: pair('#116a47', '#78e1b5'),
    warning: pair('#895405', '#ffcf7b'),
    danger: pair('#af244c', '#ff9db3'),
    overlay: pair('#1a2242', '#0a0e1a'),
    'scrollbar-track': pair('#f3f5fb', '#101526'),
    'scrollbar-thumb': pair('#c4cbdf', '#4b5574'),
    'scrollbar-thumb-hover': pair('#a49ace', '#6b6198'),
    'scrollbar-thumb-active': pair('#7255e8', '#a28dfa'),
    'media-background': pair('#25204a', '#15182b'),
    'media-background-end': pair('#25204a', '#15182b'),
    'on-media': pair('#ffffff', '#f2f1ff'),
  },
  customColors: [
    { id: 'crm-primary-pressed', name: 'Pressed lavender', ...pair('#e3dbff', '#342958') },
    { id: 'crm-toggle-track', name: 'Enabled toggle', ...pair('#5b3bd9', '#6e58bf') },
    { id: 'crm-accent-surface', name: 'Teal surface', ...pair('#e5f7f4', '#173a3e') },
    { id: 'crm-success-surface', name: 'Mint surface', ...pair('#e3f6ec', '#1a3a35') },
    { id: 'crm-warning-surface', name: 'Amber surface', ...pair('#fff2d7', '#3d3027') },
    { id: 'crm-danger-surface', name: 'Rose surface', ...pair('#fdebf0', '#44243a') },
    { id: 'crm-danger-pressed', name: 'Pressed rose', ...pair('#f9d6e2', '#59304a') },
  ],
};

const VIVID_CRM_THEMES: ProjectThemeSettings = {
  ...DEFAULT_PROJECT_THEMES,
  colors: {
    background: pair('#f3f8ee', '#121a14'),
    'background-end': pair('#f3f8ee', '#121a14'),
    surface: pair('#ffffff', '#1d2920'),
    'surface-end': pair('#ffffff', '#1d2920'),
    'surface-muted': pair('#e9f6de', '#263b25'),
    input: pair('#ffffff', '#212f23'),
    'input-end': pair('#ffffff', '#212f23'),
    'control-thumb': pair('#ffffff', '#edf4eb'),
    text: pair('#323c32', '#e3ebe2'),
    'text-muted': pair('#5a645a', '#b0c0ae'),
    heading: pair('#323c32', '#edf4eb'),
    border: pair('#d5e2cf', '#405344'),
    'border-accent': pair('#b9d3a8', '#5b7854'),
    primary: pair('#276f20', '#a0dc8c'),
    'primary-hover': pair('#205f1a', '#b8ec9f'),
    'primary-active': pair('#194d16', '#86cf6e'),
    'on-primary': pair('#ffffff', '#27332a'),
    accent: pair('#4d630b', '#d3ef71'),
    'accent-hover': pair('#405707', '#e3f99e'),
    'accent-active': pair('#354807', '#b9d94a'),
    'on-accent': pair('#ffffff', '#27332a'),
    focus: pair('#3b9621', '#b2ed93'),
    'disabled-surface': pair('#e8eee5', '#28362c'),
    'disabled-text': pair('#677266', '#a3b0a2'),
    success: pair('#146e37', '#8fe6b5'),
    warning: pair('#815402', '#ffd367'),
    danger: pair('#ae2c52', '#ff9db4'),
    overlay: pair('#27332a', '#0b120d'),
    'scrollbar-track': pair('#f3f8ee', '#121a14'),
    'scrollbar-thumb': pair('#bbccb4', '#4c6250'),
    'scrollbar-thumb-hover': pair('#95b58c', '#638566'),
    'scrollbar-thumb-active': pair('#3b9621', '#a0dc8c'),
    'media-background': pair('#304737', '#18251d'),
    'media-background-end': pair('#304737', '#18251d'),
    'on-media': pair('#ffffff', '#edf4eb'),
  },
  customColors: [
    ...VIVID_CRM_ACTION_COLORS,
    { id: 'crm-primary-pressed', name: 'Pressed sage', ...pair('#d9edcc', '#31472d') },
    { id: 'crm-toggle-track', name: 'Enabled toggle', ...pair('#33820d', '#476c40') },
    { id: 'crm-accent-surface', name: 'Lime surface', ...pair('#e6f4bf', '#354325') },
    { id: 'crm-success-surface', name: 'Mint surface', ...pair('#dcf5e7', '#1e4130') },
    { id: 'crm-warning-surface', name: 'Sunflower surface', ...pair('#ffefae', '#493723') },
    { id: 'crm-danger-surface', name: 'Rose surface', ...pair('#ffe9f0', '#462737') },
    { id: 'crm-danger-pressed', name: 'Pressed rose', ...pair('#fadae6', '#563044') },
  ],
};

const ORIGINAL_PROJECT_THEME_PRESETS: readonly {
  readonly id: ProjectThemePresetId;
  readonly label: string;
  readonly description: string;
  readonly flat: boolean;
  readonly previewActionFill?: ProjectThemeColor;
  readonly themes: ProjectThemeSettings;
}[] = [
  {
    id: 'aurora',
    label: 'Aurora',
    description: 'Soft blue and violet gradients.',
    flat: false,
    themes: ORIGINAL_AURORA_THEMES,
  },
  {
    id: 'prism',
    label: 'Prism',
    description: 'Vibrant violet, coral and mint.',
    flat: false,
    themes: PRISM_THEMES,
  },
  {
    id: 'flat',
    label: 'Flat',
    description: 'White and graphite surfaces with softer blue accents.',
    flat: true,
    themes: FLAT_THEMES,
  },
  {
    id: 'webrad',
    label: 'WebRAD',
    description: 'The IDE palette, solid surfaces and 8px cards and buttons.',
    flat: true,
    themes: WEBRAD_THEMES,
  },
  {
    id: 'youtube',
    label: 'YouTube',
    description: 'White and near-black surfaces, blue actions and red highlights.',
    flat: true,
    themes: YOUTUBE_THEMES,
  },
  {
    id: 'flat-crm',
    label: 'Flat CRM',
    description: 'Violet actions, teal accents and colorful pipeline styles.',
    flat: true,
    previewActionFill: DEFAULT_BUTTON_FEEDBACK_BASE.flatCrm,
    themes: FLAT_CRM_THEMES,
  },
  {
    id: 'vivid-crm',
    label: 'Vivid CRM',
    description: 'Bright leaf green, lime accents, warm statuses and charcoal text.',
    flat: true,
    previewActionFill: DEFAULT_BUTTON_FEEDBACK_BASE.vividCrm,
    themes: VIVID_CRM_THEMES,
  },
  {
    id: 'marketplace',
    label: 'Marketplace',
    description: 'Cobalt purchase actions, warm offers and colorful inventory labels.',
    flat: true,
    previewActionFill: DEFAULT_BUTTON_FEEDBACK_BASE.marketplace,
    themes: MARKETPLACE_THEMES,
  },
];

export const PROJECT_THEME_PRESETS: typeof ORIGINAL_PROJECT_THEME_PRESETS =
  ORIGINAL_PROJECT_THEME_PRESETS.map((preset) => ({
    ...preset,
    themes: withGraphiteDarkSurfaces(preset.themes),
  }));

/** Refresh built-in appearances on open while retaining authored colors and styles. */
export function upgradeProjectThemePreset(savedProject: WebRadProject): WebRadProject {
  // A project that has switched presets can contain variants from several libraries.
  if (savedProject.settings.themes.presetId !== undefined) return savedProject;
  const crmUpgraded = upgradeFlatCrmDefaults(upgradeVividCrmDefaults(savedProject));
  const project = upgradeDefaultButtonHover(crmUpgraded);
  const current = project.settings.themes;
  const original =
    ORIGINAL_PROJECT_THEME_PRESETS.find(({ id }) =>
      project.styles.some((style) => style.id.startsWith(`${project.id}:${id}-style:`)),
    ) ??
    ORIGINAL_PROJECT_THEME_PRESETS.find(({ themes }) =>
      (['background', 'primary', 'accent'] as const).every(
        (role) => themes.colors[role].light === current.colors[role].light.toLowerCase(),
      ),
    );
  if (original === undefined) return project;

  const surfaceRoles = ['background', 'surface', 'input'] as const;
  const usesGraphite = surfaceRoles.some(
    (role) => current.colors[role].dark.toLowerCase() === GRAPHITE_DARK_SURFACES[role],
  );
  const usesOriginalSurfaces = surfaceRoles.some(
    (role) => current.colors[role].dark.toLowerCase() === original.themes.colors[role].dark,
  );
  const updated =
    usesGraphite || !usesOriginalSurfaces
      ? project
      : {
          ...project,
          settings: {
            ...project.settings,
            themes: withGraphiteDarkSurfaces(current, original.themes),
          },
          styles: isCrmThemePreset(original.id)
            ? upgradeCrmPanelDarkSurfaces(project, original.id, original.themes)
            : project.styles,
        };
  return original.id === 'aurora' ? addAuroraStyleLibrary(updated) : updated;
}

function presetProperties(
  properties: ComponentStyleProperties,
  preset: ProjectThemePresetId,
  componentType: string,
  state: ComponentStyleStateName,
): ComponentStyleProperties {
  const cardOrButton = componentType === 'WebPanel' || componentType === 'WebButton';
  if (preset === 'aurora') return properties;
  if (preset === 'prism') {
    return {
      ...properties,
      ...(properties.borderRadius === undefined
        ? {}
        : { borderRadius: { value: cardOrButton ? 8 : 12, unit: 'px' } }),
      ...(properties.dataGridButtonBorderRadius === undefined
        ? {}
        : { dataGridButtonBorderRadius: { value: 8, unit: 'px' } }),
    };
  }
  const { backgroundGradient, borderGradient, textGradient, ...solid } = properties;
  const square = preset === 'webrad';
  const youtube = preset === 'youtube';
  const youtubeButton = youtube && componentType === 'WebButton';
  const radius = youtubeButton ? 24 : youtube ? 12 : cardOrButton ? 8 : square ? 0 : 6;
  const youtubeButtonFill =
    state === 'active'
      ? 'youtube-button-active'
      : state === 'hover'
        ? 'youtube-button-hover'
        : 'youtube-button';
  return {
    ...solid,
    ...(typeof backgroundGradient === 'object' && 'from' in backgroundGradient
      ? { backgroundColor: backgroundGradient.from }
      : {}),
    ...(typeof borderGradient === 'object' && 'from' in borderGradient
      ? { borderColor: borderGradient.from }
      : {}),
    ...(typeof textGradient === 'object' && 'from' in textGradient
      ? { textColor: textGradient.from }
      : {}),
    ...(properties.borderRadius === undefined
      ? {}
      : { borderRadius: { value: radius, unit: 'px' } }),
    ...(properties.dataGridButtonBorderRadius === undefined
      ? {}
      : { dataGridButtonBorderRadius: { value: youtube ? 18 : 8, unit: 'px' } }),
    ...(properties.boxShadow === undefined ? {} : { boxShadow: 'none' }),
    ...(properties.scale === undefined ? {} : { scale: 100 }),
    ...(youtube && componentType === 'WebIcon' && properties.textColor !== undefined
      ? { textColor: themeColorReference('text') }
      : {}),
    ...(youtube && componentType === 'WebCharts' && state === 'base'
      ? {
          backgroundColor: themeColorReference('background'),
          chartGridColor: customThemeColorReference('youtube-chart-grid'),
          chartAxisColor: themeColorReference('text-muted'),
          chartLineWidth: { value: 1.75, unit: 'px' },
          chartPointOpacity: 30,
        }
      : {}),
    ...(youtubeButton && backgroundGradient !== undefined
      ? {
          backgroundColor: customThemeColorReference(youtubeButtonFill),
          borderColor: customThemeColorReference(youtubeButtonFill),
          textColor: themeColorReference('text'),
        }
      : {}),
    ...(youtubeButton && state === 'disabled'
      ? {
          backgroundColor: themeColorReference('disabled-surface'),
          borderColor: themeColorReference('disabled-surface'),
          textColor: themeColorReference('disabled-text'),
        }
      : {}),
    ...(youtubeButton && properties.translateY !== undefined
      ? { translateY: { value: 0, unit: 'px' } }
      : {}),
    ...(square && componentType === 'WebButton' && properties.textColor !== undefined
      ? { textColor: themeColorReference(state === 'disabled' ? 'disabled-text' : 'text') }
      : {}),
    ...(square && componentType === 'WebButton' && backgroundGradient !== undefined
      ? {
          backgroundColor:
            state === 'active'
              ? customThemeColorReference('webrad-selection')
              : state === 'hover'
                ? customThemeColorReference('webrad-button-hover')
                : themeColorReference('surface-muted'),
        }
      : {}),
    ...(square &&
    borderGradient !== undefined &&
    ['WebButton', 'WebEdit', 'WebDate', 'WebTextArea', 'WebComboBox', 'WebListBox'].includes(
      componentType,
    )
      ? { borderColor: themeColorReference('border-accent') }
      : {}),
  };
}

function youtubeStyles(
  projectId: string,
  styles: readonly ComponentStyleModel[],
): readonly ComponentStyleModel[] {
  const charts = styles.find(
    (style) => style.componentType === 'WebCharts' && style.preset === 'default',
  );
  const icon = styles.find(
    (style) => style.componentType === 'WebIcon' && style.preset === 'default',
  );
  if (charts === undefined || icon === undefined) return [];
  return [
    createComponentStyle(YOUTUBE_STYLE_NAMES.tonalCharts, 'WebCharts', {
      idFactory: () => `${projectId}:youtube-style:charts-tonal`,
      states: {
        ...charts.states,
        base: { ...charts.states.base, backgroundColor: themeColorReference('surface') },
      },
    }),
    createComponentStyle(YOUTUBE_STYLE_NAMES.tonalIcon, 'WebIcon', {
      idFactory: () => `${projectId}:youtube-style:icon-button`,
      states: {
        ...icon.states,
        base: {
          ...icon.states.base,
          backgroundColor: themeColorReference('surface-muted'),
          borderRadius: { value: 20, unit: 'px' },
        },
        hover: { backgroundColor: customThemeColorReference('youtube-button-hover') },
        active: { backgroundColor: customThemeColorReference('youtube-button-active') },
        focus: { ringWidth: { value: 2, unit: 'px' }, ringColor: themeColorReference('focus') },
      },
    }),
  ];
}

/** Materialize a new project's preset as editable settings and styles, with stable IDs. */
export function applyProjectThemePreset(
  project: WebRadProject,
  presetId: ProjectThemePresetId,
): WebRadProject {
  const themed = materializeThemePreset(project, getThemePreset(presetId));
  return presetId === 'aurora' ? themed : parseProject(themed);
}

function getThemePreset(presetId: ProjectThemePresetId): (typeof PROJECT_THEME_PRESETS)[number] {
  const preset = PROJECT_THEME_PRESETS.find((entry) => entry.id === presetId);
  if (preset === undefined) throw new Error('Unknown project theme preset: ' + String(presetId));
  return preset;
}

function materializeThemePreset<T extends Pick<WebRadProject, 'id' | 'settings' | 'styles'>>(
  project: T,
  preset: (typeof PROJECT_THEME_PRESETS)[number],
): T {
  const presetId = preset.id;
  if (presetId === 'aurora') {
    const styles = applyStrongerDefaultButtonHover(project.styles, project.settings.themes);
    return addAuroraStyleLibrary(styles === project.styles ? project : { ...project, styles });
  }
  const crm = isCrmThemePreset(presetId);
  const marketplace = presetId === 'marketplace';
  const styleForPreset = (style: ComponentStyleModel): ComponentStyleModel => {
    const defaultStates =
      style.preset !== 'default'
        ? undefined
        : crm
          ? crmDefaultStyleStates(style.componentType, presetId === 'vivid-crm')
          : marketplace
            ? MARKETPLACE_DEFAULT_STATES[style.componentType]
            : undefined;
    const overrides: Partial<
      Record<ResolvedThemeMode, Partial<Record<ComponentStyleStateName, ComponentStyleProperties>>>
    > = {};
    for (const mode of ['light', 'dark'] as const) {
      const source = style.themeOverrides?.[mode];
      if (source !== undefined) {
        const states: Partial<Record<ComponentStyleStateName, ComponentStyleProperties>> = {};
        for (const state of COMPONENT_STYLE_STATE_NAMES) {
          const properties = source[state];
          if (properties !== undefined)
            states[state] = presetProperties(properties, presetId, style.componentType, state);
        }
        overrides[mode] = states;
      }
    }
    const presetStyle: ComponentStyleModel = {
      ...style,
      states: Object.fromEntries(
        COMPONENT_STYLE_STATE_NAMES.map((state) => [
          state,
          {
            ...presetProperties(style.states[state], presetId, style.componentType, state),
            ...defaultStates?.[state],
          },
        ]),
      ) as ComponentStyleModel['states'],
      ...(Object.keys(overrides).length === 0 ? {} : { themeOverrides: overrides }),
    };
    if (style.componentType !== 'WebButton' || style.preset !== 'default') return presetStyle;
    if (presetId === 'flat-crm') {
      return applyDefaultButtonLightHover(
        applyFlatCrmDarkButtonPaint(presetStyle),
        DEFAULT_BUTTON_LIGHT_HOVER.flatCrm,
      );
    }
    return presetId === 'youtube'
      ? applyDefaultButtonLightHover(presetStyle, DEFAULT_BUTTON_LIGHT_HOVER.youtube)
      : presetStyle;
  };
  const styles = project.styles.map(styleForPreset);
  const additionalStyles = marketplace
    ? createMarketplaceStyles(project.id, styles)
    : crm
      ? createCrmStyles(project.id, presetId, styles)
      : presetId === 'youtube'
        ? youtubeStyles(project.id, styles)
        : [];
  return {
    ...project,
    settings: {
      ...project.settings,
      themes: structuredClone(preset.themes),
      ...(presetId === 'webrad'
        ? {
            scrollbar: {
              ...project.settings.scrollbar,
              trackBorderRadius: 0,
              thumbBorderRadius: 0,
            },
          }
        : {}),
    },
    styles: applyStrongerDefaultButtonHover([...styles, ...additionalStyles], preset.themes),
  };
}

function remapPresetColors(value: unknown, aliases: ReadonlyMap<string, string>): unknown {
  const id = customThemeColorId(value);
  const alias = id === undefined ? undefined : aliases.get(id);
  if (alias !== undefined) return customThemeColorReference(alias);
  if (Array.isArray(value)) return value.map((entry) => remapPresetColors(entry, aliases));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, remapPresetColors(entry, aliases)]),
  );
}

/** Apply a preset without replacing project documents or any existing style IDs. */
export function switchProjectThemePreset(
  project: WebRadProject,
  presetId: ProjectThemePresetId,
  replaceDefaultStyles: boolean,
): WebRadProject {
  const preset = getThemePreset(presetId);

  const current = project.settings.themes;
  const appearance = replaceDefaultStyles
    ? materializeThemePreset(
        {
          id: project.id,
          settings: { ...project.settings, themes: DEFAULT_PROJECT_THEMES },
          styles: bindDefaultStylesToTheme(
            createDefaultComponentStyles(project.id),
            DEFAULT_PROJECT_THEMES,
          ),
        },
        preset,
      )
    : undefined;
  const presetThemes = appearance?.settings.themes ?? preset.themes;
  const roleRefs = new Set(
    Object.values(presetThemes.colors).flatMap(({ light, dark }) => [
      customThemeColorId(light),
      customThemeColorId(dark),
    ]),
  );
  const customColors = new Map(current.customColors.map((color) => [color.id, color]));
  const aliases = new Map<string, string>();
  for (const color of presetThemes.customColors) {
    if (appearance === undefined && !roleRefs.has(color.id)) continue;
    let id = color.id;
    let suffix = 0;
    while (customColors.has(id)) {
      const existing = customColors.get(id);
      if (
        existing !== undefined &&
        existing.light.toLowerCase() === color.light.toLowerCase() &&
        existing.dark.toLowerCase() === color.dark.toLowerCase()
      ) {
        break;
      }
      id = suffix === 0 ? `${presetId}-${color.id}` : `${presetId}-${color.id}-${suffix}`;
      suffix += 1;
    }
    if (!customColors.has(id)) customColors.set(id, { ...color, id });
    if (id !== color.id) aliases.set(color.id, id);
  }
  if (customColors.size > MAX_PROJECT_CUSTOM_THEME_COLORS) {
    throw new Error(
      `This preset would exceed the limit of ${MAX_PROJECT_CUSTOM_THEME_COLORS} custom theme colors.`,
    );
  }

  const replaceColors = (style: ComponentStyleModel): unknown =>
    aliases.size === 0 ? style : remapPresetColors(style, aliases);
  const styleIds = new Set(project.styles.map(({ id }) => id));
  const styleNames = new Set(project.styles.map(({ name }) => portableFileNameKey(name)));
  const defaults = new Map(
    appearance?.styles
      .filter(({ preset }) => preset === 'default')
      .map((style) => [style.componentType, style] as const),
  );
  const styles = project.styles.map((style) => {
    const replacement = style.preset === 'default' ? defaults.get(style.componentType) : undefined;
    return replacement === undefined
      ? style
      : replaceColors({ ...replacement, id: style.id, name: style.name });
  });
  for (const style of appearance?.styles ?? []) {
    if (style.preset === 'default' || styleIds.has(style.id)) continue;
    let name = style.name;
    if (styleNames.has(portableFileNameKey(name))) {
      const base = `${name} (${preset.label})`;
      name = base;
      for (let suffix = 2; styleNames.has(portableFileNameKey(name)); suffix += 1) {
        name = `${base} ${suffix}`;
      }
    }
    styleNames.add(portableFileNameKey(name));
    styles.push(replaceColors({ ...style, name }));
  }

  return parseProject({
    ...project,
    styles,
    settings: {
      ...project.settings,
      themes: {
        ...current,
        presetId,
        colors: remapPresetColors(presetThemes.colors, aliases),
        customColors: [...customColors.values()],
      },
    },
  });
}
