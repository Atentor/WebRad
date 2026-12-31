import {
  componentRegistry,
  resolveComponentDesignerPresentation,
} from '@webrad/component-registry';
import type { PageModel } from '@webrad/project-model';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import { designerEditCommandFromKey, type DesignerEditCommand } from '../workbench-commands';
import { useShortcuts } from '../shortcuts';
import { ComponentIcon } from './ComponentIcon';
import { Icon } from './Icon';
import { SidebarSearch } from './SidebarSearch';
import { WEBRAD_COMPONENT_DRAG_TYPE } from './ToolPalette';
import { getDesignerDragPayload } from './designer-drag-data';
import { sidebarMatches } from './sidebar-filter';
import { useDesignerDropFeedback } from './useDesignerDropFeedback';

interface NonvisualComponentsProps {
  readonly page: PageModel;
  readonly selectedIds: readonly string[];
  readonly revealSelection?: number;
  readonly onSelect: (ids: readonly string[], primaryId?: string) => void;
  readonly onActivate: (id: string) => void;
  readonly onInspect?: (id: string) => void;
  readonly onDelete: (id: string) => void;
  readonly onInsert: (type: string) => void;
  readonly onCancelInsertion: () => void;
  readonly onEditCommand: (command: DesignerEditCommand) => void;
}

function nonvisualDefinition(type: string) {
  const definition = componentRegistry.get(type);
  return definition && resolveComponentDesignerPresentation(definition) === 'tray'
    ? definition
    : undefined;
}

export function NonvisualComponents({
  page,
  selectedIds,
  revealSelection = 0,
  onSelect,
  onActivate,
  onInspect,
  onDelete,
  onInsert,
  onCancelInsertion,
  onEditCommand,
}: NonvisualComponentsProps): ReactElement {
  const { map } = useShortcuts();
  const dropFeedback = useDesignerDropFeedback<boolean>(page.id, onCancelInsertion);
  const [search, setSearch] = useState('');
  const primaryId = selectedIds.at(-1);
  const selectionKey = JSON.stringify([page.id, primaryId, revealSelection]);
  const [previousSelection, setPreviousSelection] = useState(selectionKey);
  const itemButtons = useRef(new Map<string, HTMLButtonElement>());
  const items = page.components.flatMap((node) => {
    const definition = nonvisualDefinition(node.type);
    return node.id !== page.rootComponentId && definition ? [{ node, definition }] : [];
  });
  const matches = items
    .filter(({ node, definition }) =>
      sidebarMatches(search, node.name, node.type, definition.displayName),
    )
    .sort((left, right) =>
      left.node.name.localeCompare(right.node.name, undefined, {
        sensitivity: 'base',
        numeric: true,
      }),
    );

  // A project search can explicitly reveal a selection hidden by the local filter.
  if (previousSelection !== selectionKey) {
    setPreviousSelection(selectionKey);
    if (
      search &&
      items.some(({ node }) => node.id === primaryId) &&
      !matches.some(({ node }) => node.id === primaryId)
    )
      setSearch('');
  }
  useLayoutEffect(() => {
    if (primaryId !== undefined)
      itemButtons.current.get(primaryId)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [page.id, primaryId, revealSelection]);

  const selectMatch = (index: number): void => {
    const id = matches[index]?.node.id;
    if (id === undefined) return;
    itemButtons.current.get(id)?.focus();
    onSelect([id], id);
  };

  const navigate = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    let target: number;
    switch (event.key) {
      case 'ArrowUp':
        target = Math.max(0, index - 1);
        break;
      case 'ArrowDown':
        target = Math.min(matches.length - 1, index + 1);
        break;
      case 'Home':
        target = 0;
        break;
      case 'End':
        target = matches.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    selectMatch(target);
  };

  return (
    <div
      className={`wr-nonvisual-components${dropFeedback.feedback ? ' wr-nonvisual-drop-active' : ''}`}
      onDragOver={(event) => {
        const transfer = event.dataTransfer;
        if (!Array.from(transfer.types).includes(WEBRAD_COMPONENT_DRAG_TYPE)) return;
        const payload = getDesignerDragPayload();
        const type =
          transfer.getData(WEBRAD_COMPONENT_DRAG_TYPE) ||
          (payload?.kind === 'component' ? payload.type : '');
        if (nonvisualDefinition(type) === undefined) return;
        event.preventDefault();
        transfer.dropEffect = 'copy';
        dropFeedback.show(true);
      }}
      onDragLeave={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        dropFeedback.clear();
      }}
      onDrop={(event) => {
        dropFeedback.clear();
        const type = event.dataTransfer.getData(WEBRAD_COMPONENT_DRAG_TYPE);
        if (nonvisualDefinition(type) === undefined) return;
        event.preventDefault();
        onInsert(type);
      }}
    >
      <SidebarSearch
        label="Search nonvisual components"
        clearLabel="Clear nonvisual component search"
        placeholder="Search by name or type"
        value={search}
        onChange={setSearch}
        onEnter={() => selectMatch(0)}
        count={matches.length}
        total={items.length}
      />
      {items.length === 0 ? (
        <p className="wr-nonvisual-empty">
          Use + in the palette to add a nonvisual component, or drag one here.
        </p>
      ) : matches.length === 0 ? (
        <p className="wr-nonvisual-empty" role="status">
          No matching components.
        </p>
      ) : (
        <ul
          className="wr-nonvisual-items"
          role="list"
          aria-label="Nonvisual Components"
          onKeyDown={(event) => {
            if (event.repeat || event.nativeEvent.isComposing) return;
            const command = designerEditCommandFromKey(event.nativeEvent, map);
            if (command === undefined) return;
            event.preventDefault();
            event.stopPropagation();
            onEditCommand(command);
          }}
        >
          {matches.map(({ node, definition }, index) => {
            const selected = selectedIds.includes(node.id);
            return (
              <li className={`wr-nonvisual-card${selected ? ' selected' : ''}`} key={node.id}>
                <button
                  type="button"
                  ref={(button) => {
                    if (button === null) itemButtons.current.delete(node.id);
                    else itemButtons.current.set(node.id, button);
                  }}
                  aria-pressed={selected}
                  aria-label={`${node.name}, ${definition.displayName}`}
                  className="wr-nonvisual-item"
                  data-nonvisual-component-id={node.id}
                  title={`${node.name}: ${node.type}. Double-click to activate.`}
                  onKeyDown={(event) => navigate(event, index)}
                  onClick={(event) => {
                    event.currentTarget.focus();
                    const next = event.shiftKey
                      ? selected
                        ? selectedIds.filter((id) => id !== node.id)
                        : [...selectedIds, node.id]
                      : [node.id];
                    onSelect(next, node.id);
                  }}
                  onDoubleClick={() => {
                    onSelect([node.id], node.id);
                    onActivate(node.id);
                  }}
                >
                  <span className="wr-nonvisual-item-icon" data-icon={definition.icon}>
                    <ComponentIcon icon={definition.icon} />
                  </span>
                  <span className="wr-nonvisual-item-text">
                    <strong>{node.name}</strong>
                    <small>{definition.displayName}</small>
                  </span>
                </button>
                {onInspect && (
                  <button
                    type="button"
                    className="wr-nonvisual-inspect"
                    aria-label={`Edit properties of ${node.name}`}
                    title={`Edit properties of ${node.name}`}
                    onClick={() => onInspect(node.id)}
                  >
                    <Icon name="sliders-horizontal" />
                  </button>
                )}
                <button
                  type="button"
                  className="wr-nonvisual-delete"
                  aria-label={`Delete ${node.name}`}
                  title={`Delete ${node.name}`}
                  onClick={(event) => {
                    event.currentTarget.focus();
                    onDelete(node.id);
                  }}
                >
                  <Icon name="delete" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
