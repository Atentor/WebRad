import { readFileSync, realpathSync } from 'node:fs';
import { builtinModules } from 'node:module';
import path from 'node:path';
import {
  componentPackageDeclarationPath,
  componentPackageSpecifier,
  type ComponentRegistry,
} from '@webrad/component-registry';

export interface ComponentPackagePaths {
  readonly modules: ReadonlyMap<string, string>;
  readonly declarations: ReadonlyMap<string, string>;
}

export function resolveComponentPackagePaths(
  registry: ComponentRegistry,
  root?: string,
): ComponentPackagePaths {
  const modules = new Map<string, string>();
  const declarations = new Map<string, string>();
  const boundary = createPackageBoundary(root);
  if (boundary.root === undefined) return { modules, declarations };
  for (const { type, origin, packageRuntime } of registry.list()) {
    if (origin === undefined || packageRuntime === undefined) continue;
    const packageRoot = path.join(boundary.root, 'node_modules', origin.package);
    const metadataFile = path.join(packageRoot, 'package.json');
    if (!boundary.contains(metadataFile)) continue;
    let realPackageRoot: string;
    try {
      realPackageRoot = realpathSync(packageRoot);
      if (!isWithinDirectory(realPackageRoot, realpathSync(metadataFile))) continue;
      const metadata: unknown = JSON.parse(
        readFileSync(metadataFile, 'utf8').replace(/^\uFEFF/u, ''),
      );
      if (
        typeof metadata !== 'object' ||
        metadata === null ||
        Reflect.get(metadata, 'name') !== origin.package ||
        Reflect.get(metadata, 'version') !== origin.version
      )
        continue;
    } catch {
      continue;
    }
    const specifier = componentPackageSpecifier(type);
    for (const [map, relative] of [
      [modules, packageRuntime.module],
      [declarations, componentPackageDeclarationPath(packageRuntime)],
    ] as const) {
      const file = path.join(packageRoot, relative);
      if (!boundary.contains(file)) continue;
      try {
        if (isWithinDirectory(realPackageRoot, realpathSync(file))) map.set(specifier, file);
      } catch {
        // A file removed during package restoration is unresolved for this build.
      }
    }
  }
  return { modules, declarations };
}

const browserUnavailableModules = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));

export function isNodeBuiltin(specifier: string): boolean {
  return specifier.startsWith('node:') || browserUnavailableModules.has(specifier);
}

export function browserPackageError(specifier: string): string {
  return `The Node.js module "${specifier}" is unavailable in browser applications. Choose a browser-compatible package; Preview, Web/PWA and Tauri do not expose Node.js APIs.`;
}

export function isWithinDirectory(directory: string, fileName: string): boolean {
  const relative = path.relative(directory, path.resolve(fileName));
  return (
    relative === '' ||
    (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  );
}

/** Check real paths as well as lexical paths so package symlinks cannot escape the project. */
export function createPackageBoundary(packageRoot: string | undefined): {
  readonly root: string | undefined;
  readonly contains: (fileName: string) => boolean;
} {
  if (packageRoot === undefined) return { root: undefined, contains: () => false };
  if (!path.isAbsolute(packageRoot) || packageRoot.includes('\0')) {
    throw new Error('The project packageRoot must be an absolute directory.');
  }
  const root = path.resolve(packageRoot);
  const modules = path.join(root, 'node_modules');
  let realModules: string;
  try {
    realModules = realpathSync(modules);
    if (!isWithinDirectory(realpathSync(root), realModules)) {
      return { root, contains: () => false };
    }
  } catch {
    return { root, contains: () => false };
  }
  return {
    root,
    contains(fileName) {
      // TypeScript and esbuild may return the canonical path after resolving a
      // project opened through a junction. Accept both representations while
      // still checking the actual target against the owned dependency tree.
      if (!isWithinDirectory(modules, fileName) && !isWithinDirectory(realModules, fileName))
        return false;
      try {
        return isWithinDirectory(realModules, realpathSync(fileName));
      } catch {
        return false;
      }
    },
  };
}
