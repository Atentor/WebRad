import {
  reportRepeaterColumnWidth,
  reportRepeaterLayout,
  reportRepeaterSectionLayout,
  reportElementChildren,
  reportRepeaterTemplateHeight,
  reportRepeaterSectionColumnWidth,
  type WebReportElement,
  type WebReportRepeaterElement,
  type WebReportTemplate,
} from '@webrad/runtime/report-template';
export * from './report-builder-resize.js';

export type ReportRepeaterSection = 'header' | 'row' | 'footer';
export interface ReportSelection {
  readonly bandId: string;
  readonly elementId: string | null;
  readonly parentId?: string;
  readonly section?: ReportRepeaterSection;
  readonly column?: number;
  /** Transient identity of a canvas projection; never part of the saved report tree. */
  readonly canvasPath?: string;
}
export function findReportElement(
  elements: readonly WebReportElement[],
  id: string,
): WebReportElement | undefined {
  for (const element of elements) {
    if (element.id === id) return element;
    const match = findReportElement(reportElementChildren(element), id);
    if (match !== undefined) return match;
  }
  return undefined;
}
export function mapReportElements(
  elements: readonly WebReportElement[],
  edit: (element: WebReportElement) => WebReportElement | null,
): WebReportElement[] {
  return elements.flatMap((element) => {
    const nested =
      element.type === 'group'
        ? { ...element, children: mapReportElements(element.children, edit) }
        : element.type !== 'repeater'
          ? element
          : {
              ...element,
              children: mapReportElements(element.children, edit),
              ...(element.header === undefined
                ? {}
                : {
                    header: {
                      ...element.header,
                      elements: mapReportElements(element.header.elements, edit),
                    },
                  }),
              ...(element.footer === undefined
                ? {}
                : {
                    footer: {
                      ...element.footer,
                      elements: mapReportElements(element.footer.elements, edit),
                    },
                  }),
            };
    const next = edit(nested);
    return next === null ? [] : [next];
  });
}
export function reportContainer(template: WebReportTemplate, selection: ReportSelection) {
  const band = template.bands.find((item) => item.id === selection.bandId);
  const element =
    selection.parentId === undefined
      ? undefined
      : findReportElement(band?.elements ?? [], selection.parentId);
  const parent = element?.type === 'repeater' || element?.type === 'group' ? element : undefined;
  const section = selection.section ?? 'row';
  const sectionItems =
    parent?.type === 'repeater' && section !== 'row'
      ? (parent[section]?.elements ?? [])
      : undefined;
  const width =
    parent === undefined || parent.type === 'group'
      ? parent?.width
      : section === 'row'
        ? reportRepeaterColumnWidth(parent)
        : reportRepeaterSectionColumnWidth(parent, section);
  return {
    band,
    parent,
    elements: sectionItems
      ? sectionItems.filter((child) => (child.column ?? 0) === (selection.column ?? 0))
      : (parent?.children ?? band?.elements ?? []),
    width: width !== undefined && width >= 0.1 - 1e-10 && width < 0.1 ? 0.1 : width,
    height:
      parent === undefined
        ? band?.height
        : parent.type === 'group' || section === 'row'
          ? parent.height
          : parent[section]?.height,
  };
}
export function reportElementSelection(
  template: WebReportTemplate,
  bandId: string,
  elementId: string,
): ReportSelection | undefined {
  const visit = (
    elements: readonly WebReportElement[],
    parentId?: string,
    section?: ReportRepeaterSection,
  ): ReportSelection | undefined => {
    for (const element of elements) {
      if (element.id === elementId)
        return {
          bandId,
          elementId,
          ...(parentId === undefined ? {} : { parentId }),
          ...(section === undefined ? {} : { section }),
          ...(section === undefined || section === 'row' ? {} : { column: element.column ?? 0 }),
        };
      if (element.type === 'group') {
        const found = visit(element.children, element.id);
        if (found !== undefined) return found;
      } else if (element.type === 'repeater')
        for (const kind of ['header', 'row', 'footer'] as const) {
          const found = visit(
            kind === 'row' ? element.children : (element[kind]?.elements ?? []),
            element.id,
            kind,
          );
          if (found !== undefined) return found;
        }
    }
    return undefined;
  };
  return visit(template.bands.find((band) => band.id === bandId)?.elements ?? []);
}
/** Undo may remove a section or move a field to a different column. Keep redo's original target. */
export function resolveReportSelection(
  template: WebReportTemplate,
  requested: ReportSelection,
): ReportSelection {
  const { band, parent } = reportContainer(template, requested);
  if (!band)
    return {
      bandId:
        template.bands.find((item) => item.kind === 'detail')?.id ?? template.bands[0]?.id ?? '',
      elementId: null,
    };
  if (requested.parentId !== undefined && !parent) return { bandId: band.id, elementId: null };
  let selection = requested;
  if (parent?.type === 'repeater') {
    const kind = requested.section ?? 'row';
    if (kind !== 'row' && !parent[kind])
      return (
        reportElementSelection(template, band.id, parent.id) ?? { bandId: band.id, elementId: null }
      );
    const columns =
      kind === 'row'
        ? reportRepeaterLayout(parent).columns
        : reportRepeaterSectionLayout(parent[kind]).columns;
    if ((requested.column ?? 0) >= columns)
      selection = { ...selection, column: 0, canvasPath: undefined };
  }
  if (selection.elementId === null) return selection;
  const child = reportContainer(template, selection).elements.find(
    (item) => item.id === selection.elementId,
  );
  if (child) return selection;
  return (
    reportElementSelection(template, band.id, selection.elementId) ?? {
      ...selection,
      elementId: null,
    }
  );
}

/** Return from a nested selection to the same visible copy of its owner. */
export function reportOwnerSelection(
  template: WebReportTemplate,
  selection: ReportSelection,
): ReportSelection {
  const { bandId, parentId, canvasPath } = selection;
  const owner = parentId && reportElementSelection(template, bandId, parentId);
  if (!owner) return { bandId, elementId: null };
  if (!canvasPath) return owner;
  const suffix =
    selection.section === undefined
      ? JSON.stringify([parentId, 'group'])
      : JSON.stringify([parentId, selection.section, selection.column ?? 0]);
  if (!canvasPath.endsWith(suffix)) return owner;
  const path = canvasPath.slice(0, -suffix.length);
  if (owner.section === 'row') {
    for (let column = 0; column < 24; column++) {
      if (path.endsWith(JSON.stringify([owner.parentId, 'row', column])))
        return { ...owner, column, canvasPath: path };
    }
  }
  return { ...owner, canvasPath: path };
}

export function reportRowSource(
  template: WebReportTemplate,
  selection: ReportSelection,
): WebReportRepeaterElement['source'] | undefined {
  const { parent } = reportContainer(template, selection);
  if (parent === undefined) return undefined;
  if (parent.type === 'group') {
    const owner = reportElementSelection(template, selection.bandId, parent.id);
    return owner === undefined ? undefined : reportRowSource(template, owner);
  }
  if (selection.section !== undefined && selection.section !== 'row') {
    const owner = reportElementSelection(template, selection.bandId, parent.id);
    return owner === undefined ? undefined : reportRowSource(template, owner);
  }
  if (parent.source.scope !== 'row') return parent.source;
  const owner = reportElementSelection(template, selection.bandId, parent.id);
  const outer = owner === undefined ? undefined : reportRowSource(template, owner);
  return outer === undefined || outer.scope === 'fixed'
    ? undefined
    : { ...outer, listPath: `${outer.listPath}/*${parent.source.listPath}` };
}

/** Adding sections grows their owning containers without moving adjacent authored elements. */
export function fitReportContainers(
  template: WebReportTemplate,
  selection: ReportSelection,
): WebReportTemplate {
  const container = reportContainer(template, selection);
  const section = selection.section ?? 'row';
  const elements =
    container.parent?.type === 'repeater' && section !== 'row'
      ? (container.parent[section]?.elements ?? [])
      : container.elements;
  const height = Math.max(
    container.height ?? 0,
    ...elements.map(
      (element) =>
        element.y +
        (element.type === 'repeater' ? reportRepeaterTemplateHeight(element) : element.height),
    ),
  );
  if (height === container.height) return template;
  if (container.parent === undefined)
    return {
      ...template,
      bands: template.bands.map((band) =>
        band.id === selection.bandId ? { ...band, height } : band,
      ),
    };
  const parent = container.parent;
  const bands = template.bands.map((band) =>
    band.id !== selection.bandId
      ? band
      : {
          ...band,
          elements: mapReportElements(band.elements, (element) =>
            element.id !== parent.id || (element.type !== 'repeater' && element.type !== 'group')
              ? element
              : element.type === 'group' || section === 'row'
                ? { ...element, height }
                : { ...element, [section]: { ...element[section], height } },
          ),
        },
  );
  const next = { ...template, bands };
  const owner = reportElementSelection(next, selection.bandId, parent.id);
  return owner === undefined ? next : fitReportContainers(next, owner);
}
