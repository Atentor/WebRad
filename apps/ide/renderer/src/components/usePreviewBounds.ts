import { useLayoutEffect, type RefObject } from 'react';
import type { DebugPreviewBounds, DebugPreviewBoundsV1 } from '../../../shared/debugger-contracts';

/** Keep the native application surface inside the visible part of the shared viewport. */
export function usePreviewBounds(
  viewport: RefObject<HTMLDivElement | null>,
  sessionId: string | null,
  boundsVersion: 2 | undefined,
  onError: (error: unknown) => void,
): void {
  useLayoutEffect(() => {
    const element = viewport.current;
    const host = element?.closest<HTMLElement>('.wr-preview-content');
    if (!sessionId || !element || !host) return;
    let mounted = true;
    let last: string | undefined;
    const update = (): void => {
      const rect = element.getBoundingClientRect();
      const clip = host.getBoundingClientRect();
      const left = Math.round(rect.left);
      const top = Math.round(rect.top);
      const x = Math.max(left, Math.round(clip.left));
      const y = Math.max(top, Math.round(clip.top));
      const viewportWidth = element.clientWidth;
      const viewportHeight = element.clientHeight;
      const width = Math.min(left + viewportWidth, Math.round(clip.left) + host.clientWidth) - x;
      const height = Math.min(top + viewportHeight, Math.round(clip.top) + host.clientHeight) - y;
      // The renderer can hot reload while Electron still validates the original strict schema.
      let bounds: DebugPreviewBoundsV1 | DebugPreviewBounds | null = null;
      if (width > 0 && height > 0) {
        const clipBounds = { x, y, width, height, viewportWidth, scrollLeft: x - left };
        bounds = boundsVersion === 2
          ? { ...clipBounds, viewportHeight, scrollTop: y - top }
          : clipBounds;
      }
      const key = JSON.stringify(bounds);
      if (last === key) return;
      last = key;
      void window.webrad.debugger.setPreviewBounds(sessionId, bounds).catch((error: unknown) => {
        if (mounted) onError(error);
      });
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    observer?.observe(host);
    window.addEventListener('resize', update);
    host.addEventListener('scroll', update);
    update();
    return () => {
      mounted = false;
      observer?.disconnect();
      window.removeEventListener('resize', update);
      host.removeEventListener('scroll', update);
      void window.webrad.debugger.setPreviewBounds(sessionId, null).catch(onError);
    };
  }, [viewport, sessionId, boundsVersion, onError]);
}
