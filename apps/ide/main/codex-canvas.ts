import { nativeImage, type BrowserWindow, type Rectangle } from 'electron';
import { z } from 'zod';
import type { CodexGenerateRequest } from '../shared/codex-contracts';

export type CodexCanvasCapture =
  | { available: false; reason: string }
  | {
      available: true;
      data: string;
      mimeType: 'image/jpeg';
      width: number;
      height: number;
      viewport: string;
      framing: 'focus' | 'viewport';
      focusIds: readonly string[];
      viewportRegion: Rectangle;
      /** Designer zoom, in percent. */
      zoom: number;
      /** Visible region in unscaled, page-local CSS pixels. */
      region: Rectangle;
    };

const rect = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().positive(),
  height: z.number().positive(),
});
const measurement = z.object({
  snapshot: z.string(),
  viewport: z.string(),
  scale: z.number().positive(),
  left: z.number().finite(),
  top: z.number().finite(),
  clip: rect,
  visible: rect,
  focusIds: z.array(z.string()),
});

// This fixed script only measures the editable page. Neither the tool nor the
// renderer can supply a capture rectangle or a script for main to execute.
const measureVisiblePage = `(targetIds => {
  const surface = document.querySelector('.wr-page-zoom-frame > .wr-page-surface[data-codex-canvas]');
  if (!surface || surface.closest('[inert], [hidden], [aria-hidden="true"], [data-resizing]')
      || !surface.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      || (window.visualViewport && window.visualViewport.scale !== 1)) return null;
  const modal = document.querySelector(':modal');
  if (modal && !surface.contains(modal)) return null;
  const page = surface.getBoundingClientRect();
  function visibleBox(node, box) {
    let x = Math.max(0, box.left), y = Math.max(0, box.top);
    let right = Math.min(innerWidth, box.right), bottom = Math.min(innerHeight, box.bottom);
    for (let child = node; child.parentElement; child = child.parentElement) {
      if (getComputedStyle(child).position === 'fixed' || child.matches(':popover-open, :modal')) break;
      const parent = child.parentElement;
      const style = getComputedStyle(parent);
      const bounds = parent.getBoundingClientRect();
      if (style.overflowX !== 'visible') {
        const sx = parent.offsetWidth ? bounds.width / parent.offsetWidth : 1;
        x = Math.max(x, bounds.left + parent.clientLeft * sx);
        right = Math.min(right, bounds.left + (parent.clientLeft + parent.clientWidth) * sx);
      }
      if (style.overflowY !== 'visible') {
        const sy = parent.offsetHeight ? bounds.height / parent.offsetHeight : 1;
        y = Math.max(y, bounds.top + parent.clientTop * sy);
        bottom = Math.min(bottom, bounds.top + (parent.clientTop + parent.clientHeight) * sy);
      }
    }
    return { x, y, right, bottom };
  }
  let { x, y, right, bottom } = visibleBox(surface, page);
  if (right <= x || bottom <= y) return null;
  const visible = { x, y, width: right - x, height: bottom - y };
  const focusIds = [];
  if (targetIds.length) {
    const targets = new Set(targetIds);
    let leftEdge = right, topEdge = bottom, rightEdge = x, bottomEdge = y;
    for (const node of surface.querySelectorAll('[data-designer-node-id]')) {
      const id = node.dataset.designerNodeId;
      if (!targets.has(id) || !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const box = visibleBox(node, node.getBoundingClientRect());
      const l = Math.max(x, box.x), t = Math.max(y, box.y);
      const r = Math.min(right, box.right), b = Math.min(bottom, box.bottom);
      if (r <= l || b <= t) continue;
      focusIds.push(id);
      leftEdge = Math.min(leftEdge, l);
      topEdge = Math.min(topEdge, t);
      rightEdge = Math.max(rightEdge, r);
      bottomEdge = Math.max(bottomEdge, b);
    }
    // Keep the surrounding layout visible even for a single, small control.
    if (focusIds.length) {
      const marginX = Math.max(48, (320 - rightEdge + leftEdge) / 2);
      const marginY = Math.max(48, (180 - bottomEdge + topEdge) / 2);
      x = Math.max(x, leftEdge - marginX);
      y = Math.max(y, topEdge - marginY);
      right = Math.min(right, rightEdge + marginX);
      bottom = Math.min(bottom, bottomEdge + marginY);
    }
  }
  // Inspect the workbench around the page, skipping its potentially large
  // component tree. Includes popovers, menus and pointer-transparent overlays.
  const shell = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (node === surface || node.hasAttribute('hidden')) return NodeFilter.FILTER_REJECT;
      if (node.contains(surface)) return NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let node = shell.nextNode(); node; node = shell.nextNode()) {
    const box = node.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0 || box.left >= right || box.right <= x
        || box.top >= bottom || box.bottom <= y) continue;
    const visible = visibleBox(node, box);
    if (Math.min(visible.right, right) > Math.max(visible.x, x)
        && Math.min(visible.bottom, bottom) > Math.max(visible.y, y)
        && node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
  }
  return { snapshot: surface.dataset.codexCanvas, viewport: surface.dataset.viewport,
    scale: Number(surface.style.getPropertyValue('--wr-designer-scale')), left: page.left,
    top: page.top, visible, focusIds, clip: { x, y, width: right - x, height: bottom - y } };
})`;

function waitForCapture<T>(signal: AbortSignal, operation: () => Promise<T>): Promise<T> {
  signal.throwIfAborted();
  return new Promise<T>((resolve, reject) => {
    const stop = (): void => reject(new Error('Canvas capture interrupted.'));
    signal.addEventListener('abort', stop, { once: true });
    void Promise.resolve()
      .then(operation)
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', stop));
  });
}

export function createCodexCanvasCapture(
  window: BrowserWindow,
  request: CodexGenerateRequest,
  signal: AbortSignal,
  requireProject: () => void,
  focusIds: readonly string[] = [],
): (overview?: boolean) => Promise<CodexCanvasCapture> {
  const snapshot = JSON.stringify([
    request.project.id,
    request.documentId,
    request.revision,
    request.selection,
  ]);
  const measure = async (active: AbortSignal, overview: boolean, waitForLayout = false) => {
    requireProject();
    const invoke = `${measureVisiblePage}(${JSON.stringify(overview ? [] : focusIds)})`;
    const code = waitForLayout
      ? `(async () => {
          const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
          await frame();
          const page = document.querySelector('.wr-page-zoom-frame > .wr-page-surface[data-codex-canvas]');
          const transitions = page?.getAnimations({ subtree: true }).filter(animation =>
            animation instanceof CSSTransition && animation.playState === 'running' &&
            animation.effect?.getComputedTiming().endTime <= 500
          ) ?? [];
          await Promise.allSettled(transitions.map(animation => animation.finished));
          await frame();
          return ${invoke};
        })()`
      : invoke;
    const value: unknown = await waitForCapture(active, () =>
      window.webContents.executeJavaScriptInIsolatedWorld(1001, [{ code }]),
    );
    const parsed = measurement.safeParse(value);
    return parsed.success && parsed.data.snapshot === snapshot ? parsed.data : null;
  };

  return async (overview = false) => {
    const active = AbortSignal.any([signal, AbortSignal.timeout(5_000)]);
    try {
      const before = await measure(active, overview, true);
      if (!before)
        return {
          available: false,
          reason: 'The requested Designer canvas is hidden, covered or has changed.',
        };
      const contents = window.webContents;
      const factor = contents.getZoomFactor();
      const { clip } = before;
      const x = Math.ceil(clip.x * factor);
      const y = Math.ceil(clip.y * factor);
      const width = Math.floor((clip.x + clip.width) * factor) - x;
      const height = Math.floor((clip.y + clip.height) * factor) - y;
      if (width <= 0 || height <= 0)
        return { available: false, reason: 'The Designer canvas has no visible area.' };
      contents.invalidate();
      const captured = await waitForCapture(active, () =>
        contents.capturePage({ x, y, width, height }, { stayHidden: true, stayAwake: true }),
      );
      const after = await measure(active, overview);
      signal.throwIfAborted();
      if (
        captured.isEmpty() ||
        factor !== contents.getZoomFactor() ||
        JSON.stringify(before) !== JSON.stringify(after)
      )
        return {
          available: false,
          reason: 'The Designer view changed during capture or did not render an image.',
        };
      const size = captured.getSize();
      let ratio = Math.min(1, 1600 / Math.max(size.width, size.height));
      while (ratio > 0 && Math.max(size.width, size.height) * ratio >= 1) {
        const imageWidth = Math.max(1, Math.round(size.width * ratio));
        const imageHeight = Math.max(1, Math.round(size.height * ratio));
        const image = captured.resize({ width: imageWidth, height: imageHeight, quality: 'best' });
        const jpeg = image.toJPEG(82);
        if (jpeg.byteLength > 0 && jpeg.byteLength <= 600 * 1024) {
          // Capture dimensions are in DIPs. Report the encoded pixel size on HiDPI displays.
          const pixels = nativeImage.createFromBuffer(jpeg).getSize();
          if (pixels.width <= 0 || pixels.height <= 0) break;
          if (Math.max(pixels.width, pixels.height) > 1600) {
            ratio *= Math.min(0.9, 1600 / Math.max(pixels.width, pixels.height));
            continue;
          }
          return {
            available: true,
            data: jpeg.toString('base64'),
            mimeType: 'image/jpeg',
            width: pixels.width,
            height: pixels.height,
            viewport: before.viewport,
            framing: before.focusIds.length ? 'focus' : 'viewport',
            focusIds: before.focusIds,
            viewportRegion: {
              x: (before.visible.x - before.left) / before.scale,
              y: (before.visible.y - before.top) / before.scale,
              width: before.visible.width / before.scale,
              height: before.visible.height / before.scale,
            },
            zoom: Math.round(before.scale * 100),
            region: {
              x: (x / factor - before.left) / before.scale,
              y: (y / factor - before.top) / before.scale,
              width: width / factor / before.scale,
              height: height / factor / before.scale,
            },
          };
        }
        if (Math.max(imageWidth, imageHeight) <= 512) break;
        ratio *= 0.75;
      }
      return {
        available: false,
        reason: 'The canvas image could not be encoded within the image limit.',
      };
    } catch {
      signal.throwIfAborted();
      return { available: false, reason: 'The Designer canvas is unavailable for this request.' };
    }
  };
}
