import type { BrowserWindow, WebContents } from 'electron';
import type { DebugPreviewBounds, PreviewEvent } from '../shared/debugger-contracts';
import { PreviewSurface } from './preview-surface';
import { isPublishedPreviewUrl, revokePreview } from './preview-server';
import {
  previewTargetPath,
  type PreviewRoutes,
  type PreviewTarget,
} from '../shared/preview-target';
import type { WebRadProject } from '@webrad/project-model';

interface PreviewRun {
  readonly url: string;
  readonly initialUrl: string;
  readonly routes: PreviewRoutes;
  readonly partition: string;
  initialLoad?: Promise<void>;
  surface?: PreviewSurface;
}

const runs = new Map<number, PreviewRun>();

function targetUrl(url: string, routes: PreviewRoutes, target: PreviewTarget | null): string {
  if (target === null) return url;
  const route = previewTargetPath(routes, target);
  const destination = routes.mode === 'hash' ? url + '#' + route : new URL('.' + route, url).href;
  if (!isPublishedPreviewUrl(destination)) throw new Error('This preview page is unavailable.');
  return destination;
}

export function preparePreview(
  ownerId: number,
  url: string,
  partition: string,
  project: WebRadProject,
  target?: PreviewTarget,
): string {
  const routes: PreviewRoutes = {
    entryPage: project.entryPage,
    mode: project.settings.routingMode,
    pages: project.pages.map(({ id, name, parameters }) => ({ id, name, parameters })),
  };
  const initialUrl = targetUrl(url, routes, target ?? null);
  runs.set(ownerId, { url, partition, routes, initialUrl });
  return initialUrl;
}

export async function navigatePreview(
  ownerId: number,
  sessionId: string,
  target: PreviewTarget | null,
): Promise<void> {
  const run = runs.get(ownerId);
  if (!run?.surface || new URL(run.url).pathname.split('/')[1] !== sessionId)
    throw new Error('This preview is no longer active.');
  const contents = run.surface.webContents;
  const destination = targetUrl(run.url, run.routes, target);
  await run.initialLoad;
  if (runs.get(ownerId) !== run || contents.isDestroyed())
    throw new Error('This preview is no longer active.');
  // Removing just the hash would retain the running application and its in-memory state.
  if (run.routes.mode === 'hash' && (target === null || target.pageId === run.routes.entryPage)) {
    await contents.loadURL('about:blank');
    if (runs.get(ownerId) !== run) return;
  }
  await contents.loadURL(destination);
}

export function closeRunPreview(ownerId: number): void {
  const run = runs.get(ownerId);
  runs.delete(ownerId);
  revokePreview(ownerId);
  run?.surface?.dispose();
}

/** Only a live publication belonging to this IDE window can create a surface. */
export function positionRunPreview(
  window: BrowserWindow,
  sessionId: string,
  bounds: DebugPreviewBounds | null,
  release: boolean,
): boolean {
  const owner = window.webContents;
  const id = owner.id;
  const run = runs.get(id);
  if (!run || new URL(run.url).pathname.split('/')[1] !== sessionId) return false;
  if (release) {
    closeRunPreview(id);
    return true;
  }
  if (!bounds || run.surface) {
    run.surface?.position(bounds);
    return true;
  }
  const send = (event: PreviewEvent): void => {
    if (runs.get(id) === run && !owner.isDestroyed() && !owner.isCrashed())
      owner.send('webrad:preview:event', event);
  };
  const fail = (): void => {
    if (runs.get(id) !== run) return;
    send({
      sessionId,
      error: 'The application preview closed unexpectedly. Select Run to restart.',
    });
    closeRunPreview(id);
  };
  const surface = new PreviewSurface(window, run.partition);
  run.surface = surface;
  surface.bindPublication(run.url, (path) => send({ sessionId, path }));
  surface.webContents.once('render-process-gone', fail);
  surface.webContents.once('destroyed', fail);
  surface.position(bounds);
  run.initialLoad = surface.webContents.loadURL(run.initialUrl).catch(fail);
  return true;
}

/** Main-process smoke access only. */
export function previewContents(window: BrowserWindow): WebContents {
  const contents = runs.get(window.webContents.id)?.surface?.webContents;
  if (!contents || contents.isDestroyed()) throw new Error('Missing native Preview surface.');
  return contents;
}

export function hasRunPreview(window: BrowserWindow): boolean {
  return runs.has(window.webContents.id);
}
