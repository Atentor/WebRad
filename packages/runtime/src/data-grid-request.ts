/** Only HTTP methods with read-only semantics can run without a grid-specific opt-in. */
export function isDataGridReadMethod(method: string): boolean {
  return ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
}

/** A change detector for local UX, not an authorization token. Never duplicate URLs in grid props. */
export function dataGridRequestKey(
  clientId: string,
  baseUrl: string,
  connection: string | undefined,
  operation: {
    readonly id: string;
    readonly method: string;
    readonly path: string;
    readonly apiVersion?: number | null;
  },
): string {
  const target = JSON.stringify([
    clientId,
    connection ?? 'custom',
    baseUrl.trim().replace(/\/+$/u, ''),
    operation.id,
    operation.path,
    operation.apiVersion ?? null,
  ]);
  // FNV-1a keeps comparison synchronous during binding and works on non-HTTPS hosts.
  let fingerprint = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(target)) {
    fingerprint = BigInt.asUintN(64, (fingerprint ^ BigInt(byte)) * 0x100000001b3n);
  }
  return `v1:${operation.method.toUpperCase()}:${fingerprint.toString(16)}`;
}
