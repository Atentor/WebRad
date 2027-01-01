import { crudToolbarRequestKinds } from '@webrad/runtime/crud-toolbar-model';
import type { ComponentDefinition, ComponentPropertyDefinition } from './types.js';

type Properties = Readonly<Record<string, unknown>>;
type SourceDrafts = Partial<Record<'http' | 'graphql', Properties>>;
const fields = crudToolbarRequestKinds.flatMap((kind) => [kind + 'Operation', kind + 'Mappings']);

function isRecord(value: unknown): value is Properties {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validDrafts(value: unknown): value is SourceDrafts {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([source, draft]) =>
        (source === 'http' || source === 'graphql') &&
        isRecord(draft) &&
        Object.entries(draft).every(
          ([key, entry]) =>
            fields.includes(key) &&
            (key.endsWith('Operation')
              ? typeof entry === 'string'
              : entry !== null && typeof entry === 'object'),
        ),
    )
  );
}

export const crudRequestDrafts: ComponentPropertyDefinition = {
  name: 'webradCrudRequests',
  type: 'json',
  readOnly: true,
  validateValue: validDrafts,
};

/** Keep active operation keys compatible with existing projects and generated programs. */
export function switchCrudSource(props: Properties, next: unknown): Properties {
  const current = props.dataSource;
  if (current === next) return {};
  const stored = props[crudRequestDrafts.name];
  const drafts: SourceDrafts = validDrafts(stored) ? { ...stored } : {};
  if (current === 'http' || current === 'graphql') {
    const entries = fields.flatMap((key): [string, unknown][] => {
      const value = props[key];
      if (value === undefined || value === '' || (isRecord(value) && !Object.keys(value).length)) {
        return [];
      }
      return [[key, value]];
    });
    if (entries.length) drafts[current] = Object.fromEntries(entries);
    else delete drafts[current];
  }
  // Legacy event-mode projects have no source marker. Preserve their authored keys on first use.
  if (!Object.keys(drafts).length && stored === undefined) return {};
  const changes: Record<string, unknown> = { [crudRequestDrafts.name]: drafts };
  if (next === 'http' || next === 'graphql') {
    const incoming = drafts[next];
    for (const key of fields) {
      if (incoming?.[key] === undefined && props[key] === undefined) continue;
      changes[key] = incoming?.[key] ?? (key.endsWith('Operation') ? '' : {});
    }
    delete drafts[next];
  }
  return changes;
}

export const crudInspectorProperties: NonNullable<ComponentDefinition['inspectorProperties']> = (
  properties,
  node,
) => {
  const http = node.props.dataSource === 'http';
  const graphql = node.props.dataSource === 'graphql';
  return properties
    .filter((property) => {
      if (property.category === 'Requests') {
        const mutationMapping =
          property.name !== 'queryMappings' && property.name.endsWith('Mappings');
        return http || (graphql && (property.operationPicker !== undefined || mutationMapping));
      }
      if (property.category === 'Pagination' && property.name !== 'pageSize') return http;
      if (property.name === 'keyField' || property.name === 'apiClientId') return http;
      if (property.name === 'graphqlClientId') return graphql;
      if (property.name === 'loadMode') return http || graphql;
      return true;
    })
    .map((property) => {
      if (graphql && property.category === 'Requests' && property.name.endsWith('Mappings')) {
        return {
          ...property,
          description: 'Map GraphQL parameter names to record fields in the body object.',
        };
      }
      if (http || graphql || property.name !== 'dataSource') return property;
      return {
        ...property,
        inspectorEventHelp: {
          text: 'Use BeforeAction to supply records or save changes with event.detail.replaceWith. Use AfterAction for feedback and OnError for failures.',
          events: ['BeforeAction', 'AfterAction', 'OnError'],
        },
      };
    });
};
