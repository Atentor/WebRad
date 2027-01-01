import type { WebRadProject } from '@webrad/project-model';
import type {
  ExtensionPackage,
  ExtensionRelease,
  InstalledPackage,
  PackageStatus,
} from '../../../shared/package-contracts';

export interface ProjectExtension {
  readonly name: string;
  readonly saved: ExtensionRelease;
  readonly dependency?: InstalledPackage;
  readonly issue?: string;
  readonly usage: readonly string[];
}

export function samePublisher(
  left: ExtensionRelease['publisher'],
  right: ExtensionRelease['publisher'],
): boolean {
  return (
    left?.provider === right?.provider &&
    left?.id === right?.id &&
    left?.repositoryId === right?.repositoryId &&
    left?.login === right?.login &&
    left?.repository === right?.repository &&
    left?.packageName === right?.packageName
  );
}

export function projectExtensions(
  project: WebRadProject | null,
  status: PackageStatus | null,
  includeUsage: boolean,
): ProjectExtension[] {
  if (!project?.packages?.components) return [];
  const installed = new Map(
    status?.dependencies.map((dependency) => [dependency.name, dependency]),
  );
  const usage = new Map<string, string[]>();
  if (includeUsage) {
    for (const document of [
      ...project.pages,
      ...project.reusableElements,
      ...(project.menus ?? []),
    ]) {
      for (const node of document.components) {
        const names = usage.get(node.type) ?? [];
        names.push(`${document.name}.${node.name}`);
        usage.set(node.type, names);
      }
    }
  }
  return Object.entries(project.packages.components).map(
    ([name, { version, manifest, publisher }]) => {
      const dependency = installed.get(name);
      const release = dependency?.extension?.releases.find(
        (entry) => entry.version === version && samePublisher(publisher, entry.publisher),
      );
      let issue = dependency?.extensionIssue;
      if (status && !issue && dependency?.installedVersion !== version) {
        issue = dependency?.installedVersion
          ? `Found ${dependency.installedVersion}. This project requires ${version}.`
          : `Version ${version} is missing from this project.`;
      }
      // Never transfer an npm badge to a local archive, a missing installation
      // or a different publisher from a saved project snapshot.
      const verified = !!(
        publisher &&
        release?.verified &&
        dependency?.installedVersion === version &&
        !issue &&
        !dependency.local &&
        !project.packages?.localArchives?.[name]
      );
      return {
        name,
        dependency,
        issue,
        usage: manifest.components.flatMap((component) => usage.get(component.type) ?? []),
        saved: {
          version,
          author:
            release?.author ?? (publisher ? '@' + publisher.login : (name.split('/')[0] ?? name)),
          publisher,
          description: release?.description ?? dependency?.description ?? '',
          license: release?.license,
          verified,
          official: verified && release?.official === true,
          apiVersion: manifest.apiVersion ?? 1,
          components: manifest.components,
        },
      };
    },
  );
}

export type ExtensionSection = 'discover' | 'installed' | 'updates' | 'missing';
export type ExtensionKind = 'all' | 'visual' | 'nonvisual';

export interface StoreEntry {
  readonly name: string;
  readonly release: ExtensionRelease;
  readonly catalog?: ExtensionPackage;
  readonly installed?: ProjectExtension;
}

export function storeEntries(
  section: ExtensionSection,
  catalog: readonly ExtensionPackage[],
  project: readonly ProjectExtension[],
  query: string,
  kind: ExtensionKind,
): StoreEntry[] {
  const entries: StoreEntry[] = [];
  if (section === 'discover') {
    const installed = new Map(project.map((entry) => [entry.name, entry]));
    for (const item of catalog)
      entries.push({
        name: item.name,
        release: item,
        catalog: item,
        installed: installed.get(item.name),
      });
  } else {
    for (const item of project) {
      if (section === 'installed' && item.issue) continue;
      if (section === 'missing' && !item.issue) continue;
      if (section === 'updates' && (!item.dependency?.extensionUpdate || item.issue)) continue;
      const available = item.dependency?.extension;
      const release = section === 'updates' && available ? available : item.saved;
      const text = [
        item.name,
        release.author,
        release.description,
        ...release.components.flatMap(({ displayName, type }) => [displayName, type]),
      ]
        .join(' ')
        .toLocaleLowerCase();
      if (text.includes(query.trim().toLocaleLowerCase()))
        entries.push({ name: item.name, installed: item, release, catalog: available });
    }
  }
  if (kind === 'all') return entries;
  return entries.filter(({ release }) =>
    release.components.some((component) => component.visual === (kind === 'visual')),
  );
}
