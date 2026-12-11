import {
  componentRegistry,
  resolveInspectorLayoutProperty,
  type ComponentPropertyDefinition,
  type CreateRegisteredComponentOptions,
} from '@webrad/component-registry';
import {
  AddComponentCommand,
  ChangeLayoutPropertyCommand,
  ChangePropertyCommand,
} from '@webrad/designer';
import {
  applyDefaultComponentStyle,
  type ComponentNode,
  type ComponentStyleModel,
  type PageModel,
} from '@webrad/project-model';
import { responsiveLayoutPropertyReference } from './layout-property';

export function addDocumentComponent(
  page: PageModel,
  styles: readonly ComponentStyleModel[],
  type: string,
  parent: ComponentNode,
  options: Pick<
    CreateRegisteredComponentOptions,
    'name' | 'x' | 'y' | 'width' | 'height' | 'props'
  >,
  registry = componentRegistry,
): { page: PageModel; node: ComponentNode } {
  if (type === 'WebPage') throw new Error('WebPage can only be used as a document root.');
  if (!registry.require(parent.type).canHaveChildren) {
    throw new Error(`${parent.name} cannot contain components.`);
  }
  const node = applyDefaultComponentStyle(
    registry.createComponent(type, {
      ...options,
      existingNames: page.components,
      parentId: parent.id,
    }),
    styles,
  );
  return { page: new AddComponentCommand(node, { parentId: parent.id }).execute(page), node };
}

export function resolveDocumentProperty(
  page: PageModel,
  node: ComponentNode,
  property: ComponentPropertyDefinition,
): ComponentPropertyDefinition {
  const parent = page.components.find((item) => item.id === node.parentId);
  return resolveInspectorLayoutProperty(property, node, parent?.layout.container.mode);
}

export function isWritableDocumentProperty(property: ComponentPropertyDefinition): boolean {
  return (
    property.readOnly !== true &&
    property.source !== 'node' &&
    property.source !== 'page' &&
    property.type !== 'designer-action' &&
    property.type !== 'page-parameters'
  );
}

export function assertDocumentPropertyValue(
  node: ComponentNode,
  property: ComponentPropertyDefinition,
  value: unknown,
): void {
  if (!isWritableDocumentProperty(property) || property.readOnlyWhen?.(node.props)) {
    throw new Error(`"${property.name}" is not an editable property of ${node.name}.`);
  }
  const bounds = property.source === 'bounds' || property.layoutCoordinate !== undefined;
  if (
    (bounds && (typeof value !== 'number' || !Number.isFinite(value))) ||
    (bounds && (property.name === 'width' || property.name === 'height') && Number(value) <= 0) ||
    (property.type === 'number' &&
      !(value === null && property.nullable) &&
      (typeof value !== 'number' || !Number.isFinite(value))) ||
    property.validateValue?.(value) === false
  ) {
    throw new Error(`Invalid value for "${property.name}".`);
  }
}

/** Apply a resolved Inspector property to its persisted field. */
export function setDocumentProperty(
  page: PageModel,
  node: ComponentNode,
  property: ComponentPropertyDefinition,
  value: unknown,
): PageModel {
  assertDocumentPropertyValue(node, property, value);
  const replace = (updated: ComponentNode): PageModel => ({
    ...page,
    components: page.components.map((item) => (item.id === node.id ? updated : item)),
  });
  const changeBounds = (field: string): PageModel =>
    replace({ ...node, bounds: { ...node.bounds, [field]: value } });

  if (node.id === page.rootComponentId) {
    if (property.name === 'caption') {
      if (typeof value !== 'string') throw new Error('A document caption must be text.');
      return { ...replace({ ...node, props: { ...node.props, caption: value } }), caption: value };
    }
    if (property.name === 'width' || property.name === 'height') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        throw new Error('Document dimensions must be positive numbers.');
      }
      return { ...changeBounds(property.name), [property.name]: value };
    }
  }
  if (property.source === 'bounds') return changeBounds(property.name);
  if (property.source === 'layout-container' || property.source === 'layout-item') {
    const reference = responsiveLayoutPropertyReference(property);
    if (!reference) throw new Error('The registered layout property has no persisted field.');
    return reference.target === 'bounds'
      ? changeBounds(reference.field)
      : new ChangeLayoutPropertyCommand(node.id, reference.target, reference.field, value).execute(
          page,
        );
  }
  const updated = new ChangePropertyCommand(node.id, property.name, value).execute(page);
  if (
    property.type !== 'color' ||
    !['backgroundColor', 'borderColor', 'color'].includes(property.name)
  ) {
    return updated;
  }
  const previous = node.props.webradPaintOverrides;
  const overrides = Array.isArray(previous)
    ? previous.filter((item): item is string => typeof item === 'string')
    : [];
  return new ChangePropertyCommand(node.id, 'webradPaintOverrides', [
    ...new Set([...overrides, property.name]),
  ]).execute(updated);
}
