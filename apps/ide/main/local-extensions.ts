import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { entries } from 'tar/core';
import { z } from 'zod';
import { componentPackageDeclarationPath } from '@webrad/component-registry';
import {
  MAX_LOCAL_EXTENSION_BYTES,
  NpmPackageVersionSchema,
  hasUnsupportedComponentPattern,
  parseNpmLockfile,
  type ProjectPackages,
} from '@webrad/project-model';
import type { ExtensionPackage } from '../shared/package-contracts';
import { validateComponentManifest } from './component-packages';
import { describeExtension, extensionMetadataSchema } from './extension-catalog';

const decompress = promisify(gunzip);
const dependencyVersions = z.record(z.string(), NpmPackageVersionSchema).optional();
const localMetadataSchema = extensionMetadataSchema.extend({
  dependencies: dependencyVersions,
  optionalDependencies: dependencyVersions,
  peerDependencies: dependencyVersions,
});

export interface LocalExtensionArchive {
  readonly bytes: Buffer;
  readonly extension: ExtensionPackage;
  readonly spec: string;
  readonly integrity: string;
}

async function readArchive(file: string): Promise<Buffer> {
  const handle = await fs.open(file, 'r');
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > MAX_LOCAL_EXTENSION_BYTES)
      throw new Error('Select an extension archive of at most 8 MiB.');
    const bytes = Buffer.alloc(info.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const chunk = await handle.read(bytes, length, bytes.length - length);
      if (!chunk.bytesRead) break;
      length += chunk.bytesRead;
    }
    if (length !== info.size) throw new Error('The extension file changed while being read.');
    return bytes.subarray(0, length);
  } finally {
    await handle.close();
  }
}

export async function openLocalExtension(file: string): Promise<LocalExtensionArchive> {
  if (path.extname(file).toLowerCase() !== '.tgz')
    throw new Error('Choose a WebRAD extension package (.tgz).');
  return inspectLocalExtension(await readArchive(file));
}

/** Inspect only data from the npm archive. npm handles installation with scripts disabled. */
async function inspectLocalExtension(bytes: Buffer): Promise<LocalExtensionArchive> {
  if (bytes.length > MAX_LOCAL_EXTENSION_BYTES) throw new Error('Extension exceeds 8 MiB.');
  const tar = await decompress(bytes, { maxOutputLength: 32 * 1024 * 1024 });
  if (tar[0] === 0x1f && tar[1] === 0x8b) throw new Error('Nested archives are unsupported.');
  const files = new Set<string>();
  const portablePaths = new Set<string>();
  const metadata = new Map<string, string>();
  for await (const entry of entries(tar, { strict: true, platform: 'posix' })) {
    const directory = entry.type === 'Directory';
    if (directory && (entry.path === 'package/' || entry.path === 'package')) continue;
    const relative = entry.path.slice('package/'.length).replace(/\/$/u, '');
    const portable = relative.normalize('NFC').toLowerCase();
    if (
      !entry.path.startsWith('package/') ||
      (!directory && entry.type !== 'File' && entry.type !== 'OldFile') ||
      relative.length > 500 ||
      /[\\<>:"|?*]/u.test(relative) ||
      portable.split('/').some((part) => !part || part === 'node_modules' || /[. ]$/u.test(part)) ||
      portablePaths.has(portable) ||
      portablePaths.size >= 4000
    )
      throw new Error('The extension contains invalid, duplicate or excessive archive entries.');
    portablePaths.add(portable);
    if (directory) continue;
    files.add(relative);
    if (relative.endsWith('.json') && entry.size <= 2_000_000)
      metadata.set(relative, await entry.text());
  }
  const read = (relative: string): unknown => {
    const text = metadata.get(relative);
    if (!text) throw new Error(`Extension metadata is missing or too large: ${relative}.`);
    return JSON.parse(text.replace(/^\uFEFF/u, '')) as unknown;
  };
  const raw = read('package.json');
  const parsed = localMetadataSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error('Expected a WebRAD component package with a supported API and npm version.');
  const { name, webrad } = parsed.data;
  const manifest = validateComponentManifest(raw, read(webrad.components));
  for (const { runtime } of manifest.components) {
    if (!files.has(runtime.module) || !files.has(componentPackageDeclarationPath(runtime)))
      throw new Error(
        `The extension is missing the runtime or type declarations for ${runtime.export}.`,
      );
  }
  const release = describeExtension(parsed.data, manifest);
  return {
    bytes,
    spec: `file:.webrad/extensions/${createHash('sha256').update(bytes).digest('hex')}.tgz`,
    integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
    extension: { name, ...release, releases: [release] },
  };
}

async function materialize(root: string, archive: LocalExtensionArchive): Promise<void> {
  const file = path.join(root, archive.spec.slice('file:'.length));
  for (const directory of [path.join(root, '.webrad'), path.dirname(file)]) {
    await fs.mkdir(directory, { recursive: true });
    if (
      (await fs.lstat(directory)).isSymbolicLink() ||
      path.relative(directory, await fs.realpath(directory)) !== ''
    )
      throw new Error('Local extension storage must be a project directory without links.');
  }
  let handle;
  try {
    handle = await fs.open(file, 'wx');
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
    if ((await fs.lstat(file)).isSymbolicLink() || !(await readArchive(file)).equals(archive.bytes))
      throw new Error(`Unexpected file at ${file}. Move it aside to restore this extension.`, {
        cause: error,
      });
    return;
  }
  try {
    await handle.writeFile(archive.bytes);
  } catch (error) {
    await handle.close();
    await fs.rm(file, { force: true });
    throw error;
  }
  await handle.close();
}

/** Restores the same immutable archives after Save As or transfer to a different machine. */
export async function prepareLocalExtensions(
  root: string,
  packages: ProjectPackages | undefined,
  selected: LocalExtensionArchive | undefined,
  signal: AbortSignal,
  removing?: string,
): Promise<void> {
  if (packages?.localArchives && packages.lockfile) {
    const lock = parseNpmLockfile(packages.lockfile).packages as Record<
      string,
      { version?: string; integrity?: string }
    >;
    for (const [name, base64] of Object.entries(packages.localArchives)) {
      signal.throwIfAborted();
      const saved = packages.components?.[name];
      if (
        (name === removing || name === selected?.extension.name) &&
        saved &&
        !saved.files &&
        hasUnsupportedComponentPattern(saved.manifest)
      )
        continue;
      const archive = await inspectLocalExtension(Buffer.from(base64, 'base64'));
      const entry = lock[`node_modules/${name}`];
      if (
        !entry ||
        archive.extension.name !== name ||
        archive.extension.version !== entry.version ||
        archive.spec !== packages.dependencies[name] ||
        archive.integrity !== entry.integrity
      )
        throw new Error(`The saved extension archive for ${name} does not match its lockfile.`);
      await materialize(root, archive);
    }
  }
  if (selected) await materialize(root, selected);
}
