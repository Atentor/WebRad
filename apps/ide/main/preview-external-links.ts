import { shell, type WebContents } from 'electron';
import { PREVIEW_EXTERNAL_LINK_PATH } from '../shared/preview-external-links';
import { isPublishedPreviewUrl } from './preview-server';

export function installPreviewExternalLinks(
  contents: WebContents,
  rendererOrigin: string,
  publicationUrl: string,
): void {
  contents.on('will-frame-navigate', (event) => {
    const frame = event.frame;
    if (
      !event.isMainFrame ||
      !isPublishedPreviewUrl(publicationUrl) ||
      frame === null ||
      event.initiator !== frame
    ) {
      return;
    }
    const marker = new URL(PREVIEW_EXTERNAL_LINK_PATH, publicationUrl);
    const request = URL.parse(event.url);
    if (
      request?.origin !== marker.origin ||
      request.pathname !== marker.pathname ||
      frame.origin !== marker.origin ||
      !URL.parse(frame.url)?.pathname.startsWith(new URL('./', publicationUrl).pathname)
    ) {
      return;
    }
    const destination = request.searchParams.get('url');
    if (destination === null) return;
    event.preventDefault();
    const target = URL.parse(destination);
    if (
      target === null ||
      (target.protocol !== 'http:' && target.protocol !== 'https:') ||
      target.username ||
      target.password ||
      target.origin === marker.origin ||
      target.origin === rendererOrigin
    ) {
      return;
    }
    if (request.searchParams.get('download') === '1') {
      contents.downloadURL(target.href);
      return;
    }
    void shell.openExternal(target.href).catch((error: unknown) => {
      console.warn('[PREVIEW] Could not open external link.', error);
    });
  });
}
