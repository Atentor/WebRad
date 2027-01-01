import { z } from 'zod';
import {
  StoredComponentPackageManifestSchema,
  hasUnsupportedComponentPattern,
  type ComponentPackageManifest,
} from './component-package.js';

/** Only registry names and versions/ranges/tags; never paths, URLs or CLI options. */
export const NpmPackageNameSchema = z
  .string()
  .max(214)
  .regex(
    /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
    'Use an NPM package name such as dayjs or @scope/package.',
  )
  .refine(
    (name) =>
      !['node_modules', 'favicon.ico', '__proto__', 'constructor', 'prototype'].includes(name) &&
      !name.startsWith('@webrad/'),
    'This package name is reserved.',
  )
  .refine(
    (name) => !['pdf-lib', 'shaka-player', '@pdf-lib/standard-fonts'].includes(name),
    'This module is bundled with WebRAD. Installing an alternative version is unsupported because the compiler preserves its built-in module.',
  );

export const NpmPackageVersionSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(
    /^[a-zA-Z0-9*~^<>=|+., -]+$/,
    'Use a registry version, range or tag. URLs, local paths and CLI options are unsupported.',
  )
  .refine((version) => !version.startsWith('-'), 'A package version cannot be a CLI option.');

// A local component is represented by a portable, content-addressed npm tarball.
// This exception belongs only to saved dependencies. The npm command API still
// accepts registry versions exclusively and receives local bytes through a picker.
export const MAX_LOCAL_EXTENSION_BYTES = 8 * 1024 * 1024;
export const LocalExtensionSpecSchema = z
  .string()
  .regex(/^file:\.webrad\/extensions\/[a-f0-9]{64}\.tgz$/u);
export const ProjectDependencySchema = z.union([NpmPackageVersionSchema, LocalExtensionSpecSchema]);

/** A saved identity pin for extensions that declare a GitHub publisher. */
export const GitHubExtensionPublisherSchema = z
  .object({
    provider: z.literal('github'),
    id: z.number().int().positive(),
    login: z
      .string()
      .max(39)
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]*$/u),
    repositoryId: z.number().int().positive(),
    repository: z
      .string()
      .max(100)
      .regex(/^[a-zA-Z0-9._-]+$/u)
      .refine((name) => name !== '.' && name !== '..'),
    packageName: NpmPackageNameSchema,
  })
  .strict();

export type GitHubExtensionPublisher = Readonly<z.infer<typeof GitHubExtensionPublisherSchema>>;

export interface ProjectPackages {
  readonly version: 1;
  readonly dependencies: Readonly<Record<string, string>>;
  /** Portable NPM lock JSON. node_modules is restored explicitly and never serialized. */
  readonly lockfile: string | null;
  /** Base64 npm archives by direct dependency name. Registry packages have no archive here. */
  readonly localArchives?: Readonly<Record<string, string>>;
  readonly components?: Readonly<
    Record<
      string,
      {
        readonly version: string;
        readonly manifest: ComponentPackageManifest;
        readonly publisher?: GitHubExtensionPublisher;
        /** SHA-256 for package metadata and the declared browser modules and types. */
        readonly files?: Readonly<Record<string, string>>;
      }
    >
  >;
}

export function parseNpmLockfile(text: string): Record<string, unknown> {
  const value: unknown = JSON.parse(text);
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Invalid package-lock.json.');
  const lock = value as Record<string, unknown>;
  if (![2, 3].includes(Number(lock.lockfileVersion)))
    throw new Error('Packages require an NPM lockfile version 2 or 3.');
  if (typeof lock.packages !== 'object' || lock.packages === null || Array.isArray(lock.packages))
    throw new Error('The NPM lockfile has no package records.');
  for (const [key, entry] of Object.entries(lock.packages)) {
    if (
      key !== '' &&
      (!key.startsWith('node_modules/') || key.split('/').includes('..') || key.includes('\\'))
    )
      throw new Error('The NPM lockfile contains an unsafe package path.');
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry))
      throw new Error('The NPM lockfile contains an invalid package record.');
    const record = entry as Record<string, unknown>;
    if (record.link === true) throw new Error('Linked/local packages are not supported.');
    if (record.resolved !== undefined) {
      if (typeof record.resolved === 'string' && record.resolved.startsWith('file:')) {
        const name = key.slice('node_modules/'.length);
        const root = lock.packages as Record<string, { dependencies?: Record<string, string> }>;
        if (
          !LocalExtensionSpecSchema.safeParse(record.resolved).success ||
          !NpmPackageNameSchema.safeParse(name).success ||
          root['']?.dependencies?.[name] !== record.resolved ||
          typeof record.integrity !== 'string' ||
          !/^sha512-[A-Za-z0-9+/]{86}==$/u.test(record.integrity)
        )
          throw new Error('Only locked direct extension archives are supported.');
        continue;
      }
      const url = new URL(String(record.resolved));
      if (url.protocol !== 'https:' || url.username || url.password)
        throw new Error('Package tarballs must use HTTPS without embedded credentials.');
    }
  }
  return lock;
}

// A Designer edit parses the whole model. Reuse only records created and frozen here.
// Data crossing a file or IPC boundary always takes the full validation path.
type LocalArchives = NonNullable<ProjectPackages['localArchives']>;
const validatedArchives = new WeakSet<LocalArchives>();
const localArchivesSchema = z.union([
  z.custom<LocalArchives>(
    (value) =>
      typeof value === 'object' && value !== null && validatedArchives.has(value as LocalArchives),
  ),
  z
    .record(
      NpmPackageNameSchema,
      z
        .string()
        .min(4)
        .max(Math.ceil(MAX_LOCAL_EXTENSION_BYTES / 3) * 4)
        .refine((data) => data.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/u.test(data)),
    )
    .transform((archives) => {
      validatedArchives.add(Object.freeze(archives));
      return archives;
    }),
]);

const componentFilesSchema = z
  .record(
    z
      .string()
      .max(202)
      .regex(/^[a-zA-Z0-9_.@-]+(?:\/[a-zA-Z0-9_.@-]+)*$/u)
      .refine((name) => !name.split('/').some((part) => part === '.' || part === '..')),
    z.string().regex(/^[0-9a-f]{64}$/u),
  )
  .refine(
    (files) => Object.hasOwn(files, 'package.json') && Object.keys(files).length <= 102,
    'Expected package.json and up to 101 declared component files.',
  );

export const ProjectPackagesSchema: z.ZodType<ProjectPackages> = z
  .object({
    version: z.literal(1),
    dependencies: z.record(NpmPackageNameSchema, ProjectDependencySchema),
    lockfile: z.string().max(20_000_000).nullable(),
    localArchives: localArchivesSchema.optional(),
    components: z
      .record(
        NpmPackageNameSchema,
        z
          .object({
            version: NpmPackageVersionSchema,
            manifest: StoredComponentPackageManifestSchema,
            publisher: GitHubExtensionPublisherSchema.optional(),
            files: componentFilesSchema.optional(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()
  .superRefine((packages, context) => {
    let archiveBytes = 0;
    for (const [name, data] of Object.entries(packages.localArchives ?? {})) {
      const length = (data.length / 4) * 3 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
      archiveBytes += length;
      if (length > MAX_LOCAL_EXTENSION_BYTES)
        context.addIssue({ code: 'custom', message: 'An extension archive exceeds 8 MiB.' });
      if (!LocalExtensionSpecSchema.safeParse(packages.dependencies[name]).success)
        context.addIssue({
          code: 'custom',
          path: ['localArchives', name],
          message: 'An embedded archive must belong to a local extension dependency.',
        });
    }
    if (archiveBytes > 32 * 1024 * 1024)
      context.addIssue({ code: 'custom', message: 'Local extension archives exceed 32 MiB.' });
    for (const [name, spec] of Object.entries(packages.dependencies)) {
      if (
        spec.startsWith('file:') &&
        (!Object.hasOwn(packages.localArchives ?? {}, name) || packages.lockfile === null)
      )
        context.addIssue({
          code: 'custom',
          path: ['dependencies', name],
          message: 'Local extensions require their embedded archive and lockfile.',
        });
    }
    for (const name of Object.keys(packages.components ?? {})) {
      const entry = packages.components?.[name];
      const publisher = entry?.publisher;
      if (entry?.files && hasUnsupportedComponentPattern(entry.manifest))
        context.addIssue({
          code: 'custom',
          path: ['components', name, 'manifest'],
          message: 'Installed component packages must use supported text patterns.',
        });
      if (publisher && publisher.packageName !== name)
        context.addIssue({
          code: 'custom',
          path: ['components', name, 'publisher'],
          message: 'The publisher binding must name this dependency.',
        });
      if (!Object.hasOwn(packages.dependencies, name))
        context.addIssue({
          code: 'custom',
          path: ['components', name],
          message: 'Component packages must be direct dependencies.',
        });
      if (packages.lockfile === null)
        context.addIssue({
          code: 'custom',
          path: ['components', name],
          message: 'Component metadata requires a locked package version.',
        });
    }
    if (Object.keys(packages.dependencies).length > 500)
      context.addIssue({
        code: 'custom',
        message: 'A project supports at most 500 direct packages.',
      });
    if (packages.lockfile !== null) {
      try {
        const lock = parseNpmLockfile(packages.lockfile);
        const entries = lock.packages as Record<string, Record<string, unknown>>;
        const root = entries[''];
        const dependencies = root?.dependencies ?? {};
        if (
          JSON.stringify(Object.entries(packages.dependencies).sort()) !==
          JSON.stringify(Object.entries(dependencies).sort())
        )
          throw new Error(
            'The NPM lockfile does not match the project dependencies. Restore or reinstall the affected package.',
          );
        for (const [name, componentPackage] of Object.entries(packages.components ?? {})) {
          if (entries[`node_modules/${name}`]?.version !== componentPackage.version)
            throw new Error(`Component metadata for ${name} does not match the locked version.`);
        }
        for (const name of Object.keys(packages.localArchives ?? {})) {
          if (entries[`node_modules/${name}`]?.resolved !== packages.dependencies[name])
            throw new Error(`The locked extension archive for ${name} does not match its path.`);
        }
      } catch (error) {
        context.addIssue({
          code: 'custom',
          path: ['lockfile'],
          message: error instanceof Error ? error.message : 'Invalid NPM lockfile.',
        });
      }
    }
  });
