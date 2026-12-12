import { defaultComponentRegistry } from '@webrad/component-registry';
import type { ComponentStyleModel } from '@webrad/project-model';
import { useRef, useState, type ReactElement } from 'react';
import { ComponentIcon } from './ComponentIcon';
import { Icon } from './Icon';
import { Panel } from './Panel';

interface StyleComponentListProps {
  readonly styles: readonly ComponentStyleModel[];
  readonly selectedType: string;
  readonly onSelect: (type: string) => void;
}

export function StyleComponentList({
  styles,
  selectedType,
  onSelect,
}: StyleComponentListProps): ReactElement {
  const [search, setSearch] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const query = search.trim().toLocaleLowerCase();
  const definitions = defaultComponentRegistry
    .list()
    .filter((definition) => definition.visual && definition.supportsStyles !== false);
  const types = [
    ...new Set([
      ...definitions.map((definition) => definition.type),
      ...styles
        .map(({ componentType }) => componentType)
        .filter((type) => defaultComponentRegistry.get(type)?.supportsStyles !== false),
    ]),
  ];
  const components = types
    .map((type) => {
      const definition = defaultComponentRegistry.get(type);
      return { type, label: definition?.displayName ?? type, icon: definition?.icon };
    })
    .filter(({ label }) => label.toLocaleLowerCase().includes(query))
    .sort((left, right) => left.label.localeCompare(right.label));

  return (
    <Panel title="Style components" className="wr-style-components">
      <div className="wr-palette-search wr-palette-search-compact">
        <span className="wr-palette-search-icon" aria-hidden="true">
          <Icon name="search" />
        </span>
        <input
          ref={searchInput}
          type="search"
          aria-label="Search style components"
          placeholder="Search components..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          spellCheck={false}
        />
        {search.length > 0 && (
          <button
            type="button"
            className="wr-palette-clear"
            aria-label="Clear style component search"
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
      <div className="wr-style-components-results">
        <div className="wr-style-list" role="listbox" aria-label="Style components">
          {components.map(({ type, label, icon }) => (
            <button
              key={type}
              type="button"
              role="option"
              data-style-component-type={type}
              aria-selected={selectedType === type}
              className={selectedType === type ? 'selected' : ''}
              onClick={() => onSelect(type)}
            >
              <span className="wr-style-component-glyph" aria-hidden="true">
                <ComponentIcon icon={icon} />
              </span>
              <span>
                <strong>{label}</strong>
              </span>
            </button>
          ))}
        </div>
        {components.length === 0 && (
          <p className="wr-style-components-empty" role="status">
            No matching components.
          </p>
        )}
      </div>
    </Panel>
  );
}
