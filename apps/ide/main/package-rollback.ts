import { isDeepStrictEqual } from 'node:util';
import {
  hasUnsupportedComponentPattern,
  type ProjectPackages,
  type WebRadProject,
} from '@webrad/project-model';
import { stableVersionSchema } from './update-release';
import type { PackageOperationRequest, PackageStatus } from '../shared/package-contracts';

interface Snapshot {
  readonly root: string;
  readonly projectId: string;
  readonly before: ProjectPackages;
  readonly after: ProjectPackages;
  readonly release: NonNullable<PackageStatus['rollback']>;
}

// Only the main process retains the previous lockfile and portable archives.
// One replacement per open project can be undone while its graph is unchanged.
const snapshots = new Map<number, Snapshot>();

export function forgetPackageRollback(owner: number): void {
  snapshots.delete(owner);
}

function findSnapshot(owner: number, root: string, project: WebRadProject): Snapshot | undefined {
  const snapshot = snapshots.get(owner);
  if (
    snapshot?.root === root &&
    snapshot.projectId === project.id &&
    isDeepStrictEqual(snapshot.after, project.packages)
  )
    return snapshot;
  return undefined;
}

export function previousPackages(
  owner: number,
  root: string,
  request: PackageOperationRequest,
): ProjectPackages | undefined {
  if (!request.rollback) return undefined;
  const snapshot = findSnapshot(owner, root, request.project);
  if (
    !snapshot ||
    snapshot.release.name !== request.name ||
    snapshot.release.version !== request.version
  )
    throw new Error('This update can no longer be reverted. Refresh Extensions.');
  return snapshot.before;
}

export function recordPackageChange(
  owner: number,
  root: string,
  request: PackageOperationRequest,
  updated: WebRadProject,
): void {
  const { name, project } = request;
  const before = project.packages;
  const after = updated.packages;
  if (isDeepStrictEqual(before, after)) return;
  snapshots.delete(owner);
  if (request.rollback || !name || !before?.lockfile || !after?.lockfile) return;
  const from = before.components?.[name];
  const to = after.components?.[name];
  if (
    !from ||
    !to ||
    from.version === to.version ||
    !isDeepStrictEqual(from.publisher, to.publisher)
  )
    return;
  if (
    !stableVersionSchema.safeParse(from.version).success ||
    hasUnsupportedComponentPattern(from.manifest)
  )
    return;
  snapshots.set(owner, {
    root,
    projectId: project.id,
    before,
    after,
    release: { name, version: from.version },
  });
}

export function withPackageRollback(
  owner: number,
  root: string,
  project: WebRadProject,
  state: PackageStatus,
): PackageStatus {
  const snapshot = findSnapshot(owner, root, project);
  return snapshot ? { ...state, rollback: snapshot.release } : state;
}
