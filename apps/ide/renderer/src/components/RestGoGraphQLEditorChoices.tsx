import {
  graphQLEditorLookupFields,
  type GraphQLValueChoice,
  type ProjectGraphQLOperation,
} from '@webrad/project-model';
import type { WebGraphQLEditorChoice } from '@webrad/runtime';
import type { ReactElement } from 'react';
import { ApiClientOperationOptions } from './ApiClientOperationOptions';
import { graphqlQueryOption } from './api-client-operation-options';
import { Icon } from './Icon';
import { newFixedGraphQLEditorChoice } from './restgo-graphql-draft';

interface GraphQLEditorChoicesProps {
  readonly id: string;
  readonly configuration: WebGraphQLEditorChoice;
  readonly field: GraphQLValueChoice;
  readonly queries: readonly ProjectGraphQLOperation[];
  readonly onChange: (configuration: WebGraphQLEditorChoice) => void;
}

export function RestGoGraphQLEditorChoices({
  id,
  configuration,
  field,
  queries,
  onChange,
}: GraphQLEditorChoicesProps): ReactElement {
  const query =
    configuration.source === 'graphql'
      ? queries.find((candidate) => candidate.id === configuration.operationId)
      : undefined;
  const fields = query === undefined ? undefined : graphQLEditorLookupFields(query);

  return (
    <div id={id} className="wr-restgo-graphql-choice-options">
      <div className="wr-restgo-graphql-choice-source">
        <label>
          Options source
          <select
            value={configuration.source}
            onChange={(event) =>
              onChange(
                event.currentTarget.value === 'graphql'
                  ? { source: 'graphql', operationId: '', displayField: '', keyField: '' }
                  : newFixedGraphQLEditorChoice(),
              )
            }
          >
            <option value="static">Fixed list</option>
            <option value="graphql">GraphQL endpoint</option>
          </select>
        </label>
      </div>
      {configuration.source === 'static' ? (
        <>
          <div className="wr-restgo-graphql-choice-items">
            {configuration.items.map((item, index) => {
              const editItem = (next: typeof item): void =>
                onChange({
                  ...configuration,
                  items: configuration.items.map((entry, at) => (index === at ? next : entry)),
                });
              return (
                <div className="wr-restgo-graphql-choice-item" key={index}>
                  <label>
                    Label
                    <input
                      required
                      maxLength={256}
                      aria-label={`ComboBox option ${index + 1} label`}
                      value={item.label}
                      onChange={(event) => editItem({ ...item, label: event.currentTarget.value })}
                    />
                  </label>
                  <label>
                    Value
                    {field.enumValues.length > 0 ? (
                      <select
                        required
                        aria-label={`ComboBox option ${index + 1} value`}
                        value={item.value}
                        onChange={(event) =>
                          editItem({ ...item, value: event.currentTarget.value })
                        }
                      >
                        <option value="">(select a value)</option>
                        {field.enumValues.map((value) => (
                          <option key={value}>{value}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required
                        aria-label={`ComboBox option ${index + 1} value`}
                        inputMode={
                          field.kind === 'integer'
                            ? 'numeric'
                            : field.kind === 'number'
                              ? 'decimal'
                              : undefined
                        }
                        value={item.value}
                        onChange={(event) =>
                          editItem({ ...item, value: event.currentTarget.value })
                        }
                      />
                    )}
                  </label>
                  <button
                    type="button"
                    className="wr-restgo-button is-quiet is-danger"
                    aria-label={`Remove ComboBox option ${index + 1}`}
                    disabled={configuration.items.length === 1}
                    onClick={() =>
                      onChange({
                        ...configuration,
                        items: configuration.items.filter((_, at) => at !== index),
                      })
                    }
                  >
                    <Icon name="delete" />
                  </button>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="wr-restgo-button wr-restgo-graphql-choice-add"
            disabled={configuration.items.length >= 1_000}
            onClick={() =>
              onChange({
                ...configuration,
                items: [...configuration.items, { label: '', value: '' }],
              })
            }
          >
            <Icon name="add" /> Add option
          </button>
        </>
      ) : (
        <>
          <div className="wr-restgo-graphql-choice-mappings">
            <label>
              GraphQL endpoint
              <select
                required
                value={graphqlQueryOption(configuration.operationId || null)}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  const next = queries.find(({ id }) => graphqlQueryOption(id) === value);
                  onChange({
                    ...configuration,
                    operationId: next?.id ?? '',
                    displayField: '',
                    keyField: '',
                  });
                }}
              >
                {configuration.operationId && query === undefined && (
                  <option value={graphqlQueryOption(configuration.operationId)} disabled>
                    (unavailable endpoint)
                  </option>
                )}
                <ApiClientOperationOptions endpoints={[]} queries={queries} />
              </select>
            </label>
            {(['displayField', 'keyField'] as const).map((field) => {
              const available =
                (field === 'displayField' ? fields?.displayFields : fields?.keyFields) ?? [];
              return (
                <label key={field}>
                  {field === 'displayField' ? 'Display field' : 'Key field'}
                  <select
                    required
                    disabled={available.length === 0}
                    value={configuration[field]}
                    onChange={(event) =>
                      onChange({ ...configuration, [field]: event.currentTarget.value })
                    }
                  >
                    <option value="">(select a field)</option>
                    {available.map(({ path, label }) => (
                      <option key={path} value={path}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
          {queries.length === 0 && (
            <p>Save a query from another endpoint with defaults for its required parameters.</p>
          )}
          {query !== undefined && fields?.keyFields.length === 0 && (
            <p>Select an endpoint whose query returns a text or numeric key.</p>
          )}
        </>
      )}
    </div>
  );
}
