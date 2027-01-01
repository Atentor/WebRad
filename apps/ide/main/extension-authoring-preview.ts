import { randomUUID } from 'node:crypto';
import { BrowserWindow, session } from 'electron';

const origin = 'https://preview.webrad.invalid';
function previewPage(nonce: string): string {
  return `<!doctype html>
<html lang="en">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Extension Preview</title>
<style>
  :root { color-scheme:light dark; font:14px system-ui,sans-serif }
  body { display:grid; gap:14px; align-content:start; justify-items:start; padding:24px; margin:0 }
  button { padding:7px 14px; border:0; border-radius:4px; background:#0072c6; color:white; font:inherit }
  button:hover { background:#005d9f }
  output { line-height:1.5 }
  pre { white-space:pre-wrap; color:light-dark(#af1e25,#ff9d9d) }
</style>
<script type="importmap" nonce="${nonce}">{"imports":{"@webrad/runtime":"/sdk.js"}}</script>
<body>
<script nonce="${nonce}">
  function report(error) {
    const message = document.createElement('pre');
    message.textContent = String(error?.stack ?? error);
    document.body.append(message);
  }
  addEventListener('error', event => report(event.error ?? event.message));
  addEventListener('unhandledrejection', event => report(event.reason));
  import('./preview.js').catch(report);
</script>
</body></html>`;
}

/** A disposable browser origin with no preload bridge, user data, external navigation or network. */
export async function openExtensionPreview(
  owner: BrowserWindow,
  files: Readonly<Record<string, string>>,
): Promise<BrowserWindow> {
  const sandbox = session.fromPartition('extension-preview-' + randomUUID(), { cache: false });
  sandbox.setPermissionCheckHandler(() => false);
  sandbox.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  sandbox.on('will-download', (event) => event.preventDefault());
  sandbox.protocol.handle('https', (request) => {
    if (request.url === origin + '/') {
      const nonce = randomUUID();
      return new Response(previewPage(nonce), {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': `default-src 'none'; script-src 'self' 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'`,
        },
      });
    }
    for (const name of ['sdk.js', 'runtime.js', 'preview.js']) {
      if (request.url === origin + '/' + name && files[name] !== undefined)
        return new Response(files[name], { headers: { 'Content-Type': 'text/javascript' } });
    }
    return new Response(null, { status: 404 });
  });
  const preview = new BrowserWindow({
    parent: owner,
    width: 720,
    height: 500,
    show: false,
    webPreferences: {
      session: sandbox,
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      disableDialogs: true,
    },
  });
  preview.setMenu(null);
  preview.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  preview.webContents.on('will-navigate', (event) => event.preventDefault());
  preview.webContents.on('will-attach-webview', (event) => event.preventDefault());
  preview.webContents.on('will-prevent-unload', (event) => event.preventDefault());
  preview.once('closed', () => sandbox.protocol.unhandle('https'));
  try {
    await preview.loadURL(origin + '/');
    if (!owner.webContents.isOffscreen()) preview.show();
    return preview;
  } catch (error) {
    if (!preview.isDestroyed()) preview.destroy();
    throw error;
  }
}
