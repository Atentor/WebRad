import { createHash } from 'node:crypto';
import { closeSync, fstatSync, openSync, readSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { componentPackageDeclarationPath } from '@webrad/component-registry';
import {
  COMPONENT_PACKAGE_MANIFEST_VERSION,
  GitHubExtensionPublisherSchema,
  NpmPackageNameSchema,
  NpmPackageVersionSchema,
  SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS,
  parseComponentPackageManifest,
  type ComponentPackageManifest,
  type ProjectPackages,
} from '@webrad/project-model';

type Snapshot = NonNullable<ProjectPackages['components']>[string];
type InstalledSnapshot = Snapshot & { readonly files: Readonly<Record<string, string>> };

/** Contains a user-facing mismatch reason, never raw JSON, source text or a filesystem path. */
export class ComponentPackageMismatch extends Error {}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function metadata(raw: unknown) {
  if (!record(raw) || !record(raw.webrad)) throw new Error('Expected a WebRAD extension package.');
  const webrad = raw.webrad;
  const name = NpmPackageNameSchema.parse(raw.name);
  const version = NpmPackageVersionSchema.parse(raw.version);
  if (
    typeof webrad.components !== 'string' ||
    (webrad.kind !== undefined && webrad.kind !== 'components') ||
    (webrad.schemaVersion !== undefined &&
      webrad.schemaVersion !== COMPONENT_PACKAGE_MANIFEST_VERSION) ||
    (webrad.apiVersion !== undefined &&
      !SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS.some((version) => version === webrad.apiVersion))
  )
    throw new Error('Unsupported WebRAD component manifest or API version.');
  const publisher = GitHubExtensionPublisherSchema.optional().parse(webrad.publisher);
  if (publisher && publisher.packageName !== name)
    throw new Error('The GitHub binding must match the extension package name.');
  return {
    name,
    version,
    publisher,
    components: webrad.components,
    apiVersion: webrad.apiVersion,
    embedded: webrad.manifest,
  };
}

function checkedManifest(
  information: ReturnType<typeof metadata>,
  source: unknown,
): ComponentPackageManifest {
  const parsed = parseComponentPackageManifest(source);
  if (!parsed.success) throw new Error(parsed.errors.join('\n'));
  const { apiVersion, embedded } = information;
  if (apiVersion !== undefined && apiVersion !== (parsed.manifest.apiVersion ?? 1))
    throw new Error('The advertised extension API differs from the component manifest.');
  if (embedded !== undefined) {
    const advertised = parseComponentPackageManifest(embedded);
    if (!advertised.success || !isDeepStrictEqual(advertised.manifest, parsed.manifest))
      throw new Error('The published extension metadata differs from its component manifest.');
  }
  for (const { runtime } of parsed.manifest.components) {
    if (!/\.[cm]?js$/u.test(runtime.module))
      throw new Error('The runtime must be a JavaScript module.');
    if (!/\.d\.[cm]?ts$/u.test(componentPackageDeclarationPath(runtime)))
      throw new Error('The runtime must have a TypeScript declaration file.');
  }
  return parsed.manifest;
}

/** Archive inspection uses the same version and manifest rules as installed dependencies. */
export function validateComponentManifest(raw: unknown, source: unknown): ComponentPackageManifest {
  return checkedManifest(metadata(raw), source);
}

function inside(directory: string, file: string): boolean {
  const relative = path.relative(directory, file);
  return (
    relative !== '' &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

function packageFile(directory: string, relative: string): string {
  if (
    !relative
      .split('/')
      .every((part) => /^[A-Za-z0-9_.@-]+$/u.test(part) && part !== '.' && part !== '..')
  )
    throw new Error('Invalid extension file path.');
  const file = realpathSync(path.join(directory, relative));
  if (!inside(directory, file) || !statSync(file).isFile())
    throw new Error(`Invalid file in extension: ${relative}.`);
  return file;
}

/**
 * Hash the exact installed bytes, including any BOM. Only the two JSON documents
 * are decoded. JavaScript and declarations are streamed without loading code.
 */
function readFile(
  directory: string,
  relative: string,
  hashes: Map<string, string>,
  json: boolean,
): unknown {
  if (!json && hashes.has(relative)) return;
  const descriptor = openSync(packageFile(directory, relative), 'r');
  try {
    const before = fstatSync(descriptor);
    if (!before.isFile()) throw new Error('Expected a regular extension file.');
    if (json && before.size > 2_000_000) throw new Error('Package metadata exceeds 2 MB.');
    const buffer = Buffer.alloc(json ? before.size : Math.min(before.size, 64 * 1024));
    const hash = createHash('sha256');
    let position = 0;
    while (position < before.size) {
      const offset = json ? position : 0;
      const length = Math.min(before.size - position, buffer.length);
      const bytes = readSync(descriptor, buffer, offset, length, position);
      if (!bytes) throw new Error('An extension file changed while being read.');
      hash.update(buffer.subarray(offset, offset + bytes));
      position += bytes;
    }
    const after = fstatSync(descriptor);
    if (after.size !== before.size || after.mtimeMs !== before.mtimeMs)
      throw new Error('An extension file changed while being read.');
    hashes.set(relative, hash.digest('hex'));
    if (json) return JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/u, '')) as unknown;
  } finally {
    closeSync(descriptor);
  }
}

/**
 * Shared by discovery, status, Monaco and every compilation target. Older projects
 * have no file hashes, but still pin the package, version and full v1 manifest.
 */
export function inspectInstalledComponentPackage(
  rootPath: string,
  packageName: string,
  saved?: Snapshot,
): InstalledSnapshot {
  const name = NpmPackageNameSchema.parse(packageName);
  const modules = path.join(realpathSync(rootPath), 'node_modules');
  const directory = realpathSync(path.join(modules, name));
  if (!inside(modules, directory))
    throw new ComponentPackageMismatch(
      'The installed extension is outside the project dependencies.',
    );

  const hashes = new Map<string, string>();
  const info = metadata(readFile(directory, 'package.json', hashes, true));
  if (info.name !== name || (saved && info.version !== saved.version))
    throw new ComponentPackageMismatch(
      'The installed extension name or version differs from the project snapshot.',
    );
  if (
    saved &&
    (saved.publisher || saved.files) &&
    !isDeepStrictEqual(saved.publisher, info.publisher)
  )
    throw new ComponentPackageMismatch(
      'The installed GitHub publisher differs from the project snapshot.',
    );
  const manifest = checkedManifest(info, readFile(directory, info.components, hashes, true));
  if (saved && !isDeepStrictEqual(manifest, saved.manifest))
    throw new ComponentPackageMismatch('The installed manifest differs from the project snapshot.');

  for (const { runtime } of manifest.components) {
    readFile(directory, runtime.module, hashes, false);
    readFile(directory, componentPackageDeclarationPath(runtime), hashes, false);
  }
  const files = Object.fromEntries(hashes);
  if (saved?.files && !isDeepStrictEqual(files, saved.files))
    throw new ComponentPackageMismatch(
      'The installed extension files differ from the project snapshot.',
    );
  return {
    version: info.version,
    manifest,
    ...(info.publisher && { publisher: info.publisher }),
    files,
  };
}
