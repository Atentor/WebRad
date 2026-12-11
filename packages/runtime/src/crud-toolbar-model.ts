import { isLucideIconName, type LucideIconName } from './icon.js';
import type { WebApiClientConfiguration } from './api-client.js';

export const CrudAction = {
  First: 'first',
  Prior: 'prior',
  Next: 'next',
  Last: 'last',
  Insert: 'insert',
  Edit: 'edit',
  Delete: 'delete',
  Post: 'post',
  Cancel: 'cancel',
  Refresh: 'refresh',
} as const;

export type CrudActionType = (typeof CrudAction)[keyof typeof CrudAction];
export type CrudToolbarState = 'browse' | 'insert' | 'edit';
export const crudToolbarOrientations = ['horizontal', 'vertical'] as const;
export type CrudToolbarOrientation = (typeof crudToolbarOrientations)[number];
export type CrudToolbarMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type CrudToolbarRecord = Readonly<Record<string, unknown>>;
export type CrudToolbarRequestKind = 'query' | 'insert' | 'update' | 'delete';

export const crudToolbarButtons = [
  { action: CrudAction.First, label: 'First record', icon: 'chevrons-left' },
  { action: CrudAction.Prior, label: 'Previous record', icon: 'chevron-left' },
  { action: CrudAction.Next, label: 'Next record', icon: 'chevron-right' },
  { action: CrudAction.Last, label: 'Last record', icon: 'chevrons-right' },
  { action: CrudAction.Insert, label: 'Add record', icon: 'plus' },
  { action: CrudAction.Edit, label: 'Edit record', icon: 'pencil' },
  { action: CrudAction.Delete, label: 'Delete record', icon: 'trash' },
  { action: CrudAction.Post, label: 'Save record', icon: 'save' },
  { action: CrudAction.Cancel, label: 'Cancel editing', icon: 'x' },
] as const;

export const crudToolbarRequestKinds = ['query', 'insert', 'update', 'delete'] as const;
export const crudToolbarMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export const crudToolbarDefaultMethods = {
  query: 'GET',
  insert: 'POST',
  update: 'PATCH',
  delete: 'DELETE',
} as const;

export interface CrudToolbarRequest {
  readonly operation: string;
  readonly url: string;
  readonly method: CrudToolbarMethod;
  readonly route: Readonly<Record<string, string>>;
  readonly query: Readonly<Record<string, string>>;
  readonly body: Readonly<Record<string, string>>;
  readonly published?: WebApiClientConfiguration;
}

export interface CrudToolbarPagination {
  readonly mode: 'auto' | 'none' | 'page' | 'offset' | 'cursor';
  readonly size: number;
  readonly pageBase: number;
  readonly pageParameter: string;
  readonly sizeParameter: string;
  readonly cursorParameter: string;
  readonly recordsPath: string;
  readonly totalPath: string;
  readonly totalPagesPath: string;
  readonly hasNextPath: string;
  readonly nextCursorPath: string;
  readonly prevCursorPath: string;
  readonly lastCursorPath: string;
  readonly totalHeader: string;
  readonly linkHeader: string;
  readonly shortPage: boolean;
}

export interface CrudToolbarConfiguration {
  readonly source: 'event' | 'http' | 'graphql';
  readonly loadMode: 'memory' | 'server';
  readonly dockTop: boolean;
  readonly orientation: CrudToolbarOrientation;
  readonly autoLoad: boolean;
  readonly keyField: string;
  readonly buttonSize: number;
  readonly wrap: boolean;
  readonly visibleButtons: readonly CrudActionType[];
  readonly icons: Readonly<Partial<Record<CrudActionType, LucideIconName>>>;
  readonly shortcuts: Readonly<Partial<Record<CrudActionType, string>>>;
  readonly requests: Readonly<Record<CrudToolbarRequestKind, CrudToolbarRequest>>;
  readonly pagination: CrudToolbarPagination;
}

export function crudToolbarRecord(value: unknown): CrudToolbarRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as CrudToolbarRecord)
    : {};
}

export function crudToolbarField(value: unknown, path: string): unknown {
  if (path === '') return value;
  const keys = path.startsWith('/')
    ? path
        .slice(1)
        .split('/')
        .map((key) => key.replaceAll('~1', '/').replaceAll('~0', '~'))
    : path.split('.');
  return keys.reduce<unknown>((current, key) => {
    if (typeof current !== 'object' || current === null || !Object.hasOwn(current, key))
      return undefined;
    return Reflect.get(current, key) as unknown;
  }, value);
}

function stringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function stringMap(value: unknown): Record<string, string> {
  return Object.fromEntries(
    Object.entries(crudToolbarRecord(value)).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

function request(props: CrudToolbarRecord, kind: CrudToolbarRequestKind): CrudToolbarRequest {
  const method = crudToolbarMethods.find((candidate) => candidate === props[kind + 'Method']);
  const mappings = crudToolbarRecord(props[kind + 'Mappings']);
  const published = crudToolbarRecord(props[kind + 'Published']);
  const publishedConnection = published.connection;
  const restGo =
    publishedConnection === 'restgo-session' ||
    publishedConnection === 'restgo-api-token' ||
    publishedConnection === 'restgo-public';
  return {
    operation: stringValue(props[kind + 'Operation']),
    url: stringValue(props[kind + 'Url']),
    method: method ?? crudToolbarDefaultMethods[kind],
    route: stringMap(mappings.route),
    query: stringMap(mappings.query),
    body: stringMap(mappings.body),
    ...(restGo && Array.isArray(published.operations) && published.operations.length === 1
      ? { published: published as unknown as WebApiClientConfiguration }
      : {}),
  };
}

export function normalizeCrudToolbarConfiguration(
  props: CrudToolbarRecord,
): CrudToolbarConfiguration {
  const mode =
    props.paginationMode === 'page' ||
    props.paginationMode === 'offset' ||
    props.paginationMode === 'cursor' ||
    props.paginationMode === 'none'
      ? props.paginationMode
      : props.dataSource === 'http'
        ? 'auto'
        : 'none';
  const page = crudToolbarRecord(props.paginationMapping);
  const icons: Partial<Record<CrudActionType, LucideIconName>> = {};
  const shortcuts: Partial<Record<CrudActionType, string>> = {};
  for (const { action } of crudToolbarButtons) {
    const icon = props[action + 'Icon'];
    if (isLucideIconName(icon)) icons[action] = icon;
    const shortcut = stringValue(props[action + 'Shortcut']).trim();
    if (shortcut) shortcuts[action] = shortcut;
  }
  return {
    source:
      props.dataSource === 'graphql' || props.dataSource === 'http' ? props.dataSource : 'event',
    loadMode: props.loadMode === 'server' ? 'server' : 'memory',
    dockTop: props.placement === 'floating',
    orientation: props.orientation === 'vertical' ? 'vertical' : 'horizontal',
    autoLoad: props.autoLoad === true,
    keyField: stringValue(props.keyField, 'id'),
    buttonSize:
      typeof props.buttonSize === 'number' && Number.isFinite(props.buttonSize)
        ? Math.min(96, Math.max(24, props.buttonSize))
        : 32,
    wrap: props.wrap !== false,
    visibleButtons: crudToolbarButtons
      .map(({ action }) => action)
      .filter((action) => props[action + 'Visible'] !== false),
    shortcuts,
    icons,
    requests: {
      query: request(props, 'query'),
      insert: request(props, 'insert'),
      update: request(props, 'update'),
      delete: request(props, 'delete'),
    },
    pagination: {
      mode,
      size:
        typeof props.pageSize === 'number' && Number.isFinite(props.pageSize)
          ? Math.max(1, Math.min(1000, Math.trunc(props.pageSize)))
          : 25,
      pageBase: page.pageBase === 0 ? 0 : 1,
      pageParameter: stringValue(
        page.pageParameter,
        mode === 'auto' ? '' : mode === 'offset' ? 'offset' : 'page',
      ),
      sizeParameter: stringValue(
        page.sizeParameter,
        mode === 'auto' ? '' : mode === 'offset' ? 'limit' : 'pageSize',
      ),
      cursorParameter: stringValue(page.cursorParameter, mode === 'auto' ? '' : 'cursor'),
      recordsPath: stringValue(page.recordsPath, ''),
      totalPath: stringValue(page.totalPath, 'total'),
      totalPagesPath: stringValue(page.totalPagesPath, 'totalPages'),
      hasNextPath: stringValue(page.hasNextPath, 'hasNext'),
      nextCursorPath: stringValue(page.nextCursorPath, 'nextCursor'),
      prevCursorPath: stringValue(page.prevCursorPath, 'prevCursor'),
      lastCursorPath: stringValue(page.lastCursorPath, 'lastCursor'),
      totalHeader: stringValue(page.totalHeader, 'X-Total-Count'),
      linkHeader: stringValue(page.linkHeader, 'Link'),
      shortPage: page.shortPage !== false,
    },
  };
}
