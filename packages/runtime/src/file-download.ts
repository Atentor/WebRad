import { WebNonvisualComponent } from './component.js';

export type WebFileDownloadStartEventDetail = string;
export type WebFileDownloadPercentChangeEventDetail = number;

export interface WebFileDownloadResult {
  readonly fileName: string;
  readonly bytes: number;
}

export type WebFileDownloadEventHandler<TSender, TDetail> = (
  sender: TSender,
  event: CustomEvent<TDetail>,
) => void | Promise<void>;

function decodeFileName(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function responseFileName(header: string | null): string | undefined {
  if (header === null) return undefined;
  const encoded = /;\s*filename\*\s*=\s*UTF-8'[^']*'([^;]+)/iu.exec(header)?.[1];
  if (encoded !== undefined) return decodeFileName(encoded.trim());
  const name = /;\s*filename\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^;]*))/iu.exec(header);
  return name?.[1]?.replace(/\\(.)/gu, '$1') ?? name?.[2]?.trim();
}

function baseName(value: string | undefined): string | undefined {
  const name = value?.split(/[\\/]/u).at(-1)?.trim();
  return name && name !== '.' && name !== '..' ? name : undefined;
}

function saveBlob(blob: Blob, fileName: string): void {
  const anchor = document.createElement('a');
  const url = URL.createObjectURL(blob);
  anchor.href = url;
  anchor.download = fileName;
  anchor.hidden = true;
  try {
    (document.body ?? document.documentElement).append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    // The browser reads the object URL asynchronously after the click.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

function receiveFile(request: XMLHttpRequest, onPercent: (percent: number) => void): Promise<Blob> {
  return new Promise((resolve, reject) => {
    request.onprogress = ({ lengthComputable, loaded, total }) => {
      if (lengthComputable && total > 0) {
        const percent = Math.floor((loaded / total) * 100);
        if (percent < 100) onPercent(percent);
      }
    };
    request.onload = () => {
      const response: unknown = request.response;
      if (request.status >= 200 && request.status < 300 && response instanceof Blob) {
        resolve(response);
      } else {
        reject(new Error('File download failed with HTTP status ' + String(request.status) + '.'));
      }
    };
    request.onerror = () =>
      reject(new Error('File download failed. Check the URL and the CORS settings on the server.'));
    request.onabort = () => reject(new DOMException('File download was aborted.', 'AbortError'));
    request.send();
  });
}

/** Downloads a URL in the browser and reports measured transfer progress. */
export class WebFileDownload extends WebNonvisualComponent {
  #request: XMLHttpRequest | null = null;
  #percent = 0;
  #disposed = false;

  public get percent(): number {
    return this.#percent;
  }

  public get downloading(): boolean {
    return this.#request !== null;
  }

  /** Fetches the file and hands it to the browser's download manager. */
  public async Download(url: string | URL, fileName?: string): Promise<WebFileDownloadResult> {
    if (this.#disposed) throw new Error('The File Download component was disposed.');
    if (this.downloading) throw new Error('A file download is already in progress.');
    if (typeof url === 'string' && url.trim() === '') throw new TypeError('Enter a download URL.');
    const target = new URL(url, document.baseURI);
    if (!['http:', 'https:', 'blob:', 'data:'].includes(target.protocol)) {
      throw new TypeError('The download URL must use HTTP, HTTPS, Blob, or data.');
    }
    if (target.username || target.password) {
      throw new TypeError('The download URL must not contain embedded credentials.');
    }

    const request = new XMLHttpRequest();
    request.open('GET', target.href);
    request.responseType = 'blob';
    this.#request = request;
    this.#percent = 0;

    let result: WebFileDownloadResult;
    try {
      this.emit('OnStart', target.href);
      if (!this.#disposed) this.emit('OnPercentChange', this.#percent);
      this.#requireActive();
      const blob = await receiveFile(request, (percent) => this.#updatePercent(percent));
      this.#requireActive();
      const responseUrl = new URL(request.responseURL || target.href);
      const urlName =
        responseUrl.protocol === 'http:' || responseUrl.protocol === 'https:'
          ? decodeFileName(responseUrl.pathname.split('/').at(-1) ?? '')
          : undefined;
      const name =
        baseName(fileName) ??
        baseName(responseFileName(request.getResponseHeader('Content-Disposition'))) ??
        baseName(urlName) ??
        'download';
      saveBlob(blob, name);
      result = { fileName: name, bytes: blob.size };
      this.#updatePercent(100);
    } finally {
      this.#request = null;
    }
    if (!this.#disposed) this.emit('OnFinished', result);
    return result;
  }

  public set onStart(
    handler: WebFileDownloadEventHandler<this, WebFileDownloadStartEventDetail> | null,
  ) {
    this.#bindDownloadEvent('OnStart', handler);
  }

  public set onFinished(handler: WebFileDownloadEventHandler<this, WebFileDownloadResult> | null) {
    this.#bindDownloadEvent('OnFinished', handler);
  }

  public set onPercentChange(
    handler: WebFileDownloadEventHandler<this, WebFileDownloadPercentChangeEventDetail> | null,
  ) {
    this.#bindDownloadEvent('OnPercentChange', handler);
  }

  public override dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    const request = this.#request;
    this.#request = null;
    request?.abort();
    super.dispose();
  }

  #requireActive(): void {
    if (this.#disposed) throw new DOMException('File download was aborted.', 'AbortError');
  }

  #updatePercent(percent: number): void {
    if (this.#disposed || percent <= this.#percent) return;
    this.#percent = percent;
    this.emit('OnPercentChange', percent);
  }

  #bindDownloadEvent<TDetail>(
    name: string,
    handler: WebFileDownloadEventHandler<this, TDetail> | null,
  ): void {
    this.bindEvent(
      name,
      handler === null ? null : (sender, event) => handler(sender, event as CustomEvent<TDetail>),
    );
  }
}
