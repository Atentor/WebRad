import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { dialog, ipcMain, shell, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { z } from 'zod';
import type {
  ExtensionAuthoringResult,
  ExtensionSources,
  ExtensionWorkspace,
} from '../shared/extension-authoring-contracts';
import { compileExtension } from './compiler-service';
import {
  createExtensionFolder,
  extensionArchive,
  maximumSourceBytes,
  openExtensionFolder,
  saveExtensionFiles,
} from './extension-authoring-files';
import { openExtensionPreview } from './extension-authoring-preview';
import {
  createExtensionSources,
  extensionMetadata,
  extensionSourcePackage,
  linkedExtensionSources,
  templateSchema,
} from './extension-authoring-template';
import { githubAuth, githubAuthSchema } from './extension-github-auth';
import {
  commitExtension,
  listExtensionRepositories,
  readExtensionRepository,
  repositoryBranch,
  resolvePublisher,
} from './extension-github-repository';
import {
  authorizeExtension,
  initializePublisherWorkspace,
  openPublisherWorkspace,
  recordPublisher,
  syncBase,
} from './extension-github-workspace';
import {
  confirmGitHubWrite,
  dispatchPublication,
  installPublishWorkflow,
  preparePublication,
} from './extension-github-publishing';
import { writeUtf8 } from './project-files';

const source = z
  .string()
  .max(maximumSourceBytes)
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= maximumSourceBytes,
    'Each extension file must fit within 1 MiB.',
  );
const repositoryId = z.number().int().positive();
const sourceFiles = z.strictObject({
  'runtime.ts': source,
  'preview.ts': source,
  'webrad.component.json': source,
  'package.json': source,
});
const command = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('create'),
    template: templateSchema,
    repositoryId: repositoryId.optional(),
  }),
  z.strictObject({
    action: z.literal('github.repositories'),
    onlyExtensions: z.boolean().optional(),
  }),
  z.strictObject({ action: z.literal('github.open'), repositoryId }),
  z.strictObject({ action: z.literal('github.workflow'), id: z.uuid() }),
  z.strictObject({ action: z.literal('github.openRun'), id: z.uuid() }),
  z.strictObject({
    action: z.literal('github.link'),
    id: z.uuid(),
    files: sourceFiles,
    repositoryId,
  }),
  z.object({ action: z.literal('open') }).strict(),
  z.object({ action: z.literal('close'), id: z.uuid() }).strict(),
  z
    .object({
      action: z.enum(['save', 'package', 'preview', 'github.sync', 'github.publish']),
      id: z.uuid(),
      files: sourceFiles,
    })
    .strict(),
]);

interface AuthorSession {
  busy: boolean;
  workspace?: ExtensionWorkspace;
  runUrl?: string;
  preview?: BrowserWindow;
}

interface AuthoringPickers {
  readonly parent: string;
  readonly archive: string;
}

const smokePickers = new WeakMap<BrowserWindow, AuthoringPickers>();

/** Only the main-process smoke runner supplies fixture locations. */
export async function withExtensionAuthoringPickers<T>(
  owner: BrowserWindow,
  pickers: AuthoringPickers,
  run: () => Promise<T>,
): Promise<T> {
  smokePickers.set(owner, pickers);
  try {
    return await run();
  } finally {
    smokePickers.delete(owner);
  }
}

function closeWorkspace(session: AuthorSession): void {
  if (session.preview && !session.preview.isDestroyed()) session.preview.destroy();
  delete session.preview;
  delete session.runUrl;
  delete session.workspace;
}

async function buildArchive(files: ExtensionSources): Promise<Buffer> {
  const metadata = extensionMetadata(files);
  const compiled = await compileExtension({
    kind: 'extension',
    files,
    manifest: metadata.manifest,
    preview: false,
  });
  return extensionArchive(
    metadata.packageJson,
    JSON.stringify(metadata.manifest, null, 2) + '\n',
    compiled.files,
  );
}

async function writeToGitHub(
  owner: BrowserWindow,
  workspace: ExtensionWorkspace,
  operation: 'github.sync' | 'github.workflow' | 'github.publish',
  requireOwner: () => BrowserWindow,
): Promise<ExtensionAuthoringResult> {
  const { publisher, files } = workspace;
  if (!publisher) throw new Error('Link this extension to a GitHub repository first.');
  const { version } = extensionMetadata(files);
  const target = await repositoryBranch(owner, publisher);
  if (operation === 'github.publish') await preparePublication(owner, publisher, target, version);
  requireOwner();
  if (!(await confirmGitHubWrite(owner, publisher, operation, version, target))) return {};
  requireOwner();
  if (operation === 'github.workflow')
    return { message: await installPublishWorkflow(owner, publisher, target) };
  const archive = operation === 'github.publish' ? await buildArchive(files) : undefined;
  const expected = await syncBase(owner, workspace, publisher, target.head);
  // Re-read the local files after the native prompt. A concurrent editor must not be overwritten.
  await saveExtensionFiles(workspace, files);
  requireOwner();
  const head = await commitExtension(owner, publisher, files, expected, archive, target);
  const updated = await recordPublisher(workspace, publisher, head);
  if (!archive)
    return {
      workspace: updated,
      message: 'Sources synced to GitHub at ' + head.slice(0, 10) + '.',
    };
  try {
    requireOwner();
    const runUrl = await dispatchPublication(owner, publisher, head, target.branch, archive);
    return {
      workspace: updated,
      message: 'GitHub accepted the publishing request. Check the Actions run for the npm result.',
      runUrl,
    };
  } catch (error) {
    return {
      workspace: updated,
      error:
        'Archive committed at ' +
        head.slice(0, 10) +
        '. Could not confirm workflow dispatch. Check GitHub Actions before retrying. ' +
        (error instanceof Error ? error.message : String(error)),
    };
  }
}

async function execute(
  request: z.infer<typeof command>,
  session: AuthorSession,
  owner: BrowserWindow,
  requireOwner: () => BrowserWindow,
): Promise<ExtensionAuthoringResult> {
  const pickers = smokePickers.get(owner);
  if (request.action === 'github.repositories')
    return { repositories: await listExtensionRepositories(owner, request.onlyExtensions) };
  if (
    request.action === 'open' ||
    request.action === 'create' ||
    request.action === 'github.open'
  ) {
    requireOwner();
    const selection =
      pickers && request.action === 'create'
        ? { canceled: false, filePaths: [pickers.parent] }
        : await dialog.showOpenDialog(owner, {
            title: request.action === 'open' ? 'Open Extension Folder' : 'Choose a Parent Folder',
            properties: ['openDirectory', 'createDirectory'],
          });
    const selected = selection.filePaths[0];
    if (selection.canceled || !selected) return {};
    requireOwner();
    let workspace: ExtensionWorkspace;
    if (request.action === 'open') {
      workspace = await openPublisherWorkspace(owner, await openExtensionFolder(selected));
    } else {
      // Resolve the owner after the chooser. Another window can sign out while it is open.
      const remote =
        request.action === 'github.open'
          ? await readExtensionRepository(owner, request.repositoryId)
          : undefined;
      if (request.action === 'github.open' && !remote)
        throw new Error(
          'This repository has no synced WebRAD extension. Create or link one first.',
        );
      const publisher =
        request.action === 'create' && request.repositoryId
          ? await resolvePublisher(owner, request.repositoryId, request.template.name)
          : remote?.publisher;
      requireOwner();
      const files =
        request.action === 'create'
          ? createExtensionSources(request.template, publisher)
          : remote?.files;
      if (!files) throw new Error('The extension sources are unavailable.');
      const created = await createExtensionFolder(selected, sourceFiles.parse(files));
      workspace = await initializePublisherWorkspace(created, publisher, remote?.head);
    }
    const github = workspace.publisher
      ? await githubAuth(owner, { action: 'github.status' })
      : undefined;
    if (workspace.publisher && github?.user?.id !== workspace.publisher.id)
      throw new Error('The GitHub account changed. Reopen the extension as its owner.');
    requireOwner();
    closeWorkspace(session);
    session.workspace = workspace;
    return { workspace, github };
  }
  const workspace = session.workspace;
  if (!workspace || workspace.id !== request.id)
    throw new Error('Reopen the extension to continue.');
  if (request.action === 'close') {
    closeWorkspace(session);
    return {};
  }
  if (request.action === 'github.openRun') {
    // Only dispatchPublication constructs the URL from the verified repository and numeric run ID.
    if (!session.runUrl) throw new Error('There is no GitHub Actions run for this workspace.');
    await shell.openExternal(session.runUrl);
    return {};
  }
  const files = request.action === 'github.workflow' ? workspace.files : request.files;
  const remoteOperation =
    request.action === 'github.workflow' ||
    request.action === 'github.sync' ||
    request.action === 'github.publish'
      ? request.action
      : undefined;
  await authorizeExtension(owner, workspace, files, remoteOperation !== undefined);
  requireOwner();
  if (request.action === 'github.link') {
    if (workspace.publisher) throw new Error('The extension already has an owner.');
    const { name } = extensionSourcePackage(files);
    const publisher = await resolvePublisher(owner, request.repositoryId, name);
    const linked = sourceFiles.parse(linkedExtensionSources(files, publisher));
    extensionMetadata(linked);
    requireOwner();
    const saved = await saveExtensionFiles(workspace, linked);
    session.workspace = await recordPublisher(saved, publisher);
    return { workspace: session.workspace, message: 'GitHub linked. Sync to upload your sources.' };
  }
  if (remoteOperation) {
    if (!isDeepStrictEqual(files, workspace.files))
      throw new Error('Save your files before syncing.');
    if (remoteOperation === 'github.publish') delete session.runUrl;
    const result = await writeToGitHub(owner, workspace, remoteOperation, requireOwner);
    if (result.runUrl) session.runUrl = result.runUrl;
    if (result.workspace) session.workspace = result.workspace;
    return result;
  }
  if (request.action === 'save') {
    session.workspace = await saveExtensionFiles(workspace, request.files);
    return { workspace: session.workspace, message: 'Extension saved.' };
  }
  const metadata = extensionMetadata(files);
  if (request.action === 'preview') {
    const compiled = await compileExtension({
      kind: 'extension',
      files,
      manifest: metadata.manifest,
      preview: true,
    });
    requireOwner();
    const preview = await openExtensionPreview(owner, compiled.files);
    if (session.preview && !session.preview.isDestroyed()) session.preview.destroy();
    session.preview = preview;
    return { message: 'Preview opened in a separate window.' };
  }
  const filename =
    metadata.name.replace(/^@/u, '').replace('/', '-') + '-' + metadata.version + '.tgz';
  const bytes = await buildArchive(files);
  requireOwner();
  const selection = pickers
    ? { canceled: false, filePath: pickers.archive }
    : await dialog.showSaveDialog(owner, {
        title: 'Export Extension Package',
        defaultPath: path.join(workspace.folder, filename),
        filters: [{ name: 'NPM package', extensions: ['tgz'] }],
      });
  if (selection.canceled || !selection.filePath) return {};
  requireOwner();
  if (path.extname(selection.filePath).toLowerCase() !== '.tgz')
    throw new Error('Choose a .tgz file.');
  if (workspace.publisher) {
    await authorizeExtension(owner, workspace, files, false);
    requireOwner();
  }
  await writeUtf8(selection.filePath, bytes);
  return { message: 'Package exported to ' + selection.filePath };
}

export function registerExtensionAuthoringIpc(
  requireTrustedSender: (event: IpcMainInvokeEvent) => BrowserWindow,
): void {
  const sessions = new WeakMap<BrowserWindow, AuthorSession>();
  ipcMain.handle('webrad:extension-authoring:execute', async (event, ...input: unknown[]) => {
    const owner = requireTrustedSender(event);
    if (input.length !== 1) throw new Error('Expected a single extension authoring request.');
    const auth = githubAuthSchema.safeParse(input[0]);
    if (auth.success) {
      try {
        return { github: await githubAuth(owner, auth.data) };
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      }
    }
    const parsed = command.safeParse(input[0]);
    if (!parsed.success) return { error: z.prettifyError(parsed.error) };
    let session = sessions.get(owner);
    if (!session) {
      const created: AuthorSession = { busy: false };
      sessions.set(owner, created);
      owner.once('closed', () => closeWorkspace(created));
      session = created;
    }
    if (session.busy) throw new Error('Wait for the current extension operation to finish.');
    session.busy = true;
    try {
      return await execute(parsed.data, session, owner, () => requireTrustedSender(event));
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    } finally {
      session.busy = false;
    }
  });
}
