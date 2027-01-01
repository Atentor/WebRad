import { realpathSync } from 'node:fs';
import { builtinModules } from 'node:module';
import path from 'node:path';
import type { ProjectPackages } from '@webrad/project-model';
import {
  componentPackageDeclarationPath,
  componentPackageSpecifier,
  type ComponentRegistry,
} from '@webrad/component-registry';
import { inspectInstalledComponentPackage } from './component-packages.js';

export interface ComponentPackagePaths {
  readonly modules: ReadonlyMap<string, string>;
  readonly declarations: ReadonlyMap<string, string>;
}

export function resolveComponentPackagePaths(
  registry: ComponentRegistry,
  root?: string,
  snapshots?: ProjectPackages['components'],
): ComponentPackagePaths {
  const modules = new Map<string, string>();
  const declarations = new Map<string, string>();
  const boundary = createPackageBoundary(root);
  if (boundary.root === undefined) return { modules, declarations };
  // A package can provide several types. Resolve all of them from one verified snapshot.
  const inspected = new Set<string>();
  for (const { origin } of registry.list()) {
    if (!origin || inspected.has(origin.package)) continue;
    inspected.add(origin.package);
    try {
      const { version, manifest } = inspectInstalledComponentPackage(
        boundary.root,
        origin.package,
        snapshots?.[origin.package],
      );
      if (version !== origin.version) continue;
      const directory = path.join(boundary.root, 'node_modules', origin.package);
      for (const component of manifest.components) {
        const definition = registry.get(component.type);
        const runtime = definition?.packageRuntime;
        if (
          !definition?.origin ||
          !runtime ||
          definition.origin.package !== origin.package ||
          definition.origin.version !== version ||
          definition.visual !== component.visual ||
          runtime.module !== component.runtime.module ||
          runtime.export !== component.runtime.export ||
          componentPackageDeclarationPath(runtime) !==
            componentPackageDeclarationPath(component.runtime)
        )
          continue;
        const specifier = componentPackageSpecifier(component.type);
        const module = path.join(directory, runtime.module);
        const declaration = path.join(directory, componentPackageDeclarationPath(runtime));
        if (!boundary.contains(module) || !boundary.contains(declaration)) continue;
        modules.set(specifier, module);
        declarations.set(specifier, declaration);
      }
    } catch {
      // Leave both paths unresolved. The compiler reports affected instances and imports.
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
