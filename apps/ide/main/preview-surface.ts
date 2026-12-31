import { View, WebContentsView, type BrowserWindow, type WebContents } from 'electron';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { installReportPreviewWindows } from './report-preview-windows';
import { installPreviewExternalLinks } from './preview-external-links';
import { previewPageAddress } from '../shared/preview-route';
import { shortcutForKey } from '../shared/shortcuts';
import { currentShortcuts } from './shortcut-preferences';
import { z } from 'zod';
import type { DebugPreviewBounds } from '../shared/debugger-contracts';

const coordinate = z.number().int().min(0).max(65535);
const length = coordinate.min(1);
const horizontalBounds = z
  .object({
    x: coordinate,
    y: coordinate,
    width: length,
    height: length,
    scrollLeft: coordinate,
    viewportWidth: length,
  })
  .strict();
const boundsSchema = z
  .union([
    horizontalBounds.extend({ scrollTop: coordinate, viewportHeight: length }),
    horizontalBounds.transform((rect) => ({ ...rect, scrollTop: 0, viewportHeight: rect.height })),
  ])
  .refine((rect) => rect.width + rect.scrollLeft <= rect.viewportWidth)
  .refine((rect) => rect.height + rect.scrollTop <= rect.viewportHeight);
export const debugViewportSchema = z
  .object({
    sessionId: z.uuid(),
    bounds: boundsSchema.nullable(),
    release: z.literal(true).optional(),
  })
  .strict()
  .refine((value) => !value.release || value.bounds === null);

/** Share browser storage for the lifetime of the IDE, never with its own session. */
export function previewPartition(rootPath: string, projectId: string): string {
  const root = realpathSync(rootPath);
  const scope = JSON.stringify([
    process.platform === 'win32' ? root.toLowerCase() : root,
    projectId,
  ]);
  return 'webrad-preview-' + createHash('sha256').update(scope).digest('hex');
}

/** F9 and F5 create fresh documents in the same isolated project partition. */
export class PreviewSurface {
  private readonly clip = new View();
  readonly view: WebContentsView;
  readonly webContents: WebContents;
  private readonly window: BrowserWindow;

  constructor(window: BrowserWindow, partition: string, debugging = false) {
    this.window = window;
    this.view = new WebContentsView({
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        webSecurity: true,
        backgroundThrottling: window.webContents.backgroundThrottling,
        partition,
      },
    });
    this.webContents = this.view.webContents;
    this.view.setBackgroundColor('#ffffff');
    this.clip.setVisible(false);
    this.clip.addChildView(this.view);
    window.contentView.addChildView(this.clip);
    this.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || input.isComposing) return;
      const command = shortcutForKey(currentShortcuts(), {
        key: input.key,
        code: input.code,
        shiftKey: input.shift,
        altKey: input.alt,
        ctrlKey: input.control,
        metaKey: input.meta,
      });
      const allowed =
        command === 'run.stop' ||
        (debugging &&
          (command === 'debug.stop' || command === 'debug.restart' || command === 'debug.pause'));
      if (!allowed && input.key !== 'F5') return;
      event.preventDefault();
      if (allowed && !input.isAutoRepeat && !window.isDestroyed())
        window.webContents.send('webrad:menu-command', command);
    });
  }

  bindPublication(url: string, onRoute: (path: string) => void): void {
    const contents = this.webContents;
    const prefix = new URL('.', url).href;
    const origin = new URL(url).origin;
    const report = (address: string): void => {
      if (address.startsWith(prefix)) onRoute(previewPageAddress(address));
    };
    contents.on('did-navigate', (_event, address) => report(address));
    contents.on('did-navigate-in-page', (_event, address, main) => {
      if (main) report(address);
    });
    const ideOrigin = new URL(this.window.webContents.getURL()).origin;
    installReportPreviewWindows(contents);
    installPreviewExternalLinks(contents, ideOrigin, url);
    contents.session.setPermissionRequestHandler((_source, permission, callback, details) => {
      callback(
        permission === 'clipboard-sanitized-write' &&
          URL.parse(details.requestingUrl)?.origin === origin,
      );
    });
    contents.session.setPermissionCheckHandler(
      (_source, permission, requestingOrigin) =>
        permission === 'clipboard-sanitized-write' &&
        URL.parse(requestingOrigin)?.origin === origin,
    );
    contents.session.setDevicePermissionHandler(() => false);
    contents.on('will-navigate', (event, address) => {
      if (address !== url) event.preventDefault();
    });
    contents.on('will-frame-navigate', (event) => {
      if (!event.isMainFrame && URL.parse(event.url)?.origin === ideOrigin) event.preventDefault();
    });
    contents.on('will-redirect', (event) => {
      if (event.isMainFrame || URL.parse(event.url)?.origin === ideOrigin) event.preventDefault();
    });
  }

  position(bounds: DebugPreviewBounds | null): void {
    if (this.window.isDestroyed() || this.webContents.isDestroyed()) return;
    if (!bounds) {
      this.clip.setVisible(false);
      return;
    }
    const host = this.window.getContentBounds();
    const zoom = this.window.webContents.getZoomFactor();
    const dip = (px: number) => Math.round(px * zoom);
    const x = dip(bounds.x);
    const y = dip(bounds.y);
    const width = Math.min(dip(bounds.width), host.width - x);
    const height = Math.min(dip(bounds.height), host.height - y);
    if (width < 1 || height < 1 || y < dip(74)) {
      this.clip.setVisible(false);
      return;
    }
    this.clip.setBounds({ x, y, width, height });
    this.view.setBounds({
      x: -dip(bounds.scrollLeft),
      y: -dip(bounds.scrollTop),
      width: dip(bounds.viewportWidth),
      height: dip(bounds.viewportHeight),
    });
    this.clip.setVisible(true);
  }

  dispose(): void {
    if (!this.window.isDestroyed()) this.window.contentView.removeChildView(this.clip);
    if (!this.webContents.isDestroyed()) this.webContents.close();
  }
}
