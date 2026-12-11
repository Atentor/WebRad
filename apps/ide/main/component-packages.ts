import { open, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import {
  parseComponentPackageManifest,
  parseNpmLockfile,
  type ProjectPackages,
} from '@webrad/project-model';
import {
  componentPackageDeclarationPath,
  createProjectComponentRegistry,
  registerComponentPackage,
} from '@webrad/component-registry';

const packageJson = z.object({
  name: z.string(),
  version: z.string(),
  webrad: z.object({ components: z.string() }),
});
const packageAdvertisement = z.object({ webrad: z.object({ components: z.unknown() }) });

function inside(directory: string, file: string): boolean {
  const relative = path.relative(directory, file);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function missing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

async function packageFile(directory: string, relative: string): Promise<string> {
  if (
    !relative
      .split('/')
      .every((part) => /^[A-Za-z0-9_.@-]+$/u.test(part) && part !== '.' && part !== '..')
  ) {
    throw new Error(`Invalid component package path: ${relative}`);
  }
  const file = await realpath(path.join(directory, relative));
  if (!inside(directory, file) || !(await stat(file)).isFile())
    throw new Error(`Invalid file in component package: ${relative}`);
  return file;
}

async function readJson(file: string): Promise<unknown> {
  const handle = await open(file, 'r');
  try {
    const { size } = await handle.stat();
    if (size > 2_000_000) throw new Error('Package metadata exceeds 2 MB.');
    const buffer = Buffer.alloc(size + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length);
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length > size) throw new Error('Package metadata changed while being read.');
    return JSON.parse(buffer.toString('utf8', 0, length).replace(/^\uFEFF/u, '')) as unknown;
  } finally {
    await handle.close();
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
  const registry = createProjectComponentRegistry({ ...packages, components });
  for (const name of Object.keys(packages.dependencies).sort()) {
    if (!strict && Object.hasOwn(components, name)) continue;
    let hasComponentManifest = false;
    try {
      const directory = await realpath(path.join(modules, name));
      if (!inside(modules, directory))
        throw new Error('Package directory is outside node_modules.');
      const raw = await readJson(await packageFile(directory, 'package.json'));
      const declaration = packageAdvertisement.safeParse(raw);
      if (!declaration.success || declaration.data.webrad.components === undefined) continue;
      hasComponentManifest = true;
      const metadata = packageJson.parse(raw);
      if (metadata.name !== name || metadata.version !== lock[`node_modules/${name}`]?.version)
        throw new Error('Restore the version recorded in the project lockfile.');
      const parsed = parseComponentPackageManifest(
        await readJson(await packageFile(directory, metadata.webrad.components)),
      );
      if (!parsed.success) throw new Error(parsed.errors.join('\n'));
      for (const { runtime } of parsed.manifest.components) {
        if (!/\.[cm]?js$/u.test(runtime.module))
          throw new Error('The runtime must be a JavaScript module.');
        const types = componentPackageDeclarationPath(runtime);
        if (!/\.d\.[cm]?ts$/u.test(types))
          throw new Error('The runtime must have a TypeScript declaration file.');
        await packageFile(directory, runtime.module);
        await packageFile(directory, types);
      }
      const entry = { version: metadata.version, manifest: parsed.manifest };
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
