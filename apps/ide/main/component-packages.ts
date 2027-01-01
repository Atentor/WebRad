import { open, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import {
  ComponentPackageMismatch,
  inspectInstalledComponentPackage,
} from '@webrad/compiler/component-packages';
import { parseNpmLockfile, type ProjectPackages } from '@webrad/project-model';
import {
  createProjectComponentRegistry,
  registerComponentPackage,
} from '@webrad/component-registry';

export { validateComponentManifest } from '@webrad/compiler/component-packages';

const packageAdvertisement = z.object({ webrad: z.object({ components: z.unknown() }) });

function inside(directory: string, file: string): boolean {
  const relative = path.relative(directory, file);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function missing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

async function packageJsonPath(directory: string): Promise<string> {
  const file = await realpath(path.join(directory, 'package.json'));
  if (!inside(directory, file) || !(await stat(file)).isFile())
    throw new Error('Invalid package.json in extension.');
  return file;
}

export async function readPackageMetadata(file: string): Promise<unknown> {
  const handle = await open(file, 'r');
  try {
    const info = await handle.stat();
    if (!info.isFile()) throw new Error('Package metadata must be a regular file.');
    const { size } = info;
    if (size > 2_000_000) throw new Error('Package metadata exceeds 2 MB.');
    const buffer = Buffer.alloc(size + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length);
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length !== size) throw new Error('Package metadata changed while being read.');
    return JSON.parse(buffer.toString('utf8', 0, length).replace(/^\uFEFF/u, '')) as unknown;
  } finally {
    await handle.close();
  }
}

export async function installedExtensionIssue(
  rootPath: string,
  name: string,
  saved: NonNullable<ProjectPackages['components']>[string],
): Promise<string | undefined> {
  try {
    inspectInstalledComponentPackage(rootPath, name, saved);
    return undefined;
  } catch (error) {
    if (error instanceof ComponentPackageMismatch) return error.message;
    return 'The installed extension is incomplete or incompatible.';
  }
}

export async function discoverComponentPackages(
  rootPath: string,
  packages: ProjectPackages,
  strict = true,
): Promise<ProjectPackages> {
  if (packages.lockfile === null || Object.keys(packages.dependencies).length === 0)
    return packages;
  const lock = parseNpmLockfile(packages.lockfile).packages as Record<string, { version?: string }>;
  const root = await realpath(rootPath);
  const modules = path.join(root, 'node_modules');
  const components: Record<string, NonNullable<ProjectPackages['components']>[string]> = {
    ...packages.components,
  };
  const registry = createProjectComponentRegistry({
    ...packages,
    components: strict ? {} : components,
  });
  for (const name of Object.keys(packages.dependencies).sort()) {
    const saved = Object.hasOwn(components, name) ? components[name] : undefined;
    if (!strict && saved) continue;
    let hasComponentManifest = saved !== undefined;
    try {
      const directory = await realpath(path.join(modules, name));
      if (!inside(modules, directory))
        throw new Error('Package directory is outside node_modules.');
      const raw = await readPackageMetadata(await packageJsonPath(directory));
      const declaration = packageAdvertisement.safeParse(raw);
      if (!declaration.success || declaration.data.webrad.components === undefined) {
        if (saved) throw new Error('The installed package no longer provides a WebRAD extension.');
        continue;
      }
      hasComponentManifest = true;
      const entry = inspectInstalledComponentPackage(root, name, saved);
      if (entry.version !== lock[`node_modules/${name}`]?.version)
        throw new Error('Restore the version recorded in the project lockfile.');
      registerComponentPackage(registry, entry.manifest, { package: name, version: entry.version });
      components[name] = entry;
    } catch (error) {
      if (!strict || (!hasComponentManifest && missing(error))) continue;
      throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`, {
        cause: error,
      });
    }
  }
  return Object.keys(components).length ? { ...packages, components } : packages;
}
