import { componentRegistry, resolveInspectorLayoutProperty } from '@webrad/component-registry';
import type { ComponentNode, PageModel } from '@webrad/project-model';
import type { ReactElement } from 'react';
import type { DesignerMetrics } from './DesignerViewControls';

interface DesignerOverflowProps {
  page: PageModel;
  metrics: DesignerMetrics;
  onInspect: (id: string, member?: string) => void;
}

const layoutFields = new Set([
  'itemWidth',
  'itemHorizontalAnchor',
  'floatingHorizontalAnchor',
  'floatingAlignment',
  'containerMode',
]);

function editableFields(node: ComponentNode, page: PageModel, parent?: ComponentNode): Set<string> {
  const definition = componentRegistry.get(node.type);
  if (!definition) return new Set();
  const properties =
    definition.inspectorProperties?.(definition.properties, node, { document: page }) ??
    definition.properties;
  return new Set(
    properties
      .filter(
        (property) =>
          layoutFields.has(property.name) &&
          !resolveInspectorLayoutProperty(property, node, parent?.layout.container.mode).readOnly &&
          !property.readOnlyWhen?.(node.props),
      )
      .map(({ name }) => name),
  );
}

export function DesignerOverflow({
  page,
  metrics,
  onInspect,
}: DesignerOverflowProps): ReactElement {
  const nodes = new Map(page.components.map((component) => [component.id, component]));
  return (
    <section className="wr-responsive-overflow" aria-label="Components outside preview width">
      <h2>
        Outside {Math.round(metrics.width)} px ({metrics.overflow.length})
      </h2>
      {metrics.overflow.length === 0 ? (
        <p className="wr-responsive-hint">All visible components fit this width.</p>
      ) : (
        <ul>
          {metrics.overflow.map(({ id, left, right }) => {
            const node = nodes.get(id);
            if (!node) return null;
            const parent = node.parentId ? nodes.get(node.parentId) : undefined;
            const fields = editableFields(node, page, parent);
            const floating = node.props.placement === 'floating';
            const anchor = floating ? 'floatingHorizontalAnchor' : 'itemHorizontalAnchor';
            const parentLayout =
              !floating &&
              !fields.has(anchor) &&
              parent &&
              editableFields(parent, page).has('containerMode');
            const edges = [left ? `${left} px left` : '', right ? `${right} px right` : ''].filter(
              Boolean,
            );
            return (
              <li key={id} data-overflow-id={id}>
                <strong title={node.name}>{node.name}</strong>
                <span>{edges.join(' · ')}</span>
                <div>
                  <button
                    type="button"
                    onClick={() => onInspect(id, fields.has('itemWidth') ? 'itemWidth' : undefined)}
                  >
                    {fields.has('itemWidth') ? 'Responsive width' : 'Inspect'}
                  </button>
                  {fields.has(anchor) && (
                    <button type="button" onClick={() => onInspect(id, anchor)}>
                      Anchors
                    </button>
                  )}
                  {floating && !fields.has(anchor) && fields.has('floatingAlignment') && (
                    <button type="button" onClick={() => onInspect(id, 'floatingAlignment')}>
                      Floating alignment
                    </button>
                  )}
                  {parentLayout && parent && (
                    <button
                      type="button"
                      title={`Choose Align to parent on ${parent.name} to enable anchors`}
                      onClick={() => onInspect(parent.id, 'containerMode')}
                    >
                      Parent layout
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
