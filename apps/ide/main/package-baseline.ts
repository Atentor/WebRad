import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  serializeProject,
  type ProjectManifest,
  type ProjectPackages,
  type WebRadProject,
} from '@webrad/project-model';
import { discoverComponentPackages } from './component-packages';
import { assertOwnedPackageManifest, projectPackageManifest } from './package-manifest';

const changed =
  'The project or its package files changed on disk. Reopen the project before changing dependencies.';

// The package graph has its own guard. Source revisions stay valid when only dependency
// metadata and generated files change during activation.
export function projectSourceRevision(session: {
  project: WebRadProject;
  userSources: Readonly<Record<string, string>>;
}): string {
  const hash = createHash('sha256');
  // Use the model's canonical key order for property maps and JSON-valued fields.
  hash.update(serializeProject({ ...session.project, packages: undefined }));
  for (const key of Object.keys(session.userSources).sort())
    hash.update(JSON.stringify([key, session.userSources[key]]));
  return hash.digest('hex');
}

async function readFile(file: string): Promise<string | undefined> {
  try {
    const stat = await fs.lstat(file);
    if (!stat.isFile()) throw new Error('Project manifests and lockfiles must be regular files.');
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
}

/** Include the sidecars even when the project is missing its installed dependencies. */
export async function packageRevision(projectFile: string): Promise<string> {
  const root = path.dirname(projectFile);
  const hash = createHash('sha256');
  for (const file of [
    projectFile,
    path.join(root, 'package.json'),
    path.join(root, 'package-lock.json'),
  ]) {
    const text = await readFile(file);
    if (text === undefined) hash.update('absent\n');
    else hash.update(createHash('sha256').update(text).digest('hex') + '\n');
  }
  return hash.digest('hex');
}

/** A normal save cannot replace the dependency graph. Older manifests can acquire
 * their component descriptions on load, without modifying the installed versions. */
export async function assertCurrentPackages(
  root: string,
  previous: Pick<ProjectManifest, 'id' | 'packages'>,
  incoming: ProjectPackages | undefined,
  installing = false,
): Promise<void> {
  const saved = previous.packages;
  if (!isDeepStrictEqual(saved, incoming)) {
    if (!saved || !isDeepStrictEqual(await discoverComponentPackages(root, saved, false), incoming))
      throw new Error(changed);
  }
  if (!saved && !installing) return;
  const metadata = await readFile(path.join(root, 'package.json'));
  const lock = await readFile(path.join(root, 'package-lock.json'));
  if (!saved) {
    if (metadata !== undefined || lock !== undefined)
      throw new Error(
        'Move the existing package.json or package-lock.json aside before installing project packages.',
      );
    return;
  }
  if (metadata !== undefined) {
    assertOwnedPackageManifest(metadata, previous.id);
    const descriptor = JSON.parse(metadata) as { dependencies?: unknown };
    const expected: unknown = JSON.parse(projectPackageManifest(previous));
    if (!isDeepStrictEqual({ dependencies: {}, ...descriptor }, expected)) throw new Error(changed);
  }
  // A new clone may legitimately lack both files. Never overwrite a different lock.
  if (lock !== undefined && lock !== saved.lockfile) {
    if (!saved.lockfile || !isDeepStrictEqual(JSON.parse(lock), JSON.parse(saved.lockfile)))
      throw new Error(changed);
  }
}

export async function assertPackageRevision(file: string, expected: string): Promise<void> {
  if ((await packageRevision(file)) !== expected) throw new Error(changed);
}
