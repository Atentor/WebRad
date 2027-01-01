import {
  defaultComponentRegistry,
  resolveComponentDesignerPresentation,
  type ComponentDefinition,
  type ComponentRegistry,
} from '@webrad/component-registry';
import {
  useId,
  useMemo,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import { ComponentIcon } from './ComponentIcon';
import { Icon } from './Icon';
import { Panel } from './Panel';
import { SidebarFoldButton, SidebarSearch } from './SidebarSearch';
import { hideNativeDesignerDragImage, setDesignerDragPayload } from './designer-drag-data';
import { sidebarMatches } from './sidebar-filter';
import { useSidebarListScroll } from './useSidebarListScroll';

export const WEBRAD_COMPONENT_DRAG_TYPE = 'application/x-webrad-component';
export const WEBRAD_REUSABLE_ELEMENT_DRAG_TYPE = 'application/x-webrad-reusable-element';

export interface ToolPaletteProps {
  selectedType?: string | null;
  onSelect: (componentType: string) => void;
  onInsert: (componentType: string) => void;
  allowNonvisual?: boolean;
  canInsert?: boolean;
  registry?: ComponentRegistry;
  compact?: boolean;
  destination?: string;
  placementWarning?: string;
}

interface PaletteCategory {
  readonly name: string;
  readonly components: readonly ComponentDefinition[];
}

function matchesSearch(definition: ComponentDefinition, query: string): boolean {
  return sidebarMatches(
    query,
    definition.palette.caption,
    definition.displayName,
    definition.palette.category,
    definition.type,
  );
}

function groupByCategory(
  definitions: readonly ComponentDefinition[],
  query: string,
  allowNonvisual: boolean,
): readonly PaletteCategory[] {
  const categories = new Map<string, ComponentDefinition[]>();
  for (const definition of definitions) {
    if (
      definition.type === 'WebPage' ||
      definition.type === 'WebReusableElement' ||
      (!allowNonvisual && resolveComponentDesignerPresentation(definition) === 'tray') ||
      !matchesSearch(definition, query)
    ) {
      continue;
    }
    const category = categories.get(definition.palette.category) ?? [];
    category.push(definition);
    categories.set(definition.palette.category, category);
  }
  return [...categories].map(([name, components]) => ({ name, components }));
}

function beginComponentDrag(
  event: DragEvent<HTMLButtonElement>,
  definition: ComponentDefinition,
): void {
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData(WEBRAD_COMPONENT_DRAG_TYPE, definition.type);
  event.dataTransfer.setData('text/plain', definition.type);
  setDesignerDragPayload({ kind: 'component', type: definition.type });
  hideNativeDesignerDragImage(event.dataTransfer);
}

export function ToolPalette({
  selectedType = null,
  onSelect,
  onInsert,
  allowNonvisual = true,
  canInsert = true,
  registry = defaultComponentRegistry,
  compact = false,
  destination,
  placementWarning,
}: ToolPaletteProps): ReactElement {
  const destinationId = useId();
  const [focusedType, setFocusedType] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const { ref: list, onScroll, resetScroll } = useSidebarListScroll(search);
  const [collapsed, setCollapsed] = useState(() => new Set<string>());
  const [searchCollapsed, setSearchCollapsed] = useState(() => new Set<string>());
  const collapsedCategories = search.trim() ? searchCollapsed : collapsed;
  const setCollapsedCategories = search.trim() ? setSearchCollapsed : setCollapsed;
  const definitions = registry.list();
  const active = definitions.find(({ type }) => type === (focusedType ?? selectedType));
  const target =
    active && resolveComponentDesignerPresentation(active) === 'tray'
      ? 'Nonvisual Components'
      : destination;
  const showDestination = compact && canInsert && target;
  const categories = useMemo(
    () => groupByCategory(definitions, search, allowNonvisual),
    [allowNonvisual, definitions, search],
  );
  const expandAll = categories.some(({ name }) => collapsedCategories.has(name));
  const toggleCategory = (category: string): void => {
    setCollapsedCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };
  const insert = (type: string): void => {
    if (!canInsert) return;
    onSelect(type);
    onInsert(type);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, type: string): void => {
    if (event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) insert(type);
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key) || !list.current) return;
    event.preventDefault();
    event.stopPropagation();
    const items = [...list.current.querySelectorAll<HTMLButtonElement>('.wr-palette-item')];
    const index = items.indexOf(event.currentTarget);
    if (event.key === 'Home') items[0]?.focus();
    else if (event.key === 'End') items.at(-1)?.focus();
    else items[index + (event.key === 'ArrowUp' ? -1 : 1)]?.focus();
  };
  const contents = (
    <>
      <SidebarSearch
        label="Search components"
        clearLabel="Clear component search"
        value={search}
        count={categories.reduce((total, group) => total + group.components.length, 0)}
        onChange={(value) => {
          setFocusedType(null);
          setSearch(value);
          setSearchCollapsed(new Set());
        }}
        onEnter={() => list.current?.querySelector<HTMLButtonElement>('.wr-palette-item')?.focus()}
      >
        {categories.length > 0 && (
          <SidebarFoldButton
            expand={expandAll}
            target="component categories"
            onClick={() => {
              setCollapsedCategories(new Set(expandAll ? [] : categories.map(({ name }) => name)));
              resetScroll();
            }}
          />
        )}
      </SidebarSearch>

      {showDestination && (
        <div className="wr-palette-target" role="status">
          <div id={destinationId}>
            {focusedType ? 'Enter inserts into' : 'Insert into'}
            <strong title={target}>{target}</strong>
          </div>
          {placementWarning && (
            <div className="wr-placement-warning">
              <Icon name="warning" />
              {placementWarning}
            </div>
          )}
        </div>
      )}

      <div
        ref={list}
        onScroll={onScroll}
        className="wr-palette-categories"
        role="group"
        aria-label="Components"
      >
        {categories.length === 0 ? (
          <div className="wr-palette-empty" role="status">
            No components match &ldquo;{search.trim()}&rdquo;.
          </div>
        ) : (
          categories.map((category) => {
            const expanded = !collapsedCategories.has(category.name);
            return (
              <section className="wr-palette-category" key={category.name}>
                <button
                  type="button"
                  className="wr-palette-category-header"
                  aria-expanded={expanded}
                  onClick={() => toggleCategory(category.name)}
                >
                  <span className="wr-palette-chevron" aria-hidden="true">
                    <Icon name={expanded ? 'chevron-down' : 'chevron-right'} />
                  </span>
                  <span>{category.name}</span>
                  <small>{category.components.length}</small>
                </button>

                {expanded && (
                  <div className="wr-palette-items">
                    {category.components.map((definition) => {
                      const selected = selectedType === definition.type;
                      const item = (
                        <button
                          type="button"
                          className={`wr-palette-item${selected ? ' selected' : ''}`}
                          key={definition.type}
                          data-palette-component-type={definition.type}
                          draggable={canInsert}
                          disabled={!canInsert}
                          aria-pressed={selected}
                          aria-keyshortcuts="Enter"
                          aria-describedby={showDestination ? destinationId : undefined}
                          title={
                            canInsert
                              ? `Select ${definition.displayName}; drag, double-click or press Enter to insert`
                              : 'Open a design to insert components'
                          }
                          onClick={() => onSelect(definition.type)}
                          onKeyDown={(event) => handleKeyDown(event, definition.type)}
                          onDoubleClick={() => insert(definition.type)}
                          onDragStart={(event) => {
                            onSelect(definition.type);
                            beginComponentDrag(event, definition);
                          }}
                          onDragEnd={() => setDesignerDragPayload(null)}
                        >
                          <span
                            className="wr-palette-item-icon"
                            data-icon={definition.icon}
                            aria-hidden="true"
                          >
                            <ComponentIcon icon={definition.icon} />
                          </span>
                          <span className="wr-palette-item-caption">
                            {definition.palette.caption}
                          </span>
                        </button>
                      );
                      if (!compact) return item;
                      const action = `Insert ${definition.palette.caption}`;
                      return (
                        <div
                          className="wr-palette-entry"
                          key={definition.type}
                          onFocus={() => setFocusedType(definition.type)}
                          onBlur={() => setFocusedType(null)}
                        >
                          {item}
                          {canInsert && (
                            <button
                              type="button"
                              className="wr-palette-insert"
                              aria-label={action}
                              aria-describedby={showDestination ? destinationId : undefined}
                              title={action}
                              onClick={(event) => {
                                if (event.detail < 2) insert(definition.type);
                              }}
                            >
                              <Icon name="plus" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </>
  );
  return compact ? (
    <section className="wr-tool-palette wr-tool-palette-compact" aria-label="Tool Palette">
      {contents}
    </section>
  ) : (
    <Panel title="Tool Palette" className="wr-tool-palette">
      {contents}
    </Panel>
  );
}
