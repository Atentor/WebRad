import { formatDateMask, parseDateValue } from './date-value.js';
import { compileEditMask } from './edit-mask.js';
import type { WebReportLabelFormat } from './report-template.js';

export const reportLabelFormatDefaults = {
  locale: 'pt-BR',
  currency: 'BRL',
  decimals: 2,
  grouping: true,
  datePattern: 'dd/MM/yyyy',
} as const;

type LabelFormatter = (value: string) => string;
const formatters = new WeakMap<WebReportLabelFormat, LabelFormatter>();

function numericFormatter(format: WebReportLabelFormat): LabelFormatter {
  const {
    locale = reportLabelFormatDefaults.locale,
    currency = reportLabelFormatDefaults.currency,
    decimals = reportLabelFormatDefaults.decimals,
    grouping = reportLabelFormatDefaults.grouping,
  } = format;
  const style = format.kind === 'currency' || format.kind === 'percent' ? format.kind : 'decimal';
  const options: Intl.NumberFormatOptions = {
    style,
    ...(style === 'currency' ? { currency } : {}),
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: grouping,
    numberingSystem: 'latn',
  };
  const parts = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(12345.6);
  const group = parts.find((part) => part.type === 'group')?.value ?? '';
  const decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.';
  const localized = new Intl.NumberFormat(locale, options);
  // Helvetica in the PDF uses WinAnsi. Retain locale-specific punctuation but
  // switch to the ISO currency code if the local symbol is unavailable.
  const symbol = localized.formatToParts(1).find((part) => part.type === 'currency')?.value;
  const formatter =
    symbol && /[^\u0020-\u007E\u00A0-\u00FF€]/u.test(symbol)
      ? new Intl.NumberFormat(locale, { ...options, currencyDisplay: 'code' })
      : localized;
  // Modern Intl accepts exact decimal strings. ES2022's declarations only
  // advertise number and bigint, which would round large API decimal values.
  const render = formatter.format as (value: number | string) => string;
  const decimalValue = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/u;
  return (value) => {
    let input = value.trim();
    if (!decimalValue.test(input)) {
      // API numbers use a decimal point. Authored text can also use the
      // selected locale's separators, e.g. 1.234,56 or 1,234.56.
      const [integer = '', fraction, ...extra] = input.split(decimal);
      if (extra.length || (fraction !== undefined && !/^\d+$/u.test(fraction))) return value;
      const groups = group ? integer.split(group) : [integer];
      if (
        groups.length > 1 &&
        (!/^[+-]?\d{1,3}$/u.test(groups[0] ?? '') ||
          groups.slice(1).some((digits) => !/^\d{3}$/u.test(digits)))
      )
        return value;
      input = groups.join('') + (fraction === undefined ? '' : '.' + fraction);
    }
    if (!decimalValue.test(input) || !Number.isFinite(Number(input))) return value;
    return render(input)
      .replace(/[\u00A0\u2009\u202F]/gu, ' ')
      .replace(/[\u061C\u200E\u200F]/gu, '')
      .replace(/\u2212/gu, '-');
  };
}

function dateFormatter(pattern: string): LabelFormatter {
  return (value) => {
    // Keep the calendar fields as written, even for ISO timestamps with a zone.
    const iso =
      /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/u.exec(
        value.trim(),
      );
    const date = iso?.[1] && parseDateValue(iso[1] + (iso[2] ? 'T' + iso[2] : ''));
    if (!date) return value;
    const fullYear = String(date.getFullYear()).padStart(4, '0');
    const resolved = pattern.replace(/yyyy|yy/gu, (token) => fullYear.slice(-token.length));
    return formatDateMask(date, resolved);
  };
}

function masked(pattern: string): LabelFormatter {
  const mask = compileEditMask(pattern, { '#': '[0-9]', A: '\\p{L}' });
  return (value) => {
    // Reports must never silently drop characters to make an identifier fit.
    if (value.length > 1024) return value;
    const result = mask.format(value, 'none', true);
    return result.complete && result.raw === value ? result.text : value;
  };
}

function labelFormatter(format: WebReportLabelFormat): LabelFormatter {
  switch (format.kind) {
    case 'currency':
    case 'number':
    case 'percent':
      return numericFormatter(format);
    case 'date':
      return dateFormatter(format.pattern?.trim() || reportLabelFormatDefaults.datePattern);
    case 'cpf':
      return masked('###.###.###-##');
    case 'cnpj':
      return masked('**.***.***/****-##');
    case 'cep':
      return masked('#####-###');
    case 'phone': {
      const domestic = masked('(##) ####[#]-####');
      const international = masked('+## (##) ####[#]-####');
      return (value) => {
        const digits = value.replace(/^\+55/u, '55');
        return /^55\d{10,11}$/u.test(digits) ? international(digits) : domestic(value);
      };
    }
    case 'custom':
      return masked(format.pattern ?? '');
  }
}

/** Formats resolved Label and Memo values for the design surface, print preview and PDF. */
export function formatReportLabel(value: unknown, format?: WebReportLabelFormat): string {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean')
    throw new TypeError(
      'Report fields must resolve to text, a number or a boolean. Select a concrete field.',
    );
  const text = String(value);
  if (!format || !text) return text;
  try {
    let render = formatters.get(format);
    if (!render) {
      render = labelFormatter(format);
      formatters.set(format, render);
    }
    return render(text);
  } catch {
    // An in-progress mask can be invalid while editing. The template parser
    // independently validates it before saving or generating a PDF.
    return text;
  }
}
