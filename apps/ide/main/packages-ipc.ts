import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { dialog, ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { z } from 'zod';
import { NpmPackageNameSchema, NpmPackageVersionSchema, parseProject } from '@webrad/project-model';
import { loadPackagesProject, packageStatus, runPackageOperation } from './package-service';
import {
  forgetPackageRollback,
  previousPackages,
  recordPackageChange,
  withPackageRollback,
} from './package-rollback';
import { readPackageTypes } from './package-types';
import { searchNpmRegistry } from './package-registry';
import { searchExtensions } from './extension-catalog';
import { openLocalExtension, type LocalExtensionArchive } from './local-extensions';
import { stableVersionSchema } from './update-release';
import type { PackageOperationRequest } from '../shared/package-contracts';

const requestIdSchema = z.string().min(1).max(128);
const projectSchema = z
  .object({
    rootPath: z.string().min(1).refine(path.isAbsolute),
    projectId: z.string().min(1).max(256),
  })
  .strict();
const statusSchema = projectSchema.extend({ checkUpdates: z.boolean().optional() });
const operationSchema = z
  .object({
    rootPath: z.string().min(1).refine(path.isAbsolute),
    project: z.unknown(),
    userSources: z.record(z.string(), z.string()),
    requestId: requestIdSchema,
    action: z.enum(['install', 'update', 'remove', 'restore']),
    name: NpmPackageNameSchema.optional(),
    version: NpmPackageVersionSchema.optional(),
    extension: z.boolean().optional(),
    localToken: z.uuid().optional(),
    rollback: z.boolean().optional(),
  })
  .strict()
  .superRefine((request, context) => {
    if (
      request.extension &&
      (!['install', 'update'].includes(request.action) ||
        !stableVersionSchema.safeParse(request.version).success)
    )
      context.addIssue({ code: 'custom', message: 'Choose an exact extension release.' });
    if (request.localToken !== undefined && !request.extension)
      context.addIssue({
        code: 'custom',
        message: 'A local archive requires an extension install.',
      });
    if (
      request.rollback &&
      (!request.extension || request.action !== 'update' || request.localToken)
    )
      context.addIssue({
        code: 'custom',
        message: 'Only a previous extension update can be reverted.',
      });
    if (request.action !== 'restore' && request.name === undefined)
      context.addIssue({ code: 'custom', path: ['name'], message: 'A package name is required.' });
    if (
      request.action === 'restore' &&
      (request.name !== undefined || request.version !== undefined)
    )
      context.addIssue({
        code: 'custom',
        message: 'Restore does not accept a package name or version.',
      });
    if (request.action === 'remove' && request.version !== undefined)
      context.addIssue({ code: 'custom', message: 'Remove does not accept a version.' });
  });
const searchSchema = z
  .object({
    requestId: requestIdSchema,
    query: z.string().trim().min(1).max(300),
    offset: z.number().int().min(0).max(100_000).optional(),
  })
  .strict();
// An exact search accepts the full npm name, a separator and the release version.
const extensionSearchSchema = searchSchema.extend({ query: z.string().trim().max(343).optional() });
const typesSchema = projectSchema
  .extend({ imports: z.array(z.string().min(1).max(512)).max(1000) })
  .strict();
interface ActiveRequest {
  readonly requestId: string;
  readonly controller: AbortController;
  readonly kind: 'operation' | 'search';
}
const active = new Map<number, Map<string, ActiveRequest>>();
const pickedExtensions = new Map<number, { token: string; archive: LocalExtensionArchive }>();
const extensionPickers = new WeakMap<BrowserWindow, () => Promise<string | undefined>>();

/** The Packages smoke injects the native selection for just its own window and interaction. */
export async function withExtensionPicker(
  window: BrowserWindow,
  file: string,
  interact: () => Promise<void>,
): Promise<void> {
  extensionPickers.set(window, async () => file);
  try {
    await interact();
  } finally {
    extensionPickers.delete(window);
  }
}

async function chooseExtensionFile(window: BrowserWindow): Promise<string | undefined> {
  const injected = extensionPickers.get(window);
  if (injected) return injected();
  const result = await dialog.showOpenDialog(window, {
    title: 'Install extension from file',
    filters: [{ name: 'WebRAD extension package', extensions: ['tgz'] }],
    properties: ['openFile'],
  });
  return result.canceled ? undefined : result.filePaths[0];
}

const rootLocks = new Set<string>();
function packageRootKey(rootPath: string): string {
  const real = realpathSync(rootPath);
  return process.platform === 'win32' ? real.toLowerCase() : real;
}
export function isPackageRootBusy(rootPath: string): boolean {
  if (rootLocks.size === 0) return false;
  try {
    return rootLocks.has(packageRootKey(rootPath));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false;
    throw error;
  }
}
export function isPackageOperationRunning(owner: number): boolean {
  return [...(active.get(owner)?.values() ?? [])].some((request) => request.kind === 'operation');
}
export function cancelPackagesForOwner(owner: number): void {
  for (const request of active.get(owner)?.values() ?? []) request.controller.abort();
  pickedExtensions.delete(owner);
  forgetPackageRollback(owner);
}
function onlyArgument(input: readonly unknown[]): unknown {
  if (input.length !== 1) throw new Error('Packages IPC requires exactly one argument.');
  return input[0];
}
export interface PackagesIpcOptions {
  readonly requireTrustedSender: (event: IpcMainInvokeEvent) => BrowserWindow;
  readonly requireProject: (event: IpcMainInvokeEvent, rootPath: string, projectId: string) => void;
  readonly beforeOperation: (event: IpcMainInvokeEvent, rootPath: string) => void;
}
export function registerPackagesIpc(options: PackagesIpcOptions): void {
  const start = (
    owner: number,
    requestId: string,
    kind: ActiveRequest['kind'],
  ): AbortController => {
    const requests = active.get(owner) ?? new Map<string, ActiveRequest>();
    if (requests.has(requestId)) throw new Error('This package request is already running.');
    if (kind === 'operation' && isPackageOperationRunning(owner))
      throw new Error('Wait for the current package operation to finish.');
    if (requests.size >= 5)
      throw new Error('Too many package requests are active. Cancel the current search first.');
    const controller = new AbortController();
    requests.set(requestId, { requestId, controller, kind });
    active.set(owner, requests);
    return controller;
  };
  const finish = (owner: number, requestId: string): void => {
    const requests = active.get(owner);
    requests?.delete(requestId);
    if (requests?.size === 0) active.delete(owner);
  };
  ipcMain.handle('webrad:packages:status', async (event, ...input: unknown[]) => {
    const owner = options.requireTrustedSender(event).webContents.id;
    const request = statusSchema.parse(onlyArgument(input));
    options.requireProject(event, request.rootPath, request.projectId);
    const project = await loadPackagesProject(request.rootPath, request.projectId);
    const state = await packageStatus(request.rootPath, project, request.checkUpdates);
    options.requireProject(event, request.rootPath, request.projectId);
    return withPackageRollback(owner, packageRootKey(request.rootPath), project, state);
  });
  ipcMain.handle('webrad:packages:types', async (event, ...input: unknown[]) => {
    options.requireTrustedSender(event);
    const request = typesSchema.parse(onlyArgument(input));
    options.requireProject(event, request.rootPath, request.projectId);
    const project = await loadPackagesProject(request.rootPath, request.projectId);
    options.requireProject(event, request.rootPath, request.projectId);
    return readPackageTypes(request.rootPath, project, request.imports);
  });
  ipcMain.handle('webrad:packages:run', async (event, ...input: unknown[]) => {
    const window = options.requireTrustedSender(event);
    const parsed = operationSchema.parse(onlyArgument(input));
    const request: PackageOperationRequest = { ...parsed, project: parseProject(parsed.project) };
    options.requireProject(event, request.rootPath, request.project.id);
    options.beforeOperation(event, request.rootPath);
    const key = packageRootKey(request.rootPath);
    if (rootLocks.has(key)) throw new Error("Another window is changing this project's packages.");
    const owner = window.webContents.id;
    const rollback = previousPackages(owner, key, request);
    let archive: LocalExtensionArchive | undefined;
    if (request.localToken) {
      const selection = pickedExtensions.get(owner);
      if (selection?.token !== request.localToken)
        throw new Error('Select the extension archive again in this window.');
      archive = selection.archive;
    }
    const controller = start(owner, request.requestId, 'operation');
    rootLocks.add(key);
    try {
      const result = await runPackageOperation(
        request,
        controller.signal,
        (progress) => {
          if (!window.isDestroyed() && !window.webContents.isDestroyed())
            window.webContents.send('webrad:packages:progress', progress);
        },
        archive,
        rollback,
      );
      if (result.success && archive && pickedExtensions.get(owner)?.archive === archive)
        pickedExtensions.delete(owner);
      if (controller.signal.aborted) return result;
      if (result.success) recordPackageChange(owner, key, request, result.project);
      return { ...result, state: withPackageRollback(owner, key, result.project, result.state) };
    } finally {
      rootLocks.delete(key);
      finish(owner, request.requestId);
    }
  });
  ipcMain.handle('webrad:packages:search', async (event, ...input: unknown[]) => {
    const window = options.requireTrustedSender(event);
    const request = searchSchema.parse(onlyArgument(input));
    const owner = window.webContents.id;
    const controller = start(owner, request.requestId, 'search');
    try {
      return await searchNpmRegistry(request, controller.signal);
    } finally {
      finish(owner, request.requestId);
    }
  });
  ipcMain.handle('webrad:packages:extensions', async (event, ...input: unknown[]) => {
    const window = options.requireTrustedSender(event);
    const request = extensionSearchSchema.parse(onlyArgument(input));
    const owner = window.webContents.id;
    const controller = start(owner, request.requestId, 'search');
    try {
      return await searchExtensions(request, controller.signal);
    } finally {
      finish(owner, request.requestId);
    }
  });
  ipcMain.handle('webrad:packages:choose-extension', async (event, ...input: unknown[]) => {
    const window = options.requireTrustedSender(event);
    if (input.length > 0) throw new Error('The extension picker accepts no arguments.');
    const file = await chooseExtensionFile(window);
    if (!file) return null;
    const archive = await openLocalExtension(file);
    const token = randomUUID();
    const owner = options.requireTrustedSender(event).webContents.id;
    pickedExtensions.set(owner, { token, archive });
    return { ...archive.extension, token };
  });
  ipcMain.handle('webrad:packages:cancel', (event, ...input: unknown[]) => {
    const window = options.requireTrustedSender(event);
    active
      .get(window.webContents.id)
      ?.get(requestIdSchema.parse(onlyArgument(input)))
      ?.controller.abort();
  });
}
