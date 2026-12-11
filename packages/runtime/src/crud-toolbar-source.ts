import {
  WebApiClient,
  apiOperationPath,
  type WebApiOperation,
  type WebApiRequestOptions,
} from './api-client.js';
import type {
  WebGraphQLParameters,
  WebGraphQLRuntimeOperation,
  WebGraphQLSource,
  WebGraphQLValue,
} from './graphql.js';
import {
  crudToolbarField,
  crudToolbarRecord,
  crudToolbarRequestKinds,
  type CrudToolbarConfiguration,
  type CrudToolbarRecord,
  type CrudToolbarRequest,
  type CrudToolbarRequestKind,
} from './crud-toolbar-model.js';

export interface CrudToolbarPageRequest {
  readonly pageIndex: number;
  readonly cursor: string | null;
  readonly pageSize: number;
}

export interface CrudToolbarPage {
  readonly rows: readonly CrudToolbarRecord[];
  readonly total?: number | null;
  readonly totalPages?: number | null;
  readonly hasNext?: boolean;
  readonly nextCursor?: string | null;
  readonly prevCursor?: string | null;
  readonly lastCursor?: string | null;
}

interface SourceResult {
  readonly value: unknown;
  readonly page?: CrudToolbarPage;
}

function count(value: unknown): number | undefined {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value)))
    return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : undefined;
}

function cursor(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function readLinks(headers: Headers, header: string): ReadonlyMap<string, URL> {
  const result = new Map<string, URL>();
  if (header === '') return result;
  for (const link of (headers.get(header) ?? '').matchAll(/<([^>]+)>\s*;([^<]*)/g)) {
    const relation = /(?:^|;)\s*rel\s*=\s*(?:"([^"]+)"|([^;\s,]+))/i.exec(link[2] ?? '');
    const href = link[1];
    if (!href || !relation) continue;
    const url = URL.canParse(href, 'https://webrad.invalid')
      ? new URL(href, 'https://webrad.invalid')
      : null;
    if (url)
      for (const name of (relation[1] ?? relation[2] ?? '').split(/\s+/)) result.set(name, url);
  }
  return result;
}

export function parseCrudToolbarPage(
  value: unknown,
  headers: Headers,
  configuration: CrudToolbarConfiguration,
  request: CrudToolbarPageRequest,
): CrudToolbarPage {
  const pagination = configuration.pagination;
  const data = pagination.recordsPath
    ? crudToolbarField(value, pagination.recordsPath)
    : Array.isArray(value)
      ? value
      : ['rows', 'items', 'data', 'results']
          .map((path) => crudToolbarField(value, path))
          .find(Array.isArray);
  if (
    !Array.isArray(data) ||
    data.some((row) => typeof row !== 'object' || row === null || Array.isArray(row))
  )
    throw new TypeError('The CRUD query must return a list of record objects. Check Records path.');
  const rows = data.map(crudToolbarRecord);
  if (pagination.mode === 'none' || pagination.mode === 'auto')
    return { rows, total: rows.length, hasNext: false };
  const links = readLinks(headers, pagination.linkHeader);
  const linkValue = (relation: string, parameter: string) =>
    links.get(relation)?.searchParams.get(parameter);
  const read = (path: string) => (path ? crudToolbarField(value, path) : undefined);
  const total =
    count(read(pagination.totalPath)) ??
    (pagination.totalHeader ? count(headers.get(pagination.totalHeader)) : undefined);
  const lastPosition = count(linkValue('last', pagination.pageParameter));
  const totalPages =
    count(read(pagination.totalPagesPath)) ??
    (lastPosition === undefined || pagination.mode === 'cursor'
      ? undefined
      : pagination.mode === 'offset'
        ? Math.floor(lastPosition / request.pageSize) + 1
        : lastPosition - pagination.pageBase + 1);
  const nextCursorValue = read(pagination.nextCursorPath);
  const nextCursor =
    cursor(nextCursorValue) ?? cursor(linkValue('next', pagination.cursorParameter));
  const prevCursor =
    cursor(read(pagination.prevCursorPath)) ??
    cursor(linkValue('prev', pagination.cursorParameter));
  const lastCursor =
    cursor(read(pagination.lastCursorPath)) ??
    cursor(linkValue('last', pagination.cursorParameter));
  const flag = read(pagination.hasNextPath) ?? crudToolbarField(value, 'hasMore');
  let hasNext: boolean;
  if (typeof flag === 'boolean') hasNext = flag;
  else if (links.has('next') || nextCursor !== undefined) hasNext = true;
  else if (totalPages !== undefined) hasNext = request.pageIndex + 1 < totalPages;
  else if (total !== undefined && pagination.mode !== 'cursor')
    hasNext = request.pageIndex * request.pageSize + rows.length < total;
  else if (pagination.mode === 'cursor' && nextCursorValue === null) hasNext = false;
  else if (links.size > 0) hasNext = false;
  else hasNext = pagination.shortPage && rows.length >= request.pageSize;
  return {
    rows,
    hasNext,
    ...(total === undefined ? {} : { total }),
    ...(totalPages === undefined ? {} : { totalPages }),
    ...(nextCursor === undefined ? {} : { nextCursor }),
    ...(prevCursor === undefined ? {} : { prevCursor }),
    ...(lastCursor === undefined ? {} : { lastCursor }),
  };
}

function mapping(
  fields: Readonly<Record<string, string>>,
  values: CrudToolbarRecord,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([name, path]) => [name, crudToolbarField(values, path)]),
  );
}

function scalarValues(
  fields: Readonly<Record<string, unknown>>,
): Record<string, string | number | boolean | null> {
  return Object.fromEntries(
    Object.entries(fields).filter(
      (entry): entry is [string, string | number | boolean | null] =>
        entry[1] === null ||
        typeof entry[1] === 'string' ||
        typeof entry[1] === 'number' ||
        typeof entry[1] === 'boolean',
    ),
  );
}

function paginationQuery(configuration: CrudToolbarConfiguration, page: CrudToolbarPageRequest) {
  const pagination = configuration.pagination;
  if (pagination.mode === 'none' || pagination.mode === 'auto') return {};
  const values: Record<string, string | number | null> = {
    [pagination.sizeParameter]: page.pageSize,
  };
  if (pagination.mode === 'cursor') values[pagination.cursorParameter] = page.cursor;
  else
    values[pagination.pageParameter] =
      pagination.mode === 'offset'
        ? page.pageIndex * page.pageSize
        : page.pageIndex + pagination.pageBase;
  return values;
}

function graphqlValue(value: unknown): value is WebGraphQLValue {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  )
    return true;
  if (Array.isArray(value)) return value.every(graphqlValue);
  return typeof value === 'object' && Object.values(value).every(graphqlValue);
}

export class CrudToolbarSource {
  readonly #direct = new WebApiClient();
  readonly #published = new Map<CrudToolbarRequestKind, WebApiClient>();
  public constructor(
    private readonly configuration: CrudToolbarConfiguration,
    private readonly api: WebApiClient | null,
    private readonly graphql: WebGraphQLSource | null,
  ) {
    if (configuration.source !== 'http') return;
    for (const kind of crudToolbarRequestKinds) {
      const request = configuration.requests[kind];
      if (request.published && !request.operation) {
        this.#published.set(kind, new WebApiClient({ apiClientConfig: request.published }));
      }
    }
  }

  public get cursorMode(): boolean {
    return (
      this.configuration.source === 'graphql' ||
      this.#httpConfiguration().pagination.mode === 'cursor'
    );
  }

  public get ready(): boolean {
    return this.configuration.source !== 'graphql' || this.graphql?.authenticated === true;
  }

  public matchesQuery(operationId: string): boolean {
    return this.#graphqlOperation('query')?.id === operationId;
  }

  public available(kind: CrudToolbarRequestKind): boolean {
    const request = this.configuration.requests[kind];
    if (this.configuration.source === 'graphql') {
      const operation = this.#graphqlOperation(kind);
      return (
        this.ready &&
        operation !== undefined &&
        (kind === 'query' ||
          kind === 'insert' ||
          operation.parameters.some(
            ({ source }) => source.role === 'filter' && source.identityEligible === true,
          ))
      );
    }
    return (
      this.configuration.source === 'http' &&
      (this.#published.has(kind) ||
        request.url !== '' ||
        (request.operation !== '' && this.api !== null))
    );
  }

  #graphqlOperation(kind: CrudToolbarRequestKind): WebGraphQLRuntimeOperation | undefined {
    if (!this.graphql) return undefined;
    const configured = this.configuration.requests[kind].operation;
    if (configured) {
      const operation = this.graphql.getOperation(configured);
      return operation?.kind === kind ? operation : undefined;
    }
    const queryId = this.configuration.requests.query.operation;
    const query = queryId
      ? this.graphql.getOperation(queryId)
      : kind === 'query'
        ? undefined
        : this.#graphqlOperation('query');
    const matching = this.graphql.operations.filter(
      (operation) =>
        operation.kind === kind &&
        (kind === 'query' ||
          (query !== undefined &&
            operation.table === query.table &&
            operation.database === query.database)),
    );
    return matching.length === 1 ? matching[0] : undefined;
  }

  #httpOperation(kind: CrudToolbarRequestKind) {
    const published = this.#published.get(kind);
    if (published) return published.operations[0];
    const request = this.configuration.requests[kind];
    return this.api?.operations.find((operation) => {
      if (request.operation)
        return operation.id === request.operation || operation.name === request.operation;
      if (!request.url || operation.method.toUpperCase() !== request.method) return false;
      const samePath = (path: string) =>
        request.url.replace(/^\//u, '') === path.replace(/^\//u, '');
      return (
        samePath(operation.path) || samePath(apiOperationPath(operation.path, operation.apiVersion))
      );
    });
  }

  #httpConfiguration(): CrudToolbarConfiguration {
    const operation = this.#httpOperation('query');
    const pagination = this.configuration.pagination;
    const root = operation?.responseSchema?.root;
    const list = root?.children.filter((field) => field.kind === 'list') ?? [];
    const recordsPath =
      pagination.recordsPath ||
      (root?.kind === 'object' && list.length === 1 ? (list[0]?.path ?? '') : '');
    if (pagination.mode !== 'auto')
      return { ...this.configuration, pagination: { ...pagination, recordsPath } };
    const names =
      operation?.query.filter((parameter) => parameter.enabled).map(({ name }) => name) ?? [];
    const find = (...examples: string[]) =>
      names.find((name) => examples.includes(name.toLowerCase()));
    const cursorParameter = pagination.cursorParameter || find('cursor', 'after') || '';
    const offset = find('offset');
    const page = find('page', 'pagenumber', 'page_number', 'pageindex', 'page_index');
    const mode = cursorParameter ? 'cursor' : offset ? 'offset' : page ? 'page' : 'none';
    return {
      ...this.configuration,
      pagination: {
        ...pagination,
        recordsPath,
        mode,
        cursorParameter,
        pageBase: /index/iu.test(page ?? '') ? 0 : pagination.pageBase,
        pageParameter: pagination.pageParameter || offset || page || 'page',
        sizeParameter:
          pagination.sizeParameter ||
          find('limit', 'pagesize', 'page_size', 'first', 'size') ||
          'pageSize',
      },
    };
  }

  public async execute(
    kind: CrudToolbarRequestKind,
    row: CrudToolbarRecord | null,
    payload: CrudToolbarRecord,
    page: CrudToolbarPageRequest,
    signal: AbortSignal,
  ): Promise<SourceResult> {
    if (this.configuration.source === 'graphql') {
      const operation = this.#graphqlOperation(kind);
      if (!this.graphql || !operation)
        throw new TypeError(`Configure a GraphQL ${kind} operation.`);
      if (kind === 'query') {
        const result = await this.graphql.executePageById(operation.id, {
          first: Math.min(page.pageSize, operation.pagination?.maxSize ?? page.pageSize),
          after: page.cursor,
          publish: false,
          signal,
        });
        return {
          value: result,
          page: {
            rows: result.rows,
            total: result.totalCount,
            hasNext: result.pageInfo.hasNextPage,
            nextCursor: result.pageInfo.endCursor,
          },
        };
      }
      const variables: Record<string, WebGraphQLValue> = {};
      for (const parameter of operation.parameters) {
        const path = parameter.source.fieldPath;
        const input = parameter.source.role === 'input' ? payload : row;
        const value = path === '' ? undefined : crudToolbarField(input, path);
        const named = this.configuration.requests[kind].body[parameter.name];
        const mapped = named === undefined ? undefined : crudToolbarField(input, named);
        const selection =
          named !== undefined ? mapped : value === undefined ? input?.[parameter.name] : value;
        if (
          parameter.source.role === 'filter' &&
          parameter.source.identityEligible === true &&
          typeof selection !== 'string' &&
          typeof selection !== 'number' &&
          typeof selection !== 'boolean'
        ) {
          throw new TypeError(`The current record is missing the GraphQL key ${parameter.name}.`);
        }
        if (selection !== undefined) {
          if (!graphqlValue(selection))
            throw new TypeError(`Invalid GraphQL value for ${parameter.name}.`);
          variables[parameter.name] = selection;
        }
      }
      const result = await this.graphql.executeMutationById(
        operation.id,
        variables satisfies WebGraphQLParameters,
      );
      if (result.affectedCount !== 1)
        throw new Error(`Expected one affected record, received ${result.affectedCount}.`);
      return { value: result };
    }
    const request = this.configuration.requests[kind];
    const client = this.#published.get(kind) ?? this.api ?? this.#direct;
    const operation = this.#httpOperation(kind);
    const configuration = this.#httpConfiguration();
    if (request.operation && !operation)
      throw new RangeError(`API operation "${request.operation}" was not found.`);
    if (!operation && !request.url) throw new TypeError(`Configure an HTTP ${kind} endpoint.`);
    let headers = new Headers();
    const values =
      kind === 'insert' || kind === 'query' ? { ...row, ...payload } : { ...payload, ...row };
    const method = operation?.method.toUpperCase() ?? request.method;
    const path = operation?.path ?? request.url;
    const paths = scalarValues({ ...values, ...mapping(request.route, values) });
    if (this.configuration.keyField) {
      const id = crudToolbarField(values, this.configuration.keyField);
      if (paths.id === undefined && (typeof id === 'string' || typeof id === 'number'))
        paths.id = id;
    }
    const query = Object.fromEntries(
      (operation?.query ?? [])
        .filter(({ name, enabled }) => enabled && Object.hasOwn(values, name))
        .map(({ name }) => [name, values[name]]),
    );
    const body = this.#body(kind, request, payload, method, operation);
    const options: WebApiRequestOptions = {
      query: {
        ...scalarValues(query),
        ...scalarValues(mapping(request.query, values)),
        ...(kind === 'query' ? paginationQuery(configuration, page) : {}),
      },
      replaceQuery: true,
      pathParameters: paths,
      parameters: { ...scalarValues(payload), ...scalarValues(mapping(request.body, payload)) },
      ...(body === undefined ? {} : { body }),
      signal,
      onResponse: (response) => {
        headers = response.headers;
      },
    };
    const result = operation
      ? await client.execute(operation.name, options)
      : await client.request(path, { ...options, method });
    return kind === 'query'
      ? { value: result, page: parseCrudToolbarPage(result, headers, configuration, page) }
      : { value: result };
  }

  #body(
    kind: CrudToolbarRequestKind,
    request: CrudToolbarRequest,
    payload: CrudToolbarRecord,
    method: string,
    operation: WebApiOperation | undefined,
  ): unknown {
    if (method === 'GET' || method === 'HEAD') return undefined;
    const mappings = Object.keys(request.body);
    if (operation?.body.kind === 'json') {
      try {
        const parsed: unknown = JSON.parse(operation.body.content);
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
          const configured = crudToolbarRecord(parsed);
          const matches = Object.keys(configured).filter((name) => Object.hasOwn(payload, name));
          if (mappings.length || matches.length) {
            return {
              ...configured,
              ...Object.fromEntries(matches.map((name) => [name, payload[name]])),
              ...mapping(request.body, payload),
            };
          }
        }
      } catch {
        // Templates with unquoted placeholders are materialized by API Client.
      }
    }
    if (operation && operation.body.kind !== 'none') return undefined;
    if (mappings.length) return mapping(request.body, payload);
    return kind === 'insert' || kind === 'update' ? payload : undefined;
  }

  public dispose(): void {
    for (const client of this.#published.values()) client.dispose();
    this.#published.clear();
    this.#direct.dispose();
  }
}
