import { NpmPackageNameSchema } from '@webrad/project-model';
import { z } from 'zod';
import type { PackageSearchRequest, PackageSearchResult } from '../shared/package-contracts';
import { isNewerVersion, stableVersionSchema } from './update-release';

const registryPackageSchema = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  homepage: z.string().optional(),
  license: z.string().optional(),
  links: z.object({ homepage: z.string().optional() }).optional(),
});

export class RegistryPackageNotFound extends Error {}
export class RegistryResponseTooLarge extends Error {}

export async function registryJson(
  url: URL,
  signal: AbortSignal,
  format: 'full' | 'index' | 'release' = 'full',
): Promise<unknown> {
  // An abbreviated npm document omits embedded manifests and readmes. Give the
  // version index a separate bound and allow npm's extra fields on a 2 MB release.
  const limit = format === 'index' ? 8_000_000 : format === 'release' ? 2_250_000 : 2_000_000;
  const accept = format === 'index' ? 'application/vnd.npm.install-v1+json' : 'application/json';
  let response: Response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      headers: { Accept: accept },
      redirect: 'error',
    });
  } catch (error) {
    if (signal.aborted) throw new Error('NPM registry request cancelled.', { cause: error });
    throw new Error(
      `Unable to connect to the NPM registry. Check your network connection and proxy settings. ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 404)
      throw new RegistryPackageNotFound(
        'The package or version does not exist in the NPM registry.',
      );
    throw new Error(
      `The NPM registry returned HTTP ${response.status}. Try again after checking your connection.`,
    );
  }
  if (Number(response.headers.get('content-length') ?? 0) > limit) {
    await response.body?.cancel().catch(() => undefined);
    throw new RegistryResponseTooLarge('The npm registry response is too large.');
  }
  const reader = response.body?.getReader();
  if (reader === undefined) throw new Error('The NPM registry returned an empty response.');
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit)
        throw new RegistryResponseTooLarge('The npm registry response is too large.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

function registryPackagePath(name: string): string {
  // Match npm-package-arg's escapedName for scoped packages.
  return NpmPackageNameSchema.parse(name).replace('/', '%2f');
}

export async function registryRelease(name: string, version: string, signal: AbortSignal) {
  const encoded = registryPackagePath(name);
  const tag = version === 'latest' ? version : stableVersionSchema.max(128).parse(version);
  const url = new URL('https://registry.npmjs.org/' + encoded + '/' + tag);
  const raw = await registryJson(url, signal, 'release');
  const identity = z
    .looseObject({ name: z.literal(name), version: z.string().max(256) })
    .safeParse(raw);
  if (!identity.success || (tag !== 'latest' && identity.data.version !== tag))
    throw new Error('The npm registry returned a different package or version.');
  return identity.data;
}

export function deprecatedRelease(raw: unknown): boolean {
  return !!(raw && typeof raw === 'object' && 'deprecated' in raw && raw.deprecated);
}

export async function registryVersions(
  name: string,
  signal: AbortSignal,
  format: 'full' | 'index',
) {
  const encoded = registryPackagePath(name);
  const url = new URL('https://registry.npmjs.org/' + encoded);
  const data = z
    .object({
      name: z.literal(name),
      'dist-tags': z.object({ latest: z.string().min(1).max(256) }),
      versions: z.record(z.string(), z.unknown()),
    })
    .parse(await registryJson(url, signal, format));
  const stable = Object.keys(data.versions)
    .filter(
      (version) =>
        version.length <= 128 &&
        stableVersionSchema.safeParse(version).success &&
        !deprecatedRelease(data.versions[version]),
    )
    .sort((a, b) => (isNewerVersion(a, b) ? -1 : 1));
  return { latest: data['dist-tags'].latest, versions: data.versions, stable };
}

export async function searchNpmRegistry(
  request: PackageSearchRequest,
  signal: AbortSignal,
): Promise<PackageSearchResult> {
  const offset = request.offset ?? 0;
  const url = new URL('https://registry.npmjs.org/-/v1/search');
  url.searchParams.set('text', request.query);
  url.searchParams.set('from', String(offset));
  url.searchParams.set('size', '20');
  const response = z
    .object({ objects: z.array(z.object({ package: registryPackageSchema })), total: z.number() })
    .parse(await registryJson(url, signal));
  return {
    offset,
    total: response.total,
    packages: response.objects.map(({ package: pkg }) => ({
      name: pkg.name,
      version: pkg.version,
      description: pkg.description ?? '',
      homepage: pkg.homepage ?? pkg.links?.homepage,
      license: pkg.license,
    })),
  };
}

const latest = new Map<string, { version: string; timestamp: number }>();
export async function latestPackageVersion(
  name: string,
  signal: AbortSignal,
): Promise<string | undefined> {
  const cached = latest.get(name);
  if (cached !== undefined && Date.now() - cached.timestamp < 300_000) return cached.version;
  try {
    const pkg = registryPackageSchema.parse(
      await registryJson(
        new URL(`https://registry.npmjs.org/${encodeURIComponent(name)}/latest`),
        signal,
      ),
    );
    latest.set(name, { version: pkg.version, timestamp: Date.now() });
    while (latest.size > 1000) {
      const first = latest.keys().next().value;
      if (first !== undefined) latest.delete(first);
    }
    return pkg.version;
  } catch {
    return undefined;
  }
}
