import { z } from 'zod';
import { compileComponentPattern } from './component-pattern.js';

export { compileComponentPattern };

/**
 * Manifest of an installable component package (`webrad.component.json`).
 * It is pure data: it describes a component for the Component Registry and
 * points at the package's browser runtime, but never contains executable code.
 */
export const COMPONENT_PACKAGE_MANIFEST_VERSION = 1 as const;

/** Newest first. Keep earlier contracts readable when adding a browser API. */
export const SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS = [1] as const;
export const COMPONENT_PACKAGE_API_VERSION = SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS[0];

const typeNameSchema = z
  .string()
  .regex(/^[A-Z][A-Za-z0-9]{1,63}$/u, 'Use PascalCase letters and digits, up to 64 characters.')
  .refine((value) => !value.startsWith('Web'), 'The "Web" prefix is reserved for built-in types.');

const propertyNameSchema = z
  .string()
  .regex(/^[a-z][A-Za-z0-9]{0,63}$/u, 'Use lowerCamelCase letters and digits.');

const eventNameSchema = z.string().regex(/^On[A-Z][A-Za-z0-9]{0,62}$/u, 'Use OnPascalCase.');

const identifierSchema = z.string().regex(/^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/u);

/** A relative POSIX path inside the package; it cannot leave the package directory. */
const packagePathSchema = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9_.@/-]+$/u, 'Use a relative POSIX path.')
  .refine(
    (value) =>
      !value.startsWith('/') &&
      !value.endsWith('/') &&
      value.split('/').every((part) => part !== '' && part !== '.' && part !== '..'),
    'The path must stay inside the package.',
  );

const textSchema = z.string().trim().min(1).max(100);
const descriptionSchema = z.string().trim().max(500);

const commonProperty = {
  name: propertyNameSchema,
  label: textSchema.optional(),
  category: textSchema.optional(),
  description: descriptionSchema.optional(),
};

const propertySchema = z.discriminatedUnion('type', [
  z
    .object({
      ...commonProperty,
      type: z.literal('string'),
      defaultValue: z.string().max(10_000),
      maxLength: z.number().int().min(0).max(100_000).optional(),
      pattern: z.string().max(200).optional(),
    })
    .strict(),
  z
    .object({
      ...commonProperty,
      type: z.literal('number'),
      defaultValue: z.number().finite(),
      min: z.number().finite().optional(),
      max: z.number().finite().optional(),
      integer: z.boolean().optional(),
    })
    .strict(),
  z.object({ ...commonProperty, type: z.literal('boolean'), defaultValue: z.boolean() }).strict(),
  z
    .object({
      ...commonProperty,
      type: z.literal('enum'),
      options: z.array(z.string().trim().min(1).max(100)).min(1).max(100),
      defaultValue: z.string(),
    })
    .strict(),
  z
    .object({ ...commonProperty, type: z.literal('color'), defaultValue: z.string().max(100) })
    .strict(),
  z
    .object({
      ...commonProperty,
      type: z.literal('string-list'),
      defaultValue: z.array(z.string().max(1_000)).max(1_000),
    })
    .strict(),
  z.object({ ...commonProperty, type: z.literal('json'), defaultValue: z.json() }).strict(),
]);

const eventSchema = z
  .object({
    name: eventNameSchema,
    label: textSchema.optional(),
    description: descriptionSchema.optional(),
    /** Typed payload exposed to handlers as `event.detail`; declared by the package's types. */
    detail: z
      .object({ type: identifierSchema, properties: z.array(propertyNameSchema).max(32) })
      .strict()
      .optional(),
  })
  .strict();

const componentSchema = (readSnapshot: boolean) =>
  z
    .object({
      type: typeNameSchema,
      displayName: textSchema,
      /** Prefix for generated names such as `Chart1`; defaults to the type. */
      namePrefix: identifierSchema.optional(),
      palette: z
        .object({ category: textSchema.optional(), caption: textSchema.optional() })
        .strict()
        .optional(),
      /** Only visual components own an element in the generated application. */
      visual: z.boolean(),
      defaultBounds: z
        .object({ width: z.number().min(1).max(10_000), height: z.number().min(1).max(10_000) })
        .strict()
        .optional(),
      defaultEvent: eventNameSchema.optional(),
      properties: z.array(propertySchema).max(100),
      events: z.array(eventSchema).max(50),
      runtime: z
        .object({
          /** Browser ES module that exports the component class. */
          module: packagePathSchema,
          export: identifierSchema,
          /** Declaration file that gives Monaco the typed class and event details. */
          types: packagePathSchema.optional(),
        })
        .strict(),
    })
    .strict()
    .superRefine((component, context) => {
      const seen = new Set<string>();
      component.properties.forEach((property, index) => {
        if (seen.has(property.name))
          context.addIssue({
            code: 'custom',
            path: ['properties', index, 'name'],
            message: `Property "${property.name}" is declared more than once.`,
          });
        seen.add(property.name);
        if (property.type === 'enum' && !property.options.includes(property.defaultValue))
          context.addIssue({
            code: 'custom',
            path: ['properties', index, 'defaultValue'],
            message: 'The default value must be one of the options.',
          });
        if (property.type === 'number') {
          const { min, max, defaultValue, integer } = property;
          if (
            (min !== undefined && defaultValue < min) ||
            (max !== undefined && defaultValue > max) ||
            (integer === true && !Number.isInteger(defaultValue)) ||
            (min !== undefined && max !== undefined && max < min)
          )
            context.addIssue({
              code: 'custom',
              path: ['properties', index, 'defaultValue'],
              message: 'The default value must respect the declared range.',
            });
        }
        if (property.type === 'string') {
          let matches: ((value: string) => boolean) | undefined;
          try {
            if (property.pattern !== undefined) matches = compileComponentPattern(property.pattern);
          } catch {
            if (!readSnapshot)
              context.addIssue({
                code: 'custom',
                path: ['properties', index, 'pattern'],
                message: 'Use literals, character classes, anchors and simple quantifiers.',
              });
          }
          if (
            (property.maxLength !== undefined &&
              property.defaultValue.length > property.maxLength) ||
            (matches && !matches(property.defaultValue))
          )
            context.addIssue({
              code: 'custom',
              path: ['properties', index, 'defaultValue'],
              message: 'The default value must match the declared pattern and length.',
            });
        }
      });
      const events = new Set<string>();
      component.events.forEach((event, index) => {
        if (events.has(event.name))
          context.addIssue({
            code: 'custom',
            path: ['events', index, 'name'],
            message: `Event "${event.name}" is declared more than once.`,
          });
        events.add(event.name);
      });
      if (component.defaultEvent !== undefined && !events.has(component.defaultEvent))
        context.addIssue({
          code: 'custom',
          path: ['defaultEvent'],
          message: 'The default event must be declared in events.',
        });
    });

const manifestSchema = (readSnapshot: boolean) =>
  z
    .object({
      schemaVersion: z.literal(COMPONENT_PACKAGE_MANIFEST_VERSION),
      /** Initial v1 packages omitted this field. Preserve their serialized manifests. */
      apiVersion: z.literal(SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS).optional(),
      components: z.array(componentSchema(readSnapshot)).min(1).max(50),
    })
    .strict()
    .superRefine((manifest, context) => {
      const types = new Set<string>();
      manifest.components.forEach((component, index) => {
        if (types.has(component.type))
          context.addIssue({
            code: 'custom',
            path: ['components', index, 'type'],
            message: `Component type "${component.type}" is declared more than once.`,
          });
        types.add(component.type);
      });
    });

export const ComponentPackageManifestSchema = manifestSchema(false);
/** Read pre-hash project snapshots so an incompatible extension can be replaced in the IDE. */
export const StoredComponentPackageManifestSchema = manifestSchema(true);
export type ComponentPackageManifest = z.infer<typeof ComponentPackageManifestSchema>;
export type ComponentPackageComponent = ComponentPackageManifest['components'][number];
export type ComponentPackageProperty = ComponentPackageComponent['properties'][number];

export function hasUnsupportedComponentPattern(manifest: ComponentPackageManifest): boolean {
  for (const component of manifest.components) {
    for (const property of component.properties) {
      if (property.type !== 'string' || property.pattern === undefined) continue;
      try {
        compileComponentPattern(property.pattern);
      } catch {
        return true;
      }
    }
  }
  return false;
}

/** Parses untrusted manifest JSON; the error lists every problem with its path. */
export function parseComponentPackageManifest(
  value: unknown,
):
  | { readonly success: true; readonly manifest: ComponentPackageManifest }
  | { readonly success: false; readonly errors: readonly string[] } {
  const result = ComponentPackageManifestSchema.safeParse(value);
  if (result.success) return { success: true, manifest: result.data };
  return {
    success: false,
    errors: result.error.issues.map(
      (issue) => `${issue.path.map(String).join('.') || 'manifest'}: ${issue.message}`,
    ),
  };
}
