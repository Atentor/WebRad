import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  NpmPackageNameSchema,
  NpmPackageVersionSchema,
  ProjectDependencySchema,
  ProjectPackagesSchema,
  hasUnsupportedComponentPattern,
  parseNpmLockfile,
  parseProject,
  type ProjectPackages,
  type WebRadProject,
} from '@webrad/project-model';
import { z } from 'zod';
import {
  discoverComponentPackages,
  installedExtensionIssue,
  readPackageMetadata,
} from './component-packages';
import {
  describeExtension,
  extensionMetadataSchema,
  registryExtension,
  registryExtensionSelection,
  type RegistryExtensionSelection,
} from './extension-catalog';
import { checkExtensionCompatibility, checkExtensionUsage } from './extension-compatibility';
import type { LocalExtensionArchive } from './local-extensions';
import { isNewerVersion, stableVersionSchema } from './update-release';
import type {
  InstalledPackage,
  PackageOperationRequest,
  PackageOperationResult,
  PackageProgress,
  PackageStatus,
} from '../shared/package-contracts';
import { assertCurrentPackages, packageRevision, projectSourceRevision } from './package-baseline';
import { PackageTransaction } from './package-transaction';
import { loadProjectFiles, resolveInsideProjectSecure } from './project-files';
import { detectNpmToolchain, executeNpm, redactPackageLog } from './package-toolchain';
import { latestPackageVersion } from './package-registry';
import { invalidatePackageTypes } from './package-types';

/** npm may replace directories, so reject pre-existing links before it can follow one. */
export async function assertSafePackageTree(rootPath: string, signal?: AbortSignal): Promise<void> {
  const root = await fs.realpath(rootPath);
  const modules = path.join(root, 'node_modules');
  const queue = [modules];
  let visited = 0;
  for (let index = 0; index < queue.length; index += 1) {
    signal?.throwIfAborted();
    const current = queue[index];
    if (current === undefined) continue;
    let stat;
    try {
      stat = await fs.lstat(current);
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') continue;
      throw error;
    }
    if (++visited > 200_000)
      throw new Error(
        'The existing node_modules tree is too large to inspect safely. Move it aside and restore dependencies.',
      );
    if (stat.isSymbolicLink()) {
      const real = await fs.realpath(current);
      const relative = path.relative(modules, real);
      if (
        current === modules ||
        relative === '..' ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
      )
        throw new Error(
          'node_modules contains a link outside the project dependencies. Remove the link before installing or restoring packages.',
        );
    } else if (stat.isDirectory()) {
      for (const entry of await fs.readdir(current)) queue.push(path.join(current, entry));
    }
  }
}

export async function loadPackagesProject(
  rootPath: string,
  projectId: string,
): Promise<WebRadProject> {
  if (!path.isAbsolute(rootPath)) throw new Error('An absolute opened project folder is required.');
  const files = await fs.readdir(rootPath);
  for (const file of files.filter((candidate) => candidate.endsWith('.wrproj'))) {
    const session = await loadProjectFiles(await resolveInsideProjectSecure(rootPath, file));
    if (session.project.id === projectId) return session.project;
  }
  throw new Error('Packages must belong to the active opened WebRAD project.');
}

async function checkExtensionUpdates(
  dependency: InstalledPackage,
  saved: NonNullable<ProjectPackages['components']>[string],
  signal: AbortSignal,
): Promise<InstalledPackage> {
  try {
    signal.throwIfAborted();
    const extension = await registryExtension(dependency.name, signal, saved.publisher);
    if (!extension)
      return {
        ...dependency,
        extensionUpdateError: 'No compatible published release was found.',
      };
    return {
      ...dependency,
      extension,
      latestVersion: extension.version,
      extensionUpdate:
        stableVersionSchema.safeParse(saved.version).success &&
        isNewerVersion(extension.version, saved.version),
    };
  } catch {
    return {
      ...dependency,
      extensionUpdateError: 'Unable to check npm for compatible updates. Refresh to retry.',
    };
  }
}

export async function packageStatus(
  rootPath: string,
  project: WebRadProject,
  checkUpdates = true,
): Promise<PackageStatus> {
  const dependencies: InstalledPackage[] = [];
  for (const [name, requested] of Object.entries(project.packages?.dependencies ?? {}).sort(
    ([left], [right]) => left.localeCompare(right),
  )) {
    let installedVersion: string | null;
    let description: string | undefined;
    let extensionIssue: string | undefined;
    let localMetadata: InstalledPackage['extension'];
    const extension = project.packages?.components?.[name];
    const requiresUpdate =
      extension && !extension.files && hasUnsupportedComponentPattern(extension.manifest);
    const local = project.packages?.localArchives?.[name] !== undefined;
    try {
      const manifestPath = await resolveInsideProjectSecure(
        rootPath,
        `node_modules/${name}/package.json`,
      );
      const raw = await readPackageMetadata(manifestPath);
      const manifest = z
        .object({ name: z.string(), version: z.string(), description: z.string().optional() })
        .parse(raw);
      if (manifest.name !== name)
        throw new Error(`Installed package ${name} has an unexpected manifest.`);
      installedVersion = manifest.version;
      description = manifest.description;
      if (extension) {
        extensionIssue =
          installedVersion !== extension.version
            ? `Expected version ${extension.version}, found ${installedVersion}.`
            : await installedExtensionIssue(rootPath, name, extension);
        const metadata = extensionMetadataSchema.safeParse(raw);
        if (!extensionIssue && metadata.success) {
          const release = describeExtension(metadata.data, extension.manifest);
          localMetadata = { name, ...release, releases: [release] };
        }
      }
    } catch {
      installedVersion = null;
      if (extension)
        extensionIssue = `Restore ${name}@${extension.version} from the project lockfile.`;
      // An incomplete ordinary dependency must not suppress other extensions' recovery.
    }
    dependencies.push({
      name,
      requested: local && extension ? extension.version : requested,
      installedVersion,
      description,
      local,
      extension: localMetadata,
      extensionIssue: requiresUpdate
        ? 'This release uses an unsupported text pattern. Choose a newer version or replace the local archive.'
        : extensionIssue,
      ...(requiresUpdate && { extensionRequiresUpdate: true }),
    });
  }
  if (checkUpdates && dependencies.length > 0) {
    const signal = AbortSignal.timeout(8_000);
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(4, dependencies.length) }, async () => {
        while (next < dependencies.length) {
          const index = next++;
          const dependency = dependencies[index];
          if (!dependency || dependency.local) continue;
          const saved = project.packages?.components?.[dependency.name];
          if (saved) {
            dependencies[index] = await checkExtensionUpdates(dependency, saved, signal);
            continue;
          }
          if (signal.aborted) continue;
          const latestVersion = await latestPackageVersion(dependency.name, signal);
          if (latestVersion !== undefined) dependencies[index] = { ...dependency, latestVersion };
        }
      }),
    );
  }
  const { available, nodeVersion, npmVersion, message } = await detectNpmToolchain();
  return {
    dependencies,
    toolchain: { available, nodeVersion, npmVersion, message },
    revision: createHash('sha256')
      .update(
        JSON.stringify([
          { ...project.packages, localArchives: undefined },
          dependencies.map((pkg) => [pkg.name, pkg.installedVersion, pkg.extensionIssue]),
        ]),
      )
      .digest('hex'),
  };
}

export function npmOperationArguments(
  request: Pick<PackageOperationRequest, 'action' | 'name' | 'version'>,
  rootPath: string,
  hasLockfile: boolean,
  localArchive?: LocalExtensionArchive,
): string[] {
  const flags = [
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    '--global=false',
    '--bin-links=false',
    '--workspaces=false',
    '--package-lock=true',
    '--registry=https://registry.npmjs.org',
    '--prefix',
    rootPath,
  ];
  if (request.action === 'restore') return [hasLockfile ? 'ci' : 'install', ...flags];
  const name = NpmPackageNameSchema.parse(request.name);
  if (request.action === 'remove') return ['uninstall', name, ...flags];
  const version = NpmPackageVersionSchema.parse(request.version ?? 'latest');
  return ['install', localArchive?.spec ?? `${name}@${version}`, '--save-exact', ...flags];
}

function assertExtensionOperation(
  request: PackageOperationRequest,
  packages: ProjectPackages,
  archive?: LocalExtensionArchive,
  selection?: RegistryExtensionSelection,
): void {
  const previous = request.project.packages;
  for (const [name, saved] of Object.entries(previous?.components ?? {})) {
    if (request.name === name && request.action !== 'restore') {
      if (request.action !== 'remove' && !packages.components?.[name])
        throw new Error(`The selected version of ${name} no longer provides a WebRAD extension.`);
      if (
        request.action !== 'remove' &&
        saved.publisher &&
        !isDeepStrictEqual(saved.publisher, packages.components?.[name]?.publisher)
      )
        throw new Error(`The new version of ${name} changes or removes its GitHub publisher.`);
      if (
        request.action !== 'remove' &&
        packages.components?.[name]?.version === saved.version &&
        (!isDeepStrictEqual(saved.manifest, packages.components?.[name]?.manifest) ||
          (saved.files && !isDeepStrictEqual(saved.files, packages.components?.[name]?.files)))
      )
        throw new Error(
          'The same extension version has different contents. Increment its version first.',
        );
      continue;
    }
    const installed = packages.components?.[name];
    // A restore of a legacy snapshot records file hashes for the first time.
    const expected =
      !saved.files && installed?.files
        ? {
            ...saved,
            ...(!saved.publisher && installed.publisher && { publisher: installed.publisher }),
            files: installed.files,
          }
        : saved;
    if (!isDeepStrictEqual(installed, expected))
      throw new Error(`The restored extension differs from the saved ${name}@${saved.version}.`);
  }
  if (!request.extension) return;
  const name = NpmPackageNameSchema.parse(request.name);
  const actual = packages.components?.[name];
  if (!actual || actual.version !== request.version || !packages.lockfile)
    throw new Error(`Expected a compatible WebRAD extension named ${name}@${request.version}.`);
  const lock = parseNpmLockfile(packages.lockfile).packages as Record<
    string,
    { resolved?: string; integrity?: string }
  >;
  const entry = lock[`node_modules/${name}`];
  if (
    selection &&
    ((selection.integrity && entry?.integrity !== selection.integrity) ||
      !isDeepStrictEqual(actual.publisher, selection.release.publisher) ||
      (actual.manifest.apiVersion ?? 1) !== selection.release.apiVersion)
  )
    throw new Error(
      'The installed release differs from the selected npm metadata. Refresh Extensions.',
    );
  const trustedSource = archive
    ? entry?.resolved === archive.spec && entry.integrity === archive.integrity
    : entry?.resolved?.startsWith('https://registry.npmjs.org/') && !!entry.integrity;
  if (!trustedSource)
    throw new Error(
      `The locked source or integrity for ${name} does not match the selected package.`,
    );
}

export async function runPackageOperation(
  request: PackageOperationRequest,
  signal: AbortSignal,
  progress: (event: PackageProgress) => void,
  archive?: LocalExtensionArchive,
  rollback?: ProjectPackages,
): Promise<PackageOperationResult> {
  // Resolve the opened root once; a later change to an ancestor link cannot retarget npm.
  request = { ...request, rootPath: await fs.realpath(request.rootPath) };
  signal.throwIfAborted();
  const project = parseProject(request.project);
  const projectFile = await resolveInsideProjectSecure(request.rootPath, project.name + '.wrproj');
  if (path.relative(request.rootPath, path.dirname(projectFile)) !== '')
    throw new Error('The project manifest must be in the opened project folder.');
  const revision = await packageRevision(projectFile);
  const existing = await loadProjectFiles(projectFile, { recoverPendingCleanup: false });
  if (
    existing.project.id !== project.id ||
    !isDeepStrictEqual(existing.project.packages, project.packages) ||
    projectSourceRevision(existing) !== projectSourceRevision(request)
  )
    throw new Error(
      'Project files changed. Reopen the project before starting another package operation.',
    );
  if (
    request.action !== 'install' &&
    request.action !== 'restore' &&
    project.packages?.dependencies[request.name ?? ''] === undefined
  )
    throw new Error('Only direct installed project dependencies can be updated or removed.');
  if (
    archive &&
    (archive.extension.name !== request.name ||
      archive.extension.version !== request.version ||
      !request.extension)
  )
    throw new Error('The selected archive does not match the requested extension release.');
  if (request.extension && !stableVersionSchema.safeParse(request.version).success)
    throw new Error('An exact extension version is required.');
  if (!!request.rollback !== !!rollback)
    throw new Error('The previous dependency snapshot is unavailable. Reopen Extensions.');
  if (
    rollback &&
    (!request.name ||
      !rollback.lockfile ||
      rollback.components?.[request.name]?.version !== request.version)
  )
    throw new Error('The previous extension version is unavailable.');
  if (!rollback && request.name && (request.action === 'install' || request.action === 'update')) {
    const pin = project.packages?.components?.[request.name]?.publisher;
    if (
      archive &&
      project.packages?.components?.[request.name]?.version === archive.extension.version &&
      project.packages?.dependencies[request.name] !== archive.spec
    )
      throw new Error(
        'This version is already installed with different contents. Export a new version.',
      );
    if (pin && archive) {
      if (!project.packages?.localArchives?.[request.name])
        throw new Error('Use the npm release to update this GitHub-linked registry package.');
      if (!isDeepStrictEqual(pin, archive.extension.publisher))
        throw new Error('The local archive changes or removes the linked GitHub publisher.');
    }
  }
  if (
    !archive &&
    !rollback &&
    request.name &&
    request.action !== 'remove' &&
    project.packages?.localArchives?.[request.name]
  )
    throw new Error('Use Install from File in Extensions to update a local package.');
  if (request.action === 'update' && request.name && !request.version) {
    const saved = project.packages?.components?.[request.name];
    if (saved) {
      const released = await registryExtension(request.name, signal, saved.publisher);
      if (
        !released ||
        !stableVersionSchema.safeParse(saved.version).success ||
        !isNewerVersion(released.version, saved.version)
      )
        throw new Error('No newer compatible extension release is available.');
      request = { ...request, version: released.version, extension: true };
    }
  }
  let selection: RegistryExtensionSelection | undefined;
  if (
    !rollback &&
    !archive &&
    request.name &&
    request.version &&
    (request.extension ||
      (project.packages?.components?.[request.name] &&
        stableVersionSchema.safeParse(request.version).success))
  ) {
    const pin = project.packages?.components?.[request.name]?.publisher;
    selection = await registryExtensionSelection(request.name, request.version, signal, pin);
    if (!selection)
      throw new Error('Choose a compatible release from the original publisher in Extensions.');
    request = { ...request, extension: true };
  }
  const checkInstances = checkExtensionUsage(
    project,
    request.action === 'remove' ? request.name : undefined,
  );
  const toolchain = await detectNpmToolchain(true);
  if (!toolchain.available) throw new Error(toolchain.message);
  signal.throwIfAborted();
  await assertSafePackageTree(request.rootPath, signal);
  await assertCurrentPackages(request.rootPath, existing.project, project.packages, true);
  const transaction = await PackageTransaction.create(request.rootPath);
  const target = rollback ?? project.packages;
  const stage = transaction.directory;
  let logTail = '';
  try {
    progress({
      requestId: request.requestId,
      phase: 'preparing',
      message: 'Preparing a separate dependency tree. NPM lifecycle scripts are disabled.',
    });
    await transaction.prepare(
      { ...project, packages: target },
      archive,
      signal,
      request.action === 'remove' ? request.name : undefined,
    );
    const stagingRequest = rollback ? { action: 'restore' as const } : request;
    const result = await executeNpm(
      toolchain,
      npmOperationArguments(stagingRequest, stage, !!target?.lockfile, archive),
      stage,
      signal,
      (stream, raw) => {
        const message = redactPackageLog(raw);
        logTail = (logTail + message).slice(-12_000);
        progress({ requestId: request.requestId, phase: 'running', stream, message });
      },
    );
    signal.throwIfAborted();
    if (result.code !== 0)
      throw new Error(`NPM exited with code ${result.code} (${result.signal}).\n${logTail}`);

    await assertSafePackageTree(stage, signal);
    const manifest = z
      .object({ dependencies: z.record(NpmPackageNameSchema, ProjectDependencySchema).optional() })
      .parse(JSON.parse(await fs.readFile(path.join(stage, 'package.json'), 'utf8')) as unknown);
    const localArchives = { ...target?.localArchives };
    if (archive) localArchives[archive.extension.name] = archive.bytes.toString('base64');
    else if (!rollback && request.name) delete localArchives[request.name];
    const packages = ProjectPackagesSchema.parse({
      version: 1,
      dependencies: manifest.dependencies ?? {},
      lockfile: await fs.readFile(path.join(stage, 'package-lock.json'), 'utf8'),
      ...(Object.keys(localArchives).length ? { localArchives } : {}),
    });
    if (
      stagingRequest.action === 'restore' &&
      target?.lockfile &&
      packages.lockfile !== target.lockfile
    )
      throw new Error(
        'Restore changed the locked dependencies. The current installation was preserved.',
      );
    const discovered = await discoverComponentPackages(stage, packages);
    if (rollback) {
      assertExtensionOperation(
        {
          ...request,
          action: 'restore',
          extension: false,
          name: undefined,
          project: { ...project, packages: rollback },
        },
        discovered,
      );
    } else {
      assertExtensionOperation(request, discovered, archive, selection);
    }
    checkInstances(discovered);
    const updated = parseProject({ ...project, packages: discovered });
    const state = await packageStatus(stage, updated, false);
    const invalid = state.dependencies.find(
      (item) => !item.installedVersion || item.extensionIssue,
    );
    if (invalid)
      throw new Error(invalid.extensionIssue ?? 'NPM did not install ' + invalid.name + '.');
    if (request.action === 'remove' && packages.dependencies[request.name ?? ''] !== undefined)
      throw new Error('NPM exited successfully but did not remove the requested dependency.');
    if (
      request.name &&
      project.packages?.components?.[request.name] &&
      request.action !== 'remove'
    ) {
      progress({
        requestId: request.requestId,
        phase: 'running',
        message: 'Checking project TypeScript and component APIs before switching versions…',
      });
      await checkExtensionCompatibility(
        project,
        updated,
        request.userSources,
        request.rootPath,
        stage,
        signal,
      );
    }

    await transaction.commit({
      projectFile,
      revision,
      previous: existing.project,
      userSources: existing.userSources,
      packages: discovered,
      signal,
    });
    invalidatePackageTypes(request.rootPath);
    progress({
      requestId: request.requestId,
      phase: 'complete',
      message: 'Package operation completed and the manifest and lockfile were saved.',
    });
    return { success: true, project: updated, state };
  } catch (error) {
    const cancelled = signal.aborted;
    const message =
      cancelled && !(error instanceof AggregateError)
        ? 'Package operation cancelled. The previous installation was preserved.'
        : redactPackageLog(error instanceof Error ? error.message : String(error));
    progress({ requestId: request.requestId, phase: 'complete', message });
    return {
      success: false,
      cancelled,
      error: message,
      project,
      state: await packageStatus(request.rootPath, project, false),
    };
  } finally {
    await transaction.dispose().catch(() => {
      progress({
        requestId: request.requestId,
        phase: 'complete',
        message: 'Could not clean the temporary dependency folder at ' + stage + '.',
      });
    });
  }
}
