import {
  defaultComponentRegistry,
  resolveComponentDesignerPresentation,
  type ComponentRegistry,
} from '@webrad/component-registry';
import type { ComponentNode, PageModel } from '@webrad/project-model';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import { designerEditCommandFromKey, type DesignerEditCommand } from '../workbench-commands';
import { ComponentIcon } from './ComponentIcon';
import { Icon } from './Icon';

export interface ElementTreeProps {
  readonly page: PageModel | null;
  readonly selectedIds: readonly string[];
  readonly revealSelection?: number;
  readonly onSelect: (ids: readonly string[], primaryId?: string) => void;
  readonly registry?: ComponentRegistry;
  readonly onEditCommand?: (command: DesignerEditCommand) => void;
  readonly onReorderComponents?: (
    parentId: string,
    componentIds: readonly string[],
    beforeComponentId: string | null,
  ) => void;
  readonly onReparentComponent?: (
    componentId: string,
    parentId: string,
    beforeComponentId: string | null,
  ) => void;
}

const ELEMENT_DRAG_TYPE = 'application/x-webrad-element';

interface ElementDropIndicator {
  readonly pageId: string;
  readonly targetId: string;
  readonly edge: 'before' | 'after' | 'inside';
}

interface ElementRow {
  readonly node: ComponentNode;
  readonly depth: number;
  readonly ancestors: readonly string[];
  readonly hasChildren: boolean;
}

/** Project child order, rather than position or name, determines the hierarchy. */
function elementRows(page: PageModel | null): readonly ElementRow[] {
  if (page === null) return [];
  const nodes = new Map(page.components.map((node) => [node.id, node]));
  const rows: ElementRow[] = [];
  const visited = new Set<string>();
  const visit = (id: string, ancestors: readonly string[]): void => {
    const node = nodes.get(id);
    if (node === undefined || visited.has(id)) return;
    visited.add(id);
    rows.push({
      node,
      depth: ancestors.length,
      ancestors,
      hasChildren: node.children.some((child) => nodes.has(child)),
    });
    for (const child of node.children) visit(child, [...ancestors, id]);
  };
  visit(page.rootComponentId, []);
  return rows;
}

interface SelectionModifiers {
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

export function ElementTree({
  page,
  selectedIds,
  revealSelection = 0,
  onSelect,
  registry = defaultComponentRegistry,
  onEditCommand,
  onReorderComponents,
  onReparentComponent,
}: ElementTreeProps): ReactElement {
  const [searchState, setSearchState] = useState({ value: '', selection: '' });
  // A collapse applies to the selection at that moment. A later canvas selection
  // reveals its ancestors without an effect that writes model-derived state.
  const [collapsed, setCollapsed] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [focused, setFocused] = useState<{ id: string; selectionKey: string } | null>(null);
  const [dropIndicator, setDropIndicator] = useState<ElementDropIndicator | null>(null);
  const dragSource = useRef<{ pageId: string; id: string; parentId: string } | null>(null);
  const anchorId = useRef<string | null>(null);
  const rowElements = useRef(new Map<string, HTMLDivElement>());
  const listElement = useRef<HTMLDivElement>(null);
  const pendingReveal = useRef(false);
  const selectionKey = JSON.stringify(selectedIds);
  const collapseKey = `${selectionKey}:${revealSelection}`;
  const rows = useMemo(() => elementRows(page), [page]);
  const nodes = useMemo(() => new Map(rows.map(({ node }) => [node.id, node])), [rows]);
  const primaryId = selectedIds.at(-1);
  const searchSelection = JSON.stringify([page?.id, selectionKey, revealSelection]);
  let search = searchState.value;
  if (searchState.selection !== searchSelection) {
    const previousQuery = search.trim().toLocaleLowerCase();
    const selectionMatches = rows.some((row) => {
      if (row.node.id !== primaryId && !row.ancestors.includes(primaryId ?? '')) return false;
      const definition = registry.get(row.node.type);
      return [row.node.name, row.node.type, definition?.displayName ?? ''].some((value) =>
        value.toLocaleLowerCase().includes(previousQuery),
      );
    });
    if (primaryId !== undefined && previousQuery.length > 0 && !selectionMatches) search = '';
    setSearchState({ value: search, selection: searchSelection });
  }
  const query = search.trim().toLocaleLowerCase();
  const selectedAncestors = new Set(
    rows.filter((row) => selectedIds.includes(row.node.id)).flatMap((row) => row.ancestors),
  );
  const isExpanded = (id: string): boolean =>
    query.length > 0 ||
    !collapsed.has(id) ||
    (selectedAncestors.has(id) && collapsed.get(id) !== collapseKey);

  const matches = new Set<string>();
  for (const row of rows) {
    const definition = registry.get(row.node.type);
    if (
      query.length === 0 ||
      [row.node.name, row.node.type, definition?.displayName ?? ''].some((value) =>
        value.toLocaleLowerCase().includes(query),
      )
    ) {
      matches.add(row.node.id);
      for (const ancestor of row.ancestors) matches.add(ancestor);
    }
  }
  const visibleRows = rows.filter(
    (row) => matches.has(row.node.id) && row.ancestors.every(isExpanded),
  );
  const indicator = dropIndicator?.pageId === page?.id ? dropIndicator : null;
  let indicatorId = indicator?.targetId;
  if (indicator?.edge === 'after') {
    // An expanded container moves with its subtree.
    indicatorId = visibleRows
      .filter(
        (row) => row.node.id === indicator.targetId || row.ancestors.includes(indicator.targetId),
      )
      .at(-1)?.node.id;
  }
  const focusedId = focused?.selectionKey === collapseKey ? focused.id : null;
  const activeId =
    (visibleRows.some((row) => row.node.id === focusedId) ? focusedId : null) ??
    [...selectedIds].reverse().find((id) => visibleRows.some((row) => row.node.id === id)) ??
    visibleRows[0]?.node.id;

  useLayoutEffect(() => {
    pendingReveal.current = primaryId !== undefined;
  }, [page?.id, primaryId, revealSelection, selectionKey]);

  useLayoutEffect(() => {
    if (!pendingReveal.current || primaryId === undefined) return;
    const row = rowElements.current.get(primaryId);
    const list = listElement.current;
    if (row === undefined || list === null) return;
    const rowBounds = row.getBoundingClientRect();
    const listBounds = list.getBoundingClientRect();
    if (rowBounds.top < listBounds.top) list.scrollTop += rowBounds.top - listBounds.top;
    else if (rowBounds.bottom > listBounds.bottom)
      list.scrollTop += rowBounds.bottom - listBounds.bottom;
    pendingReveal.current = false;
  });

  const toggleExpanded = (id: string): void => {
    const expanded = isExpanded(id);
    setCollapsed((current) => {
      const next = new Map(current);
      if (expanded) next.set(id, collapseKey);
      else next.delete(id);
      return next;
    });
  };

  const select = (id: string, modifiers: SelectionModifiers): void => {
    if (modifiers.shiftKey) {
      const anchorIndex = visibleRows.findIndex(
        (row) => row.node.id === (anchorId.current ?? selectedIds.at(-1)),
      );
      const targetIndex = visibleRows.findIndex((row) => row.node.id === id);
      if (anchorIndex >= 0 && targetIndex >= 0) {
        const range = visibleRows
          .slice(Math.min(anchorIndex, targetIndex), Math.max(anchorIndex, targetIndex) + 1)
          .map((row) => row.node.id);
        const ids =
          modifiers.ctrlKey || modifiers.metaKey ? [...new Set([...selectedIds, ...range])] : range;
        onSelect(ids, id);
        return;
      }
    }
    anchorId.current = id;
    if (modifiers.ctrlKey || modifiers.metaKey) {
      const ids = selectedIds.includes(id)
        ? selectedIds.filter((selected) => selected !== id)
        : [...selectedIds, id];
      onSelect(ids, ids.includes(id) ? id : ids.at(-1));
    } else {
      onSelect([id], id);
    }
  };

  const focusRow = (id: string | undefined): void => {
    if (id === undefined) return;
    setFocused({ id, selectionKey: collapseKey });
    rowElements.current.get(id)?.focus();
  };

  const clearDrag = (): void => {
    dragSource.current = null;
    setDropIndicator(null);
  };

  const resolveDropPosition = (
    event: DragEvent<HTMLDivElement>,
    row: ElementRow,
    rowParent: ComponentNode | undefined,
  ) => {
    const source = dragSource.current;
    if (
      source === null ||
      page === null ||
      page.id !== source.pageId ||
      !event.dataTransfer.types.includes(ELEMENT_DRAG_TYPE)
    ) {
      return undefined;
    }
    const dragged = nodes.get(source.id);
    if (dragged?.parentId !== source.parentId || row.node.id === source.id) return undefined;

    const bounds = event.currentTarget.getBoundingClientRect();
    const offset = event.clientY - bounds.top;
    const inside =
      onReparentComponent !== undefined &&
      registry.get(row.node.type)?.canHaveChildren === true &&
      (rowParent === undefined ||
        (offset >= bounds.height / 3 && offset < (bounds.height * 2) / 3));
    const parent = inside ? row.node : rowParent;
    if (parent === undefined || row.ancestors.includes(source.id)) return undefined;

    const sameParent = parent.id === source.parentId;
    if (sameParent ? onReorderComponents === undefined : onReparentComponent === undefined)
      return undefined;
    const definition = registry.get(dragged.type);
    if (
      !sameParent &&
      parent.id !== page.rootComponentId &&
      (definition === undefined || resolveComponentDesignerPresentation(definition) !== 'canvas')
    ) {
      return undefined;
    }
    const after = offset >= bounds.height / 2;
    const insertionIndex = inside
      ? parent.children.length
      : parent.children.indexOf(row.node.id) + (after ? 1 : 0);
    if (sameParent) {
      const sourceIndex = parent.children.indexOf(source.id);
      if (insertionIndex === sourceIndex || insertionIndex === sourceIndex + 1) return undefined;
    }
    const indicator: ElementDropIndicator = {
      pageId: source.pageId,
      targetId: row.node.id,
      edge: inside ? 'inside' : after ? 'after' : 'before',
    };
    return {
      parentId: parent.id,
      sourceId: source.id,
      sameParent,
      beforeComponentId: parent.children[insertionIndex] ?? null,
      indicator,
    };
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>, row: ElementRow): void => {
    const editCommand = designerEditCommandFromKey(event);
    if (editCommand !== undefined && onEditCommand !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      onEditCommand(editCommand);
      return;
    }

    const index = visibleRows.findIndex((candidate) => candidate.node.id === row.node.id);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      focusRow(visibleRows[Math.max(0, Math.min(visibleRows.length - 1, index + offset))]?.node.id);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (row.hasChildren && !isExpanded(row.node.id)) toggleExpanded(row.node.id);
      else if (row.hasChildren) focusRow(visibleRows[index + 1]?.node.id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (row.hasChildren && isExpanded(row.node.id)) toggleExpanded(row.node.id);
      else focusRow(row.ancestors.at(-1));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      focusRow(event.key === 'Home' ? visibleRows[0]?.node.id : visibleRows.at(-1)?.node.id);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(row.node.id, event);
    }
  };

  return (
    <section className="wr-element-tree" aria-label="Elements">
      <div className="wr-element-search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Search elements"
          placeholder="Search elements"
          value={search}
          onChange={(event) =>
            setSearchState({ value: event.target.value, selection: searchSelection })
          }
          spellCheck={false}
        />
      </div>
      <div
        ref={listElement}
        className="wr-element-list"
        role="tree"
        aria-label="Page elements"
        aria-multiselectable="true"
      >
        {visibleRows.map((row) => {
          const definition = registry.get(row.node.type);
          const parent = nodes.get(row.ancestors.at(-1) ?? '');
          const draggable =
            parent !== undefined &&
            (onReparentComponent !== undefined ||
              (onReorderComponents !== undefined && parent.children.length > 1));
          const selected = selectedIds.includes(row.node.id);
          const expanded = isExpanded(row.node.id);
          const hidden = row.node.props.visible === false;
          const tray =
            definition !== undefined && resolveComponentDesignerPresentation(definition) === 'tray';
          return (
            <div
              key={row.node.id}
              ref={(element) => {
                if (element === null) rowElements.current.delete(row.node.id);
                else rowElements.current.set(row.node.id, element);
              }}
              role="treeitem"
              aria-label={row.node.name}
              aria-level={row.depth + 1}
              aria-selected={selected}
              aria-expanded={row.hasChildren ? expanded : undefined}
              tabIndex={activeId === row.node.id ? 0 : -1}
              className={`wr-element-row${selected ? ' selected' : ''}${tray ? ' tray' : ''}`}
              style={{ paddingLeft: 10 + row.depth * 16 }}
              title={`${row.node.name} · ${definition?.displayName ?? row.node.type}`}
              data-component-id={row.node.id}
              data-drop-edge={indicatorId === row.node.id ? indicator?.edge : undefined}
              draggable={draggable}
              onDragStart={(event) => {
                if (!draggable || page === null || parent === undefined) {
                  event.preventDefault();
                  return;
                }
                dragSource.current = { pageId: page.id, id: row.node.id, parentId: parent.id };
                event.dataTransfer.setData(ELEMENT_DRAG_TYPE, row.node.id);
                event.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(event) => {
                if (dragSource.current === null) return;
                const position = resolveDropPosition(event, row, parent);
                if (position === undefined) {
                  setDropIndicator(null);
                  return;
                }
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                setDropIndicator((current) =>
                  current?.pageId === position.indicator.pageId &&
                  current.targetId === position.indicator.targetId &&
                  current.edge === position.indicator.edge
                    ? current
                    : position.indicator,
                );
              }}
              onDragLeave={(event) => {
                if (
                  event.relatedTarget instanceof Node &&
                  event.currentTarget.contains(event.relatedTarget)
                ) {
                  return;
                }
                setDropIndicator((current) => (current?.targetId === row.node.id ? null : current));
              }}
              onDrop={(event) => {
                const position = resolveDropPosition(event, row, parent);
                clearDrag();
                if (
                  position === undefined ||
                  event.dataTransfer.getData(ELEMENT_DRAG_TYPE) !== position.sourceId
                ) {
                  return;
                }
                event.preventDefault();
                if (position.sameParent) {
                  onReorderComponents?.(
                    position.parentId,
                    [position.sourceId],
                    position.beforeComponentId,
                  );
                } else {
                  onReparentComponent?.(
                    position.sourceId,
                    position.parentId,
                    position.beforeComponentId,
                  );
                }
                if (position.indicator.edge === 'inside' && !expanded) toggleExpanded(row.node.id);
                focusRow(position.sourceId);
              }}
              onDragEnd={clearDrag}
              onFocus={() => setFocused({ id: row.node.id, selectionKey: collapseKey })}
              onClick={(event) => {
                focusRow(row.node.id);
                select(row.node.id, event);
              }}
              onKeyDown={(event) => handleKeyDown(event, row)}
            >
              {row.hasChildren ? (
                <button
                  type="button"
                  className="wr-element-chevron"
                  tabIndex={-1}
                  aria-label={`${expanded ? 'Collapse' : 'Expand'} ${row.node.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleExpanded(row.node.id);
                    focusRow(row.node.id);
                  }}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <Icon name={expanded ? 'chevron-down' : 'chevron-right'} />
                </button>
              ) : (
                <span className="wr-element-chevron" aria-hidden="true" />
              )}
              <span className="wr-element-icon" aria-hidden="true">
                <ComponentIcon icon={definition?.icon} />
              </span>
              <span className="wr-element-name">{row.node.name}</span>
              {hidden && (
                <span className="wr-element-status" title="Hidden at runtime">
                  <Icon name="eye-off" />
                </span>
              )}
            </div>
          );
        })}
      </div>
      {visibleRows.length === 0 && (
        <div className="wr-element-empty">
          {page === null ? 'Open a page to view its elements.' : 'No elements match your search.'}
        </div>
      )}
    </section>
  );
}
