import { useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { Icon } from './Icon';
import { SidebarFoldButton, SidebarSearch } from './SidebarSearch';
import type { useInspectorView } from './useInspectorView';

interface InspectorSection {
  readonly name: string;
  readonly count: number;
  readonly content: ReactNode;
}

interface InspectorSectionListProps {
  readonly id: string;
  readonly tabId: string;
  readonly view: ReturnType<typeof useInspectorView>;
  readonly sections: readonly InspectorSection[];
  readonly boundCount?: number;
  readonly hasDescriptions?: boolean;
  readonly related?: { readonly label: string; readonly open: () => void };
}

export function InspectorSectionList({
  id,
  tabId,
  view,
  sections,
  boundCount,
  hasDescriptions,
  related,
}: InspectorSectionListProps): ReactElement {
  const grid = useRef<HTMLDivElement>(null);
  const events = boundCount !== undefined;
  const noun = events ? 'events' : 'properties';
  const count = sections.reduce((sum, section) => sum + section.count, 0);
  const expand = sections.some(({ name }) => view.collapsed.has(name));
  const boundLabel = 'Show only events with handlers';
  const { selection, scroll, query, boundOnly } = view;
  useLayoutEffect(() => {
    const panel = grid.current;
    if (!panel) return;
    if (query.trim() || boundOnly) {
      panel.scrollTop = 0;
      return;
    }
    panel.scrollTop = scroll.current.selection === selection ? scroll.current.top : 0;
    return () => {
      scroll.current = { selection, top: panel.scrollTop };
    };
  }, [selection, scroll, query, boundOnly]);

  return (
    <div
      ref={grid}
      id={id}
      className="wr-inspector-grid"
      role="tabpanel"
      aria-labelledby={tabId}
      data-events={events || undefined}
      data-descriptions={view.showDescriptions || undefined}
    >
      <SidebarSearch
        label={events ? 'Search events' : 'Search properties'}
        clearLabel={events ? 'Clear event search' : 'Clear property search'}
        value={view.query}
        onChange={view.setQuery}
        count={count}
        onEnter={() => {
          if (!count && related) {
            related.open();
            return;
          }
          const editor = grid.current?.querySelector<HTMLElement>(
            'details[open] .wr-inspector-value :is(input, select, textarea, button):enabled:not([readonly])',
          );
          editor?.focus();
          if (editor instanceof HTMLInputElement && editor.type === 'text') editor.select();
        }}
      >
        {events && (
          <button
            type="button"
            className="wr-sidebar-tool wr-inspector-bound-filter"
            aria-label={boundLabel}
            title={boundLabel}
            aria-pressed={view.boundOnly}
            onClick={view.toggleBound}
          >
            <Icon name="link" />
            <span>Bound</span>
            {boundCount}
          </button>
        )}
        {hasDescriptions && (
          <button
            type="button"
            className="wr-sidebar-tool"
            aria-label="Show descriptions"
            title={view.showDescriptions ? 'Hide descriptions' : 'Show descriptions'}
            aria-pressed={view.showDescriptions}
            onClick={() => view.setShowDescriptions(!view.showDescriptions)}
          >
            <Icon name="info" />
          </button>
        )}
        {sections.length > 0 && (
          <SidebarFoldButton
            expand={expand}
            target="all sections"
            onClick={() => {
              const next = new Set(view.collapsed);
              for (const { name } of sections) {
                if (expand) next.delete(name);
                else next.add(name);
              }
              view.setCollapsed(next);
              if (grid.current) grid.current.scrollTop = 0;
            }}
          />
        )}
      </SidebarSearch>
      {related && (
        <button type="button" className="wr-inspector-related" onClick={related.open}>
          <span>{related.label}</span>
          <Icon name="chevron-right" />
        </button>
      )}
      {sections.length === 0 && !related && (
        <div className="wr-inspector-empty compact" role="status">
          {view.query.trim()
            ? `No ${noun} match your search.`
            : view.boundOnly
              ? 'No handlers assigned. Turn off the Bound filter to see all events.'
              : events
                ? 'No events available for this selection.'
                : 'No properties available for this selection.'}
        </div>
      )}
      {sections.map(({ name, count, content }) => (
        <details className="wr-inspector-category" key={name} open={!view.collapsed.has(name)}>
          <summary
            className="wr-inspector-category-title"
            data-count={count}
            onClick={(event) => {
              event.preventDefault();
              const next = new Set(view.collapsed);
              if (!next.delete(name)) next.add(name);
              view.setCollapsed(next);
            }}
          >
            <Icon name="chevron-right" />
            {name}
          </summary>
          {content}
        </details>
      ))}
    </div>
  );
}
