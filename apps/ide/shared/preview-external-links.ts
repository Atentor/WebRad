export const PREVIEW_EXTERNAL_LINK_PATH = '__webrad-open-external';

/** The marker stays on the Preview origin and is intercepted before any request. */
export function previewExternalLinksScript(publicationPath: string): string {
  const markerPath = JSON.stringify(publicationPath + PREVIEW_EXTERNAL_LINK_PATH);
  return `<script>(() => {
    const request = new URL(${markerPath}, location.origin);
    const originalOpen = window.open;
    const openExternal = (href, download = false) => {
      if (!navigator.userActivation.isActive) return false;
      let destination;
      try { destination = new URL(href, document.baseURI); } catch { return false; }
      if ((destination.protocol !== 'https:' && destination.protocol !== 'http:') ||
          destination.origin === location.origin || destination.username || destination.password)
        return false;
      request.searchParams.set('url', destination.href);
      request.searchParams.set('download', download ? '1' : '0');
      location.assign(request.href);
      return true;
    };
    window.open = function(url, target, features) {
      if (url && (!target || String(target).toLowerCase() === '_blank') && openExternal(url))
        return null;
      return originalOpen.call(this, url, target, features);
    };
    const openLink = (event) => {
      if (event.defaultPrevented || (event.button !== 0 && event.button !== 1)) return;
      const link = event.composedPath().find((node) =>
        node instanceof Element && node.matches('a[href], area[href]'));
      if (!link) return;
      const target = (link.getAttribute('target') ??
        document.querySelector('base[target]')?.getAttribute('target') ?? '').toLowerCase();
      if (target && target !== '_blank' && target !== '_self') return;
      const download = link.hasAttribute('download') && target !== '_blank';
      if (openExternal(link.getAttribute('href'), download)) event.preventDefault();
    };
    addEventListener('click', openLink);
    addEventListener('auxclick', openLink);
  })();</script>`;
}
