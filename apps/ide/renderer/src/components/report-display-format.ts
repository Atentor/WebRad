import { reportLabelFormatDefaults as defaults } from '@webrad/runtime/report-format';
import type { WebReportLabelFormat } from '@webrad/runtime/report-template';
type FormatKind = WebReportLabelFormat['kind'];
export function numeric(kind: FormatKind): boolean {
  return kind === 'currency' || kind === 'percent' || kind === 'number';
}

export function reportDisplayFormat(
  kind: FormatKind,
  previous?: WebReportLabelFormat,
): WebReportLabelFormat {
  if (kind === 'custom') return { kind, pattern: 'AA-####' };
  if (numeric(kind) && previous && numeric(previous.kind)) {
    return {
      kind,
      locale: previous.locale ?? defaults.locale,
      decimals: previous.decimals ?? defaults.decimals,
      grouping: previous.grouping ?? defaults.grouping,
    };
  }
  return { kind };
}
