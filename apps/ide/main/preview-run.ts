import type { BrowserWindow, WebContents } from 'electron';
import type { DebugPreviewBounds, PreviewEvent } from '../shared/debugger-contracts';
import { PreviewSurface } from './preview-surface';
import { revokePreview } from './preview-server';

interface PreviewRun {
  readonly url: string;
  readonly partition: string;
  surface?: PreviewSurface;
}

const runs = new Map<number, PreviewRun>();

export function preparePreview(ownerId: number, url: string, partition: string): void {
  runs.set(ownerId, { url, partition });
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
  void surface.webContents.loadURL(run.url).catch(fail);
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
