import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { app, type BrowserWindow } from 'electron';
import { z } from 'zod';
import {
  extensionFiles,
  type ExtensionSources,
  type ExtensionWorkspace,
  type GitHubPublisher,
} from '../shared/extension-authoring-contracts';
import { githubPublisherSchema } from '../shared/extension-github-repository';
import { extensionSourcePackage, extensionSourcePublisher } from './extension-authoring-template';
import { readExtensionRepository, verifyPublisher } from './extension-github-repository';
import { writeUtf8 } from './project-files';

// Keep the last accepted publisher and sync base out of the editable package.json.
// Only GitHub can authorize writes to a repository. This record detects local edits.
const binding = z
  .object({
    publisher: githubPublisherSchema,
    head: z
      .string()
      .regex(/^[a-f0-9]{40}$/u)
      .optional(),
    digest: z
      .string()
      .regex(/^[a-f0-9]{64}$/u)
      .optional(),
  })
  .strict();

function bindingPath(folder: string): string {
  const key = process.platform === 'win32' ? folder.toLowerCase() : folder;
  return path.join(
    app.getPath('userData'),
    'extension-publishers',
    createHash('sha256').update(key).digest('hex') + '.json',
  );
}

function sourceDigest(files: ExtensionSources): string {
  return createHash('sha256')
    .update(JSON.stringify(extensionFiles.map((name) => files[name])))
    .digest('hex');
}

async function savedBinding(folder: string): Promise<z.infer<typeof binding> | undefined> {
  try {
    return binding.parse(JSON.parse(await fs.readFile(bindingPath(folder), 'utf8')) as unknown);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw new Error('Cannot read the saved GitHub binding. Open the repository in a new folder.', {
      cause: error,
    });
  }
}

function checkIdentity(
  expected: GitHubPublisher | undefined,
  actual: GitHubPublisher | undefined,
): void {
  if (!isDeepStrictEqual(expected, actual))
    throw new Error(
      'The GitHub publisher, repository and package name are fixed. Use the original package.json or create an independent extension.',
    );
}

export async function recordPublisher(
  workspace: ExtensionWorkspace,
  publisher: GitHubPublisher,
  head?: string,
): Promise<ExtensionWorkspace> {
  checkIdentity(publisher, extensionSourcePackage(workspace.files).webrad.publisher);
  const previous = await savedBinding(workspace.folder);
  if (previous) checkIdentity(previous.publisher, publisher);
  await writeUtf8(
    bindingPath(workspace.folder),
    JSON.stringify({ publisher, head, digest: head ? sourceDigest(workspace.files) : undefined }),
  );
  return { ...workspace, publisher, head };
}

/** Call only for a directory just created exclusively by createExtensionFolder.
 * Its path may have belonged to an extension that was deleted or moved. */
export async function initializePublisherWorkspace(
  workspace: ExtensionWorkspace,
  publisher?: GitHubPublisher,
  head?: string,
): Promise<ExtensionWorkspace> {
  await fs.rm(bindingPath(workspace.folder), { force: true });
  return publisher ? recordPublisher(workspace, publisher, head) : workspace;
}

export async function openPublisherWorkspace(
  owner: BrowserWindow,
  workspace: ExtensionWorkspace,
): Promise<ExtensionWorkspace> {
  const previous = await savedBinding(workspace.folder);
  const publisher = extensionSourcePublisher(workspace.files);
  if (previous) checkIdentity(previous.publisher, publisher);
  if (!publisher) return workspace;
  if (previous) {
    await verifyPublisher(owner, publisher);
    return { ...workspace, publisher, head: previous.head };
  }
  // A new clone must match the remote sources before it may become a sync base.
  const remote = await readExtensionRepository(owner, publisher.repositoryId, publisher);
  if (remote) {
    checkIdentity(publisher, remote.publisher);
    if (sourceDigest(remote.files) !== sourceDigest(workspace.files))
      throw new Error('This folder differs from GitHub. Open My Extensions in a new folder first.');
  }
  return recordPublisher(workspace, publisher, remote?.head);
}

export async function authorizeExtension(
  owner: BrowserWindow,
  current: ExtensionWorkspace,
  files: ExtensionSources,
  remoteOperation: boolean,
): Promise<void> {
  const saved = await savedBinding(current.folder);
  checkIdentity(saved?.publisher, current.publisher);
  checkIdentity(current.publisher, extensionSourcePublisher(files));
  // Remote operations resolve the same ownership and branch together before prompting.
  if (current.publisher && !remoteOperation) await verifyPublisher(owner, current.publisher);
}

/** A commit outside the extension folder (for example workflow setup) may advance HEAD. */
export async function syncBase(
  owner: BrowserWindow,
  workspace: ExtensionWorkspace,
  publisher: GitHubPublisher,
  targetHead: string,
): Promise<string | null> {
  const saved = await savedBinding(workspace.folder);
  checkIdentity(publisher, saved?.publisher);
  if (saved?.head !== workspace.head)
    throw new Error('Another session synced this folder. Reopen the extension.');
  if (!workspace.head) return null;
  if (workspace.head === targetHead) return workspace.head;
  const remote = await readExtensionRepository(owner, publisher.repositoryId, publisher);
  if (remote) {
    checkIdentity(publisher, remote.publisher);
    if (remote.head === workspace.head || sourceDigest(remote.files) === saved?.digest)
      return remote.head;
  }
  throw new Error(
    'GitHub has different extension sources. Open My Extensions in a new folder and merge your changes before syncing.',
  );
}
