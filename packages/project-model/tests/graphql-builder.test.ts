import { describe, expect, it } from 'vitest';
import {
  buildProjectGraphQLOperation,
  describeGraphQLSelectionFields,
  describeGraphQLSelectionPath,
  searchGraphQLSelectionFields,
  type GraphQLSchema,
} from '../src/index.js';

type GraphQLFieldType = NonNullable<GraphQLSchema['types'][number]['fields']>[number];

function named(name: string): GraphQLFieldType['type'] {
  return { kind: 'OBJECT', name };
}

function listOf(name: string): GraphQLFieldType['type'] {
  return {
    kind: 'LIST',
    name: null,
    ofType: { kind: 'NON_NULL', name: null, ofType: named(name) },
  };
}

function schemaWithProductFields(
  productFields: readonly GraphQLFieldType[],
  additionalTypes: GraphQLSchema['types'] = [],
): GraphQLSchema {
  return {
    queryType: { name: 'Query' },
    types: [
      {
        kind: 'OBJECT',
        name: 'Query',
        fields: [{ name: 'productsCollection', type: named('ProductsConnection'), args: [] }],
      },
      {
        kind: 'OBJECT',
        name: 'ProductsConnection',
        fields: [{ name: 'edges', type: named('ProductsEdge'), args: [] }],
      },
      {
        kind: 'OBJECT',
        name: 'ProductsEdge',
        fields: [{ name: 'node', type: named('Product'), args: [] }],
      },
      { kind: 'OBJECT', name: 'Product', fields: productFields, inputFields: [] },
      { kind: 'SCALAR', name: 'String' },
      { kind: 'SCALAR', name: 'BigInt' },
      { kind: 'SCALAR', name: 'Boolean' },
      { kind: 'SCALAR', name: 'Datetime' },
      ...additionalTypes,
    ],
  };
}

const productSchema = schemaWithProductFields(
  [
    {
      name: 'id',
      type: { kind: 'NON_NULL', name: null, ofType: { kind: 'SCALAR', name: 'BigInt' } },
      args: [],
    },
    { name: 'name', type: { kind: 'SCALAR', name: 'String' }, args: [] },
    { name: 'updatedAt', type: { kind: 'SCALAR', name: 'Datetime' }, args: [] },
    { name: 'category', type: named('Category'), args: [] },
    { name: 'stockItems', type: listOf('StockItem'), args: [] },
    { name: 'relatedProducts', type: named('ProductsConnection'), args: [] },
  ],
  [
    {
      kind: 'OBJECT',
      name: 'Category',
      fields: [
        { name: 'description', type: { kind: 'SCALAR', name: 'String' }, args: [] },
        { name: 'parent', type: named('Category'), args: [] },
      ],
    },
    {
      kind: 'OBJECT',
      name: 'StockItem',
      fields: [{ name: 'code', type: { kind: 'SCALAR', name: 'String' }, args: [] }],
    },
  ],
);

function operationSpec(selectionPaths: readonly string[]) {
  return {
    id: 'products-query',
    name: 'Products_query',
    database: 'demo',
    spec: {
      kind: 'query' as const,
      rootField: 'productsCollection',
      selectionPaths,
      conditions: { logic: 'and' as const, items: [] },
      orderBy: [],
      inputs: [],
      pageSize: 10,
    },
  };
}

describe('GraphQL lazy field selection', () => {
  it('describes only the current level with GraphQL types and collection cardinality', () => {
    const fields = describeGraphQLSelectionFields(productSchema, 'productsCollection', 'query');

    expect(
      fields.map(({ name, selectionKind, isCollection, type }) => [
        name,
        selectionKind,
        isCollection,
        type,
      ]),
    ).toEqual([
      ['id', 'field', false, 'BigInt!'],
      ['name', 'field', false, 'String'],
      ['updatedAt', 'field', false, 'Datetime'],
      ['category', 'object', false, 'Category'],
      ['stockItems', 'list', true, '[StockItem!]'],
      ['relatedProducts', 'connection', true, 'ProductsConnection'],
    ]);
    expect(fields.find(({ name }) => name === 'category')?.expandable).toBe(true);
    expect(fields.find(({ name }) => name === 'stockItems')?.expandable).toBe(true);
  });

  it('resolves nested paths and stops recursive relationship expansion at the depth limit', () => {
    const nested = describeGraphQLSelectionFields(
      productSchema,
      'productsCollection',
      'query',
      'category.parent',
      2,
    );

    expect(nested.map(({ name }) => name)).toEqual(['description', 'parent']);
    expect(nested.find(({ name }) => name === 'parent')?.expandable).toBe(false);
    expect(
      describeGraphQLSelectionPath(
        productSchema,
        'productsCollection',
        'query',
        'category.description',
      ),
    ).toMatchObject({ name: 'description', type: 'String' });
  });

  it('searches nested fields and repeated relationships with bounded result counts', () => {
    const result = searchGraphQLSelectionFields(
      productSchema,
      'productsCollection',
      'query',
      'description',
      5,
      3,
    );

    expect(result.paths).toEqual([
      'category.description',
      'category.parent.description',
      'category.parent.parent.description',
    ]);
    expect(result.truncated).toBe(true);
  });

  it('preserves old dotted selections and generates nested connection selections without duplicates', () => {
    const operation = buildProjectGraphQLOperation(
      productSchema,
      operationSpec(['id', 'category.description', 'relatedProducts.name', 'category.description']),
    );

    expect(operation.runtime.document).toContain(
      'productsCollection { edges { node { id category { description } relatedProducts { edges { node { name } } } } } }',
    );
    expect(operation.runtime.document.match(/description/gu)).toHaveLength(1);
    expect(operation.spec.selectionPaths).toEqual([
      'id',
      'category.description',
      'relatedProducts.name',
      'category.description',
    ]);
    expect(operation.runtime.selections).toEqual([
      {
        name: 'category',
        kind: 'object',
        children: [],
      },
      {
        name: 'relatedProducts',
        kind: 'connection',
        children: [],
      },
    ]);
    expect(operation.responseSchema.root.children.map(({ name }) => name)).toEqual([
      'id',
      'category',
      'relatedProducts',
    ]);
    expect(operation.responseSchema.root.children.find(({ name }) => name === 'id')).toMatchObject({
      path: '/*/id',
      fieldType: 'string',
    });
  });

  it('keeps large schemas responsive by bounding schema search work', () => {
    const additionalTypes = Array.from({ length: 500 }, (_, index) => ({
      kind: 'OBJECT',
      name: `Related${index}`,
      fields: [{ name: 'matchingValue', type: { kind: 'SCALAR', name: 'String' }, args: [] }],
    }));
    const fields = [
      ...productSchema.types.find(({ name }) => name === 'Product')!.fields!,
      ...additionalTypes.map((type) => ({
        name: `related${type.name}`,
        type: named(type.name),
        args: [],
      })),
    ];
    const largeSchema = schemaWithProductFields(fields, [
      ...productSchema.types.filter(
        ({ name }) =>
          ![
            'Query',
            'ProductsConnection',
            'ProductsEdge',
            'Product',
            'String',
            'BigInt',
            'Boolean',
            'Datetime',
          ].includes(name),
      ),
      ...additionalTypes,
    ]);

    expect(describeGraphQLSelectionFields(largeSchema, 'productsCollection', 'query')).toHaveLength(
      fields.length,
    );
    const result = searchGraphQLSelectionFields(
      largeSchema,
      'productsCollection',
      'query',
      'matchingValue',
      8,
      25,
    );
    expect(result.paths).toHaveLength(25);
    expect(result.truncated).toBe(true);
  });
});
