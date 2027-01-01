import type { ComponentNode } from '@webrad/project-model';
import {
  reportPaperSize,
  type WebReportBandKind,
  type WebReportElement,
  type WebReportParameter,
  type WebReportRepeaterElement,
  type WebReportTemplate,
  type WebReportValueSource,
} from '@webrad/runtime/report-template';
import { reportApiSource } from './report-builder-data.js';
import { mapReportElements, reportContainer, type ReportSelection } from './report-builder-tree.js';
export type { ReportSelection } from './report-builder-tree.js';

export const REPORT_BAND_LABELS: Readonly<Record<WebReportBandKind, string>> = {
  title: 'Title',
  pageHeader: 'Page header',
  detail: 'Detail',
  pageFooter: 'Page footer',
  summary: 'Summary',
};

export function reportOrderedBands(template: WebReportTemplate) {
  const order: readonly WebReportBandKind[] = [
    'title',
    'pageHeader',
    'detail',
    'summary',
    'pageFooter',
  ];
  return [...template.bands].sort(
    (left, right) => order.indexOf(left.kind) - order.indexOf(right.kind),
  );
}

export function reportSelectedElement(
  template: WebReportTemplate,
  selection: ReportSelection,
): WebReportElement | undefined {
  const container = reportContainer(template, selection);
  const elements =
    container.parent?.type === 'repeater' &&
    selection.section !== undefined &&
    selection.section !== 'row'
      ? (container.parent[selection.section]?.elements ?? [])
      : container.elements;
  return elements.find((item) => item.id === selection.elementId);
}

export function editReportElement(
  template: WebReportTemplate,
  selection: ReportSelection,
  edit: (element: WebReportElement) => WebReportElement | null,
): WebReportTemplate {
  return {
    ...template,
    bands: template.bands.map((band) =>
      band.id === selection.bandId
        ? {
            ...band,
            elements: mapReportElements(band.elements, (element) =>
              element.id === selection.elementId ? edit(element) : element,
            ),
          }
        : band,
    ),
  };
}

export function reportContentWidth(template: WebReportTemplate): number {
  return (
    reportPaperSize(template).width - template.paper.margins.left - template.paper.margins.right
  );
}

export function createReportElement(
  type: WebReportElement['type'],
  width: number,
  height: number,
): WebReportElement {
  const defaults = {
    text: { name: 'Label', width: 60, height: 8 },
    memo: { name: 'Memo', width: 90, height: 18 },
    barcode: { name: 'BarCode', width: 60, height: 20 },
    image: { name: 'Image', width: 30, height: 20 },
    line: { name: 'Line', width: 60, height: 1 },
    repeater: { name: 'Repeater', width, height: 18 },
    group: { name: 'Group', width, height: 30 },
  }[type];
  const base = {
    id: crypto.randomUUID(),
    name: defaults.name,
    x: 0,
    y: 0,
    width: Math.min(width, defaults.width),
    height: Math.min(height, defaults.height),
  };
  switch (type) {
    case 'barcode':
      return {
        ...base,
        type,
        value: { kind: 'static', value: '123456789012' },
        format: 'code128',
        color: '#000000',
        padding: 12,
        showText: true,
        textSize: 10,
        barHeight: 12,
        errorCorrection: 'M',
      };
    case 'memo':
    case 'text':
      return {
        ...base,
        ...(type === 'memo' ? { type, autoGrow: true } : { type }),
        value: { kind: 'static', value: base.name },
        fontSize: 11,
        color: '#1e293b',
        bold: false,
        align: 'left',
      };
    case 'image':
      return { ...base, type, value: { kind: 'static', value: '' }, fit: 'contain' };
    case 'line':
      return { ...base, type, color: '#94a3b8', strokeWidth: 0.75 };
    case 'group':
      return { ...base, type, children: [] };
    case 'repeater':
      return {
        ...base,
        type,
        source: { apiClientId: '', operationId: '', listPath: '' },
        layout: { columns: 1, rows: 0, columnGap: 0, fill: 'rows', responsive: true },
        gap: 0,
        children: [],
      };
  }
}

export function insertReportElement(
  template: WebReportTemplate,
  selection: ReportSelection,
  element: WebReportElement,
): WebReportTemplate {
  if (selection.parentId !== undefined) {
    const parentSelection = { bandId: selection.bandId, elementId: selection.parentId };
    return editReportElement(template, parentSelection, (parent) =>
      parent.type === 'group'
        ? { ...parent, children: [...parent.children, element] }
        : parent.type !== 'repeater'
          ? parent
          : selection.section === undefined || selection.section === 'row'
            ? { ...parent, children: [...parent.children, element] }
            : {
                ...parent,
                [selection.section]: {
                  ...parent[selection.section],
                  elements: [
                    ...(parent[selection.section]?.elements ?? []),
                    {
                      ...element,
                      ...(selection.column === undefined ? {} : { column: selection.column }),
                    },
                  ],
                },
              },
    );
  }
  return {
    ...template,
    bands: template.bands.map((band) =>
      band.id === selection.bandId ? { ...band, elements: [...band.elements, element] } : band,
    ),
  };
}

/** Duplicates preserve data bindings but always receive fresh persistent identities. */
export function duplicateReportElement(element: WebReportElement): WebReportElement {
  const base = { ...element, id: crypto.randomUUID(), name: `${element.name} copy` };
  return base.type === 'group'
    ? { ...base, children: base.children.map(duplicateReportElement) }
    : base.type === 'repeater'
      ? {
          ...base,
          children: base.children.map(duplicateReportElement),
          ...(base.header === undefined
            ? {}
            : {
                header: {
                  ...base.header,
                  elements: base.header.elements.map(duplicateReportElement),
                },
              }),
          ...(base.footer === undefined
            ? {}
            : {
                footer: {
                  ...base.footer,
                  elements: base.footer.elements.map(duplicateReportElement),
                },
              }),
        }
      : base;
}

export function renameReportParameter(
  template: WebReportTemplate,
  index: number,
  parameter: WebReportParameter,
): WebReportTemplate {
  const oldName = template.parameters[index]?.name;
  const update = (element: WebReportElement): WebReportElement => {
    if ('value' in element && element.value.kind === 'parameter' && element.value.name === oldName)
      return { ...element, value: { kind: 'parameter', name: parameter.name } };
    return element;
  };
  return {
    ...template,
    parameters: template.parameters.map((item, position) =>
      position === index ? parameter : item,
    ),
    bands: template.bands.map((band) => ({
      ...band,
      elements: mapReportElements(band.elements, update),
    })),
  };
}

export function reportValueLabel(source: WebReportValueSource): string {
  switch (source.kind) {
    case 'static':
      return source.value;
    case 'parameter':
      return `{${source.name}}`;
    case 'row':
      return `Row${source.path || ' value'}`;
    case 'field':
      return `Response${source.path}`;
    case 'system':
      return source.value === 'pageNumber' ? '1' : '{Pages}';
  }
}

/** Prevent silently saving unavailable fields or unfinished bindings. No API calls are made. */
export function reportBindingError(
  template: WebReportTemplate,
  components: readonly ComponentNode[],
): string | null {
  const sources = new Map<string, ReturnType<typeof reportApiSource>>();
  const lookup = (client: string, operation: string, list = '') => {
    const key = JSON.stringify([client, operation, list]);
    let source = sources.get(key);
    if (!source) {
      source = reportApiSource(components, client, operation, list);
      sources.set(key, source);
    }
    return source;
  };
  const visit = (
    element: WebReportElement,
    rowSource?: WebReportRepeaterElement['source'],
  ): string | null => {
    if (element.type === 'group') {
      for (const child of element.children) {
        const error = visit(child, rowSource);
        if (error !== null) return error;
      }
    } else if (element.type === 'repeater') {
      if (element.source.scope === 'row' && (!rowSource || rowSource.scope === 'fixed'))
        return `${element.name}: choose an API source or a parent with a list field.`;
      const effective =
        element.source.scope === 'row' && rowSource !== undefined
          ? { ...rowSource, listPath: `${rowSource.listPath}/*${element.source.listPath}` }
          : element.source;
      if (effective.scope !== 'fixed') {
        const source = lookup(effective.apiClientId, effective.operationId, effective.listPath);
        if (source.operation === undefined || !source.listExists)
          return element.source.scope === 'row'
            ? `${element.name}: choose an available parent row list.`
            : `${element.name}: choose an API Client, operation and response list or use Fixed count.`;
      }
      for (const child of [
        ...(element.header?.elements ?? []),
        ...(element.footer?.elements ?? []),
      ]) {
        const error = visit(child, rowSource);
        if (error !== null) return error;
      }
      for (const child of element.children) {
        const error = visit(child, effective);
        if (error !== null) return error;
      }
    } else if ('value' in element) {
      if (element.value.kind === 'field') {
        const value = element.value;
        const source = lookup(value.apiClientId, value.operationId);
        if (
          source.operation === undefined ||
          !source.fields.some((item) => item.path === value.path)
        )
          return `${element.name}: choose an available API response field.`;
      }
      if (element.value.kind === 'row' && rowSource !== undefined) {
        const value = element.value;
        if (rowSource.scope === 'fixed') {
          if (value.path !== '')
            return `${element.name}: choose Record number or a different value source.`;
        } else {
          const source = lookup(rowSource.apiClientId, rowSource.operationId, rowSource.listPath);
          if (!source.rowFieldTypes.has(value.path))
            return `${element.name}: choose an available row field. Missing ${value.path || 'row value'}.`;
        }
      }
    }
    return null;
  };
  for (const band of template.bands)
    for (const element of band.elements) {
      const error = visit(element);
      if (error !== null) return error;
    }
  return null;
}
