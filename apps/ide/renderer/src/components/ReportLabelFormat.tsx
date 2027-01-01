import { numeric, reportDisplayFormat } from './report-display-format';
import { useId, type ReactElement } from 'react';
import {
  formatReportLabel,
  reportLabelFormatDefaults as defaults,
} from '@webrad/runtime/report-format';
import type {
  WebReportLabelFormat,
  WebReportMemoElement,
  WebReportParameter,
  WebReportTextElement,
} from '@webrad/runtime/report-template';

type FormatKind = WebReportLabelFormat['kind'];

const examples: Record<FormatKind, string> = {
  number: '1234.56',
  currency: '1234.56',
  percent: '0.25',
  date: '2026-12-31T17:45:00',
  cpf: '12345678901',
  cnpj: '12345678000190',
  cep: '01310100',
  phone: '11987654321',
  custom: 'AB1234',
};

interface FormatOptionsProps {
  readonly type: 'label' | 'memo';
  readonly format: WebReportLabelFormat;
  readonly onChange: (format: WebReportLabelFormat) => void;
}

function NumberOptions({ type, format, onChange }: FormatOptionsProps): ReactElement {
  const id = useId();
  return (
    <>
      <div className="wr-report-field-grid">
        {format.kind === 'currency' && (
          <label>
            <span>Currency</span>
            <input
              aria-label={`Report ${type} currency`}
              list={id + '-currencies'}
              value={format.currency ?? defaults.currency}
              placeholder="BRL"
              maxLength={3}
              spellCheck={false}
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) =>
                onChange({ ...format, currency: event.currentTarget.value.toUpperCase() })
              }
            />
            <datalist id={id + '-currencies'}>
              {['BRL', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'MXN', 'ARS'].map((code) => (
                <option key={code} value={code} />
              ))}
            </datalist>
          </label>
        )}
        <label>
          <span>Locale</span>
          <input
            aria-label={`Report ${type} locale`}
            list={id + '-locales'}
            value={format.locale ?? defaults.locale}
            placeholder="pt-BR"
            spellCheck={false}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => onChange({ ...format, locale: event.currentTarget.value })}
          />
          <datalist id={id + '-locales'}>
            {['pt-BR', 'pt-PT', 'en-US', 'en-GB', 'es-ES', 'es-AR', 'fr-FR', 'de-DE'].map(
              (code) => (
                <option key={code} value={code} />
              ),
            )}
          </datalist>
        </label>
        <label>
          <span>Decimals</span>
          <select
            aria-label={`Report ${type} decimals`}
            value={format.decimals ?? defaults.decimals}
            onChange={(event) =>
              onChange({ ...format, decimals: Number(event.currentTarget.value) })
            }
          >
            {Array.from({ length: 13 }, (_, value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="wr-report-checkbox wr-report-grouping">
          <input
            type="checkbox"
            checked={format.grouping ?? defaults.grouping}
            onChange={(event) => onChange({ ...format, grouping: event.currentTarget.checked })}
          />
          <span>Group digits</span>
        </label>
      </div>
      {format.kind === 'percent' && <p className="wr-report-hint">Use 0.25 for 25%.</p>}
    </>
  );
}

function PatternOptions({ type, format, onChange }: FormatOptionsProps): ReactElement {
  const id = useId();
  const date = format.kind === 'date';
  const patterns = date
    ? [defaults.datePattern, 'yyyy-MM-dd', 'MM/dd/yyyy', 'dd/MM/yyyy HH:mm', 'HH:mm:ss']
    : ['AA-####', '###-###', 'AAA-#A##', '##.###.###-#'];
  return (
    <>
      <label>
        <span>{date ? 'Date and time pattern' : 'Mask pattern'}</span>
        <input
          aria-label={`Report ${type} pattern`}
          list={id}
          maxLength={1024}
          spellCheck={false}
          value={format.pattern ?? (date ? defaults.datePattern : '')}
          onChange={(event) => onChange({ ...format, pattern: event.currentTarget.value })}
        />
        <datalist id={id}>
          {patterns.map((pattern) => (
            <option key={pattern} value={pattern} />
          ))}
        </datalist>
      </label>
      <p className="wr-report-hint">
        {date
          ? 'Use an ISO date. Combine dd, MM, yyyy, HH, mm and ss.'
          : 'Use # for digits, A for letters and * for either. Escape literals with a backslash.'}
      </p>
    </>
  );
}

interface LabelFormatProps {
  readonly element: WebReportTextElement | WebReportMemoElement;
  readonly parameters: readonly WebReportParameter[];
  readonly onChange: (element: WebReportTextElement | WebReportMemoElement) => void;
}

function sampleValue(format: WebReportLabelFormat): string {
  if (format.kind !== 'custom' || !format.pattern) return examples[format.kind];
  const sample = Array.from(format.pattern.matchAll(/\\.|[#0Aa*]/gu), ([token], index) => {
    if (token.startsWith('\\')) return '';
    if (token === 'A' || token === 'a') return String.fromCharCode(65 + (index % 26));
    return String((index + 1) % 10);
  }).join('');
  return sample || examples.custom;
}

function FormatPreview({
  element,
  parameters,
  format,
  onChange,
}: LabelFormatProps & { readonly format: WebReportLabelFormat }): ReactElement {
  const { value } = element;
  const raw =
    value.kind === 'static'
      ? value.value
      : value.kind === 'parameter'
        ? parameters.find((item) => item.name === value.name)?.defaultValue
        : undefined;
  const sample = raw === undefined || raw === null || raw === '';
  const source = sampleValue(format);
  const input = sample ? source : raw;
  const result = formatReportLabel(input, format);
  const example = formatReportLabel(source, format);
  const unchanged = !sample && String(input) === result && result !== example;
  return (
    <div className="wr-report-format-preview">
      <span>{sample ? 'Example' : value.kind === 'parameter' ? 'Default' : 'Preview'}</span>
      <output aria-label="Report format preview">{result}</output>
      {unchanged && <small>Example · {example}</small>}
      {value.kind === 'static' && (sample || unchanged) && (
        <button
          type="button"
          title={`Replace the text with ${source}`}
          onClick={() => onChange({ ...element, value: { kind: 'static', value: source } })}
        >
          Use example
        </button>
      )}
    </div>
  );
}

export function ReportFormatOptions(): ReactElement {
  return (
    <>
      <option value="plain">Plain text</option>
      <optgroup label="Values">
        <option value="currency">Currency</option>
        <option value="number">Number</option>
        <option value="percent">Percentage</option>
        <option value="date">Date and time</option>
      </optgroup>
      <optgroup label="Brazilian masks">
        <option value="cpf">CPF</option>
        <option value="cnpj">CNPJ</option>
        <option value="cep">CEP</option>
        <option value="phone">Phone</option>
      </optgroup>
      <option value="custom">Custom mask</option>
    </>
  );
}

export function ReportLabelFormat({
  element,
  parameters,
  onChange,
}: LabelFormatProps): ReactElement {
  const { format, ...plain } = element;
  const type = element.type === 'memo' ? 'memo' : 'label';
  const update = (next: WebReportLabelFormat): void => onChange({ ...element, format: next });
  return (
    <fieldset className="wr-report-label-format">
      <legend>Display format</legend>
      <select
        aria-label={`Report ${type} format`}
        value={format?.kind ?? 'plain'}
        onChange={(event) => {
          const next = event.currentTarget.value;
          if (next === 'plain') onChange(plain);
          else update(reportDisplayFormat(next as FormatKind, format));
        }}
      >
        <ReportFormatOptions />
      </select>
      {format && (
        <>
          {numeric(format.kind) && <NumberOptions type={type} format={format} onChange={update} />}
          {(format.kind === 'date' || format.kind === 'custom') && (
            <PatternOptions type={type} format={format} onChange={update} />
          )}
          <FormatPreview
            element={element}
            parameters={parameters}
            format={format}
            onChange={onChange}
          />
        </>
      )}
    </fieldset>
  );
}
