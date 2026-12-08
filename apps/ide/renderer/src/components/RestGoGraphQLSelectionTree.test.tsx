// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GraphQLSchema } from '@webrad/project-model';
import { RestGoGraphQLSelectionTree } from './RestGoGraphQLSelectionTree';

afterEach(cleanup);

const schema: GraphQLSchema = {
  queryType: { name: 'Query' },
  types: [
    {
      kind: 'OBJECT',
      name: 'Query',
      fields: [
        {
          name: 'productsCollection',
          type: { kind: 'OBJECT', name: 'ProductsConnection' },
          args: [],
        },
      ],
    },
    {
      kind: 'OBJECT',
      name: 'ProductsConnection',
      fields: [{ name: 'edges', type: { kind: 'OBJECT', name: 'ProductsEdge' }, args: [] }],
    },
    {
      kind: 'OBJECT',
      name: 'ProductsEdge',
      fields: [{ name: 'node', type: { kind: 'OBJECT', name: 'Product' }, args: [] }],
    },
    {
      kind: 'OBJECT',
      name: 'Product',
      fields: [
        { name: 'id', type: { kind: 'SCALAR', name: 'BigInt' }, args: [] },
        { name: 'name', type: { kind: 'SCALAR', name: 'String' }, args: [] },
        { name: 'category', type: { kind: 'OBJECT', name: 'Category' }, args: [] },
        {
          name: 'stockItems',
          type: {
            kind: 'LIST',
            name: null,
            ofType: {
              kind: 'NON_NULL',
              name: null,
              ofType: { kind: 'OBJECT', name: 'StockItem' },
            },
          },
          args: [],
        },
        { name: 'relatedProducts', type: { kind: 'OBJECT', name: 'ProductsConnection' }, args: [] },
      ],
    },
    {
      kind: 'OBJECT',
      name: 'Category',
      fields: [
        { name: 'description', type: { kind: 'SCALAR', name: 'String' }, args: [] },
        { name: 'parent', type: { kind: 'OBJECT', name: 'Category' }, args: [] },
      ],
    },
    {
      kind: 'OBJECT',
      name: 'StockItem',
      fields: [{ name: 'sku', type: { kind: 'SCALAR', name: 'String' }, args: [] }],
    },
    { kind: 'SCALAR', name: 'BigInt' },
    { kind: 'SCALAR', name: 'String' },
  ],
};

function SelectionTreeHarness({
  initialPaths = [],
}: {
  readonly initialPaths?: readonly string[];
}) {
  const [selectionPaths, setSelectionPaths] = useState(initialPaths);
  return (
    <RestGoGraphQLSelectionTree
      schema={schema}
      rootField="productsCollection"
      table="Product"
      kind="query"
      selectionPaths={selectionPaths}
      onChange={setSelectionPaths}
    />
  );
}

describe('RestGO GraphQL selection tree', () => {
  it('starts with scalar fields only and keeps relationships collapsed until requested', () => {
    render(<SelectionTreeHarness />);

    expect(screen.getByRole('checkbox', { name: 'Select id' }).isConnected).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Expand category' }).getAttribute('aria-expanded'),
    ).toBe('false');
    expect(
      (screen.getByRole('checkbox', { name: 'Show collections (1:N)' }) as HTMLInputElement)
        .checked,
    ).toBe(false);
    expect(screen.queryByRole('button', { name: 'Expand stockItems' })).toBeNull();
    expect(screen.getByText('BigInt').isConnected).toBe(true);
  });

  it('expands only materialized levels and leaves deeper relationships on demand', async () => {
    const user = userEvent.setup();
    render(<SelectionTreeHarness />);

    await user.click(screen.getByRole('button', { name: 'Expand All' }));

    expect(screen.getByRole('button', { name: 'Collapse category' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Expand parent' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Collapse parent' })).toBeNull();
  });

  it('expands independent nested paths and selects scalar fields without selecting descendants', async () => {
    const user = userEvent.setup();
    render(<SelectionTreeHarness />);

    await user.click(screen.getByRole('button', { name: 'Expand category' }));
    await user.click(screen.getByRole('button', { name: 'Select all scalar fields in category' }));

    expect(
      (screen.getByRole('checkbox', { name: 'Select category.description' }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Expand parent' }).getAttribute('aria-expanded'),
    ).toBe('false');
    expect(screen.getByText('1 field selected').isConnected).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Collapse category' }));
    expect(screen.getByText('Selected fields').isConnected).toBe(true);
    expect(screen.queryByRole('checkbox', { name: 'Select category.description' })).toBeNull();
  });

  it('hides collections by default, restores selected collections and searches without changing selection', async () => {
    const user = userEvent.setup();
    render(<SelectionTreeHarness initialPaths={['stockItems.sku']} />);

    expect(
      (screen.getByRole('checkbox', { name: 'Show collections (1:N)' }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    expect(
      (screen.getByRole('checkbox', { name: 'Select stockItems.sku' }) as HTMLInputElement).checked,
    ).toBe(true);
    await user.click(screen.getByRole('checkbox', { name: 'Show collections (1:N)' }));
    expect(screen.getByText(/1 selected collection field is hidden/u).isConnected).toBe(true);

    await user.click(screen.getByRole('checkbox', { name: 'Show collections (1:N)' }));
    const search = screen.getByRole('searchbox', { name: 'Search fields' });
    await user.type(search, 'sku');

    expect(
      (screen.getByRole('checkbox', { name: 'Select stockItems.sku' }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(screen.getByText('1 field selected').isConnected).toBe(true);
    const expandedCollections = screen.getAllByRole('button', { name: 'Collapse stockItems' });
    expect(expandedCollections.length).toBeGreaterThan(0);
    expect(expandedCollections[0]?.getAttribute('aria-expanded')).toBe('true');
  });

  it('finds nested fields while preserving hierarchy and leaving selections unchanged', async () => {
    const user = userEvent.setup();
    render(<SelectionTreeHarness initialPaths={['id']} />);

    await user.type(screen.getByRole('searchbox', { name: 'Search fields' }), 'description');

    expect(
      screen.getByRole('button', { name: 'Collapse category' }).getAttribute('aria-expanded'),
    ).toBe('true');
    expect(screen.getByRole('checkbox', { name: 'Select category.description' }).isConnected).toBe(
      true,
    );
    expect(screen.getByText('1 field selected').isConnected).toBe(true);
    await user.clear(screen.getByRole('searchbox', { name: 'Search fields' }));
    expect((screen.getByRole('checkbox', { name: 'Select id' }) as HTMLInputElement).checked).toBe(
      true,
    );
  });

  it('keeps stale saved selections visible and only removes them after an explicit uncheck', async () => {
    const user = userEvent.setup();
    render(<SelectionTreeHarness initialPaths={['legacyField']} />);

    const unavailable = screen.getByRole('region', { name: 'Unavailable selections' });
    expect(
      (
        within(unavailable).getByRole('checkbox', {
          name: 'Select legacyField',
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(within(unavailable).getByText('Unavailable').isConnected).toBe(true);
    await user.click(within(unavailable).getByRole('checkbox', { name: 'Select legacyField' }));
    expect(screen.queryByRole('region', { name: 'Unavailable selections' })).toBeNull();
  });

  it('allows valid recursive paths but stops materializing at the configured schema depth', async () => {
    const user = userEvent.setup();
    render(<SelectionTreeHarness />);

    await user.click(screen.getByRole('button', { name: 'Expand category' }));
    for (let depth = 0; depth < 10; depth++) {
      const nextParent = screen.getByRole('button', { name: 'Expand parent' });
      if ((nextParent as HTMLButtonElement).disabled) break;
      await user.click(nextParent);
    }
    expect(
      (screen.getByRole('button', { name: 'Expand parent' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByRole('tree', { name: 'Fields for Product' }).isConnected).toBe(true);
  });
});
