import {
  GRAPHQL_SELECTION_MAX_DEPTH,
  describeGraphQLSelectionFields,
  describeGraphQLSelectionPath,
  searchGraphQLSelectionFields,
  type GraphQLSchema,
  type GraphQLSelectionTreeField,
} from '@webrad/project-model';
import type { WebGraphQLOperationKind } from '@webrad/runtime';
import { useMemo, useState, type ReactElement } from 'react';
import { Icon } from './Icon';

interface RestGoGraphQLSelectionTreeProps {
  readonly schema: GraphQLSchema;
  readonly rootField: string;
  readonly table: string;
  readonly kind: WebGraphQLOperationKind;
  readonly selectionPaths: readonly string[];
  readonly onChange: (selectionPaths: readonly string[]) => void;
}

function pathAncestors(paths: readonly string[]): Set<string> {
  const ancestors = new Set<string>();
  for (const path of paths) {
    const parts = path.split('.');
    for (let index = 1; index < parts.length; index++) {
      ancestors.add(parts.slice(0, index).join('.'));
    }
  }
  return ancestors;
}

export function RestGoGraphQLSelectionTree({
  schema,
  rootField,
  table,
  kind,
  selectionPaths,
  onChange,
}: RestGoGraphQLSelectionTreeProps): ReactElement {
  const selectedFields = useMemo(
    () =>
      selectionPaths.map((path) => ({
        path,
        field: describeGraphQLSelectionPath(schema, rootField, kind, path),
      })),
    [kind, rootField, schema, selectionPaths],
  );
  const collectionSelectionPaths = selectedFields
    .filter(({ path }) => {
      const parts = path.split('.');
      return parts.some(
        (_, index) =>
          describeGraphQLSelectionPath(schema, rootField, kind, parts.slice(0, index + 1).join('.'))
            ?.isCollection,
      );
    })
    .map(({ path }) => path);
  const hasSelectedCollections = collectionSelectionPaths.length > 0;
  const [showCollections, setShowCollections] = useState(hasSelectedCollections);
  const [search, setSearch] = useState('');
  const [expandedPaths, setExpandedPaths] = useState<ReadonlySet<string>>(() =>
    pathAncestors(selectionPaths),
  );
  const searchResult = useMemo(
    () => searchGraphQLSelectionFields(schema, rootField, kind, search),
    [kind, rootField, schema, search],
  );
  const fieldsAt = (parentPath: string): readonly GraphQLSelectionTreeField[] => {
    return describeGraphQLSelectionFields(schema, rootField, kind, parentPath);
  };

  const containsHiddenCollection = (path: string): boolean => {
    let parentPath = '';
    const parts = path.split('.');
    for (const [index, part] of parts.entries()) {
      const field = fieldsAt(parentPath).find((candidate) => candidate.name === part);
      if (!field) return false;
      if (!showCollections && field.isCollection) return true;
      if (index < parts.length - 1 && field.selectionKind === 'field') return false;
      parentPath = field.path;
    }
    return false;
  };
  const visibleSearchPaths = search.trim()
    ? searchResult.paths.filter((path) => !containsHiddenCollection(path))
    : [];
  const searchAncestors = pathAncestors(visibleSearchPaths);
  const searchPathSet = new Set([...visibleSearchPaths, ...searchAncestors]);
  const openPaths = new Set([...expandedPaths, ...searchAncestors]);

  const materializedPaths = new Set<string>();
  function collectMaterialized(parentPath: string): void {
    for (const field of fieldsAt(parentPath)) {
      if (!field.expandable || (field.isCollection && !showCollections)) continue;
      materializedPaths.add(field.path);
      if (openPaths.has(field.path)) collectMaterialized(field.path);
    }
  }
  collectMaterialized('');

  const selectedPathSet = new Set(selectionPaths);
  const selectedDescendantPaths = pathAncestors(selectionPaths);
  const unavailablePaths = selectedFields
    .filter(({ field, path }) => !field || path.split('.').length - 1 > GRAPHQL_SELECTION_MAX_DEPTH)
    .map(({ path }) => ({
      path,
      reason:
        path.split('.').length - 1 > GRAPHQL_SELECTION_MAX_DEPTH
          ? 'Beyond tree depth limit'
          : 'Unavailable',
    }));
  const hiddenCollectionCount = showCollections ? 0 : collectionSelectionPaths.length;
  const hasVisibleMatches = visibleSearchPaths.length > 0;

  const toggleSelection = (path: string, checked: boolean): void => {
    onChange(
      checked
        ? [...new Set([...selectionPaths, path])]
        : selectionPaths.filter((selected) => selected !== path),
    );
  };

  const toggleExpanded = (path: string): void => {
    setExpandedPaths((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const selectCurrentScalars = (parentPath: string): void => {
    const scalars = fieldsAt(parentPath)
      .filter((field) => field.selectionKind === 'field')
      .map(({ path }) => path);
    onChange([...new Set([...selectionPaths, ...scalars])]);
  };

  const renderFields = (fields: readonly GraphQLSelectionTreeField[]) => {
    const visibleFields = fields.filter((field) => {
      if (field.isCollection && !showCollections) return false;
      return !search.trim() || searchPathSet.has(field.path);
    });
    return visibleFields.map((field) => {
      const relationship = field.selectionKind !== 'field';
      const expanded = openPaths.has(field.path);
      const selected = selectedPathSet.has(field.path);
      const children = relationship && expanded && field.expandable ? fieldsAt(field.path) : [];
      const hasSelectedDescendant = selectedDescendantPaths.has(field.path);
      const selectedRow = selected || hasSelectedDescendant;
      return (
        <div
          key={field.path}
          className="wr-restgo-graphql-tree-item"
          role="treeitem"
          aria-expanded={relationship ? expanded : undefined}
          aria-label={
            relationship
              ? `${field.name} ${field.isCollection ? 'Collection 1:N' : 'Relationship'}`
              : field.path
          }
        >
          <div className={`wr-restgo-graphql-tree-row${selectedRow ? ' is-selected' : ''}`}>
            {relationship ? (
              <button
                type="button"
                className="wr-restgo-graphql-tree-toggle"
                aria-label={`${expanded ? 'Collapse' : 'Expand'} ${field.name}`}
                aria-expanded={expanded}
                disabled={!field.expandable}
                onClick={() => toggleExpanded(field.path)}
              >
                <Icon name={expanded ? 'chevron-down' : 'chevron-right'} />
              </button>
            ) : (
              <span className="wr-restgo-graphql-tree-toggle-placeholder" />
            )}
            <Icon
              name={field.isCollection ? 'list-tree' : relationship ? 'link' : 'circle-dot'}
              className={`wr-restgo-graphql-tree-kind${field.isCollection ? ' is-collection' : relationship ? ' is-relationship' : ' is-field'}`}
            />
            {relationship ? (
              <button
                type="button"
                className="wr-restgo-graphql-tree-name"
                title={field.path}
                disabled={!field.expandable}
                onClick={() => toggleExpanded(field.path)}
              >
                {field.name}
              </button>
            ) : (
              <label className="wr-restgo-graphql-tree-field" title={field.path}>
                <input
                  type="checkbox"
                  aria-label={`Select ${field.path}`}
                  checked={selected}
                  onChange={(event) => toggleSelection(field.path, event.currentTarget.checked)}
                />
                <span>{field.name}</span>
                <code className="wr-restgo-graphql-tree-type" title={field.type}>
                  {field.type}
                </code>
              </label>
            )}
            {children.some((child) => child.selectionKind === 'field') && (
              <button
                type="button"
                className="wr-restgo-graphql-tree-select-all"
                aria-label={`Select all scalar fields in ${field.name}`}
                title={`Select all scalar fields in ${field.name}`}
                onClick={() => selectCurrentScalars(field.path)}
              >
                <Icon name="list-checks" />
              </button>
            )}
            {relationship && (
              <span
                className={`wr-restgo-graphql-tree-badge${field.isCollection ? ' is-collection' : ''}`}
                title={field.isCollection ? 'Collection (1:N)' : 'Relationship'}
              >
                {field.isCollection ? '1:N' : field.nullable ? '0:1' : '1:1'}
              </span>
            )}
            {relationship && hasSelectedDescendant && (
              <span className="wr-restgo-graphql-tree-selected">Selected fields</span>
            )}
            {relationship && (
              <code className="wr-restgo-graphql-tree-type" title={field.type}>
                {field.type}
              </code>
            )}
          </div>
          {relationship && expanded && field.expandable && (
            <div className="wr-restgo-graphql-tree-children is-nested" role="group">
              {renderFields(children)}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="wr-restgo-graphql-tree">
      <div className="wr-restgo-graphql-tree-toolbar">
        <div className="wr-restgo-graphql-tree-toolbar-filters">
          <label className="wr-restgo-graphql-tree-search">
            <Icon name="search" />
            <input
              type="search"
              placeholder="Search fields..."
              aria-label="Search fields"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          </label>
          <label className="wr-restgo-graphql-check">
            <input
              type="checkbox"
              checked={showCollections}
              onChange={(event) => setShowCollections(event.currentTarget.checked)}
            />
            <span>Show collections (1:N)</span>
          </label>
          <span className="wr-restgo-graphql-tree-count" aria-live="polite">
            {selectionPaths.length} {selectionPaths.length === 1 ? 'field' : 'fields'} selected
          </span>
        </div>
        <div className="wr-restgo-graphql-tree-toolbar-actions">
          <button
            type="button"
            className="wr-restgo-button"
            disabled={!fieldsAt('').some((field) => field.selectionKind === 'field')}
            onClick={() => selectCurrentScalars('')}
          >
            <Icon name="check-square" />
            Select all scalar fields
          </button>
          <button
            type="button"
            className="wr-restgo-button"
            disabled={![...materializedPaths].some((path) => !openPaths.has(path))}
            onClick={() => setExpandedPaths(new Set([...expandedPaths, ...materializedPaths]))}
          >
            <Icon name="chevrons-up-down" />
            Expand All
          </button>
          <button
            type="button"
            className="wr-restgo-button"
            disabled={expandedPaths.size === 0}
            onClick={() => setExpandedPaths(new Set())}
          >
            <Icon name="list-collapse" />
            Collapse All
          </button>
        </div>
      </div>
      {hiddenCollectionCount > 0 && (
        <p className="wr-restgo-graphql-tree-note" role="status">
          {hiddenCollectionCount} selected collection{' '}
          {hiddenCollectionCount === 1 ? 'field is' : 'fields are'} hidden. Turn on “Show
          collections (1:N)” to view them.
        </p>
      )}
      <div className="wr-restgo-graphql-tree-view" role="tree" aria-label={`Fields for ${table}`}>
        <div className="wr-restgo-graphql-tree-children is-root-children" role="group">
          {renderFields(fieldsAt(''))}
        </div>
      </div>
      {search.trim() && !hasVisibleMatches && (
        <p className="wr-restgo-graphql-tree-note">
          {searchResult.paths.length > 0
            ? 'Matching fields are in hidden collections. Turn on “Show collections (1:N)” to view them.'
            : 'No fields match your search.'}
        </p>
      )}
      {searchResult.truncated && (
        <p className="wr-restgo-graphql-tree-note" role="status">
          Search results are limited to keep large schemas responsive.
        </p>
      )}
      {unavailablePaths.length > 0 && (
        <section className="wr-restgo-graphql-tree-unavailable" aria-label="Unavailable selections">
          <strong>Previously selected fields unavailable or beyond the tree depth limit</strong>
          {unavailablePaths.map(({ path, reason }) => (
            <label key={path} className="wr-restgo-graphql-tree-field" title={path}>
              <input
                type="checkbox"
                aria-label={`Select ${path}`}
                checked
                onChange={(event) => toggleSelection(path, event.currentTarget.checked)}
              />
              <span>{path}</span>
              <small>{reason}</small>
            </label>
          ))}
        </section>
      )}
    </div>
  );
}
