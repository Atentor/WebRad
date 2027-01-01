import { promises as fs } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { ProjectPackages, WebRadProject } from '@webrad/project-model';
import { prepareLocalExtensions, type LocalExtensionArchive } from './local-extensions';
import { assertPackageRevision } from './package-baseline';
import { projectPackageManifest } from './package-manifest';
import { loadProjectFiles, saveProjectFiles } from './project-files';

export interface PackageCommit {
  readonly projectFile: string;
  readonly revision: string;
  readonly previous: WebRadProject;
  readonly userSources: Record<string, string>;
  readonly packages: ProjectPackages;
  readonly signal: AbortSignal;
}

async function directoryExists(directory: string): Promise<boolean> {
  try {
    const stat = await fs.lstat(directory);
    if (!stat.isDirectory()) throw new Error('Expected a regular node_modules directory.');
    return true;
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false;
    throw error;
  }
}

/** npm never writes to the active project. Place staging on the same volume
 * so activation and recovery use directory renames, including on Windows. */
export class PackageTransaction {
  #keepBackup = false;

  private constructor(readonly directory: string) {}

  static async create(root: string): Promise<PackageTransaction> {
    return new PackageTransaction(await fs.mkdtemp(path.join(root, '.webrad-packages-')));
  }

  async prepare(
    project: WebRadProject,
    archive: LocalExtensionArchive | undefined,
    signal: AbortSignal,
    removing?: string,
  ): Promise<void> {
    await fs.writeFile(path.join(this.directory, 'package.json'), projectPackageManifest(project));
    if (project.packages?.lockfile)
      await fs.writeFile(path.join(this.directory, 'package-lock.json'), project.packages.lockfile);
    await prepareLocalExtensions(this.directory, project.packages, archive, signal, removing);
  }

  async commit(input: PackageCommit): Promise<void> {
    const { projectFile, revision, previous, packages, signal, userSources } = input;
    const root = path.dirname(projectFile);
    const active = path.join(root, 'node_modules');
    const candidate = path.join(this.directory, 'node_modules');
    const backup = path.join(this.directory, 'previous');
    const hadModules = await directoryExists(active);
    if (hadModules && !previous.packages && (await fs.readdir(active)).length > 0)
      throw new Error('Move the existing unmanaged node_modules aside before installing packages.');
    await fs.mkdir(candidate, { recursive: true });
    await assertPackageRevision(projectFile, revision);
    const current = await loadProjectFiles(projectFile, { recoverPendingCleanup: false });
    if (
      !isDeepStrictEqual(current.project, previous) ||
      !isDeepStrictEqual(current.userSources, userSources)
    )
      throw new Error(
        'Project files changed during installation. Reopen the project before retrying.',
      );
    // Preserve portable copies for tooling after activation. These paths are content addressed.
    await prepareLocalExtensions(root, packages, undefined, signal);
    await assertPackageRevision(projectFile, revision);
    signal.throwIfAborted();
    if (hadModules) await fs.rename(active, backup);
    let activated = false;
    try {
      await fs.rename(candidate, active);
      activated = true;
      signal.throwIfAborted();
      await saveProjectFiles(
        { project: { ...previous, packages }, rootPath: root, userSources },
        { expectedPackageRevision: revision },
      );
    } catch (error) {
      try {
        if (activated) await fs.rename(active, candidate);
        if (hadModules) await fs.rename(backup, active);
      } catch (recoveryError) {
        this.#keepBackup = true;
        throw new AggregateError(
          [error, recoveryError],
          'Package activation failed. Recovery files are in ' +
            this.directory +
            '. Reopen the project and restore dependencies.',
          { cause: recoveryError },
        );
      }
      throw error;
    }
  }

  async dispose(): Promise<void> {
    if (!this.#keepBackup) await fs.rm(this.directory, { recursive: true, force: true });
  }
}
