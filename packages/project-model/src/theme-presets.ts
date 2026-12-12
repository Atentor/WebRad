import {
  DEFAULT_PROJECT_THEMES,
  themeColorReference,
  customThemeColorReference,
  type ProjectThemeColor,
  type ProjectThemeSettings,
  type ResolvedThemeMode,
} from './project-themes.js';
import { parseProject } from './schemas.js';
import { createComponentStyle } from './factories.js';
import {
  COMPONENT_STYLE_STATE_NAMES,
  type ComponentStyleModel,
  type ComponentStyleProperties,
  type ComponentStyleStateName,
  type WebRadProject,
} from './types.js';

export const PROJECT_THEME_PRESET_IDS = ['aurora', 'prism', 'flat', 'webrad', 'youtube'] as const;
export type ProjectThemePresetId = (typeof PROJECT_THEME_PRESET_IDS)[number];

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
    { id: 'webrad-button-hover', name: 'Button hover', ...pair('#dfe6ef', '#454545') },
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

export const PROJECT_THEME_PRESETS: readonly {
  readonly id: ProjectThemePresetId;
  readonly label: string;
  readonly description: string;
  readonly themes: ProjectThemeSettings;
}[] = [
  {
    id: 'aurora',
    label: 'Aurora',
    description: 'Soft blue and violet gradients.',
    themes: DEFAULT_PROJECT_THEMES,
  },
  {
    id: 'prism',
    label: 'Prism',
    description: 'Vibrant violet, coral and mint.',
    themes: PRISM_THEMES,
  },
  {
    id: 'flat',
    label: 'Flat',
    description: 'White and graphite surfaces with softer blue accents.',
    themes: FLAT_THEMES,
  },
  {
    id: 'webrad',
    label: 'WebRAD',
    description: 'The IDE palette, solid surfaces and 8px cards and buttons.',
    themes: WEBRAD_THEMES,
  },
  {
    id: 'youtube',
    label: 'YouTube',
    description: 'White and near-black surfaces, blue actions and red highlights.',
    themes: YOUTUBE_THEMES,
  },
];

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
  const preset = PROJECT_THEME_PRESETS.find((entry) => entry.id === presetId);
  if (preset === undefined) throw new Error('Unknown project theme preset: ' + String(presetId));
  if (presetId === 'aurora') return project;
  const styleForPreset = (style: ComponentStyleModel): ComponentStyleModel => {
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
    return {
      ...style,
      states: Object.fromEntries(
        COMPONENT_STYLE_STATE_NAMES.map((state) => [
          state,
          presetProperties(style.states[state], presetId, style.componentType, state),
        ]),
      ) as ComponentStyleModel['states'],
      ...(Object.keys(overrides).length === 0 ? {} : { themeOverrides: overrides }),
    };
  };
  const styles = project.styles.map(styleForPreset);
  return parseProject({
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
    styles: presetId === 'youtube' ? [...styles, ...youtubeStyles(project.id, styles)] : styles,
  });
}
