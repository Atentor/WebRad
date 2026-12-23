import {
  AURORA_STYLE_NAMES,
  resolveProjectColor,
  type ComponentStyleModel,
  type ProjectThemePresetId,
  type ProjectThemeSettings,
  type ResolvedThemeMode,
  type WebRadProject,
} from '@webrad/project-model';
import { resolveThemedStyle, type TailwindStyleProperties } from '@webrad/runtime/visual';
import type { BrowserWindow, WebFrameMain } from 'electron';

const BUTTON_STYLE_PROPERTIES = [
  'alignItems',
  'justifyContent',
  'textAlign',
  'flexDirection',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'color',
  'backgroundColor',
  'backgroundImage',
  'borderRadius',
  'borderWidth',
  'padding',
  'gap',
] as const;

type FillStops = readonly [string, string];

function buttonFillStops(
  properties: TailwindStyleProperties,
  themes: ProjectThemeSettings,
  mode: ResolvedThemeMode,
): FillStops | undefined {
  const { backgroundColor, backgroundGradient } = properties;
  if (typeof backgroundGradient === 'object' && 'from' in backgroundGradient) {
    return [
      resolveProjectColor(backgroundGradient.from, themes, mode),
      resolveProjectColor(backgroundGradient.to, themes, mode),
    ];
  }
  if (typeof backgroundColor !== 'string') return undefined;
  const fill = resolveProjectColor(backgroundColor, themes, mode);
  return [fill, fill];
}

function relativeLuminance(color: string): number {
  if (!/^#[\da-f]{6}(?:ff)?$/iu.test(color)) return Number.NaN;
  const linearChannel = (offset: number): number => {
    const value = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linearChannel(1) + 0.7152 * linearChannel(3) + 0.0722 * linearChannel(5);
}

function lightness(color: string): number {
  const luminance = relativeLuminance(color);
  // CIE L* relative to the sRGB white point.
  return luminance > 216 / 24389 ? 116 * Math.cbrt(luminance) - 16 : (24389 / 27) * luminance;
}

export function assertDefaultButtonHover(
  button: ComponentStyleModel,
  themes: ProjectThemeSettings,
  presetId: ProjectThemePresetId,
  templateId: string,
): void {
  for (const mode of ['light', 'dark'] as const) {
    const { states } = resolveThemedStyle(button, mode);
    const base = buttonFillStops(states.base, themes, mode);
    const hover = buttonFillStops(states.hover, themes, mode) ?? base;
    const context = `${presetId}/${templateId} ${mode} Default Button`;
    const hasVisibleHover =
      base !== undefined &&
      hover !== undefined &&
      ([0, 1] as const).every((stop) => lightness(hover[stop]) - lightness(base[stop]) >= 9);
    if (!hasVisibleHover) {
      throw new Error(
        `${context} must lighten by at least 9 CIE L* on hover. ` +
          `Base ${base?.join(', ')}, hover ${hover?.join(', ')}.`,
      );
    }
    if (states.hover.outlineStyle !== undefined && states.hover.outlineStyle !== 'none') {
      throw new Error(`${context} must use fill-only hover.`);
    }
    if (presetId === 'aurora' && mode === 'dark') {
      for (const state of ['base', 'hover', 'active'] as const) {
        const properties = states[state];
        const caption = properties.textColor ?? states.base.textColor;
        const icon = properties.buttonIconColor ?? states.base.buttonIconColor;
        const fill = buttonFillStops(properties, themes, mode);
        if (
          caption !== '#ffffff' ||
          (icon !== undefined && icon !== 'current') ||
          fill === undefined ||
          !fill.every((stop) => 1.05 / (relativeLuminance(stop) + 0.05) >= 4.5)
        ) {
          throw new Error(`${context} requires readable white button content in ${state}.`);
        }
      }
    }
  }
}

export function assertAuroraStyleLibrary(project: WebRadProject, tutorial: boolean): void {
  const variants = new Map(
    project.styles
      .filter((style) => style.preset === undefined)
      .map((style) => [style.name, style] as const),
  );
  const names = AURORA_STYLE_NAMES;
  for (const [name, componentType] of [
    [names.buttonOutline, 'WebButton'],
    [names.buttonQuiet, 'WebButton'],
    [names.buttonAccent, 'WebButton'],
    [names.panelRaised, 'WebPanel'],
    [names.panelAccent, 'WebPanel'],
    [names.labelInfo, 'WebLabel'],
    [names.labelSuccess, 'WebLabel'],
    [names.labelWarning, 'WebLabel'],
    [names.labelDanger, 'WebLabel'],
    [names.iconSoft, 'WebIcon'],
    [names.iconAccent, 'WebIcon'],
    [names.chartsTonal, 'WebCharts'],
  ] as const) {
    if (variants.get(name)?.componentType !== componentType) {
      throw new Error(`Aurora must seed an editable ${name} style for ${componentType}.`);
    }
  }
  if (
    variants.get(names.panelAccent)?.themeOverrides?.dark?.base?.backgroundColor !==
    'var(--wr-theme-surface-end)'
  ) {
    throw new Error('Aurora Panel Accent must use the raised graphite surface in Dark.');
  }
  if (!tutorial) return;

  const overview = project.pages.find((page) => page.id === project.entryPage);
  const data = project.pages.find((page) => page.name === 'Data');
  const media = project.pages.find((page) => page.name === 'Media');
  const card = project.reusableElements.find((definition) => definition.name === 'FeatureCard');
  const cardRoot = card?.components.find((node) => node.id === card.rootComponentId);
  for (const [node, style] of [
    [overview?.components.find(({ name }) => name === 'ExploreData'), names.buttonOutline],
    [overview?.components.find(({ name }) => name === 'ExploreMedia'), names.buttonAccent],
    [overview?.components.find(({ name }) => name === 'WelcomePanel'), names.panelAccent],
    [overview?.components.find(({ name }) => name === 'InfoBadge'), names.labelInfo],
    [overview?.components.find(({ name }) => name === 'SuccessBadge'), names.labelSuccess],
    [overview?.components.find(({ name }) => name === 'WarningBadge'), names.labelWarning],
    [overview?.components.find(({ name }) => name === 'DangerBadge'), names.labelDanger],
    [card?.components.find(({ name }) => name === 'AdvanceButton'), names.buttonQuiet],
    [card?.components.find(({ name }) => name === 'CardIcon'), names.iconSoft],
    [cardRoot, names.panelRaised],
    [data?.components.find(({ name }) => name === 'ProjectsChart'), names.chartsTonal],
    [media?.components.find(({ name }) => name === 'FavoriteIcon'), names.iconAccent],
  ] as const) {
    if (node?.styleId !== variants.get(style)?.id) {
      throw new Error(`The Aurora tutorial must demonstrate ${style}.`);
    }
  }
}

function buttonStyleExpression(
  selector: string,
  checkPageWidth = false,
  expectedFontFamily?: string,
): string {
  return `(() => {
    const button = document.querySelector(${JSON.stringify(selector)});
    if (!(button instanceof HTMLButtonElement)) return '';
    const style = getComputedStyle(button);
    if (style.fontSize !== '15px' || style.lineHeight !== '20px') throw new Error('Default button typography must be 15px/20px.');
    if (style.fontWeight !== '400') throw new Error('Button text must use normal weight.');
    if (style.borderRadius !== '8px') throw new Error('Button corners must be 8px.');
    if (style.justifyContent !== 'center' || style.alignItems !== 'center' || style.textAlign !== 'center' || style.flexDirection !== 'row')
      throw new Error('Button icon and text are not centered.');
    if (${JSON.stringify(expectedFontFamily ?? '')} && !style.fontFamily.includes(${JSON.stringify(expectedFontFamily ?? '')}))
      throw new Error('Button font differs from its saved style: ' + style.fontFamily);
    if (${String(checkPageWidth)}) {
      const page = button.closest('.wr-webpage');
      const available = document.documentElement.clientWidth;
      const width = page?.getBoundingClientRect().width;
      if (width === undefined || Math.abs(width - available) > 1)
        throw new Error('Responsive page width differs from available width: ' + JSON.stringify({ width, available }));
    }
    return JSON.stringify(${JSON.stringify(BUTTON_STYLE_PROPERTIES)}.map(property => style[property]));
  })()`;
}

export async function captureDesignerButtonStyle(
  window: BrowserWindow,
  expectedFontFamily: string,
): Promise<string> {
  const result: unknown = await window.webContents.executeJavaScript(
    buttonStyleExpression(
      '.wr-page-surface .wr-component[data-component-type="WebButton"]',
      false,
      expectedFontFamily,
    ),
  );
  if (typeof result !== 'string' || result.length === 0)
    throw new Error('Designer button style was unavailable.');
  return result;
}

export async function assertPreviewButtonStyle(
  frame: WebFrameMain,
  expected: string,
): Promise<void> {
  const result: unknown = await frame.executeJavaScript(
    buttonStyleExpression('[data-webrad-name="BTNMostrar"]', true),
  );
  if (result !== expected) {
    throw new Error(
      `Designer/Preview button styles differ: Designer=${expected}; Preview=${String(result)}`,
    );
  }
}

interface DesignerHoverSample {
  readonly target: { readonly x: number; readonly y: number };
  readonly outside: { readonly x: number; readonly y: number };
  readonly hovered: boolean;
  readonly fill: string;
  readonly buttonBounds: readonly number[];
  readonly hitBounds: readonly number[];
  readonly selectedIds: readonly string[];
}

/** Move the native pointer over the Designer hit target and measure its separate visual node. */
export async function assertDesignerDefaultButtonHover(
  window: BrowserWindow,
  componentId: string,
  style: ComponentStyleModel,
  themes: ProjectThemeSettings,
  waitFor: (
    expression: string,
    description: string,
    isReady: (value: unknown) => boolean,
  ) => Promise<unknown>,
): Promise<{ readonly base: string; readonly hover: string; readonly restored: string }> {
  const { states } = resolveThemedStyle(style, 'light');
  const solidRgb = (properties: TailwindStyleProperties): string => {
    const fill = buttonFillStops(properties, themes, 'light');
    if (fill === undefined || fill[0] !== fill[1] || !/^#[\da-f]{6}$/iu.test(fill[0]))
      throw new Error('The Designer hover fixture must use a solid Light fill.');
    const channels = [1, 3, 5].map((offset) =>
      Number.parseInt(fill[0].slice(offset, offset + 2), 16),
    );
    return `rgb(${channels.join(', ')})`;
  };
  const baseFill = solidRgb(states.base);
  const hoverFill = solidRgb(states.hover);
  if (baseFill === hoverFill) throw new Error('The Designer hover fixture fills must differ.');

  const sample = `(() => {
    const id = CSS.escape(${JSON.stringify(componentId)});
    const surface = document.querySelector('.wr-page-surface[data-webrad-theme="light"]');
    const button = surface?.querySelector('button.wr-component[data-component-id="' + id + '"]');
    const hit = document.querySelector('.wr-design-hit[data-component-id="' + id + '"]');
    const explorer = document.querySelector('button[aria-label="Project Explorer"]');
    if (!(button instanceof HTMLButtonElement) || !(hit instanceof HTMLElement) || !explorer)
      return null;
    const center = (element) => {
      const bounds = element.getBoundingClientRect();
      return { x: Math.round(bounds.left + bounds.width / 2), y: Math.round(bounds.top + bounds.height / 2) };
    };
    const measure = (element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return [left, top, width, height];
    };
    const target = center(hit);
    if (document.elementFromPoint(target.x, target.y)?.closest('.wr-design-hit') !== hit) return null;
    return {
      target,
      outside: center(explorer),
      hovered: hit.matches(':hover'),
      fill: getComputedStyle(button).backgroundColor,
      buttonBounds: measure(button),
      hitBounds: measure(hit),
      selectedIds: [...document.querySelectorAll('.wr-design-hit.selected')].map(node => node.dataset.componentId),
    };
  })()`;
  const read = async (description: string, matches: (value: DesignerHoverSample) => boolean) =>
    (await waitFor(
      sample,
      description,
      (value) =>
        typeof value === 'object' && value !== null && matches(value as DesignerHoverSample),
    )) as DesignerHoverSample;

  const { outside } = await read('the visible Designer Default Button hit target', () => true);
  const pointer = window.webContents;
  pointer.focus();
  pointer.sendInputEvent({ type: 'mouseMove', ...outside });
  const before = await read(
    'the Default Button base fill before native hover',
    (current) => !current.hovered && current.fill === baseFill,
  );
  const boundsMatch = (a: readonly number[], b: readonly number[]): boolean =>
    a.every((coordinate, index) => Math.abs(coordinate - (b[index] ?? Number.NaN)) < 0.5);
  const stableLayout = (current: DesignerHoverSample): boolean =>
    boundsMatch(current.buttonBounds, before.buttonBounds) &&
    boundsMatch(current.hitBounds, before.hitBounds) &&
    JSON.stringify(current.selectedIds) === JSON.stringify(before.selectedIds);

  let during: DesignerHoverSample;
  try {
    pointer.sendInputEvent({ type: 'mouseMove', ...before.target });
    during = await read(
      'the Default Button hover fill on the native hit target',
      (current) => current.hovered && current.fill === hoverFill && stableLayout(current),
    );
  } finally {
    pointer.sendInputEvent({ type: 'mouseMove', ...outside });
  }
  const after = await read(
    'the restored Default Button base fill after native hover',
    (current) => !current.hovered && current.fill === baseFill && stableLayout(current),
  );
  return { base: before.fill, hover: during.fill, restored: after.fill };
}
