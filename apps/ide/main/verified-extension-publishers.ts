import { isDeepStrictEqual } from 'node:util';
import type { GitHubExtensionPublisher } from '@webrad/project-model';

interface ReviewedPublisher {
  readonly scope: string;
  readonly publisher: GitHubExtensionPublisher;
  readonly displayName: string;
  readonly level: 'verified' | 'official';
}

// Each entry requires an independent review of the npm scope, package and
// GitHub owner/repository IDs and names. Official is reserved for WebRAD.
// No npm metadata, author account or project file can add to this list.
const reviewedPublishers: readonly ReviewedPublisher[] = [];

export function reviewedExtensionPublisher(
  name: string,
  publisher: GitHubExtensionPublisher | undefined,
): ReviewedPublisher | undefined {
  if (!publisher || publisher.packageName !== name || !name.startsWith('@')) return undefined;
  const scope = name.split('/')[0];
  return reviewedPublishers.find(
    (entry) => entry.scope === scope && isDeepStrictEqual(entry.publisher, publisher),
  );
}
