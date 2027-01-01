import {
  compileComponentPattern,
  type ComponentPackageComponent,
  type ComponentPackageManifest,
  type ComponentPackageProperty,
  type ProjectPackages,
} from '@webrad/project-model';
import { InvalidComponentDefinitionError } from './errors.js';
import { defaultComponentRegistry, geometryProperties } from './mvp-components.js';
import { ComponentRegistry } from './registry.js';
import type {
  ComponentDefinition,
  ComponentEventDefinition,
  ComponentPropertyDefinition,
} from './types.js';

/** The installed package that provides a component. */
export interface ComponentPackageOrigin {
  readonly package: string;
  readonly version: string;
}

export function componentPackageSpecifier(type: string): string {
  return `@webrad/component-packages/${type}`;
}

export function componentPackageDeclarationPath(
  runtime: ComponentPackageComponent['runtime'],
): string {
  return (
    runtime.types ??
    runtime.module.replace(/\.(?:mjs|cjs|js)$/u, (extension) =>
      extension === '.mjs' ? '.d.mts' : extension === '.cjs' ? '.d.cts' : '.d.ts',
    )
  );
}

export function createProjectComponentRegistry(
  packages: ProjectPackages | undefined,
): ComponentRegistry {
  const definitions = defaultComponentRegistry.list();
  const builtIns = definitions.filter((definition) => definition.origin === undefined);
  if (packages?.components === undefined && builtIns.length === definitions.length)
    return defaultComponentRegistry;
  const registry = new ComponentRegistry(builtIns);
  for (const [name, entry] of Object.entries(packages?.components ?? {}))
    registerComponentPackage(registry, entry.manifest, { package: name, version: entry.version });
  return registry;
}

const DEFAULT_BOUNDS = { width: 240, height: 120 } as const;
/** Names the host owns, in addition to the properties it exposes in the Inspector. */
const HOST_PROPERTY_NAMES = new Set([
  'backgroundColor',
  'bindEvent',
  'borderColor',
  'color',
  'constructor',
  'currentRowBindings',
  'dispose',
  'element',
  'emit',
  'id',
  'prototype',
  'tabIndex',
  'webradPaintOverrides',
]);

function validatorFor(property: ComponentPackageProperty): (value: unknown) => boolean {
  switch (property.type) {
    case 'string': {
      const { maxLength } = property;
      let matches: ((value: string) => boolean) | undefined;
      try {
        if (property.pattern !== undefined) matches = compileComponentPattern(property.pattern);
      } catch {
        // The Designer can display legacy snapshots for recovery. Never run their
        // patterns or accept edits against a rule the current host cannot enforce.
        return () => false;
      }
      return (value) =>
        typeof value === 'string' &&
        (maxLength === undefined || value.length <= maxLength) &&
        (matches === undefined || matches(value));
    }
    case 'number': {
      const { min, max, integer } = property;
      return (value) =>
        typeof value === 'number' &&
        Number.isFinite(value) &&
        (min === undefined || value >= min) &&
        (max === undefined || value <= max) &&
        (integer !== true || Number.isInteger(value));
    }
    case 'boolean':
      return (value) => typeof value === 'boolean';
    case 'enum': {
      const options = new Set(property.options);
      return (value) => typeof value === 'string' && options.has(value);
    }
    case 'color':
      return (value) => typeof value === 'string';
    case 'string-list':
      return (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');
    case 'json':
      return (value) => value !== undefined;
  }
}

function propertyDefinition(
  property: ComponentPackageProperty,
  category: string,
): ComponentPropertyDefinition {
  return {
    name: property.name,
    label: property.label ?? property.name,
    type: property.type,
    category: property.category ?? category,
    source: 'props',
    defaultValue: property.defaultValue,
    ...(property.description === undefined ? {} : { description: property.description }),
    ...(property.type === 'enum' ? { options: property.options } : {}),
    validateValue: validatorFor(property),
  };
}

/**
 * The host adds geometry and layout for visuals and only identity for services.
 */
export function definitionFromComponentPackage(
  component: ComponentPackageComponent,
  origin: ComponentPackageOrigin,
): ComponentDefinition {
  const bounds = component.defaultBounds ?? DEFAULT_BOUNDS;
  const hostProperties: readonly ComponentPropertyDefinition[] = component.visual
    ? geometryProperties(bounds)
    : [{ name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' }];
  const reserved = new Set([
    ...hostProperties.map((property) => property.name),
    ...HOST_PROPERTY_NAMES,
  ]);
  for (const property of component.properties) {
    if (reserved.has(property.name))
      throw new InvalidComponentDefinitionError(
        `${component.type}: property "${property.name}" is reserved by WebRAD.`,
      );
  }
  const category = component.displayName;
  const events: ComponentEventDefinition[] = component.events.map((event) => ({
    name: event.name,
    label: event.label ?? event.name,
    category: 'Behavior',
    eventType: 'Event',
    ...(event.description === undefined ? {} : { description: event.description }),
    ...(event.detail === undefined
      ? {}
      : {
          eventDetailType: event.detail.type,
          eventDetailProperties: [...new Set(event.detail.properties)],
        }),
  }));
  return {
    type: component.type,
    displayName: component.displayName,
    namePrefix: component.namePrefix ?? component.type,
    palette: {
      category: component.palette?.category ?? (component.visual ? 'Components' : 'Nonvisual'),
      caption: component.palette?.caption ?? component.displayName,
    },
    icon: 'group',
    visual: component.visual,
    instanceScopedRuntimeId: !component.visual,
    // Project Styles need a default style per type; packaged components have none yet.
    supportsStyles: false,
    canHaveChildren: false,
    defaultEvent: component.defaultEvent ?? component.events[0]?.name ?? null,
    defaultBounds: { ...bounds },
    defaults: {
      ...Object.fromEntries(component.properties.map((p) => [p.name, p.defaultValue])),
      ...(component.visual ? { visible: true, collapseWhenHidden: true, enabled: true } : {}),
    },
    properties: [
      ...hostProperties,
      ...component.properties.map((property) => propertyDefinition(property, category)),
    ],
    events,
    origin: { ...origin },
    packageRuntime: {
      ...component.runtime,
      properties: component.properties.map((property) => property.name),
    },
  };
}

/**
 * Registers every component of a package, or none: a collision with a built-in
 * type, another package or an invalid definition leaves the registry unchanged.
 */
export function registerComponentPackage(
  registry: ComponentRegistry,
  manifest: ComponentPackageManifest,
  origin: ComponentPackageOrigin,
): readonly string[] {
  const definitions = manifest.components.map((component) =>
    definitionFromComponentPackage(component, origin),
  );
  const registered: string[] = [];
  try {
    for (const definition of definitions) {
      registry.register(definition);
      registered.push(definition.type);
    }
  } catch (error) {
    for (const type of registered) registry.unregister(type);
    throw error;
  }
  return registered;
}

/** Removes the components that a package provided, for example when a project closes. */
export function unregisterComponentPackage(
  registry: ComponentRegistry,
  packageName: string,
): readonly string[] {
  const removed = registry
    .list()
    .filter((definition) => definition.origin?.package === packageName)
    .map((definition) => definition.type);
  for (const type of removed) registry.unregister(type);
  return removed;
}
