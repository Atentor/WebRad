import { z } from 'zod';
import { isDeepStrictEqual } from 'node:util';
import {
  COMPONENT_PACKAGE_MANIFEST_VERSION,
  GitHubExtensionPublisherSchema,
  NpmPackageNameSchema,
  SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS,
  type ComponentPackageManifest,
} from '@webrad/project-model';
import { EXTENSION_KEYWORD, EXTENSION_KIND } from '../shared/extension-contract';
import type {
  ExtensionPackage,
  ExtensionRelease,
  ExtensionSearchRequest,
  ExtensionSearchResult,
} from '../shared/package-contracts';
import {
  RegistryPackageNotFound,
  RegistryResponseTooLarge,
  deprecatedRelease,
  registryRelease,
  registryVersions,
  searchNpmRegistry,
} from './package-registry';
import { isNewerVersion, stableVersionSchema } from './update-release';
import { reviewedExtensionPublisher } from './verified-extension-publishers';

// Browsing only needs the public summary. Full validation, including each property's
// validation rules, belongs to installation of the selected artifact.
const memberSchema = z.object({
  name: z.string().min(1).max(64),
  description: z.string().trim().max(500).optional(),
});
const summarySchema = z.object({
  schemaVersion: z.literal(COMPONENT_PACKAGE_MANIFEST_VERSION),
  apiVersion: z.literal(SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS).optional(),
  components: z
    .array(
      z.object({
        type: z.string().regex(/^(?!Web)[A-Z][A-Za-z0-9]{1,63}$/u),
        displayName: z.string().trim().min(1).max(100),
        visual: z.boolean(),
        properties: z
          .array(memberSchema.extend({ type: z.string().max(32) }))
          .max(100)
          .default([]),
        // The v1 event contract allows 'On' followed by up to 63 characters.
        events: z
          .array(memberSchema.extend({ name: z.string().min(1).max(65) }))
          .max(50)
          .default([]),
      }),
    )
    .min(1)
    .max(50),
});

export const extensionMetadataSchema = z.object({
  name: NpmPackageNameSchema,
  version: stableVersionSchema.max(128),
  description: z.string().optional().catch(undefined),
  author: z
    .union([z.string(), z.object({ name: z.string() })])
    .optional()
    .catch(undefined),
  license: z.string().optional().catch(undefined),
  webrad: z.object({
    kind: z.literal(EXTENSION_KIND).optional(),
    publisher: GitHubExtensionPublisherSchema.optional(),
    components: z
      .string()
      .max(200)
      .refine((file) =>
        file
          .split('/')
          .every((part) => /^[a-zA-Z0-9_.@-]+$/u.test(part) && !['.', '..'].includes(part)),
      ),
    apiVersion: z.literal(SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS).optional(),
    schemaVersion: z.literal(COMPONENT_PACKAGE_MANIFEST_VERSION).optional(),
    manifest: summarySchema.optional(),
  }),
});

export function describeExtension(
  metadata: z.infer<typeof extensionMetadataSchema>,
  local?: ComponentPackageManifest,
): ExtensionRelease {
  const { name, version, description, author, license, webrad } = metadata;
  const scope = name.startsWith('@') ? name.split('/')[0] : undefined;
  const authorName = typeof author === 'string' ? author : author?.name;
  return {
    version,
    description: description?.slice(0, 1000) ?? '',
    author: authorName?.trim().slice(0, 120) || scope || name,
    verified: false,
    official: false,
    publisher: webrad.publisher,
    license: license?.slice(0, 120),
    apiVersion: webrad.apiVersion ?? webrad.manifest?.apiVersion ?? 1,
    components: (local?.components ?? webrad.manifest?.components ?? []).map(
      ({ type, displayName, visual, properties, events }) => ({
        type,
        displayName,
        visual,
        properties: properties.map(({ name, type, description }) => ({ name, type, description })),
        events: events.map(({ name, description }) => ({ name, description })),
      }),
    ),
  };
}

function publishedRelease(
  name: string,
  version: string,
  raw: unknown,
  expected?: ExtensionRelease['publisher'],
): ExtensionRelease | undefined {
  const entry = extensionMetadataSchema.safeParse(raw);
  if (!entry.success || entry.data.name !== name || entry.data.version !== version)
    return undefined;
  const publisher = entry.data.webrad.publisher;
  if (publisher && publisher.packageName !== name) return undefined;
  if (expected && !isDeepStrictEqual(publisher, expected)) return undefined;
  const release = describeExtension(entry.data);
  // Only a release read from the public npm registry can receive a reviewed badge.
  const review = reviewedExtensionPublisher(name, publisher);
  return review
    ? {
        ...release,
        author: review.displayName,
        verified: true,
        official: review.level === 'official',
      }
    : release;
}

export interface RegistryExtensionSelection {
  readonly release: ExtensionRelease;
  readonly integrity?: string;
}

/** Exact selections and pinned projects do not depend on the catalog's history window. */
export async function registryExtensionSelection(
  name: string,
  version: string,
  signal: AbortSignal,
  expected?: ExtensionRelease['publisher'],
): Promise<RegistryExtensionSelection | undefined> {
  if (!stableVersionSchema.max(128).safeParse(version).success) return undefined;
  try {
    const metadata = await registryRelease(name, version, signal);
    const release = publishedRelease(name, version, metadata, expected);
    if (!release) return undefined;
    const dist = z.object({ integrity: z.string().min(1).max(1024) }).safeParse(metadata.dist);
    return { release, integrity: dist.success ? dist.data.integrity : undefined };
  } catch (error) {
    if (error instanceof RegistryPackageNotFound) return undefined;
    throw error;
  }
}

export async function registryExtensionRelease(
  name: string,
  version: string,
  signal: AbortSignal,
  expected?: ExtensionRelease['publisher'],
): Promise<ExtensionRelease | undefined> {
  return (await registryExtensionSelection(name, version, signal, expected))?.release;
}

type VersionIndex = Awaited<ReturnType<typeof registryVersions>>;

/** Never recommend a newer release on a different distribution channel. */
function candidates(index: VersionIndex): string[] {
  const tag = /^(\d+\.\d+\.\d+)([-+]|$)/u.exec(index.latest);
  const ceiling = tag?.[1];
  if (!ceiling || !stableVersionSchema.safeParse(ceiling).success)
    throw new Error('Invalid latest version in the npm registry.');
  return index.stable.filter((version) =>
    version === ceiling ? tag?.[2] !== '-' : isNewerVersion(ceiling, version),
  );
}

// A package with many embedded manifests can outgrow npm's full document budget.
// Fetch exact releases in descending order. Bound requests, elapsed time and the
// number of large compatible descriptions retained for a single search result.
async function largeHistory(
  name: string,
  signal: AbortSignal,
  expected?: ExtensionRelease['publisher'],
): Promise<ExtensionPackage | undefined> {
  let index: VersionIndex;
  try {
    index = await registryVersions(name, signal, 'index');
  } catch (error) {
    if (!(error instanceof RegistryResponseTooLarge)) throw error;
    const raw = await registryRelease(name, 'latest', signal);
    const latest = deprecatedRelease(raw)
      ? undefined
      : publishedRelease(name, raw.version, raw, expected);
    if (!latest) throw error;
    return { name, ...latest, releases: [latest], partialHistory: true };
  }
  const versions = candidates(index);
  const releases: ExtensionRelease[] = [];
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(12_000)]);
  let inspected = 0;
  let partialHistory = false;
  for (const version of versions) {
    if (inspected >= 12 || releases.length >= 4) {
      partialHistory = true;
      break;
    }
    inspected++;
    try {
      const release = await registryExtensionRelease(name, version, bounded, expected);
      if (release) releases.push(release);
    } catch (error) {
      signal.throwIfAborted();
      partialHistory = true;
      if (error instanceof RegistryResponseTooLarge) continue;
      if (!releases.length) throw error;
      break;
    }
  }
  const selected = releases[0];
  if (!selected && partialHistory)
    throw new Error('The complete npm release history could not be inspected.');
  return selected ? { name, ...selected, releases, partialHistory } : undefined;
}

/** Prefer npm latest and fall back to the newest older compatible stable release. */
export async function registryExtension(
  name: string,
  signal: AbortSignal,
  expected?: ExtensionRelease['publisher'],
): Promise<ExtensionPackage | undefined> {
  let index: VersionIndex;
  try {
    index = await registryVersions(name, signal, 'full');
  } catch (error) {
    if (!(error instanceof RegistryResponseTooLarge)) throw error;
    return largeHistory(name, signal, expected);
  }
  const releases: ExtensionRelease[] = [];
  for (const version of candidates(index)) {
    const release = publishedRelease(name, version, index.versions[version], expected);
    if (release) releases.push(release);
  }
  const latest = releases[0];
  if (!latest) return undefined;
  return { name, ...latest, releases };
}

export async function searchExtensions(
  request: ExtensionSearchRequest,
  signal: AbortSignal,
): Promise<ExtensionSearchResult> {
  const query = request.query?.trim() ?? '';
  const offset = request.offset ?? 0;
  // An explicit name@version lookup can reach compatible historical releases
  // beyond the abbreviated history window without changing the default channel.
  const separator = query.lastIndexOf('@');
  if (offset === 0 && separator > 0) {
    const name = NpmPackageNameSchema.safeParse(query.slice(0, separator));
    const version = stableVersionSchema.max(128).safeParse(query.slice(separator + 1));
    if (name.success && version.success) {
      const release = await registryExtensionRelease(name.data, version.data, signal);
      return {
        extensions: release ? [{ name: name.data, ...release, releases: [release] }] : [],
        nextOffset: null,
        failed: 0,
      };
    }
  }
  const exact = NpmPackageNameSchema.safeParse(query);
  // Direct lookups also find older WebRAD packages published without the store keyword.
  const names = new Set<string>();
  if (offset === 0 && exact.success) names.add(exact.data);
  let nextOffset: number | null = null;
  let failed = 0;
  try {
    const page = await searchNpmRegistry(
      { ...request, query: `keywords:${EXTENSION_KEYWORD} ${query}`.trim() },
      signal,
    );
    for (const entry of page.packages) {
      if (!NpmPackageNameSchema.safeParse(entry.name).success) continue;
      if (offset > 0 && entry.name === exact.data) continue;
      names.add(entry.name);
    }
    const next = offset + page.packages.length;
    if (next > offset && next < page.total && next <= 100_000) nextOffset = next;
  } catch (error) {
    if (!names.size || signal.aborted) throw error;
    failed++;
  }

  const candidates = [...names];
  const entries: (ExtensionPackage | undefined)[] = [];
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, candidates.length) }, async () => {
      while (cursor < candidates.length) {
        signal.throwIfAborted();
        const index = cursor++;
        const name = candidates[index];
        if (!name) continue;
        try {
          entries[index] = await registryExtension(name, signal);
        } catch (error) {
          signal.throwIfAborted();
          if (!(error instanceof RegistryPackageNotFound)) failed++;
        }
      }
    }),
  );
  return {
    extensions: entries.filter((entry): entry is ExtensionPackage => entry !== undefined),
    nextOffset,
    failed,
  };
}
