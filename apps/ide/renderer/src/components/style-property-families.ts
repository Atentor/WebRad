import {
  COMPONENT_STYLE_PROPERTY_EXCLUSIVE_PAIRS,
  type ComponentStylePropertyDefinition,
} from '@webrad/project-model';

const exclusiveLabels = {
  backgroundColor: 'Background',
  borderColor: 'Border color and gradient',
  textColor: 'Color and gradient',
} satisfies Record<(typeof COMPONENT_STYLE_PROPERTY_EXCLUSIVE_PAIRS)[number][0], string>;

export function stylePropertyFamilies(definitions: readonly ComponentStylePropertyDefinition[]) {
  const groups = new Map<
    string,
    { label: string | undefined; definitions: ComponentStylePropertyDefinition[] }
  >();
  for (const definition of definitions) {
    const pair = COMPONENT_STYLE_PROPERTY_EXCLUSIVE_PAIRS.find(
      ([first, second]) => definition.name === first || definition.name === second,
    );
    const label = pair ? exclusiveLabels[pair[0]] : undefined;
    const key = pair?.[0] ?? definition.name;
    const group = groups.get(key);
    if (group) group.definitions.push(definition);
    else groups.set(key, { label, definitions: [definition] });
  }
  return [...groups.values()];
}
