import { describe, expect, it } from 'vitest';
import type { GraphQLOperationChoice } from '@webrad/project-model';
import { newGraphQLSpec } from './restgo-graphql-draft';

const nestedOnlyChoice: GraphQLOperationChoice = {
  rootField: 'recordsCollection',
  table: 'Record',
  description: '',
  selection: [
    {
      path: 'category.description',
      label: 'category › description',
      type: 'String',
      kind: 'string',
      enumValues: [],
      list: false,
      nullable: true,
    },
  ],
  filters: [],
  orderBy: [],
  inputs: [],
  supportsAnd: false,
  supportsOr: false,
  pagination: false,
};

describe('new RestGO GraphQL operation defaults', () => {
  it('does not preselect a nested field when the table has no scalar field in the current level', () => {
    expect(
      newGraphQLSpec('query', 20, nestedOnlyChoice, nestedOnlyChoice.selection).selectionPaths,
    ).toEqual([]);
  });

  it('defaults to a root scalar when one is available', () => {
    const choice: GraphQLOperationChoice = {
      ...nestedOnlyChoice,
      selection: [
        ...nestedOnlyChoice.selection,
        {
          path: 'name',
          label: 'name',
          type: 'String',
          kind: 'string',
          enumValues: [],
          list: false,
          nullable: true,
        },
      ],
    };

    expect(newGraphQLSpec('query', 20, choice, choice.selection).selectionPaths).toEqual(['name']);
  });
});
