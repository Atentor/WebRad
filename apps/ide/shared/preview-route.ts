/** Show the application route without the temporary publication identifier. */
export function previewPageAddress(url: string | null): string {
  if (url === null) return '';
  const address = new URL(url);
  const route = address.hash.startsWith('#/')
    ? address.hash.slice(1)
    : '/' + address.pathname.split('/').slice(2).join('/') + address.search;
  return route.replace(/\/index\.html(?=\?|$)/u, '/index');
}
