import { AddComponentCommand, ChangePropertyCommand } from '@webrad/designer';
import {
  normalizeDataGridConfiguration,
  parseApiClientConfiguration,
  type ApiClientResponseSchema,
  type ComponentNode,
  type PageModel,
} from '@webrad/project-model';
import { dataGridRequestKey, isDataGridReadMethod } from '@webrad/runtime/data-grid-request';

export interface DataGridResponseSchemaUpdate {
  readonly clientId: string;
  readonly operationId: string;
  readonly responseSchema: ApiClientResponseSchema;
}

/** Schema updates must stay local to their originating client, even for copied operations. */
export function withGridResponseSchemas(
  client: ComponentNode,
  changes: readonly DataGridResponseSchemaUpdate[],
): ComponentNode {
  const updates = changes.filter(({ clientId }) => clientId === client.id);
  if (!updates.length) return client;
  const configuration = parseApiClientConfiguration(client.props.apiClientConfig);
  const operations = configuration.operations.map((operation) => {
    const update = updates.find(({ operationId }) => operationId === operation.id);
    return update ? { ...operation, responseSchema: update.responseSchema } : operation;
  });
  return {
    ...client,
    props: {
      ...client.props,
      apiClientConfig: parseApiClientConfiguration({ ...configuration, operations }),
    },
  };
}

/** Change client and consent together so Undo restores the same binding and approval. */
export function dataGridClientCommands(
  page: PageModel,
  client: ComponentNode,
  restGoBaseUrl: string,
  editingGridId?: string,
): (AddComponentCommand | ChangePropertyCommand)[] {
  const existing = page.components.find(({ id }) => id === client.id);
  if (!existing) {
    return [new AddComponentCommand(client, { parentId: page.rootComponentId })];
  }
  if (client.type === 'WebGraphQLClient') {
    return [
      new ChangePropertyCommand(client.id, 'graphQLOperationIds', client.props.graphQLOperationIds),
    ];
  }
  const configuration = parseApiClientConfiguration(client.props.apiClientConfig);
  const baseUrl = typeof client.props.baseUrl === 'string' ? client.props.baseUrl : '';
  const connection = configuration.connection ?? 'custom';
  const target = connection === 'custom' ? baseUrl : restGoBaseUrl;
  const changes = [new ChangePropertyCommand(client.id, 'apiClientConfig', configuration)];
  if (baseUrl !== (existing.props.baseUrl ?? '')) {
    changes.unshift(new ChangePropertyCommand(client.id, 'baseUrl', baseUrl));
  }
  for (const component of page.components) {
    if (component.type !== 'WebDataGrid' || component.id === editingGridId) continue;
    const { autoLoadRequest, ...grid } = normalizeDataGridConfiguration(
      component.props.dataGridConfig,
    );
    if (grid.apiClientId !== client.id || !autoLoadRequest) continue;
    const operation = configuration.operations.find(({ id }) => id === grid.operationId);
    if (
      !operation ||
      isDataGridReadMethod(operation.method) ||
      autoLoadRequest !== dataGridRequestKey(client.id, target, connection, operation)
    ) {
      changes.push(new ChangePropertyCommand(component.id, 'dataGridConfig', grid));
    }
  }
  return changes;
}
