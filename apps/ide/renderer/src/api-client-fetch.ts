import {
  apiOperationPath,
  describeApiClientFetchFailure,
  getApiClientTemplateParameters,
  parseApiClientTemplateTestValue,
  prepareRestGoApiRequest,
  prepareRestGoApplicationApiRequest,
  resolveApiClientBodyTemplate,
  type WebApiTemplateValue,
} from '@webrad/runtime';
import type {
  ApiClientConfiguration,
  ApiClientOperation,
  ApiClientResponseSchema,
  RestGoProjectSettings,
} from '@webrad/project-model';
import { createApiClientTestRequest } from '@webrad/designer';
import {
  inferApiClientResponseSchema,
  reconcileApiClientResponseSchema,
} from './api-client-schema';

export interface FetchResponseSchemaOptions {
  readonly baseUrl: string;
  readonly configuration: ApiClientConfiguration;
  readonly operation: ApiClientOperation;
  readonly restGoSettings?: RestGoProjectSettings | undefined;
  readonly signal?: AbortSignal | undefined;
  /** Replaceable in tests. */
  readonly fetcher?: typeof fetch;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('The response is not JSON, so there are no fields to map.');
  }
}

/**
 * Sends a saved API Client request once and infers its response contract, the same way the API
 * Client dialog's test does. Requests that need test values must be sent from that dialog.
 */
export async function fetchOperationResponseSchema(
  options: FetchResponseSchemaOptions,
): Promise<ApiClientResponseSchema> {
  const { configuration, operation, restGoSettings, signal } = options;
  const fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis);
  const restGoBound = (configuration.connection ?? 'custom') !== 'custom';
  const baseUrl = restGoBound ? (restGoSettings?.baseUrl ?? '') : options.baseUrl;
  if (restGoBound && !(restGoSettings?.enabled === true && restGoSettings.baseUrl.length > 0)) {
    throw new Error('Enable RestGo integration in the RestGo sidebar first.');
  }
  const parameters =
    operation.body.kind === 'none'
      ? []
      : getApiClientTemplateParameters(operation.body.content, operation.body.parameters);
  const needsValues = parameters.filter((parameter) => parameter.type !== 'null');
  if (needsValues.length > 0) {
    throw new Error(
      `This request needs test values for ${needsValues.map((item) => `<${item.name}>`).join(', ')}. Send it once from the API Client dialog first.`,
    );
  }
  const parameterValues = Object.fromEntries(
    parameters.map((parameter): readonly [string, WebApiTemplateValue] => [
      parameter.name,
      parseApiClientTemplateTestValue(parameter, ''),
    ]),
  );
  const endpoint = apiOperationPath(operation.path, operation.apiVersion);
  let request = createApiClientTestRequest(baseUrl, configuration, {
    ...operation,
    path: endpoint,
    body: {
      ...operation.body,
      content: resolveApiClientBodyTemplate(operation.body, parameterValues),
    },
  });
  if (restGoBound) {
    const init = { ...request.init, ...(signal === undefined ? {} : { signal }) };
    request =
      configuration.connection === 'restgo-session'
        ? await prepareRestGoApiRequest(endpoint, init, {
            baseUrl,
            getSession: async () => ({
              data: { token: await window.webrad.restgoDevelopment.token({ baseUrl }) },
              error: null,
            }),
          })
        : prepareRestGoApplicationApiRequest(
            endpoint,
            configuration.connection === 'restgo-public' ? 'public' : 'api-token',
            init,
            { baseUrl, apiToken: restGoSettings?.apiToken },
          );
    const url = new URL(request.url);
    for (const parameter of operation.query) {
      if (parameter.enabled && parameter.name.trim()) {
        url.searchParams.append(parameter.name, parameter.value);
      }
    }
    request = { ...request, url: url.href };
  }
  signal?.throwIfAborted();
  let response: Response;
  try {
    response = await fetcher(request.url, {
      ...request.init,
      ...(signal === undefined ? {} : { signal }),
    });
  } catch (caught) {
    if (signal?.aborted !== true && caught instanceof TypeError) {
      throw describeApiClientFetchFailure(caught, request.url, request.init);
    }
    throw caught;
  }
  if (!response.ok) {
    throw new Error(
      `The request returned HTTP ${String(response.status)} ${response.statusText}. Fix the request in the API Client dialog first.`,
    );
  }
  const inferred = inferApiClientResponseSchema(parseJson(await response.text()));
  return reconcileApiClientResponseSchema(inferred, operation.responseSchema);
}
