import {
  componentRegistry,
  resolveComponentDesignerPresentation,
} from '@webrad/component-registry';
import type { PageModel } from '@webrad/project-model';
import { useRef, useState, type ReactElement } from 'react';
import { designerEditCommandFromKey, type DesignerEditCommand } from '../workbench-commands';
import { ComponentIcon } from './ComponentIcon';
import { Icon } from './Icon';
import { WEBRAD_COMPONENT_DRAG_TYPE } from './ToolPalette';
import { getDesignerDragPayload } from './designer-drag-data';
import { useDesignerDropFeedback } from './useDesignerDropFeedback';

interface NonvisualComponentsProps {
  readonly page: PageModel;
  readonly selectedIds: readonly string[];
  readonly onSelect: (ids: readonly string[], primaryId?: string) => void;
  readonly onActivate: (id: string) => void;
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
  onSelect,
  onActivate,
  onDelete,
  onInsert,
  onCancelInsertion,
  onEditCommand,
}: NonvisualComponentsProps): ReactElement {
  const dropFeedback = useDesignerDropFeedback<boolean>(page.id, onCancelInsertion);
  const [search, setSearch] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const query = search.trim().toLocaleLowerCase();
  const items = page.components.flatMap((node) => {
    const definition = nonvisualDefinition(node.type);
    return node.id !== page.rootComponentId && definition ? [{ node, definition }] : [];
  });
  const matches = items
    .filter(({ node }) => node.name.toLocaleLowerCase().includes(query))
    .sort((left, right) =>
      left.node.name.localeCompare(right.node.name, undefined, {
        sensitivity: 'base',
        numeric: true,
      }),
    );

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
      <div className="wr-palette-search wr-palette-search-compact">
        <span className="wr-palette-search-icon" aria-hidden="true">
          <Icon name="search" />
        </span>
        <input
          ref={searchInput}
          type="search"
          aria-label="Search nonvisual components"
          placeholder="Search by name..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          spellCheck={false}
        />
        {search.length > 0 && (
          <button
            type="button"
            className="wr-palette-clear"
            aria-label="Clear nonvisual component search"
            title="Clear search"
            onClick={() => {
              searchInput.current?.focus();
              setSearch('');
            }}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="wr-nonvisual-empty">
          Drag a nonvisual component here or double-click it in the palette.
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
            const command = designerEditCommandFromKey(event);
            if (command === undefined) return;
            event.preventDefault();
            event.stopPropagation();
            onEditCommand(command);
          }}
        >
          {matches.map(({ node, definition }) => {
            const selected = selectedIds.includes(node.id);
            return (
              <li className={`wr-nonvisual-card${selected ? ' selected' : ''}`} key={node.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${node.name}, ${definition.displayName}`}
                  className="wr-nonvisual-item"
                  data-nonvisual-component-id={node.id}
                  title={`${node.name}: ${node.type}. Double-click to activate.`}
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
