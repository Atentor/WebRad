import {
  componentRegistry,
  resolveComponentDesignerPresentation,
} from '@webrad/component-registry';
import {
  normalizeRepeatingGroupConfiguration,
  type Bounds,
  type ComponentNode,
  type PageModel,
} from '@webrad/project-model';
import { projectRepeatingGroupRowStyle } from '@webrad/runtime';
import { measureDesignerChildrenHost } from './designer-host-geometry';

export function designerInsertionSiblings(
  parent: ComponentNode,
  page: PageModel,
  surface: HTMLElement | null,
  scale: number,
): Bounds[] {
  const siblings = page.components.filter((node) => {
    if (node.parentId !== parent.id) return false;
    const definition = componentRegistry.get(node.type);
    return definition && resolveComponentDesignerPresentation(definition) === 'canvas';
  });
  const host = measureDesignerChildrenHost(surface, parent.id, scale);
  if (!surface || !host) return siblings.map((node) => node.bounds);
  const elements = new Map(
    Array.from(
      surface.querySelectorAll<HTMLElement>('[data-designer-node-id]'),
      (element) => [element.dataset.designerNodeId, element] as const,
    ),
  );
  const origin = surface.getBoundingClientRect();
  return siblings.flatMap((node) => {
    const element = elements.get(node.id);
    if (!element) return [node.bounds];
    if (element.getClientRects().length === 0) return [];
    const rect = element.getBoundingClientRect();
    return [
      {
        x: Math.round((rect.left - origin.left) / scale - host.origin.x),
        y: Math.round((rect.top - origin.top) / scale - host.origin.y),
        width: Math.round(rect.width / scale),
        height: Math.round(rect.height / scale),
      },
    ];
  });
}

/** A repeating template accepts children inside one row, independently of the list height. */
export function designerInsertionBounds(
  parent: ComponentNode,
  page: PageModel,
  surface: HTMLElement | null,
  scale: number,
): Pick<Bounds, 'width' | 'height'> {
  const measured = measureDesignerChildrenHost(surface, parent.id, scale);
  if (measured !== undefined) return measured.bounds;
  if (componentRegistry.get(parent.type)?.designerChildHost !== 'repeating-row') {
    const container = parent.layout.container;
    if (container.mode !== 'fixed' && container.mode !== 'align-to-parent') return parent.bounds;
    return {
      width: Math.max(0, parent.bounds.width - container.paddingLeft - container.paddingRight),
      height: Math.max(0, parent.bounds.height - container.paddingTop - container.paddingBottom),
    };
  }
  const configuration = normalizeRepeatingGroupConfiguration(parent.props.repeatingGroupConfig);
  const childrenBounds = page.components
    .filter((component) => component.parentId === parent.id)
    .map((component) => component.bounds);
  const rowStyle = projectRepeatingGroupRowStyle(configuration, parent.layout, childrenBounds);
  const projectedHeight = Number.parseFloat(rowStyle.height ?? '');
  return {
    width: parent.bounds.width,
    height: Number.isFinite(projectedHeight) ? projectedHeight : configuration.minRowHeight,
  };
}
