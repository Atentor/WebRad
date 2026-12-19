import { WEB_TOAST_CSS } from './toast-css.js';
import { WEB_MESSAGE_DIALOG_CSS } from './message-dialog-css.js';
import { WEB_MENU_CSS } from './menu-css.js';
import { WEB_LOGIN_CSS } from './login-css.js';
import { themeColorId, customThemeColorId, type ResolvedThemeMode } from './theme.js';

/** Compiled project styles that embedded controls can resolve without shipping a CSS compiler. */
export interface RuntimeComponentStyle {
  readonly id: string;
  readonly componentType: string;
  readonly preset?: string;
  readonly className: string;
}
/**
 * Browser-safe visual contract shared by the generated runtime and design-time
 * projections. Layout positioning and designer interaction intentionally stay
 * outside this module.
 */
export interface VisualPropertySource {
  readonly props: Readonly<Record<string, unknown>>;
}

export const PANEL_BACKGROUND_SIZES = ['cover', 'contain', 'auto', 'stretch'] as const;
export type WebPanelBackgroundSize = (typeof PANEL_BACKGROUND_SIZES)[number];
export const PANEL_BACKGROUND_POSITIONS = [
  'center',
  'top',
  'bottom',
  'left',
  'right',
  'left top',
  'right top',
  'left bottom',
  'right bottom',
] as const;
export type WebPanelBackgroundPosition = (typeof PANEL_BACKGROUND_POSITIONS)[number];
export const PANEL_BACKGROUND_REPEATS = ['no-repeat', 'repeat', 'repeat-x', 'repeat-y'] as const;
export type WebPanelBackgroundRepeat = (typeof PANEL_BACKGROUND_REPEATS)[number];

/** An authored URL is a CSS string, never an arbitrary CSS expression. */
export function projectPanelBackground(
  props: Readonly<Record<string, unknown>>,
  styled = false,
): {
  '--wr-panel-background-image': string;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: string;
} {
  const source = typeof props.backgroundImage === 'string' ? props.backgroundImage : '';
  if (source.trim() === '') {
    return {
      '--wr-panel-background-image': '',
      backgroundImage: '',
      backgroundSize: '',
      backgroundPosition: '',
      backgroundRepeat: '',
    };
  }
  const size = PANEL_BACKGROUND_SIZES.find((value) => value === props.backgroundSize) ?? 'cover';
  const position =
    PANEL_BACKGROUND_POSITIONS.find((value) => value === props.backgroundPosition) ?? 'center';
  const repeat =
    PANEL_BACKGROUND_REPEATS.find((value) => value === props.backgroundRepeat) ?? 'no-repeat';
  const escaped = source.replace(
    /["\\\n\r\f]/gu,
    (character) => `\\${character.charCodeAt(0).toString(16)} `,
  );
  return {
    '--wr-panel-background-image': `url("${escaped}")`,
    backgroundImage: styled ? '' : `url("${escaped}")`,
    backgroundSize: `${size === 'stretch' ? '100% 100%' : size}${styled ? ', auto' : ''}`,
    backgroundPosition: `${position}${styled ? ', 0% 0%' : ''}`,
    backgroundRepeat: `${repeat}${styled ? ', no-repeat' : ''}`,
  };
}

export interface VisualComponentSource extends VisualPropertySource {
  readonly type: string;
  readonly bounds: {
    readonly width: number;
    readonly height: number;
  };
}

/**
 * Browser-safe sizing subset shared by the Data Grid renderer and its
 * design-time projection. Dynamic tracks use a weighted distribution after
 * fixed tracks and minimum widths are reserved.
 */
export interface DataGridColumnTrackSource {
  readonly widthMode: 'fixed' | 'dynamic';
  readonly width: number;
  readonly minWidth: number;
  readonly maxWidth: number | null;
  readonly flex: number;
}

function safeDataGridSize(value: number, fallback: number): number {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

/**
 * Resolves fixed and weighted dynamic Data Grid columns to pixel tracks for a
 * particular viewport. A dynamic maximum is a real cap: once reached, the
 * remaining width is redistributed among the other dynamic columns.
 */
export function resolveDataGridColumnTrackWidths(
  columns: readonly DataGridColumnTrackSource[],
  availableWidth: number,
): readonly number[] {
  const widths = columns.map((column) =>
    column.widthMode === 'fixed'
      ? safeDataGridSize(column.width, 0)
      : safeDataGridSize(column.minWidth, 0),
  );
  const minimumWidth = widths.reduce((total, width) => total + width, 0);
  let remainingWidth = Math.max(0, safeDataGridSize(availableWidth, minimumWidth) - minimumWidth);
  let expandable = columns
    .map((column, index) => ({ column, index }))
    .filter(({ column, index }) => {
      const currentWidth = widths[index] ?? 0;
      return (
        column.widthMode === 'dynamic' &&
        (column.maxWidth === null || currentWidth < column.maxWidth)
      );
    });

  while (remainingWidth > 0.001 && expandable.length > 0) {
    const totalFlex = expandable.reduce(
      (total, { column }) => total + Math.max(0.1, safeDataGridSize(column.flex, 1)),
      0,
    );
    let consumedWidth = 0;
    for (const { column, index } of expandable) {
      const desiredWidth =
        (remainingWidth * Math.max(0.1, safeDataGridSize(column.flex, 1))) / totalFlex;
      const maximumWidth = column.maxWidth === null ? Number.POSITIVE_INFINITY : column.maxWidth;
      const currentWidth = widths[index] ?? 0;
      const addition = Math.min(desiredWidth, Math.max(0, maximumWidth - currentWidth));
      widths[index] = currentWidth + addition;
      consumedWidth += addition;
    }
    if (consumedWidth <= 0.001) break;
    remainingWidth -= consumedWidth;
    expandable = expandable.filter(({ column, index }) => {
      const currentWidth = widths[index] ?? 0;
      return column.maxWidth === null || currentWidth < column.maxWidth - 0.001;
    });
  }

  return widths.map((width) => Math.round(width * 1000) / 1000);
}

/** Browser-safe structural counterpart of the versioned project style model. */
export type ComponentStyleStateName = 'base' | 'hover' | 'focus' | 'active' | 'disabled';
export type StyleLengthUnit = 'px' | 'rem' | '%' | 'vw' | 'vh';

export interface StyleLengthValue {
  readonly value: number;
  readonly unit: StyleLengthUnit;
}

export type LinearGradientDirection =
  | 'to-right'
  | 'to-bottom-right'
  | 'to-bottom'
  | 'to-bottom-left'
  | 'to-left'
  | 'to-top-left'
  | 'to-top'
  | 'to-top-right';

/** Browser-safe counterpart of the validated project-model gradient value. */
export interface BackgroundGradientValue {
  readonly kind: 'linear';
  readonly direction: LinearGradientDirection;
  readonly from: string;
  readonly to: string;
}

export const STYLE_RADIUS_CORNERS = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;
export const STYLE_RADIUS_PRESETS = ['none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full'] as const;
export type StyleCornerRadius = StyleLengthValue | (typeof STYLE_RADIUS_PRESETS)[number];
export type StyleCornerRadii = Readonly<
  { kind: 'corners' } & Record<(typeof STYLE_RADIUS_CORNERS)[number], StyleCornerRadius>
>;

export type StylePropertyValue =
  string | number | StyleLengthValue | BackgroundGradientValue | StyleCornerRadii;
export type TailwindStyleProperties = Readonly<Record<string, StylePropertyValue | undefined>>;

/** Stable, project-owned color identities use bounded CSS custom properties. */
export function paletteColorId(value: unknown): string | undefined {
  return typeof value === 'string'
    ? /^var\(--wr-palette-([a-z][a-z0-9-]{0,63})\)$/u.exec(value)?.[1]
    : undefined;
}

export function paletteColorReference(id: string): string {
  if (!/^[a-z][a-z0-9-]{0,63}$/u.test(id)) throw new Error('Invalid palette color ID.');
  return `var(--wr-palette-${id})`;
}

export interface TailwindStyleSource {
  readonly componentType?: string;
  readonly states: Readonly<Record<ComponentStyleStateName, TailwindStyleProperties>>;
  readonly themeOverrides?: Readonly<
    Partial<
      Record<ResolvedThemeMode, Partial<Record<ComponentStyleStateName, TailwindStyleProperties>>>
    >
  >;
}

/**
 * Splits a Tailwind class expression while understanding arbitrary values,
 * functions and quotes. Internal whitespace is normalized to Tailwind's `_`
 * representation so every result is a valid DOM class token.
 */
export function tokenizeTailwindClasses(value: string): readonly string[] {
  const tokens: string[] = [];
  let token = '';
  let quote: "'" | '"' | '`' | undefined;
  let escaped = false;
  const delimiters: string[] = [];
  const closingDelimiter: Readonly<Record<string, string>> = {
    '[': ']',
    '(': ')',
    '{': '}',
  };

  const commit = (): void => {
    // A DOM class token cannot contain whitespace. Tailwind uses underscores to
    // represent spaces inside arbitrary values (for example content strings).
    const normalized = token.trim().replace(/\s+/gu, '_');
    if (normalized.length > 0) tokens.push(normalized);
    token = '';
  };

  for (const character of value) {
    if (escaped) {
      token += character;
      escaped = false;
      continue;
    }
    if (character === '\\') {
      token += character;
      escaped = true;
      continue;
    }
    if (quote !== undefined) {
      token += character;
      if (character === quote) quote = undefined;
      continue;
    }
    if (character === "'" || character === '"' || character === '`') {
      token += character;
      quote = character;
      continue;
    }
    const closing = closingDelimiter[character];
    if (closing !== undefined) {
      token += character;
      delimiters.push(closing);
      continue;
    }
    if (delimiters.at(-1) === character) {
      token += character;
      delimiters.pop();
      continue;
    }
    if (/\s/u.test(character) && delimiters.length === 0) {
      commit();
      continue;
    }
    token += character;
  }
  commit();
  return tokens;
}

function isStyleLengthValue(value: unknown): value is StyleLengthValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    'value' in value &&
    typeof value.value === 'number' &&
    Number.isFinite(value.value) &&
    Math.abs(value.value) <= 1_000_000 &&
    'unit' in value &&
    (value.unit === 'px' ||
      value.unit === 'rem' ||
      value.unit === '%' ||
      value.unit === 'vw' ||
      value.unit === 'vh')
  );
}

const LINEAR_GRADIENT_DIRECTIONS: ReadonlySet<LinearGradientDirection> = new Set([
  'to-right',
  'to-bottom-right',
  'to-bottom',
  'to-bottom-left',
  'to-left',
  'to-top-left',
  'to-top',
  'to-top-right',
]);

function isBackgroundGradientValue(value: unknown): value is BackgroundGradientValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    value.kind === 'linear' &&
    'direction' in value &&
    typeof value.direction === 'string' &&
    LINEAR_GRADIENT_DIRECTIONS.has(value.direction as LinearGradientDirection) &&
    'from' in value &&
    typeof value.from === 'string' &&
    (/^#[\da-f]{6}(?:[\da-f]{2})?$/iu.test(value.from) ||
      paletteColorId(value.from) !== undefined ||
      themeColorId(value.from) !== undefined ||
      customThemeColorId(value.from) !== undefined) &&
    'to' in value &&
    typeof value.to === 'string' &&
    (/^#[\da-f]{6}(?:[\da-f]{2})?$/iu.test(value.to) ||
      paletteColorId(value.to) !== undefined ||
      themeColorId(value.to) !== undefined ||
      customThemeColorId(value.to) !== undefined)
  );
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function formatNumber(value: number): string {
  return Object.is(value, -0) ? '0' : String(value);
}

function lengthClass(prefix: string, value: unknown, important = false): string | undefined {
  const suffix = important ? '!' : '';
  if (typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/u.test(value)) {
    return `${prefix}-${value}${suffix}`;
  }
  if (!isStyleLengthValue(value)) return undefined;
  return `${prefix}-[${formatNumber(value.value)}${value.unit}]${suffix}`;
}

const RADIUS_PRESET_CSS = {
  none: '0px',
  sm: 'var(--radius-sm,0.25rem)',
  md: 'var(--radius-md,0.375rem)',
  lg: 'var(--radius-lg,0.5rem)',
  xl: 'var(--radius-xl,0.75rem)',
  '2xl': 'var(--radius-2xl,1rem)',
  '3xl': 'var(--radius-3xl,1.5rem)',
  full: '9999px',
} as const satisfies Record<(typeof STYLE_RADIUS_PRESETS)[number], string>;

function cornerRadiusCss(value: StyleCornerRadius): string | undefined {
  if (typeof value === 'string') {
    return Object.hasOwn(RADIUS_PRESET_CSS, value) ? RADIUS_PRESET_CSS[value] : undefined;
  }
  if (!isStyleLengthValue(value) || value.value < 0 || value.unit === 'vw' || value.unit === 'vh')
    return undefined;
  return value.value === 0 ? '0px' : `${formatNumber(value.value)}${value.unit}`;
}

function percentageFractionClass(prefix: string, value: unknown): string | undefined {
  const number = finiteNumber(value);
  return number === undefined ? undefined : `${prefix}-[${formatNumber(number / 100)}]`;
}

function degreeClass(prefix: string, value: unknown): string | undefined {
  const number = finiteNumber(value);
  return number === undefined ? undefined : `${prefix}-[${formatNumber(number)}deg]`;
}

function millisecondsClass(prefix: string, value: unknown): string | undefined {
  const number = finiteNumber(value);
  return number === undefined ? undefined : `${prefix}-[${formatNumber(number)}ms]`;
}

function prefixedEnumClass(prefix: string, value: unknown): string | undefined {
  const name = stringValue(value);
  return name === undefined ? undefined : `${prefix}-${name}`;
}

function mappedEnumClass(
  value: unknown,
  values: Readonly<Record<string, string>>,
): string | undefined {
  const name = stringValue(value);
  return name === undefined ? undefined : values[name];
}

function colorClass(prefix: string, value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (
    paletteColorId(value) !== undefined ||
    themeColorId(value) !== undefined ||
    customThemeColorId(value) !== undefined
  )
    return `${prefix}-[color:${value}]`;
  if (value === 'current') return `${prefix}-current`;
  if (value === 'transparent' || value === 'inherit') return `${prefix}-${value}`;
  return /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu.test(value)
    ? `${prefix}-[${value}]`
    : undefined;
}

function cssColorValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (
    paletteColorId(value) !== undefined ||
    themeColorId(value) !== undefined ||
    customThemeColorId(value) !== undefined
  )
    return value;
  if (value === 'current') return 'currentColor';
  if (value === 'transparent' || value === 'inherit') return value;
  return /^#[\da-f]{6}(?:[\da-f]{2})?$/iu.test(value) ? value.toLowerCase() : undefined;
}

function cssLengthValue(value: unknown): string | undefined {
  if (typeof value === 'string' && /^[a-z][a-z0-9-]*$/u.test(value)) return value;
  return isStyleLengthValue(value) ? `${formatNumber(value.value)}${value.unit}` : undefined;
}

function cssVariableClass(variableName: string, value: string | undefined): string | undefined {
  return value === undefined ? undefined : `[${variableName}:${value}]`;
}

const DATA_GRID_FONT_WEIGHT_VALUES: Readonly<Record<string, string>> = {
  thin: '100',
  extralight: '200',
  light: '300',
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
  black: '900',
};

function dataGridLineVisibilityClass(
  axis: 'horizontal' | 'vertical',
  value: unknown,
): string | undefined {
  const mode = stringValue(value);
  const prefix = `--wr-data-grid-${axis}-line`;
  if (mode === 'hide') return cssVariableClass(`${prefix}-override-width`, '0px');
  if (mode === 'show') {
    return cssVariableClass(`${prefix}-override-width`, `var(${prefix}-width,1px)`);
  }
  return undefined;
}

function linearGradientValue(value: unknown): string | undefined {
  if (!isBackgroundGradientValue(value)) return undefined;
  const direction = value.direction.replaceAll('-', '_');
  return `linear-gradient(${direction},${value.from.toLowerCase()},${value.to.toLowerCase()})`;
}

function backgroundGradientClass(value: unknown): string | undefined {
  const gradient = linearGradientValue(value);
  return gradient === undefined ? undefined : `bg-[${gradient}]`;
}

function textGradientClass(value: unknown): string | undefined {
  const background = backgroundGradientClass(value);
  if (background === undefined) return undefined;
  const target = '[&_[data-webrad-text-content]]';
  return `${target}:${background} ${target}:bg-clip-text ${target}:text-transparent`;
}

const DEFAULT_BORDER_GRADIENT_FILL =
  'linear-gradient(var(--webrad-border-gradient-surface,transparent),var(--webrad-border-gradient-surface,transparent))';

function backgroundColorValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (
    paletteColorId(value) !== undefined ||
    themeColorId(value) !== undefined ||
    customThemeColorId(value) !== undefined
  )
    return value;
  if (/^#[\da-f]{6}(?:[\da-f]{2})?$/iu.test(value)) return value.toLowerCase();
  if (value === 'transparent') return value;
  if (value === 'current') return 'currentColor';
  return undefined;
}

function backgroundFillValue(properties: TailwindStyleProperties, panelBackground = false): string {
  if (panelBackground) return `var(--wr-panel-background-image,${backgroundFillValue(properties)})`;
  const gradient = linearGradientValue(properties.backgroundGradient);
  if (gradient !== undefined) return gradient;
  const color = backgroundColorValue(properties.backgroundColor);
  return color === undefined ? DEFAULT_BORDER_GRADIENT_FILL : `linear-gradient(${color},${color})`;
}

function backgroundResetClass(properties: TailwindStyleProperties): string {
  const gradient = linearGradientValue(properties.backgroundGradient);
  if (gradient !== undefined) return `[background:${gradient}]`;
  const color = backgroundColorValue(properties.backgroundColor);
  if (color !== undefined) return `[background:${color}]`;
  if (properties.backgroundColor === 'inherit') return '[background:inherit]';
  return '[background:var(--webrad-border-gradient-surface,transparent)]';
}

function borderGradientClass(value: unknown): string | undefined {
  const gradient = linearGradientValue(value);
  if (gradient === undefined) return undefined;
  return [
    'border',
    'border-transparent',
    '[border-style:solid]',
    `[background:${DEFAULT_BORDER_GRADIENT_FILL}_padding-box,${gradient}_border-box]`,
  ].join(' ');
}

function borderGradientClassForProperties(
  properties: TailwindStyleProperties,
  panelBackground = false,
): string | undefined {
  const gradient = linearGradientValue(properties.borderGradient);
  if (gradient === undefined) return undefined;
  return [
    'border',
    'border-transparent',
    '[border-style:solid]',
    `[background:${backgroundFillValue(properties, panelBackground)}_padding-box,${gradient}_border-box]`,
  ].join(' ');
}

const FLEX_DIRECTION_CLASSES: Readonly<Record<string, string>> = {
  row: 'flex-row',
  'row-reverse': 'flex-row-reverse',
  column: 'flex-col',
  'column-reverse': 'flex-col-reverse',
};

const FLEX_WRAP_CLASSES: Readonly<Record<string, string>> = {
  nowrap: 'flex-nowrap',
  wrap: 'flex-wrap',
  'wrap-reverse': 'flex-wrap-reverse',
};

const TEXT_TRANSFORM_CLASSES: Readonly<Record<string, string>> = {
  none: 'normal-case',
  uppercase: 'uppercase',
  lowercase: 'lowercase',
  capitalize: 'capitalize',
};

const TEXT_DECORATION_CLASSES: Readonly<Record<string, string>> = {
  none: 'no-underline',
  underline: 'underline',
  overline: 'overline',
  lineThrough: 'line-through',
};

const FONT_STYLE_CLASSES: Readonly<Record<string, string>> = {
  normal: 'not-italic',
  italic: 'italic',
};

const WHITE_SPACE_CLASSES: Readonly<Record<string, string>> = {
  normal: 'whitespace-normal',
  nowrap: 'whitespace-nowrap',
  pre: 'whitespace-pre',
  preLine: 'whitespace-pre-line',
  preWrap: 'whitespace-pre-wrap',
  breakSpaces: 'whitespace-break-spaces',
};

const TIMING_CLASSES: Readonly<Record<string, string>> = {
  linear: 'ease-linear',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
};

const ANIMATION_TIMING_VALUES: Readonly<Record<string, string>> = {
  linear: 'linear',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
};

const ANIMATION_ITERATIONS: Readonly<Record<string, string>> = {
  once: '1',
  twice: '2',
  three: '3',
  infinite: 'infinite',
};

const MESSAGE_DIALOG_VARIANT_COLOR_CLASSES: Readonly<Record<string, string | undefined>> = {
  messageDialogInfoBackgroundColor: 'data-[variant=info]:bg',
  messageDialogInfoTextColor: 'data-[variant=info]:text',
  messageDialogInfoBorderColor: 'data-[variant=info]:border',
  messageDialogSuccessBackgroundColor: 'data-[variant=success]:bg',
  messageDialogSuccessTextColor: 'data-[variant=success]:text',
  messageDialogSuccessBorderColor: 'data-[variant=success]:border',
  messageDialogWarningBackgroundColor: 'data-[variant=warning]:bg',
  messageDialogWarningTextColor: 'data-[variant=warning]:text',
  messageDialogWarningBorderColor: 'data-[variant=warning]:border',
  messageDialogDangerBackgroundColor: 'data-[variant=danger]:bg',
  messageDialogDangerTextColor: 'data-[variant=danger]:text',
  messageDialogDangerBorderColor: 'data-[variant=danger]:border',
};

/** Converts one validated visual property to a Tailwind v4 candidate expression. */
export function resolveStylePropertyCandidate(
  propertyName: string,
  value: StylePropertyValue,
): string | undefined {
  const dialogColorClass = MESSAGE_DIALOG_VARIANT_COLOR_CLASSES[propertyName];
  if (typeof dialogColorClass === 'string') return colorClass(dialogColorClass, value);

  switch (propertyName) {
    case 'display':
      return stringValue(value);
    case 'overflow':
      return prefixedEnumClass('overflow', value);
    case 'flexDirection':
      return mappedEnumClass(value, FLEX_DIRECTION_CLASSES);
    case 'flexWrap':
      return mappedEnumClass(value, FLEX_WRAP_CLASSES);
    case 'justifyContent':
      return prefixedEnumClass('justify', value);
    case 'alignItems':
      return prefixedEnumClass('items', value);
    case 'alignContent':
      return prefixedEnumClass('content', value);
    case 'gridColumns': {
      const number = finiteNumber(value);
      return number === undefined || !Number.isInteger(number)
        ? undefined
        : `grid-cols-${formatNumber(number)}`;
    }
    case 'gridRows': {
      const number = finiteNumber(value);
      return number === undefined || !Number.isInteger(number)
        ? undefined
        : `grid-rows-${formatNumber(number)}`;
    }
    case 'gap':
      return lengthClass('gap', value);
    case 'rowGap':
      return lengthClass('gap-y', value);
    case 'columnGap':
      return lengthClass('gap-x', value);
    case 'width':
      return lengthClass('w', value, true);
    case 'height':
      return lengthClass('h', value, true);
    case 'minWidth':
      return lengthClass('min-w', value, true);
    case 'maxWidth':
      return lengthClass('max-w', value, true);
    case 'minHeight':
      return lengthClass('min-h', value, true);
    case 'maxHeight':
      return lengthClass('max-h', value, true);
    case 'marginTop':
      return lengthClass('mt', value);
    case 'marginRight':
      return lengthClass('mr', value);
    case 'marginBottom':
      return lengthClass('mb', value);
    case 'marginLeft':
      return lengthClass('ml', value);
    case 'paddingTop':
      return lengthClass('pt', value);
    case 'paddingRight':
      return lengthClass('pr', value);
    case 'paddingBottom':
      return lengthClass('pb', value);
    case 'paddingLeft':
      return lengthClass('pl', value);
    case 'fontFamily':
      return value === 'ide' ? 'font-roboto' : prefixedEnumClass('font', value);
    case 'fontSize':
      return lengthClass('text', value);
    case 'fontWeight':
      return prefixedEnumClass('font', value);
    case 'lineHeight':
      return lengthClass('leading', value);
    case 'letterSpacing':
      return lengthClass('tracking', value);
    case 'textAlign':
      return prefixedEnumClass('text', value);
    case 'textTransform':
      return mappedEnumClass(value, TEXT_TRANSFORM_CLASSES);
    case 'textDecoration':
      return mappedEnumClass(value, TEXT_DECORATION_CLASSES);
    case 'fontStyle':
      return mappedEnumClass(value, FONT_STYLE_CLASSES);
    case 'whiteSpace':
      return mappedEnumClass(value, WHITE_SPACE_CLASSES);
    case 'editIconPosition':
      return mappedEnumClass(value, {
        left: '[--wr-edit-icon-order:-1] [--wr-edit-icon-margin-left:calc(0px_-_min(4px,var(--wr-edit-padding-left,7px)))] [--wr-edit-icon-margin-right:0px]',
        right:
          '[--wr-edit-icon-order:1] [--wr-edit-icon-margin-left:0px] [--wr-edit-icon-margin-right:calc(0px_-_min(4px,var(--wr-edit-padding-right,7px)))]',
      });
    case 'editIconSize':
      return cssVariableClass('--wr-edit-icon-size', cssLengthValue(value));
    case 'editIconGap':
      return cssVariableClass('--wr-edit-icon-gap', cssLengthValue(value));
    case 'editIconColor':
      return cssVariableClass('--wr-edit-icon-color', cssColorValue(value));
    case 'editLabelPosition':
      return mappedEnumClass(value, {
        top: '[--wr-edit-label-top:auto] [--wr-edit-label-bottom:calc(100%_+_var(--wr-edit-label-gap,2px))] [--wr-edit-label-left:0px] [--wr-edit-label-right:0px] [--wr-edit-label-width:100%] [--wr-edit-label-center-y:0%]',
        bottom:
          '[--wr-edit-label-top:calc(100%_+_var(--wr-edit-label-gap,2px))] [--wr-edit-label-bottom:auto] [--wr-edit-label-left:0px] [--wr-edit-label-right:0px] [--wr-edit-label-width:100%] [--wr-edit-label-center-y:0%]',
        left: '[--wr-edit-label-top:50%] [--wr-edit-label-bottom:auto] [--wr-edit-label-left:auto] [--wr-edit-label-right:calc(100%_+_var(--wr-edit-label-gap,2px))] [--wr-edit-label-width:max-content] [--wr-edit-label-center-y:-50%]',
        right:
          '[--wr-edit-label-top:50%] [--wr-edit-label-bottom:auto] [--wr-edit-label-left:calc(100%_+_var(--wr-edit-label-gap,2px))] [--wr-edit-label-right:auto] [--wr-edit-label-width:max-content] [--wr-edit-label-center-y:-50%]',
      });
    case 'editLabelAlign':
      return cssVariableClass('--wr-edit-label-align', stringValue(value));
    case 'editLabelFontWeight': {
      const weight = stringValue(value);
      return cssVariableClass(
        '--wr-edit-label-font-weight',
        weight === undefined ? undefined : DATA_GRID_FONT_WEIGHT_VALUES[weight],
      );
    }
    case 'editLabelColor':
    case 'editLabelBackgroundColor':
      return cssVariableClass(
        propertyName === 'editLabelColor' ? '--wr-edit-label-color' : '--wr-edit-label-background',
        cssColorValue(value),
      );
    case 'editLabelGap':
    case 'editLabelOffsetX':
    case 'editLabelOffsetY':
    case 'editLabelFontSize':
    case 'editLabelLineHeight':
    case 'editLabelLetterSpacing':
    case 'editLabelPaddingX':
    case 'editLabelPaddingY':
    case 'editLabelBorderRadius': {
      const names: Readonly<Record<string, string>> = {
        editLabelGap: 'gap',
        editLabelOffsetX: 'offset-x',
        editLabelOffsetY: 'offset-y',
        editLabelFontSize: 'font-size',
        editLabelLineHeight: 'line-height',
        editLabelLetterSpacing: 'letter-spacing',
        editLabelPaddingX: 'padding-x',
        editLabelPaddingY: 'padding-y',
        editLabelBorderRadius: 'border-radius',
      };
      return cssVariableClass(`--wr-edit-label-${names[propertyName]}`, cssLengthValue(value));
    }
    case 'buttonContentMode':
      return mappedEnumClass(value, {
        text: '[&_.wr-button-icon]:hidden',
        'text-icon': '[&_.wr-button-icon]:block',
        icon: '[&_.wr-button-icon]:block [&_.wr-button-text]:sr-only',
      });
    case 'buttonIconPosition':
      return mappedEnumClass(value, {
        left: 'flex-row',
        right: 'flex-row-reverse',
        top: 'flex-col',
        bottom: 'flex-col-reverse',
      });
    case 'buttonIconSize': {
      const width = lengthClass('w', value, true);
      const height = lengthClass('h', value, true);
      return width === undefined || height === undefined
        ? undefined
        : `[&_.wr-button-icon]:${width} [&_.wr-button-icon]:${height}`;
    }
    case 'dataGridHorizontalLineVisibility':
      return dataGridLineVisibilityClass('horizontal', value);
    case 'dataGridHorizontalLineColor':
      return cssVariableClass('--wr-data-grid-horizontal-line-color', cssColorValue(value));
    case 'dataGridHorizontalLineWidth':
      return cssVariableClass('--wr-data-grid-horizontal-line-width', cssLengthValue(value));
    case 'dataGridHorizontalLineStyle':
      return cssVariableClass('--wr-data-grid-horizontal-line-style', stringValue(value));
    case 'dataGridVerticalLineVisibility':
      return dataGridLineVisibilityClass('vertical', value);
    case 'dataGridVerticalLineColor':
      return cssVariableClass('--wr-data-grid-vertical-line-color', cssColorValue(value));
    case 'dataGridVerticalLineWidth':
      return cssVariableClass('--wr-data-grid-vertical-line-width', cssLengthValue(value));
    case 'dataGridVerticalLineStyle':
      return cssVariableClass('--wr-data-grid-vertical-line-style', stringValue(value));
    case 'dataGridHeaderBackgroundColor':
      return cssVariableClass('--wr-data-grid-header-background-color', cssColorValue(value));
    case 'dataGridHeaderTextColor':
      return cssVariableClass('--wr-data-grid-header-text-color', cssColorValue(value));
    case 'dataGridHeaderBorderColor':
      return cssVariableClass('--wr-data-grid-header-border-color', cssColorValue(value));
    case 'dataGridHeaderBorderWidth':
      return cssVariableClass('--wr-data-grid-header-border-width', cssLengthValue(value));
    case 'dataGridHeaderBorderStyle':
      return cssVariableClass('--wr-data-grid-header-border-style', stringValue(value));
    case 'dataGridHeaderHeight':
      return cssVariableClass('--wr-data-grid-header-height', cssLengthValue(value));
    case 'dataGridHeaderPaddingX':
      return cssVariableClass('--wr-data-grid-header-padding-x', cssLengthValue(value));
    case 'dataGridHeaderPaddingY':
      return cssVariableClass('--wr-data-grid-header-padding-y', cssLengthValue(value));
    case 'dataGridHeaderFontWeight': {
      const weight = stringValue(value);
      return cssVariableClass(
        '--wr-data-grid-header-font-weight',
        weight === undefined ? undefined : DATA_GRID_FONT_WEIGHT_VALUES[weight],
      );
    }
    case 'dataGridFooterBackgroundColor':
      return cssVariableClass('--wr-data-grid-footer-background-color', cssColorValue(value));
    case 'dataGridFooterTextColor':
      return cssVariableClass('--wr-data-grid-footer-text-color', cssColorValue(value));
    case 'dataGridFooterBorderColor':
      return cssVariableClass('--wr-data-grid-footer-border-color', cssColorValue(value));
    case 'dataGridFooterBorderWidth':
      return cssVariableClass('--wr-data-grid-footer-border-width', cssLengthValue(value));
    case 'dataGridFooterBorderStyle':
      return cssVariableClass('--wr-data-grid-footer-border-style', stringValue(value));
    case 'dataGridFooterHeight':
      return cssVariableClass('--wr-data-grid-footer-height', cssLengthValue(value));
    case 'dataGridFooterPaddingX':
      return cssVariableClass('--wr-data-grid-footer-padding-x', cssLengthValue(value));
    case 'dataGridFooterPaddingY':
      return cssVariableClass('--wr-data-grid-footer-padding-y', cssLengthValue(value));
    case 'dataGridFooterFontWeight': {
      const weight = stringValue(value);
      return cssVariableClass(
        '--wr-data-grid-footer-font-weight',
        weight === undefined ? undefined : DATA_GRID_FONT_WEIGHT_VALUES[weight],
      );
    }
    case 'dataGridButtonContentMode':
      return mappedEnumClass(value, {
        text: '[&_.wr-data-grid-button-icon-slot]:hidden',
        'text-icon':
          '[&_.wr-data-grid-button-icon-slot]:block [&_.wr-data-grid-button_.wr-data-grid-button-caption]:block',
        icon: '[&_.wr-data-grid-button-icon-slot]:block [&_.wr-data-grid-button_.wr-data-grid-button-caption]:sr-only',
      });
    case 'dataGridButtonIconPosition':
      return mappedEnumClass(value, {
        left: '[&_.wr-data-grid-button]:flex-row',
        right: '[&_.wr-data-grid-button]:flex-row-reverse',
        top: '[&_.wr-data-grid-button]:flex-col',
        bottom: '[&_.wr-data-grid-button]:flex-col-reverse',
      });
    case 'dataGridButtonIconSize': {
      const width = lengthClass('w', value, true);
      const height = lengthClass('h', value, true);
      return width === undefined || height === undefined
        ? undefined
        : `[&_.wr-data-grid-button_.wr-button-icon]:${width} [&_.wr-data-grid-button_.wr-button-icon]:${height}`;
    }
    case 'dataGridButtonIconColor': {
      const color = colorClass('text', value);
      return color === undefined ? undefined : `[&_.wr-data-grid-button_.wr-button-icon]:${color}`;
    }
    case 'dataGridButtonBackgroundColor':
      return cssVariableClass('--wr-data-grid-button-background-color', cssColorValue(value));
    case 'dataGridButtonTextColor':
      return cssVariableClass('--wr-data-grid-button-text-color', cssColorValue(value));
    case 'dataGridButtonBorderColor':
      return cssVariableClass('--wr-data-grid-button-border-color', cssColorValue(value));
    case 'dataGridButtonBorderWidth':
      return cssVariableClass('--wr-data-grid-button-border-width', cssLengthValue(value));
    case 'dataGridButtonBorderStyle':
      return cssVariableClass('--wr-data-grid-button-border-style', stringValue(value));
    case 'dataGridButtonBorderRadius':
      return cssVariableClass('--wr-data-grid-button-border-radius', cssLengthValue(value));
    case 'dataGridButtonPaddingX':
      return cssVariableClass('--wr-data-grid-button-padding-x', cssLengthValue(value));
    case 'dataGridButtonPaddingY':
      return cssVariableClass('--wr-data-grid-button-padding-y', cssLengthValue(value));
    case 'dataGridButtonFontWeight': {
      const weight = stringValue(value);
      return cssVariableClass(
        '--wr-data-grid-button-font-weight',
        weight === undefined ? undefined : DATA_GRID_FONT_WEIGHT_VALUES[weight],
      );
    }
    case 'lineColor':
      return cssVariableClass('--wr-line-color', cssColorValue(value));
    case 'lineThickness':
      return cssVariableClass('--wr-line-thickness', cssLengthValue(value));
    case 'lineStyle':
      return cssVariableClass('--wr-line-style', stringValue(value));
    case 'lineGap':
      return cssVariableClass('--wr-line-gap', cssLengthValue(value));
    case 'lineIconSize':
      return cssVariableClass('--wr-line-icon-size', cssLengthValue(value));
    case 'lineIconColor':
      return cssVariableClass('--wr-line-icon-color', cssColorValue(value));
    case 'lineContentGap':
      return cssVariableClass('--wr-line-content-gap', cssLengthValue(value));
    case 'chartGridColor':
      return cssVariableClass('--wr-chart-grid-color', cssColorValue(value));
    case 'chartAxisColor':
      return cssVariableClass('--wr-chart-axis-color', cssColorValue(value));
    case 'chartLineWidth':
      return cssVariableClass('--wr-chart-line-width', cssLengthValue(value));
    case 'chartPointOpacity':
      return typeof value === 'number' && Number.isFinite(value)
        ? cssVariableClass('--wr-chart-point-opacity', `${String(value)}%`)
        : undefined;
    case 'progressColor':
      return cssVariableClass('--wr-progress-color', cssColorValue(value));
    case 'toastSucessBackgroundColor':
      return cssVariableClass('--wr-toast-sucess-background', cssColorValue(value));
    case 'toastSucessTextColor':
      return cssVariableClass('--wr-toast-sucess-text', cssColorValue(value));
    case 'toastSucessBorderColor':
      return cssVariableClass('--wr-toast-sucess-border', cssColorValue(value));
    case 'toastAlertBackgroundColor':
      return cssVariableClass('--wr-toast-alert-background', cssColorValue(value));
    case 'toastAlertTextColor':
      return cssVariableClass('--wr-toast-alert-text', cssColorValue(value));
    case 'toastAlertBorderColor':
      return cssVariableClass('--wr-toast-alert-border', cssColorValue(value));
    case 'toastDangerBackgroundColor':
      return cssVariableClass('--wr-toast-danger-background', cssColorValue(value));
    case 'toastDangerTextColor':
      return cssVariableClass('--wr-toast-danger-text', cssColorValue(value));
    case 'toastDangerBorderColor':
      return cssVariableClass('--wr-toast-danger-border', cssColorValue(value));
    case 'toastNotifierBackgroundColor':
      return cssVariableClass('--wr-toast-notifier-background', cssColorValue(value));
    case 'toastNotifierTextColor':
      return cssVariableClass('--wr-toast-notifier-text', cssColorValue(value));
    case 'toastNotifierBorderColor':
      return cssVariableClass('--wr-toast-notifier-border', cssColorValue(value));
    case 'messageDialogAccentColor':
      return cssVariableClass('--wr-message-dialog-accent', cssColorValue(value));
    case 'messageDialogAccentTextColor':
      return cssVariableClass('--wr-message-dialog-accent-text', cssColorValue(value));
    case 'messageDialogBackdropColor':
      return cssVariableClass('--wr-message-dialog-backdrop', cssColorValue(value));
    case 'panelProgressColor':
      return cssVariableClass('--wr-panel-progress-color', cssColorValue(value));
    case 'panelProgressTrackColor':
      return cssVariableClass('--wr-panel-progress-track-color', cssColorValue(value));
    case 'panelProgressThickness':
      return cssVariableClass('--wr-panel-progress-thickness', String(value));
    case 'tabsActiveColor':
      return cssVariableClass('--wr-tabs-active-color', cssColorValue(value));
    case 'tabsInactiveColor':
      return cssVariableClass('--wr-tabs-inactive-color', cssColorValue(value));
    case 'tabsLineColor':
      return cssVariableClass('--wr-tabs-line-color', cssColorValue(value));
    case 'tabsIndicatorThickness':
      return typeof value === 'number' && Number.isFinite(value)
        ? cssVariableClass('--wr-tabs-indicator-thickness', `${String(value)}px`)
        : undefined;
    case 'progressTrackColor':
      return cssVariableClass('--wr-progress-track-color', cssColorValue(value));
    case 'progressThickness':
      return cssVariableClass('--wr-progress-thickness', String(value));
    case 'toggleCheckedColor':
      return cssVariableClass('--wr-toggle-checked-color', cssColorValue(value));
    case 'toggleThumbColor':
      return cssVariableClass('--wr-toggle-thumb-color', cssColorValue(value));
    case 'dataGridCheckboxAccentColor':
      return cssVariableClass('--wr-data-grid-checkbox-accent-color', cssColorValue(value));
    case 'dataGridCheckboxSize':
      return cssVariableClass('--wr-data-grid-checkbox-size', cssLengthValue(value));
    case 'dataGridCheckboxTextColor':
      return cssVariableClass('--wr-data-grid-checkbox-text-color', cssColorValue(value));
    case 'dataGridCheckboxFontWeight': {
      const weight = stringValue(value);
      return cssVariableClass(
        '--wr-data-grid-checkbox-font-weight',
        weight === undefined ? undefined : DATA_GRID_FONT_WEIGHT_VALUES[weight],
      );
    }
    case 'dataGridCheckboxGap':
      return cssVariableClass('--wr-data-grid-checkbox-gap', cssLengthValue(value));
    case 'textColor':
      return colorClass('text', value);
    case 'buttonIconColor': {
      const color = colorClass('text', value);
      return color === undefined ? undefined : `[&_.wr-button-icon]:${color}`;
    }
    case 'textGradient':
      return textGradientClass(value);
    case 'backgroundColor':
      return colorClass('bg', value);
    case 'backgroundGradient':
      return backgroundGradientClass(value);
    case 'borderWidth':
      return lengthClass('border', value);
    case 'borderStyle':
      return prefixedEnumClass('border', value);
    case 'borderColor':
      return colorClass('border', value);
    case 'borderGradient':
      return borderGradientClass(value);
    case 'borderRadius': {
      if (
        typeof value === 'object' &&
        value !== null &&
        'kind' in value &&
        value.kind === 'corners'
      ) {
        const corners = STYLE_RADIUS_CORNERS.map((corner) => cornerRadiusCss(value[corner]));
        if (corners.some((radius) => radius === undefined)) return undefined;
        const square = corners.every((radius) => radius === '0px');
        return `rounded-[${corners.join('_')}] [--wr-square-radius:${square ? '0px' : 'initial'}]`;
      }
      const radius = lengthClass('rounded', value);
      if (radius === undefined) return undefined;
      const square = isStyleLengthValue(value) && value.value === 0;
      return `${radius} [--wr-square-radius:${square ? '0px' : 'initial'}]`;
    }
    case 'outlineWidth':
      return lengthClass('outline', value);
    case 'outlineStyle':
      return prefixedEnumClass('outline', value);
    case 'outlineColor':
      return colorClass('outline', value);
    case 'outlineOffset':
      return lengthClass('outline-offset', value);
    case 'ringWidth':
      return lengthClass('ring', value);
    case 'ringColor':
      return colorClass('ring', value);
    case 'ringOffsetWidth':
      return lengthClass('ring-offset', value);
    case 'ringOffsetColor':
      return colorClass('ring-offset', value);
    case 'boxShadow':
      return prefixedEnumClass('shadow', value);
    case 'opacity':
      return percentageFractionClass('opacity', value);
    case 'blur':
      return lengthClass('blur', value);
    case 'brightness':
      return percentageFractionClass('brightness', value);
    case 'contrast':
      return percentageFractionClass('contrast', value);
    case 'grayscale':
      return percentageFractionClass('grayscale', value);
    case 'saturate':
      return percentageFractionClass('saturate', value);
    case 'translateX':
      return lengthClass('translate-x', value);
    case 'translateY':
      return lengthClass('translate-y', value);
    case 'scale':
      return percentageFractionClass('scale', value);
    case 'rotate':
      return degreeClass('rotate', value);
    case 'skewX':
      return degreeClass('skew-x', value);
    case 'skewY':
      return degreeClass('skew-y', value);
    case 'transformOrigin':
      return prefixedEnumClass('origin', value);
    case 'transitionProperty':
      return prefixedEnumClass('transition', value);
    case 'transitionDuration':
      return millisecondsClass('duration', value);
    case 'transitionDelay':
      return millisecondsClass('delay', value);
    case 'transitionTimingFunction':
      return mappedEnumClass(value, TIMING_CLASSES);
    case 'animationName':
      return prefixedEnumClass('animate', value);
    case 'animationDuration': {
      const number = finiteNumber(value);
      return number === undefined ? undefined : `[animation-duration:${formatNumber(number)}ms]!`;
    }
    case 'animationIterationCount': {
      const name = stringValue(value);
      const count = name === undefined ? undefined : ANIMATION_ITERATIONS[name];
      return count === undefined ? undefined : `[animation-iteration-count:${count}]!`;
    }
    case 'animationTimingFunction': {
      const name = stringValue(value);
      const timing = name === undefined ? undefined : ANIMATION_TIMING_VALUES[name];
      return timing === undefined ? undefined : `[animation-timing-function:${timing}]!`;
    }
    case 'cursor':
      return prefixedEnumClass('cursor', value);
    case 'userSelect':
      return prefixedEnumClass('select', value);
    case 'pointerEvents':
      return prefixedEnumClass('pointer-events', value);
    case 'objectFit':
    case 'objectPosition':
      return prefixedEnumClass('object', value);
    default:
      return undefined;
  }
}

const ROOT_PAINT_PROPERTY_NAMES = new Set([
  'backgroundColor',
  'backgroundGradient',
  'borderColor',
  'borderGradient',
]);

function isRootPaintProperty(propertyName: string): boolean {
  return ROOT_PAINT_PROPERTY_NAMES.has(propertyName);
}

function appendCandidateExpression(
  target: string[],
  seen: Set<string>,
  candidateExpression: string | undefined,
): void {
  if (candidateExpression === undefined) return;
  for (const candidate of tokenizeTailwindClasses(candidateExpression)) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    target.push(candidate);
  }
}

function resolveRootPaintClassNames(
  properties: TailwindStyleProperties,
  forceBackgroundReset: boolean,
  panelBackground = false,
): readonly string[] {
  const resolved: string[] = [];
  const seen = new Set<string>();

  const borderGradient = borderGradientClassForProperties(properties, panelBackground);
  if (borderGradient !== undefined) {
    appendCandidateExpression(resolved, seen, borderGradient);
    return resolved;
  }

  if (forceBackgroundReset) {
    appendCandidateExpression(resolved, seen, backgroundResetClass(properties));
  } else {
    appendCandidateExpression(resolved, seen, colorClass('bg', properties.backgroundColor));
    appendCandidateExpression(
      resolved,
      seen,
      panelBackground ? undefined : backgroundGradientClass(properties.backgroundGradient),
    );
  }
  appendCandidateExpression(resolved, seen, colorClass('border', properties.borderColor));
  if (panelBackground) {
    appendCandidateExpression(
      resolved,
      seen,
      `[background-image:var(--wr-panel-background-image,${linearGradientValue(properties.backgroundGradient) ?? 'none'})]`,
    );
  }
  return resolved;
}

function resolveComponentStyleStateClassNamesInternal(
  properties: TailwindStyleProperties | null | undefined,
  rootPaintProperties: TailwindStyleProperties | null | undefined = properties,
  forceBackgroundReset = false,
  panelBackground = false,
  editFontSize = false,
): readonly string[] {
  if (properties === undefined || properties === null || typeof properties !== 'object') return [];
  const rootPaint =
    rootPaintProperties === undefined || rootPaintProperties === null
      ? properties
      : rootPaintProperties;
  const resolved: string[] = [];
  const seen = new Set<string>();
  let appendedRootPaint = false;
  for (const [propertyName, value] of Object.entries(properties)) {
    if (value === undefined) continue;
    if (isRootPaintProperty(propertyName)) {
      if (appendedRootPaint) continue;
      appendedRootPaint = true;
      for (const candidate of resolveRootPaintClassNames(
        rootPaint,
        forceBackgroundReset,
        panelBackground,
      )) {
        if (seen.has(candidate)) continue;
        seen.add(candidate);
        resolved.push(candidate);
      }
      continue;
    }
    // Composite forms can establish a responsive minimum without replacing
    // the field's authored size or its theme and interaction-state overrides.
    const candidateExpression =
      editFontSize && propertyName === 'fontSize' && isStyleLengthValue(value)
        ? `text-[length:max(var(--wr-edit-min-font-size,0px),${formatNumber(value.value)}${value.unit})]`
        : resolveStylePropertyCandidate(propertyName, value);
    appendCandidateExpression(resolved, seen, candidateExpression);
    if (
      editFontSize &&
      (propertyName === 'paddingLeft' ||
        propertyName === 'paddingRight' ||
        propertyName === 'paddingTop' ||
        propertyName === 'paddingBottom')
    ) {
      const paddingVariables = {
        paddingLeft: '--wr-edit-padding-left',
        paddingRight: '--wr-edit-padding-right',
        paddingTop: '--wr-edit-padding-top',
        paddingBottom: '--wr-edit-padding-bottom',
      } as const;
      appendCandidateExpression(
        resolved,
        seen,
        cssVariableClass(paddingVariables[propertyName], cssLengthValue(value)),
      );
    }
    if (panelBackground && propertyName === 'overflow') {
      appendCandidateExpression(
        resolved,
        seen,
        cssVariableClass('--wr-panel-overflow', stringValue(value)),
      );
    }
  }
  return resolved;
}

/** Returns raw candidates for a single state, preserving metadata order from the model object. */
export function resolveComponentStyleStateClassNames(
  properties: TailwindStyleProperties | null | undefined,
): readonly string[] {
  return resolveComponentStyleStateClassNamesInternal(properties);
}

function stateProperties(
  style: TailwindStyleSource | null | undefined,
  stateName: ComponentStyleStateName,
): TailwindStyleProperties | undefined {
  if (style === undefined || style === null || typeof style.states !== 'object') return undefined;
  const properties: unknown = style.states[stateName];
  return typeof properties === 'object' && properties !== null
    ? (properties as TailwindStyleProperties)
    : undefined;
}

function mergeStateProperties(
  base: TailwindStyleProperties,
  selected: TailwindStyleProperties,
): TailwindStyleProperties {
  const merged: Record<string, StylePropertyValue | undefined> = { ...base, ...selected };

  // A state-specific solid paint replaces the inherited gradient (and vice
  // versa), even though the two values live under different property keys.
  // This avoids leaving a base background image or border gradient behind.
  if (selected.backgroundColor !== undefined) delete merged.backgroundGradient;
  if (selected.backgroundGradient !== undefined) delete merged.backgroundColor;
  if (selected.borderColor !== undefined) delete merged.borderGradient;
  if (selected.borderGradient !== undefined) delete merged.borderColor;
  if (selected.textColor !== undefined) delete merged.textGradient;
  if (selected.textGradient !== undefined) delete merged.textColor;

  return merged;
}

function hasRootPaintProperties(properties: TailwindStyleProperties): boolean {
  return Object.entries(properties).some(
    ([propertyName, value]) => value !== undefined && isRootPaintProperty(propertyName),
  );
}

function hasBorderGradient(properties: TailwindStyleProperties): boolean {
  return linearGradientValue(properties.borderGradient) !== undefined;
}

function hasBackgroundGradient(properties: TailwindStyleProperties): boolean {
  return linearGradientValue(properties.backgroundGradient) !== undefined;
}

function requiresBackgroundReset(
  base: TailwindStyleProperties,
  selected: TailwindStyleProperties,
  effective: TailwindStyleProperties,
): boolean {
  if (!hasRootPaintProperties(selected)) return false;
  if (hasBorderGradient(base) && !hasBorderGradient(effective)) return true;
  return hasBackgroundGradient(base) && selected.backgroundColor !== undefined;
}

/** Resolves the exact real-state class candidates applied to a styled component. */
export function resolveComponentStyleClassNames(
  style: TailwindStyleSource | null | undefined,
): readonly string[] {
  if (style?.themeOverrides !== undefined && Object.keys(style.themeOverrides).length > 0) {
    return (['light', 'dark'] as const).flatMap((mode) =>
      resolveComponentStyleClassNames(resolveThemedStyle(style, mode)).map(
        (candidate) => `wr-theme-${mode}:${candidate}`,
      ),
    );
  }
  const resolved: string[] = [];
  const seen = new Set<string>();
  const base = stateProperties(style, 'base') ?? {};
  const appendState = (stateName: ComponentStyleStateName, variants: readonly string[]): void => {
    const selected = stateName === 'base' ? base : (stateProperties(style, stateName) ?? {});
    const effective = stateName === 'base' ? base : mergeStateProperties(base, selected);
    const candidates = resolveComponentStyleStateClassNamesInternal(
      selected,
      effective,
      stateName !== 'base' && requiresBackgroundReset(base, selected, effective),
      style?.componentType === 'WebPanel',
      style?.componentType === 'WebEdit',
    );
    for (const candidate of candidates) {
      for (const variant of variants) {
        const className = variant.length === 0 ? candidate : `${variant}:${candidate}`;
        if (seen.has(className)) continue;
        seen.add(className);
        resolved.push(className);
      }
    }
  };

  appendState('base', ['']);
  if (style?.componentType === 'WebPanel' && !hasRootPaintProperties(base)) {
    appendCandidateExpression(
      resolved,
      seen,
      '[background-image:var(--wr-panel-background-image,none)]',
    );
  }
  appendState('hover', ['hover']);
  // focus-within supports compound controls such as WebCheckBox.
  appendState('focus', ['focus', 'focus-within']);
  appendState('active', ['active']);
  // Every visual root exposes aria-disabled; native controls also expose :disabled.
  appendState('disabled', ['disabled', 'aria-disabled']);
  return resolved;
}

export function resolveComponentStyleClassName(
  style: TailwindStyleSource | null | undefined,
): string {
  return resolveComponentStyleClassNames(style).join(' ');
}

/**
 * Resolves the forced Designer preview. The selected state overrides base by
 * property before candidates are generated, so CSS source order cannot make a
 * base value win accidentally.
 */
export function resolveComponentStylePreviewClassName(
  style: TailwindStyleSource | null | undefined,
  stateName: ComponentStyleStateName,
): string {
  if (style?.themeOverrides !== undefined && Object.keys(style.themeOverrides).length > 0) {
    return (['light', 'dark'] as const)
      .flatMap((mode) =>
        tokenizeTailwindClasses(
          resolveComponentStylePreviewClassName(resolveThemedStyle(style, mode), stateName),
        ).map((candidate) => `wr-theme-${mode}:${candidate}`),
      )
      .join(' ');
  }
  const base = stateProperties(style, 'base') ?? {};
  const selected = stateName === 'base' ? {} : (stateProperties(style, stateName) ?? {});
  const effective = mergeStateProperties(base, selected);
  const candidates = [
    ...resolveComponentStyleStateClassNamesInternal(
      effective,
      effective,
      false,
      style?.componentType === 'WebPanel',
      style?.componentType === 'WebEdit',
    ),
  ];
  if (style?.componentType === 'WebPanel' && !hasRootPaintProperties(effective))
    candidates.push('[background-image:var(--wr-panel-background-image,none)]');
  return candidates.join(' ');
}

/** Merge before producing CSS so a theme never competes with duplicate base utilities. */
export function resolveThemedStyle(
  style: TailwindStyleSource,
  mode: ResolvedThemeMode,
): TailwindStyleSource {
  const overrides = style.themeOverrides?.[mode];
  return {
    componentType: style.componentType,
    states: {
      base: mergeStateProperties(style.states.base, overrides?.base ?? {}),
      hover: mergeStateProperties(style.states.hover, overrides?.hover ?? {}),
      focus: mergeStateProperties(style.states.focus, overrides?.focus ?? {}),
      active: mergeStateProperties(style.states.active, overrides?.active ?? {}),
      disabled: mergeStateProperties(style.states.disabled, overrides?.disabled ?? {}),
    },
  };
}

export type VisualSizingMode = 'bounds' | 'fill';

export type WebLabelTextWrap = 'none' | 'word' | 'break-word' | 'character';

export function normalizeLabelTextWrap(value: unknown): WebLabelTextWrap {
  return value === 'word' || value === 'break-word' || value === 'character' ? value : 'none';
}

export function projectLabelTextWrap(value: WebLabelTextWrap): {
  whiteSpace: 'nowrap' | 'pre-wrap';
  overflowWrap: 'normal' | 'anywhere';
  wordBreak: 'normal' | 'break-all';
} {
  return {
    whiteSpace: value === 'none' ? 'nowrap' : 'pre-wrap',
    overflowWrap: value === 'break-word' ? 'anywhere' : 'normal',
    wordBreak: value === 'character' ? 'break-all' : 'normal',
  };
}

export interface ComponentVisualStyle {
  readonly whiteSpace?: 'nowrap' | 'pre-wrap';
  readonly overflowWrap?: 'normal' | 'anywhere';
  readonly wordBreak?: 'normal' | 'break-all';
  readonly width: string;
  readonly height: string;
  readonly margin?: string;
  readonly marginTop?: string;
  readonly marginRight?: string;
  readonly marginBottom?: string;
  readonly marginLeft?: string;
  readonly backgroundColor?: string;
  readonly color?: string;
  readonly borderColor?: string;
  readonly borderStyle?: 'solid';
  readonly borderWidth?: string;
}

export interface ComponentVisualProjection {
  readonly classNames: readonly string[];
  readonly style: ComponentVisualStyle;
  readonly visible: boolean;
  readonly collapseWhenHidden: boolean;
  readonly enabled: boolean;
  readonly title?: string;
  readonly tabIndex?: number;
}

export function readStringProperty(
  source: VisualPropertySource,
  name: string,
  fallback = '',
): string {
  const value = source.props[name];
  return typeof value === 'string' ? value : fallback;
}

export function readBooleanProperty(
  source: VisualPropertySource,
  name: string,
  fallback = false,
): boolean {
  const value = source.props[name];
  return typeof value === 'boolean' ? value : fallback;
}

export function readIntegerProperty(source: VisualPropertySource, name: string): number | undefined;
export function readIntegerProperty(
  source: VisualPropertySource,
  name: string,
  fallback: number,
): number;
export function readIntegerProperty(
  source: VisualPropertySource,
  name: string,
  fallback?: number,
): number | undefined {
  const value = source.props[name];
  return typeof value === 'number' && Number.isInteger(value) ? value : fallback;
}

export function readStringListProperty(
  source: VisualPropertySource,
  name: string,
): readonly string[] {
  const value = source.props[name];
  return Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : [];
}

export function projectComponentVisual(
  source: VisualComponentSource,
  sizing: VisualSizingMode = 'bounds',
): ComponentVisualProjection {
  const backgroundColor = readStringProperty(source, 'backgroundColor');
  const color = readStringProperty(source, 'color');
  const borderColor = readStringProperty(source, 'borderColor');
  const title = readStringProperty(source, 'title');
  const tabIndex = readIntegerProperty(source, 'tabIndex');
  const margin = source.props.margin;
  const margins: Partial<ComponentVisualStyle> = {};
  for (const name of ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const) {
    const value = source.props[name];
    if (typeof value === 'number' && Number.isFinite(value)) {
      Object.assign(margins, { [name]: `${String(value)}px` });
    }
  }
  const style: ComponentVisualStyle = {
    width: sizing === 'fill' ? '100%' : `${String(source.bounds.width)}px`,
    height: sizing === 'fill' ? '100%' : `${String(source.bounds.height)}px`,
    ...(typeof margin === 'number' && Number.isFinite(margin)
      ? { margin: `${String(margin)}px` }
      : {}),
    ...margins,
    ...(source.type === 'WebLabel' && source.props.textWrap !== undefined
      ? projectLabelTextWrap(normalizeLabelTextWrap(source.props.textWrap))
      : {}),
    ...(backgroundColor.length > 0 ? { backgroundColor } : {}),
    ...(color.length > 0 ? { color } : {}),
    ...(borderColor.length > 0
      ? { borderColor, borderStyle: 'solid' as const, borderWidth: '1px' }
      : {}),
  };

  return {
    classNames: [
      'wr-component',
      `wr-${source.type.toLowerCase()}`,
      ...(source.type === 'WebButton'
        ? ['wr-button-content-text-icon', 'wr-button-icon-left']
        : []),
    ],
    style,
    visible: readBooleanProperty(source, 'visible', true),
    collapseWhenHidden: readBooleanProperty(source, 'collapseWhenHidden', true),
    enabled: readBooleanProperty(source, 'enabled', true),
    ...(title.length > 0 ? { title } : {}),
    ...(tabIndex === undefined ? {} : { tabIndex }),
  };
}
/** Project defaults shared by Designer surfaces and generated browser pages. */
export const WEBRAD_PROJECT_CSS = /* @__PURE__ */ `
.wr-project-surface, .wr-webpage, .wr-panel-floating-layer {
  color-scheme: light dark;
  font: 400 14px/20px Roboto, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  letter-spacing: normal;
  word-spacing: normal;
  text-align: start;
  text-transform: none;
  text-rendering: auto;
  -webkit-font-smoothing: auto;
  color: #111827;
  --wr-input-bg: #ffffff;
  --wr-muted-text: #657184;
  --wr-accent: #1479d3;
  --wr-control-border: #9da9b8;
  --wr-control-surface: #f5f7fa;
  --wr-button-bg: #edf1f6;
  --wr-button-hover: #dfe6ef;
}
:where(.wr-project-surface, .wr-webpage, .wr-panel-floating-layer) :is(button, input, select, textarea) {
  font: inherit;
}
:where(.wr-project-surface, .wr-webpage, .wr-panel-floating-layer) :is(button, input, select, textarea):focus-visible {
  outline: 2px solid var(--wr-accent);
  outline-offset: -1px;
}
/* Native dropdowns use a solid option background, even when the field uses a gradient. */
:where(.wr-project-surface, .wr-webpage, .wr-panel-floating-layer)
  :where(select:not([multiple]):is(:not([size]), [size="0"], [size="1"])) :is(option, optgroup) {
  background-color: var(--wr-theme-surface, Canvas);
  color: var(--wr-theme-text, CanvasText);
}
:where(.wr-project-surface, .wr-webpage, .wr-panel-floating-layer)
  :where(select:not([multiple]):is(:not([size]), [size="0"], [size="1"])) :is(option, optgroup):disabled {
  color: var(--wr-theme-disabled-text, GrayText);
}
`.trim();
/** Shared component styling. Hosts may override the custom properties to theme it. */
export const WEBRAD_COMPONENT_CSS = /* @__PURE__ */ `
${WEB_TOAST_CSS}
${WEB_MESSAGE_DIALOG_CSS}
${WEB_MENU_CSS}
${WEB_LOGIN_CSS}
.wr-component { --webrad-border-gradient-surface: transparent; box-sizing: border-box; font: inherit; }
.wr-component[hidden] { display: none !important; }
[data-webrad-clickable]:not(:disabled):not([aria-disabled="true"]),
[data-webrad-clickable]:not(:disabled):not([aria-disabled="true"]) :where(*):not(:disabled):not([aria-disabled="true"]):not(:is(:disabled, [aria-disabled="true"]) *) { cursor: pointer !important; }
.wr-webpage { --webrad-border-gradient-surface: var(--wr-page-surface, #ffffff); overflow: hidden; }
/* A fit-content page can be shorter or narrower than its viewport. Extend its
   paint behind the viewport without changing the page's layout dimensions. */
.wr-webpage[data-webrad-page-id] { isolation: isolate; }
.wr-webpage[data-webrad-page-id]::before { content: ''; position: fixed; inset: 0; z-index: -1; pointer-events: none; background: inherit; }
.wr-webreusableelement { border: 0; background: transparent; overflow: visible; }
.wr-floating-layer { position: static; width: 0; height: 0; overflow: visible; }
.wr-crud-toolbar-buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  padding: 4px;
}
.wr-crud-toolbar-buttons[data-wrap="false"] { flex-wrap: nowrap; overflow-x: auto; }
.wr-crud-toolbar-buttons[data-orientation="vertical"] {
  box-sizing: border-box;
  flex-direction: column;
  flex-wrap: nowrap;
  max-height: 100%;
  overflow: auto;
}
.wr-crud-toolbar-button {
  display: inline-grid;
  flex: 0 0 auto;
  place-items: center;
  width: var(--wr-crud-toolbar-button-size, 32px);
  height: var(--wr-crud-toolbar-button-size, 32px);
  padding: 4px;
  color: inherit;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
}
.wr-crud-toolbar-button:hover:not(:disabled) { border-color: currentColor; }
.wr-crud-toolbar-button:disabled { opacity: .45; cursor: default; }
.wr-crud-toolbar-button svg { display: block; width: 100%; height: 100%; max-width: 22px; max-height: 22px; }
.wr-crud-toolbar-status:not(:empty) { display: block; padding: 4px 8px; overflow-wrap: anywhere; }
.wr-panel-floating-layer { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
.wr-panel-floating-layer > .wr-component { pointer-events: auto; }
.wr-reusable-definition-root { position: relative; width: 100%; height: 100%; min-width: 0; min-height: 0; }
.wr-reusable-definition-root > .wr-component { position: relative !important; width: 100% !important; height: 100% !important; min-width: 0; min-height: 0; }
.wr-weblabel { display: flex; align-items: center; color: inherit; overflow: hidden; white-space: nowrap; }
.wr-weblabel > [data-webrad-text-content] { min-width: 0; width: 100%; max-width: 100%; }
.wr-weblabel:is([data-webrad-label-fit-height='true'], [data-webrad-auto-size='true']) > [data-webrad-text-content] { padding-block: max(0px, calc((1.25em - 1lh) / 2)); }
.wr-webhtml { display: block; min-width: 0; min-height: 0; border: 0; background: transparent; }
.wr-webhtml[inert], .wr-webhtml[aria-disabled='true'] { pointer-events: none; }
.wr-webpanel { --webrad-border-gradient-surface: var(--wr-control-surface, #262b35); border: 1px solid var(--wr-control-border, #677184); background: var(--wr-control-surface, #262b35); padding: 6px; overflow: hidden; }
.wr-webpanel:has(> .wr-panel-progress) { position: relative; overflow: var(--wr-panel-overflow, clip); overflow-clip-margin: border-box calc(var(--wr-panel-progress-thickness, 3) * 0.5px); }
.wr-panel-progress { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2147483647; overflow: visible; pointer-events: none; }
.wr-panel-progress-track, .wr-panel-progress-fill { fill: none; }
.wr-panel-progress-track { stroke: var(--wr-panel-progress-track-color, var(--wr-palette-aurora-border, #dbeafe)); }
.wr-panel-progress-fill { stroke: var(--wr-panel-progress-color, var(--wr-palette-aurora-blue, #2563eb)); stroke-linecap: round; }
.wr-webpopup { --webrad-border-gradient-surface: var(--wr-control-surface, #262b35); border: 1px solid var(--wr-control-border, #677184); border-radius: 8px; background: var(--wr-control-surface, #262b35); color: inherit; overflow: hidden; padding: 0; }
.wr-webpopup::backdrop { background: color-mix(in srgb, var(--wr-theme-overlay, #0f172a) 48%, transparent); }
.wr-popup-children { box-sizing: border-box; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: auto; }
.wr-webedit, .wr-webdate, .wr-webtextarea, .wr-webcombobox, .wr-weblistbox { --webrad-border-gradient-surface: var(--wr-input-bg, #11151c); border: 1px solid var(--wr-control-border, #677184); border-radius: 3px; background: var(--wr-input-bg, #11151c); color: inherit; padding: 5px 7px; outline: none; }
.wr-webedit:focus, .wr-webedit:focus-within, .wr-webdate:focus-within, .wr-webtextarea:focus, .wr-webcombobox:focus, .wr-weblistbox:focus { border-color: var(--wr-accent, #4da3ff); box-shadow: 0 0 0 1px var(--wr-accent, #4da3ff); }
.wr-webedit:not(input) { position: relative; min-width: 0; min-height: 0; }
.wr-webedit:not(input):has(> :is(.wr-edit-icon, .wr-edit-icon-action)) { display: flex; align-items: center; gap: var(--wr-edit-icon-gap, 4px); }
.wr-webedit .wr-edit-input { display: block; box-sizing: border-box; width: 100%; height: 100%; min-width: 0; padding: 0; margin: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; text-align: inherit; }
.wr-webedit:has(> :is(.wr-edit-icon, .wr-edit-icon-action)) .wr-edit-input { flex: 1 1 0%; }
.wr-webedit .wr-edit-icon { display: block; order: var(--wr-edit-icon-order, -1); flex: 0 0 auto; width: var(--wr-edit-icon-size, 24px); height: var(--wr-edit-icon-size, 24px); max-width: 100%; max-height: calc(100% + min(2px, var(--wr-edit-padding-top, 5px), var(--wr-edit-padding-bottom, 5px))); color: var(--wr-edit-icon-color, light-dark(#64748b, currentColor)); pointer-events: none; }
.wr-webedit .wr-edit-icon-action { display: inline-flex; align-items: center; justify-content: center; order: var(--wr-edit-icon-order, -1); flex: 0 0 auto; width: var(--wr-edit-icon-size, 24px); height: var(--wr-edit-icon-size, 24px); max-width: 100%; max-height: calc(100% + min(2px, var(--wr-edit-padding-top, 5px), var(--wr-edit-padding-bottom, 5px))); padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--wr-edit-icon-color, light-dark(#64748b, currentColor)); cursor: pointer; }
.wr-webedit > :is(.wr-edit-icon, .wr-edit-icon-action) { margin-left: var(--wr-edit-icon-margin-left, calc(0px - min(4px, var(--wr-edit-padding-left, 7px)))); margin-right: var(--wr-edit-icon-margin-right, 0px); }
.wr-webedit .wr-edit-icon-action > .wr-edit-icon { width: 100%; height: 100%; color: inherit; }
.wr-webedit .wr-edit-icon-action:hover:not(:disabled) > .wr-edit-icon { color: color-mix(in srgb, currentColor 50%, var(--wr-theme-primary, #2563eb)); }
.wr-webedit .wr-edit-icon-action:focus-visible { outline: 2px solid var(--wr-theme-focus, #2563eb); outline-offset: 2px; }
.wr-webedit .wr-edit-icon-action:disabled { cursor: default; }
.wr-webedit .wr-edit-input::placeholder { color: currentColor; opacity: .55; }
.wr-webedit .wr-edit-label { position: absolute; top: var(--wr-edit-label-top, auto); bottom: var(--wr-edit-label-bottom, calc(100% + var(--wr-edit-label-gap, 2px))); left: var(--wr-edit-label-left, 0px); right: var(--wr-edit-label-right, 0px); transform: translate(var(--wr-edit-label-offset-x, 0px), calc(var(--wr-edit-label-center-y, 0%) + var(--wr-edit-label-offset-y, 0px))); width: var(--wr-edit-label-width, 100%); height: fit-content; max-width: 100%; box-sizing: border-box; color: var(--wr-edit-label-color, light-dark(#2e2e2e, #d4d4d4)); background: var(--wr-edit-label-background, transparent); font-size: var(--wr-edit-label-font-size, 14px); font-weight: var(--wr-edit-label-font-weight, 400); line-height: var(--wr-edit-label-line-height, normal); letter-spacing: var(--wr-edit-label-letter-spacing, normal); padding: var(--wr-edit-label-padding-y, 0px) var(--wr-edit-label-padding-x, 0px); border-radius: var(--wr-edit-label-border-radius, 0px); text-align: var(--wr-edit-label-align, start); overflow-wrap: anywhere; }
.wr-webedit .wr-edit-label[hidden] { display: none; }
.wr-webdate { display: flex; align-items: center; gap: 6px; position: relative; min-width: 0; }
.wr-webdate .wr-date-input { appearance: none; width: 100%; min-width: 0; height: 100%; flex: 1; padding: 0; margin: 0; border: 0; outline: none; background: transparent; color: inherit; font: inherit; text-align: inherit; }
.wr-webdate .wr-date-input::placeholder { color: currentColor; opacity: .55; }
.wr-webdate .wr-date-button { display: inline-flex; position: relative; align-items: center; justify-content: center; flex: 0 0 24px; width: 24px; height: 100%; padding: 0; border: 0; border-radius: 3px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
.wr-webdate .wr-date-button[hidden] { display: none; }
.wr-webdate .wr-date-button svg { width: 18px; height: 18px; }
.wr-webdate .wr-date-button:focus-visible { outline: 2px solid var(--wr-accent, #4da3ff); outline-offset: 1px; }
.wr-webdate .wr-date-button[aria-disabled="true"] { cursor: default; opacity: .5; }
.wr-date-calendar { position: fixed; inset: auto; z-index: 2147483000; box-sizing: border-box; width: 260px; max-width: calc(100vw - 16px); margin: 0; padding: 10px; overflow: auto; border: 1px solid var(--wr-theme-border, #cbd5e1); border-radius: 8px; box-shadow: 0 8px 24px #0003; background: var(--wr-theme-surface, #ffffff); color: var(--wr-theme-text, #0f172a); font-family: inherit; font-size: 14px; line-height: 1.4; text-align: start; direction: ltr; }
.wr-date-calendar[hidden] { display: none !important; }
.wr-date-calendar::backdrop { background: transparent; }
.wr-date-calendar button, .wr-date-calendar input, .wr-date-calendar select { box-sizing: border-box; min-width: 0; font: inherit; color: inherit; }
.wr-date-calendar button { display: inline-flex; align-items: center; justify-content: center; min-height: 30px; padding: 3px 5px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; }
.wr-date-calendar button:not(:disabled):hover { background: var(--wr-theme-surface-muted, #f1f5f9); }
.wr-date-calendar button:focus-visible, .wr-date-calendar input:focus-visible, .wr-date-calendar select:focus-visible { outline: 2px solid var(--wr-theme-focus, #2563eb); outline-offset: -1px; }
.wr-date-calendar button:disabled { opacity: .35; cursor: default; }
.wr-date-calendar input, .wr-date-calendar select { width: 100%; border: 1px solid var(--wr-theme-border, #cbd5e1); border-radius: 4px; background: var(--wr-theme-input, #ffffff); padding: 3px; }
.wr-date-calendar-header { display: grid; grid-template-columns: 26px minmax(0, 1fr) 64px 26px; align-items: center; gap: 3px; margin-bottom: 8px; }
.wr-date-calendar-header button svg { width: 16px; height: 16px; }
.wr-date-calendar-header select { padding-inline: 1px; }
.wr-date-calendar-week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; text-align: center; }
.wr-date-calendar-week > span { display: flex; justify-content: center; align-items: center; min-height: 30px; }
.wr-date-calendar-week [role="columnheader"] { font-size: 12px; opacity: .7; }
.wr-date-calendar-week button { width: 100%; height: 30px; padding: 2px; font-variant-numeric: tabular-nums; }
.wr-date-calendar-week button[data-outside-month="true"] { opacity: .55; }
.wr-date-calendar-week button[aria-current="date"] { box-shadow: inset 0 0 0 1px var(--wr-theme-primary, #2563eb); }
.wr-date-calendar-week [aria-selected="true"] button, .wr-date-calendar-week [aria-selected="true"] button:hover { background: var(--wr-theme-primary, #2563eb); color: var(--wr-theme-on-primary, #ffffff); opacity: 1; }
.wr-date-calendar-week [aria-selected="true"] button:disabled { opacity: .35; }
.wr-date-calendar-time { display: flex; gap: 8px; margin-top: 8px; }
.wr-date-calendar-time label { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 3px; font-size: 12px; }
.wr-date-calendar-time input { min-height: 30px; font-size: 14px; font-variant-numeric: tabular-nums; }
.wr-date-calendar-footer { display: flex; justify-content: space-between; gap: 8px; margin-top: 8px; }
.wr-date-calendar-footer button { color: var(--wr-theme-primary, #2563eb); }
.wr-date-calendar-footer [data-date-apply] { background: var(--wr-theme-primary, #2563eb); color: var(--wr-theme-on-primary, #ffffff); }
.wr-date-calendar-footer [data-date-apply]:not(:disabled):hover { background: var(--wr-theme-primary-hover, #1d4ed8); }
.wr-webdate[aria-invalid="true"] { outline: 1px solid var(--wr-theme-danger, #dc2626); outline-offset: 1px; }
.wr-webtextarea { resize: none; }
.wr-webtextarea[data-webrad-textarea-fit-height] { field-sizing: content; justify-self: stretch; }
.wr-webbutton { --webrad-border-gradient-surface: var(--wr-button-bg, #343b49); display: inline-flex; align-items: center; justify-content: center; gap: .45em; border: 1px solid var(--wr-control-border, #677184); border-radius: 4px; background: var(--wr-button-bg, #343b49); color: inherit; padding: 4px 12px; }
.wr-button-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wr-webbutton:hover:not(:disabled) { --webrad-border-gradient-surface: var(--wr-button-hover, #414a5a); background: var(--wr-button-hover, #414a5a); }
.wr-button-icon { display: block; width: 1em; height: 1em; flex: none; }
.wr-webicon { display: inline-flex; align-items: center; justify-content: center; min-width: 0; min-height: 0; padding: 0; border: 0; background: transparent; color: inherit; overflow: hidden; }
.wr-webicon > .wr-icon-graphic { display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; pointer-events: none; }
.wr-webicon[data-webrad-icon-mode='icon'], .wr-webicon[data-webrad-icon-mode='icon'] * { cursor: inherit !important; }
.wr-webicon[data-webrad-icon-mode='button']:not(:disabled) { cursor: pointer; }
.wr-webicon:focus, .wr-webicon:focus-visible { outline: none; }
.wr-webicon:disabled { cursor: not-allowed; }
.wr-button-content-text .wr-button-icon { display: none; }
.wr-button-icon-left { flex-direction: row; }
.wr-webcheckbox { display: flex; align-items: center; gap: 8px; }
.wr-webcheckbox > input { flex: none; width: 16px; height: 16px; margin: 0; accent-color: var(--wr-accent, #2563eb); }
.wr-webcheckbox > [data-webrad-checkbox-caption] { min-width: 0; }
.wr-webimage { display: block; object-fit: contain; color: var(--wr-muted-text, #8e98aa); }
.wr-webvideoplayer { display: block; position: relative; overflow: hidden; min-width: 0; min-height: 0; background: #111827; color: #fff; }
.wr-webvideoplayer > video { display: block; width: 100%; height: 100%; }
.wr-video-designer-preview { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; pointer-events: none; font-size: 13px; }
.wr-video-designer-preview > span:first-child { font-size: 36px; }
.wr-webdatagrid { --webrad-border-gradient-surface: var(--wr-control-surface, #262b35); display: block; overflow: hidden; border: 1px solid var(--wr-control-border, #677184); background: var(--wr-control-surface, #262b35); color: inherit; }
.wr-data-grid-scroll { width: 100%; height: 100%; overflow: auto; }
.wr-webdatagrid[data-webrad-grid-graphql] { position: relative; display: flex; flex-direction: column; }
.wr-webdatagrid[data-webrad-grid-graphql] > .wr-data-grid-scroll { flex: 1 1 auto; height: auto; min-height: 0; }
.wr-data-grid-graphql-tools, .wr-data-grid-graphql-pager { display: flex; flex: 0 1 auto; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 0; overflow: auto; padding: 6px 8px; background: var(--wr-theme-surface-end, Canvas); }
.wr-data-grid-graphql-tools { border-block-end: 1px solid var(--wr-theme-border, #cbd5e1); }
.wr-data-grid-graphql-tools[hidden] { display: none; }
.wr-data-grid-graphql-pager { justify-content: flex-end; border-block-start: 1px solid var(--wr-theme-border, #cbd5e1); }
.wr-data-grid-graphql-page { color: var(--wr-theme-text-muted, inherit); font-size: .9em; }
.wr-data-grid-graphql-status, .wr-data-grid-graphql-draft { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; box-sizing: border-box; padding: 4px 8px; border-radius: 6px; font-size: .85em; font-weight: 600; overflow-wrap: anywhere; }
.wr-data-grid-graphql-status.wr-data-grid-graphql-loading { position: absolute; z-index: 2; inset: 0; margin: auto; inline-size: max-content; block-size: fit-content; max-inline-size: calc(100% - 16px); pointer-events: none; border: 1px solid var(--wr-theme-border, #cbd5e1); background: var(--wr-theme-surface, Canvas); color: var(--wr-theme-text, CanvasText); }
.wr-data-grid-scroll[aria-busy='true'] .wr-data-grid-empty { visibility: hidden; }
.wr-data-grid-graphql-status[data-state='draft'], .wr-data-grid-graphql-draft { background: color-mix(in srgb, var(--wr-theme-primary, #2563eb) 12%, var(--wr-theme-surface, Canvas)); color: var(--wr-theme-text, CanvasText); }
.wr-data-grid-graphql-status[data-state='draft']::before { content: ''; width: 6px; height: 6px; flex: none; border-radius: 50%; background: var(--wr-theme-primary, #2563eb); }
.wr-data-grid-graphql-status:is([data-state='saving'], [data-state='loading'])::before { content: ''; flex: none; width: .8em; height: .8em; border: 2px solid var(--wr-theme-border, #cbd5e1); border-inline-start-color: currentColor; border-radius: 50%; }
@media (prefers-reduced-motion: no-preference) {
  .wr-data-grid-graphql-status:is([data-state='saving'], [data-state='loading'])::before { animation: wr-data-grid-progress .8s linear infinite; }
}
@keyframes wr-data-grid-progress { to { transform: rotate(360deg); } }
.wr-data-grid-graphql-status[data-state='error'], .wr-data-grid-graphql-editor [role='alert'], .wr-data-grid-graphql-draft[data-state='review'] { border: 1px solid color-mix(in srgb, var(--wr-theme-danger, #b91c1c) 45%, var(--wr-theme-surface, Canvas)); background: color-mix(in srgb, var(--wr-theme-danger, #b91c1c) 9%, var(--wr-theme-surface, Canvas)); color: var(--wr-theme-text, CanvasText); }
.wr-data-grid-graphql-status:empty, .wr-data-grid-graphql-editor [role='alert']:empty { display: none; }
.wr-data-grid-graphql-action, .wr-data-grid-graphql-pager select, .wr-data-grid-graphql-editor :is(input, select, textarea) { box-sizing: border-box; border: 1px solid var(--wr-theme-border, #cbd5e1); border-radius: var(--wr-square-radius, 6px); background: var(--wr-theme-surface, Canvas); color: var(--wr-theme-text, CanvasText); font: inherit; }
.wr-data-grid-graphql-action { display: inline-flex; align-items: center; justify-content: center; gap: .45em; min-height: 32px; max-width: 100%; padding: 4px 9px; overflow-wrap: anywhere; white-space: normal; line-height: 1.25; font-weight: 500; cursor: pointer; transition: background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease; }
.wr-data-grid-graphql-action > svg { flex: none; width: 1.4em; height: 1.4em; }
.wr-data-grid-graphql-action:where(:not(:disabled):hover) { background: var(--wr-theme-surface-muted, #f1f5f9); border-color: var(--wr-theme-border-accent, #93c5fd); }
.wr-data-grid-graphql-action:not(:disabled):active { box-shadow: inset 0 0 0 1px currentColor; }
.wr-data-grid-graphql-action:is([data-kind='save'], [data-kind='apply']), .wr-data-grid-graphql-tools:not(:has([data-kind='save'])) > [data-kind='insert'] { --wr-grid-action-fill: var(--wr-theme-primary, #2563eb); background: var(--wr-grid-action-fill); border-color: var(--wr-grid-action-fill); color: var(--wr-theme-on-primary, #fff); }
.wr-data-grid-graphql-action:is([data-kind='save'], [data-kind='apply']):not(:disabled):hover, .wr-data-grid-graphql-tools:not(:has([data-kind='save'])) > [data-kind='insert']:not(:disabled):hover { --wr-grid-action-fill: var(--wr-theme-primary-hover, #1d4ed8); background-color: var(--wr-theme-primary-hover, #1d4ed8); border-color: var(--wr-theme-primary-hover, #1d4ed8); box-shadow: 0 2px 6px color-mix(in srgb, var(--wr-theme-primary-hover, #1d4ed8) 28%, transparent); }
.wr-data-grid-graphql-action[data-kind='delete']:not(:disabled):hover { border-color: var(--wr-theme-danger, #b91c1c); background: color-mix(in srgb, var(--wr-theme-danger, #b91c1c) 10%, var(--wr-theme-surface, Canvas)); }
.wr-data-grid-graphql-action[data-kind]:disabled { border-color: var(--wr-theme-border, #cbd5e1); background: var(--wr-theme-disabled-surface, #f1f5f9); color: var(--wr-theme-disabled-text, GrayText); cursor: default; }
.wr-data-grid-graphql-pager select { min-height: 32px; max-width: 100%; padding-inline: 7px; background: var(--wr-theme-input, Field); }
.wr-data-grid-graphql-action:focus-visible, .wr-data-grid-graphql-pager select:focus-visible, .wr-data-grid-graphql-editor :is(input, select, textarea):focus-visible { outline: 2px solid var(--wr-theme-focus, Highlight); outline-offset: 1px; }
.wr-data-grid-cell:is(.wr-data-grid-graphql-actions-header, .wr-data-grid-graphql-actions-footer, .wr-data-grid-graphql-row-actions) { padding-inline: 0; }
.wr-data-grid-cell.wr-data-grid-graphql-row-actions { display: flex; align-items: center; padding-block: min(3px, var(--wr-data-grid-cell-padding-y, 8px)); }
.wr-data-grid-graphql-actions-caption, .wr-data-grid-graphql-action-group { inline-size: max-content; margin-inline: auto; padding-inline: 6px; }
.wr-data-grid-graphql-actions-caption { display: block; box-sizing: content-box; max-inline-size: 12ch; overflow: hidden; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
.wr-data-grid-graphql-action-group { display: flex; align-items: center; flex: none; gap: 4px; }
.wr-data-grid-graphql-action-group .wr-data-grid-graphql-action { flex: none; inline-size: 30px; block-size: 28px; min-height: 0; padding: 0; }
.wr-data-grid-graphql-action-group .wr-data-grid-graphql-action:focus-visible { outline-offset: -2px; }
.wr-data-grid-graphql-icon-only > .wr-data-grid-graphql-action-label, .wr-data-grid-graphql-row-actions > .wr-data-grid-graphql-draft { display: none; }
.wr-data-grid-row[data-webrad-grid-draft='delete'] > .wr-data-grid-cell:not(.wr-data-grid-graphql-row-actions) { opacity: .65; text-decoration: line-through; }
.wr-data-grid-graphql-editor { position: fixed; inset: 0; margin: auto; width: min(440px, calc(100% - 28px)); max-height: calc(100% - 28px); box-sizing: border-box; overflow: auto; border: 1px solid var(--wr-theme-border, #cbd5e1); border-radius: 12px; box-shadow: 0 18px 50px rgb(0 0 0 / 28%); background: var(--wr-theme-surface, Canvas); color: var(--wr-theme-text, CanvasText); padding: 0; font: inherit; }
.wr-data-grid-graphql-editor::backdrop { background: color-mix(in srgb, var(--wr-theme-overlay, #0f172a) 48%, transparent); }
.wr-data-grid-graphql-editor form { display: flex; flex-direction: column; max-height: calc(100vh - 30px); max-height: calc(100dvh - 30px); }
.wr-data-grid-graphql-editor-header { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-block-end: 1px solid var(--wr-theme-border, #cbd5e1); background: var(--wr-theme-surface-end, Canvas); }
.wr-data-grid-graphql-editor-header > svg { width: 44px; height: 44px; padding: 8px; box-sizing: border-box; flex: none; border-radius: 8px; background: var(--wr-theme-surface-muted, #f1f5f9); color: var(--wr-theme-primary, #2563eb); }
.wr-data-grid-graphql-editor h2 { margin: 0; color: var(--wr-theme-heading, CanvasText); font-size: 1.2em; line-height: 1.3; overflow-wrap: anywhere; }
.wr-data-grid-graphql-editor-fields { display: grid; gap: 12px; padding: 14px 16px 16px; overflow: auto; min-height: 0; }
.wr-data-grid-graphql-editor label { display: grid; gap: 5px; min-width: 0; color: var(--wr-theme-heading, CanvasText); font-weight: 500; overflow-wrap: anywhere; }
.wr-data-grid-graphql-editor :is(input, select, textarea) { width: 100%; min-width: 0; min-height: 36px; padding: 6px 9px; background: var(--wr-theme-input, Field); background-image: linear-gradient(to bottom, var(--wr-theme-input, Field), var(--wr-theme-input-end, Field)); font-weight: 400; }
.wr-data-grid-graphql-editor :is(input, select, textarea):is([aria-invalid='true'], :user-invalid) { border-color: var(--wr-theme-danger, #b91c1c); }
.wr-data-grid-graphql-editor textarea { resize: vertical; min-height: 72px; }
.wr-data-grid-graphql-choice-status { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--wr-theme-text-muted, CanvasText); font-size: .9em; }
.wr-data-grid-graphql-choice-status > span:empty, .wr-data-grid-graphql-choice-action[hidden] { display: none; }
.wr-data-grid-graphql-choice-status:not(:has(> span:not(:empty), > button:not([hidden]))) { display: none; }
.wr-data-grid-graphql-choice-action { min-height: 26px; margin-block-start: 5px; padding: 3px 7px; }
.wr-data-grid-graphql-editor-boolean-field { display: flex; align-items: flex-end; gap: 8px; }
.wr-data-grid-graphql-editor-boolean-field > label { flex: 1; }
.wr-data-grid-graphql-editor-boolean { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.wr-data-grid-graphql-editor-toggle { flex: none; width: 44px; height: 24px; border-color: var(--wr-theme-border, #cbd5e1); background: var(--wr-theme-input-end, Field); --wr-toggle-checked-color: var(--wr-theme-primary, #2563eb); --wr-toggle-thumb-color: var(--wr-theme-control-thumb, #ffffff); }
.wr-data-grid-graphql-editor-boolean-state { color: var(--wr-theme-text-muted, CanvasText); font-weight: 400; }
.wr-data-grid-graphql-editor-null { flex: none; max-width: 45%; min-height: 32px; padding: 3px 8px; border: 1px solid var(--wr-theme-border, #cbd5e1); border-radius: 6px; background: var(--wr-theme-surface, Canvas); color: var(--wr-theme-text, CanvasText); overflow-wrap: anywhere; cursor: pointer; }
.wr-data-grid-graphql-editor-null:is(:hover, [aria-pressed='true']) { background: var(--wr-theme-surface-muted, #f1f5f9); border-color: var(--wr-theme-border-accent, #93c5fd); }
:is(.wr-data-grid-graphql-editor-toggle, .wr-data-grid-graphql-editor-null):focus-visible { outline: 2px solid var(--wr-theme-focus, Highlight); outline-offset: 1px; }
.wr-data-grid-graphql-editor-footer { padding: 10px 16px; border-block-start: 1px solid var(--wr-theme-border, #cbd5e1); background: var(--wr-theme-surface-end, Canvas); }
.wr-data-grid-graphql-editor [role='alert'] { margin: 0 0 10px; padding: 8px 10px; border-radius: 7px; overflow-wrap: anywhere; }
.wr-data-grid-graphql-editor-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.wr-data-grid-graphql-editor-actions .wr-data-grid-graphql-action { min-height: 36px; padding-inline: 12px; }
/* Use the configured column minimums for intrinsic width. The measured tracks
   inside the scrollport must not feed back into an auto-sized grid. */
.wr-data-grid-content { width: 100%; min-width: var(--wr-data-grid-min-width, 0); contain: inline-size; }
.wr-data-grid-row { display: grid; grid-template-columns: var(--wr-data-grid-columns); min-width: var(--wr-data-grid-min-width, 0); }
.wr-data-grid-cell { box-sizing: border-box; min-width: 0; min-height: 0; padding: var(--wr-data-grid-cell-padding-y, 8px) var(--wr-data-grid-cell-padding-x, 10px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wr-data-grid-body-row > .wr-data-grid-cell { border-bottom-width: var(--wr-data-grid-horizontal-line-override-width, var(--wr-data-grid-horizontal-line-width, var(--wr-data-grid-config-horizontal-line-width, 1px))); border-bottom-style: var(--wr-data-grid-horizontal-line-style, solid); border-bottom-color: var(--wr-data-grid-horizontal-line-color, color-mix(in srgb, currentColor 15%, transparent)); }
.wr-data-grid-has-footer .wr-data-grid-body-row:last-child > .wr-data-grid-cell { border-bottom-width: 0; }
.wr-data-grid-row > .wr-data-grid-cell:not(:first-child) { border-inline-start-width: var(--wr-data-grid-vertical-line-override-width, var(--wr-data-grid-vertical-line-width, var(--wr-data-grid-config-vertical-line-width, 0px))); border-inline-start-style: var(--wr-data-grid-vertical-line-style, solid); border-inline-start-color: var(--wr-data-grid-vertical-line-color, color-mix(in srgb, currentColor 15%, transparent)); }
.wr-data-grid-body-row > .wr-data-grid-cell:focus-visible { outline: 2px solid var(--wr-accent, #4da3ff); outline-offset: -2px; }
.wr-data-grid-content[data-webrad-wrap-text='true'] .wr-data-grid-cell { overflow-wrap: anywhere; text-overflow: clip; white-space: normal; }
.wr-data-grid-header-cell { height: var(--wr-data-grid-header-height, auto); border-bottom-width: var(--wr-data-grid-header-border-width, var(--wr-data-grid-horizontal-line-override-width, var(--wr-data-grid-horizontal-line-width, var(--wr-data-grid-config-horizontal-line-width, 1px)))); border-bottom-style: var(--wr-data-grid-header-border-style, var(--wr-data-grid-horizontal-line-style, solid)); border-bottom-color: var(--wr-data-grid-header-border-color, #c7d2fe); background: var(--wr-data-grid-header-background-color, #e0e7ff); color: var(--wr-data-grid-header-text-color, #1e3a8a); font-weight: var(--wr-data-grid-header-font-weight, 600); padding: var(--wr-data-grid-header-padding-y, var(--wr-data-grid-cell-padding-y, 8px)) var(--wr-data-grid-header-padding-x, var(--wr-data-grid-cell-padding-x, 10px)); }
.wr-data-grid-footer-cell { height: var(--wr-data-grid-footer-height, auto); border-top-width: var(--wr-data-grid-footer-border-width, var(--wr-data-grid-horizontal-line-override-width, var(--wr-data-grid-horizontal-line-width, var(--wr-data-grid-config-horizontal-line-width, 1px)))); border-top-style: var(--wr-data-grid-footer-border-style, var(--wr-data-grid-horizontal-line-style, solid)); border-top-color: var(--wr-data-grid-footer-border-color, #dbeafe); background: var(--wr-data-grid-footer-background-color, #f8fafc); color: var(--wr-data-grid-footer-text-color, #334155); font-weight: var(--wr-data-grid-footer-font-weight, 600); padding: var(--wr-data-grid-footer-padding-y, var(--wr-data-grid-cell-padding-y, 8px)) var(--wr-data-grid-footer-padding-x, var(--wr-data-grid-cell-padding-x, 10px)); }
.wr-data-grid-sticky-header { position: sticky; z-index: 1; top: 0; }
.wr-data-grid-sticky-footer { position: sticky; z-index: 1; bottom: 0; }
.wr-data-grid-content[data-webrad-row-height-mode='fixed'] .wr-data-grid-body-row { height: var(--wr-data-grid-fixed-row-height, 40px); max-height: var(--wr-data-grid-fixed-row-height, 40px); }
.wr-data-grid-content[data-webrad-row-height-mode='fixed'] .wr-data-grid-body-row > .wr-data-grid-cell { height: var(--wr-data-grid-fixed-row-height, 40px); }
.wr-data-grid-content[data-webrad-row-height-mode='dynamic'] .wr-data-grid-body-row { min-height: var(--wr-data-grid-min-row-height, 36px); max-height: var(--wr-data-grid-max-row-height, none); }
.wr-data-grid-striped .wr-data-grid-body-row:nth-child(even) > .wr-data-grid-cell { background: color-mix(in srgb, currentColor 5%, transparent); }
.wr-data-grid-image { display: block; width: 100%; max-width: 100%; height: 36px; max-height: 100%; object-fit: contain; }
.wr-data-grid-button { display: inline-flex; max-width: 100%; align-items: center; justify-content: center; gap: .45em; border-width: var(--wr-data-grid-button-border-width, 1px); border-style: var(--wr-data-grid-button-border-style, solid); border-color: var(--wr-data-grid-button-border-color, #c7d2fe); border-radius: var(--wr-data-grid-button-border-radius, 6px); background: var(--wr-data-grid-button-background-color, #e0e7ff); color: var(--wr-data-grid-button-text-color, #1e3a8a); cursor: pointer; font-weight: var(--wr-data-grid-button-font-weight, 600); padding: var(--wr-data-grid-button-padding-y, 4px) var(--wr-data-grid-button-padding-x, 8px); }
.wr-data-grid-button-icon-slot { position: relative; display: block; flex: 0 0 16px; min-width: 0; min-height: 0; width: 16px; height: 16px; line-height: 0; }
.wr-data-grid-button-icon-slot > .wr-data-grid-button-icon { position: absolute; top: 50%; left: 50%; display: block; transform: translate(-50%, -50%); }
.wr-data-grid-button-caption { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wr-data-grid-checkbox-control { display: inline-flex; max-width: 100%; align-items: center; gap: var(--wr-data-grid-checkbox-gap, 6px); color: var(--wr-data-grid-checkbox-text-color, #334155); font-weight: var(--wr-data-grid-checkbox-font-weight, 500); }
.wr-data-grid-checkbox { flex: none; width: var(--wr-data-grid-checkbox-size, 16px); height: var(--wr-data-grid-checkbox-size, 16px); margin: 0; accent-color: var(--wr-data-grid-checkbox-accent-color, #2563eb); }
.wr-data-grid-checkbox-caption { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wr-data-grid-empty { color: var(--wr-muted-text, #8e98aa); font-style: italic; text-align: center !important; }

.wr-webtoggle { position: relative; display: block; min-width: 0; min-height: 0; padding: 0; overflow: hidden; isolation: isolate; border: 1px solid var(--wr-control-border, #9da9b8); border-radius: 6px; background: var(--wr-control-surface, #f5f7fa); cursor: pointer; }
.wr-toggle-track { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; transition: background-color .2s ease-out; }
.wr-webtoggle[aria-checked='true'] > .wr-toggle-track { background: var(--wr-toggle-checked-color, #2563eb); }
.wr-toggle-thumb { position: absolute; top: 3px; left: 3px; height: calc(100% - 6px); aspect-ratio: 1; max-width: calc(100% - 6px); border-radius: inherit; background: var(--wr-toggle-thumb-color, #ffffff); box-shadow: 0 1px 3px rgb(15 23 42 / .22); pointer-events: none; transition: left .2s ease-out, transform .2s ease-out, background-color .2s ease-out; }
.wr-webtoggle[aria-checked='true'] > .wr-toggle-thumb { left: calc(100% - 3px); transform: translateX(-100%); }
.wr-webtoggle:disabled { cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .wr-toggle-track, .wr-toggle-thumb { transition: none; } }

.wr-webpagetabs { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; isolation: isolate; }
.wr-page-tabs-strip {
  display: flex; flex: none; gap: 4px; padding: 6px 6px 0; overflow-x: auto; overflow-y: hidden;
  background: transparent;
  box-shadow: inset 0 -1px 0 var(--wr-tabs-line-color, var(--wr-theme-border, #cbd5e1));
}
.wr-page-tabs-strip:not(:has(> .wr-page-tabs-tab:not([hidden]))) { display: none; }
.wr-page-tabs-tab {
  display: flex; flex: none; align-items: center; min-width: 0; max-width: min(100%, 18rem);
  border-radius: var(--wr-square-radius, 6px) var(--wr-square-radius, 6px) 0 0;
  border-bottom: var(--wr-tabs-indicator-thickness, 2px) solid transparent;
  color: var(--wr-tabs-inactive-color, var(--wr-theme-text-muted, inherit));
}
.wr-page-tabs-tab[hidden] { display: none; }
.wr-page-tabs-tab:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
.wr-page-tabs-tab[data-webrad-active='true'] {
  border-bottom-color: var(--wr-tabs-active-color, var(--wr-theme-primary, #2563eb));
  color: var(--wr-tabs-active-color, var(--wr-theme-primary, #2563eb));
  background: transparent;
}
.wr-page-tabs-label, .wr-page-tabs-close { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
.wr-page-tabs-label:focus-visible, .wr-page-tabs-close:focus-visible { outline: 2px solid var(--wr-tabs-active-color, var(--wr-theme-primary, #2563eb)); outline-offset: -2px; }
.wr-webpagetabs[aria-disabled='true'] { pointer-events: none; }
.wr-page-tabs-label { min-width: 0; min-height: 34px; padding: 7px 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: start; }
.wr-page-tabs-close { display: grid; flex: none; place-items: center; width: 24px; height: 24px; margin-inline-end: 5px; padding: 0; border-radius: var(--wr-square-radius, 4px); font-size: 16px; line-height: 1; }
.wr-page-tabs-close[hidden] { display: none; }
.wr-page-tabs-close:hover { background: color-mix(in srgb, currentColor 13%, transparent); }
.wr-webpagetabs[data-tab-position='bottom'] { flex-direction: column-reverse; }
.wr-webpagetabs:is([data-tab-position='left']:dir(ltr), [data-tab-position='right']:dir(rtl)) { flex-direction: row; }
.wr-webpagetabs:is([data-tab-position='right']:dir(ltr), [data-tab-position='left']:dir(rtl)) { flex-direction: row-reverse; }
.wr-webpagetabs[data-tab-position='bottom'] > .wr-page-tabs-strip {
  padding: 0 6px 6px;
  box-shadow: inset 0 1px 0 var(--wr-tabs-line-color, var(--wr-theme-border, #cbd5e1));
}
.wr-webpagetabs[data-tab-position='bottom'] > .wr-page-tabs-strip > .wr-page-tabs-tab {
  border-radius: 0 0 var(--wr-square-radius, 6px) var(--wr-square-radius, 6px);
  border-top: var(--wr-tabs-indicator-thickness, 2px) solid transparent;
  border-bottom: 0;
}
.wr-webpagetabs:is([data-tab-position='left'], [data-tab-position='right']) > .wr-page-tabs-strip {
  flex-direction: column; max-width: min(45%, 14rem); padding: 6px; overflow: hidden auto;
}
.wr-webpagetabs[data-tab-position='left'] > .wr-page-tabs-strip {
  box-shadow: inset -1px 0 0 var(--wr-tabs-line-color, var(--wr-theme-border, #cbd5e1));
}
.wr-webpagetabs[data-tab-position='right'] > .wr-page-tabs-strip {
  box-shadow: inset 1px 0 0 var(--wr-tabs-line-color, var(--wr-theme-border, #cbd5e1));
}
.wr-webpagetabs:is([data-tab-position='left'], [data-tab-position='right']) > .wr-page-tabs-strip > .wr-page-tabs-tab {
  max-width: 100%; border-radius: var(--wr-square-radius, 6px);
  border: 0; border-inline-start: var(--wr-tabs-indicator-thickness, 2px) solid transparent;
}
.wr-webpagetabs[data-tab-position='bottom'] > .wr-page-tabs-strip > .wr-page-tabs-tab[data-webrad-active='true'] {
  border-top-color: currentColor;
}
.wr-webpagetabs:is([data-tab-position='left'], [data-tab-position='right']) > .wr-page-tabs-strip > .wr-page-tabs-tab[data-webrad-active='true'] {
  border-inline-start-color: currentColor;
}
.wr-webpagetabs[data-tab-alignment='center'] > .wr-page-tabs-strip { justify-content: safe center; }
.wr-webpagetabs[data-tab-alignment='end'] > .wr-page-tabs-strip { justify-content: safe end; }
.wr-webpagetabs[data-tab-alignment='stretch'] > .wr-page-tabs-strip > .wr-page-tabs-tab { flex-grow: 1; max-width: 100%; }
.wr-page-tabs-label { flex-grow: 1; }
.wr-webpagetabs[data-tab-density='compact'] > .wr-page-tabs-strip > .wr-page-tabs-tab > .wr-page-tabs-label { min-height: 28px; padding: 4px 8px; }
/* The active panel contributes to fit-content and can also shrink to a bounded tab body. */
.wr-page-tabs-body {
  position: relative; flex: 1 1 auto; min-width: 0; min-height: 0; display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
}
.wr-page-tabs-panel { position: relative; min-width: 0; min-height: 0; overflow: auto; }
.wr-page-tabs-panel[hidden] { display: none; }
/* The tab panel owns overflow and the embedded background stays inside the page. */
.wr-page-tabs-panel > .wr-webpage[data-webrad-page-id] { overflow: visible; }
.wr-page-tabs-panel > .wr-webpage[data-webrad-page-id]::before { position: absolute; }

.wr-data-grid-toggle { display: inline-block; width: 48px; height: 24px; vertical-align: middle; margin: 0; border-radius: var(--wr-square-radius, 6px); background: linear-gradient(to bottom, var(--wr-theme-surface-muted, #e2e8f0), var(--wr-theme-border, #cbd5e1)); border-color: var(--wr-theme-border, #bfdbfe); }
.wr-data-grid-toggle:disabled { pointer-events: none; }
.wr-data-grid-toggle[aria-checked='true'] > .wr-toggle-track { background: var(--wr-toggle-checked-color, var(--wr-theme-primary, #2563eb)); }
.wr-data-grid-toggle > .wr-toggle-thumb { background: var(--wr-toggle-thumb-color, var(--wr-theme-control-thumb, #ffffff)); }

.wr-webline { display: block; min-width: 0; min-height: 0; background: transparent; }
.wr-line-layout { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; min-width: 0; min-height: 0; gap: var(--wr-line-gap, 8px); }
.wr-line-layout[data-webrad-line-content='false'] { gap: 0; }
.wr-line-segment { display: block; flex: 1 1 0; min-width: 0; min-height: 0; height: 0; border: 0; border-top: var(--wr-line-thickness, 1px) var(--wr-line-style, solid) var(--wr-line-color, var(--wr-theme-border, #cbd5e1)); }
.wr-line-center { display: inline-flex; flex: 0 1 auto; align-items: center; justify-content: center; gap: var(--wr-line-content-gap, 6px); min-width: 0; max-width: 100%; white-space: nowrap; }
.wr-line-caption { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wr-line-icon { display: block; flex: none; width: var(--wr-line-icon-size, 16px); height: var(--wr-line-icon-size, 16px); color: var(--wr-line-icon-color, currentColor); }
.wr-webline[data-webrad-line-orientation='vertical'] .wr-line-layout { flex-direction: column; }
.wr-webline[data-webrad-line-orientation='vertical'] .wr-line-segment { width: 0; height: auto; border: 0; border-left: var(--wr-line-thickness, 1px) var(--wr-line-style, solid) var(--wr-line-color, var(--wr-theme-border, #cbd5e1)); }
.wr-webline[data-webrad-line-orientation='vertical'] .wr-line-center { flex-shrink: 0; max-width: none; }

.wr-webprogressbar { position: relative; display: block; min-width: 0; min-height: 0; padding: 0; border: 0; border-radius: 6px; background: transparent; }
.wr-progress-graphic { display: block; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
.wr-webprogressbar[data-webrad-progress-format='bars'] > .wr-progress-graphic { border-radius: inherit; }
.wr-progress-track { fill: var(--wr-progress-track-color, #e2e8f0); }
.wr-progress-fill { fill: var(--wr-progress-color, #2563eb); }
.wr-webprogressbar[data-webrad-progress-format='dunnet'] .wr-progress-track { fill: none; stroke: var(--wr-progress-track-color, #e2e8f0); stroke-width: var(--wr-progress-thickness, 8); }
.wr-webprogressbar[data-webrad-progress-format='dunnet'] .wr-progress-fill { fill: none; stroke: var(--wr-progress-color, #2563eb); stroke-width: var(--wr-progress-thickness, 8); }
.wr-progress-label { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; overflow: hidden; white-space: nowrap; }
.wr-progress-label[hidden] { display: none; }
`.trim();
