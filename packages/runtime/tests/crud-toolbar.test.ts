// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebApiClient } from '../src/api-client.js';
import { CrudAction } from '../src/crud-toolbar-model.js';
import { WebCrudToolbar, type CrudToolbarEventArgs } from '../src/crud-toolbar.js';
import type { WebGraphQLRuntimeOperation, WebGraphQLSource } from '../src/graphql.js';

const toolbars: WebCrudToolbar[] = [];

function mount(props: Record<string, unknown> = {}): WebCrudToolbar {
  const element = document.createElement('div');
  document.body.append(element);
  const toolbar = new WebCrudToolbar(element, props);
  toolbars.push(toolbar);
  return toolbar;
}

afterEach(() => {
  for (const toolbar of toolbars.splice(0)) {
    toolbar.dispose();
    toolbar.element.remove();
  }
});

describe('CRUD Toolbar', () => {
  it('uses the saved GraphQL query and its matching update while preserving the identity filter', async () => {
    const query: WebGraphQLRuntimeOperation = {
      id: 'customers',
      name: 'Customers',
      database: 'app',
      table: 'customer',
      kind: 'query',
      rootField: 'customerCollection',
      document: '',
      parameters: [],
      selections: [],
    };
    const update: WebGraphQLRuntimeOperation = {
      ...query,
      id: 'update',
      name: 'UpdateCustomer',
      kind: 'update',
      parameters: [
        {
          name: 'id',
          type: 'Int!',
          kind: 'integer',
          required: true,
          enumValues: [],
          source: { role: 'filter', fieldPath: '/id', identityEligible: true },
        },
        {
          name: 'displayName',
          type: 'String!',
          kind: 'string',
          required: true,
          enumValues: [],
          source: { role: 'input', fieldPath: '/name' },
        },
      ],
    };
    const row = { id: 12, name: 'Before' };
    const executePageById = vi.fn().mockResolvedValue({
      rows: [row],
      pageInfo: { endCursor: null, hasNextPage: false },
      totalCount: 1,
    });
    const executeMutationById = vi.fn().mockResolvedValue({ affectedCount: 1, records: [] });
    const operations = [query, update];
    const client: WebGraphQLSource = {
      id: 'client',
      operations,
      authenticated: true,
      getOperation: (id) => operations.find((operation) => operation.id === id),
      getVariables: () => ({}),
      getPage: () => undefined,
      subscribe: () => () => undefined,
      executePageById,
      executeMutationById,
    };
    const toolbar = mount({ dataSource: 'graphql', queryOperation: query.id });
    toolbar.bindSources(null, client);
    expect(await toolbar.Refresh()).toBe(true);
    expect(executePageById).toHaveBeenCalledWith(
      query.id,
      expect.objectContaining({ publish: false }),
    );
    expect(await toolbar.Edit()).toBe(true);
    expect(await toolbar.Post({ id: 98, name: 'After' })).toBe(true);
    expect(executeMutationById).toHaveBeenCalledWith(update.id, { id: 12, displayName: 'After' });
  });

  it('awaits the before handler, cancels safely and calls action events in order', async () => {
    const toolbar = mount();
    toolbar.setRecords([{ id: 1 }]);
    const calls: string[] = [];
    let cancel = true;
    toolbar.bindEvent('BeforeAction', async (_sender, event) => {
      const { detail } = event as CustomEvent<CrudToolbarEventArgs>;
      await Promise.resolve();
      calls.push('before');
      expect(detail.action).toBe(CrudAction.Delete);
      detail.cancel = cancel;
      detail.replaceWith(() => {
        calls.push('request');
        return { rows: [] };
      });
    });
    toolbar.bindEvent('BeforeDelete', () => {
      calls.push('before delete');
    });
    toolbar.bindEvent('AfterDelete', () => {
      calls.push('after delete');
    });
    toolbar.bindEvent('AfterAction', () => {
      calls.push('after');
    });

    expect(await toolbar.Delete()).toBe(false);
    expect(calls).toEqual(['before']);
    expect(toolbar.currentRecord).toEqual({ id: 1 });

    cancel = false;
    expect(await toolbar.Delete()).toBe(true);
    expect(calls).toEqual([
      'before',
      'before',
      'before delete',
      'request',
      'after delete',
      'after',
    ]);
    expect(toolbar.currentRecord).toBeNull();
  });

  it('maps HTTP methods, includes amended payloads and uses the original record key', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) =>
      init?.method === 'GET'
        ? Response.json([{ id: 'a/b', name: 'Before' }])
        : new Response(null, { status: 204 }),
    );
    const client = new WebApiClient({ baseUrl: 'https://example.test', fetch });
    const toolbar = mount({
      dataSource: 'http',
      queryUrl: '/records',
      insertUrl: '/records',
      updateUrl: '/records/{id}',
      updateMethod: 'PUT',
      deleteUrl: '/records/{id}',
    });
    toolbar.bindSources(client, null);
    toolbar.bindEvent('BeforeAction', (_sender, event) => {
      const { detail } = event as CustomEvent<CrudToolbarEventArgs>;
      if (detail.action === CrudAction.Post)
        detail.payload = { ...detail.payload, confirmed: true };
    });
    expect(await toolbar.Refresh()).toBe(true);
    expect(await toolbar.Insert()).toBe(true);
    expect(await toolbar.Post({ name: 'New' })).toBe(true);
    expect(await toolbar.Edit()).toBe(true);
    expect(await toolbar.Post({ id: 'replacement', name: 'Changed' })).toBe(true);
    expect(await toolbar.Delete()).toBe(true);

    expect(fetch.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ['https://example.test/records', 'GET'],
      ['https://example.test/records', 'POST'],
      ['https://example.test/records', 'GET'],
      ['https://example.test/records/a%2Fb', 'PUT'],
      ['https://example.test/records', 'GET'],
      ['https://example.test/records/a%2Fb', 'DELETE'],
      ['https://example.test/records', 'GET'],
    ]);
    expect(JSON.parse(String(fetch.mock.calls[3]?.[1]?.body))).toMatchObject({
      name: 'Changed',
      confirmed: true,
    });
    client.dispose();
  });

  it('crosses page boundaries and distinguishes the last row from the last page', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
      const page = Number(new URL(String(input)).searchParams.get('page'));
      return Response.json(page === 1 ? [{ id: 1 }, { id: 2 }] : [{ id: 3 }], {
        headers: { 'X-Total-Count': '3' },
      });
    });
    const client = new WebApiClient({ baseUrl: 'https://example.test', fetch });
    const toolbar = mount({
      dataSource: 'http',
      queryUrl: '/records',
      paginationMode: 'page',
      pageSize: 2,
    });
    toolbar.bindSources(client, null);
    expect(await toolbar.Refresh()).toBe(true);
    expect(await toolbar.Next()).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(toolbar.isLastRecord).toBe(false);
    expect(await toolbar.Next()).toBe(true);
    expect(toolbar.currentRecord).toEqual({ id: 3 });
    expect(toolbar.isLastPage).toBe(true);
    expect(toolbar.isLastRecord).toBe(true);
    expect(await toolbar.Next()).toBe(false);
    expect(await toolbar.Prior()).toBe(true);
    expect(toolbar.currentRecord).toEqual({ id: 2 });
    expect(fetch).toHaveBeenCalledTimes(2);
    client.dispose();
  });

  it('uses cursor continuation and disables Last when the endpoint cannot jump', async () => {
    const toolbar = mount({ paginationMode: 'cursor', loadMode: 'server' });
    const read = vi.fn((args: CrudToolbarEventArgs) =>
      args.pageRequest.cursor === 'more'
        ? { rows: [{ id: 2 }], hasNext: false, total: 2 }
        : { rows: [{ id: 1 }], nextCursor: 'more', hasNext: true, total: 2 },
    );
    toolbar.bindEvent('BeforeAction', (_sender, event) => {
      (event as CustomEvent<CrudToolbarEventArgs>).detail.replaceWith(read);
    });
    expect(await toolbar.First()).toBe(true);
    expect(await toolbar.Last()).toBe(false);
    expect(await toolbar.Next()).toBe(true);
    expect(await toolbar.Prior()).toBe(true);
    expect(read.mock.calls.map(([args]) => args.pageRequest.cursor)).toEqual([null, 'more', null]);
  });
});
