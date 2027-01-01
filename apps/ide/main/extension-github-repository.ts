import { createHash } from 'node:crypto';
import type { BrowserWindow } from 'electron';
import { z } from 'zod';
import { MAX_LOCAL_EXTENSION_BYTES } from '@webrad/project-model';
import {
  extensionFiles,
  type ExtensionFile,
  type ExtensionSources,
} from '../shared/extension-authoring-contracts';
import type { GitHubUser } from '../shared/extension-github-contracts';
import {
  githubPublisherSchema,
  type GitHubPublisher,
  type GitHubRepository,
} from '../shared/extension-github-repository';
import { maximumSourceBytes } from './extension-authoring-files';
import { extensionSourcePackage } from './extension-authoring-template';
import { githubRequest, requireGitHubUser } from './extension-github-auth';

export { githubPublisherSchema };

const directory = 'webrad-extension';
const archiveName = 'package.tgz';
const idSchema = z.number().int().positive();
const oidSchema = z.string().regex(/^[0-9a-f]{40}$/u);
const installationSchema = z.object({
  id: idSchema,
  account: z.object({ type: z.literal('User'), id: idSchema }),
  permissions: z.object({ contents: z.literal('write') }),
  suspended_at: z.null().optional(),
});
const repositorySchema = z.object({
  id: idSchema,
  node_id: z.string().min(1),
  name: githubPublisherSchema.shape.repository,
  full_name: z.string(),
  private: z.boolean(),
  owner: z.object({ type: z.literal('User'), id: idSchema, login: z.string() }),
  permissions: z.object({ push: z.literal(true) }).optional(),
  fork: z.literal(false),
  archived: z.literal(false),
  disabled: z.literal(false).optional(),
});
type InstalledRepository = z.infer<typeof repositorySchema>;

async function* installationItems(
  owner: BrowserWindow,
  userId: number,
  path: string,
  key: 'installations' | 'repositories',
): AsyncGenerator<unknown> {
  const perPage = 100;
  const results = z.array(z.unknown()).max(perPage).optional();
  const pageSchema = z.object({
    total_count: z.number().int().nonnegative(),
    installations: results,
    repositories: results,
  });
  for (let page = 1; page <= 20; page++) {
    const response = await githubRequest(owner, `${path}?per_page=${perPage}&page=${page}`, {
      userId,
    });
    const data = pageSchema.parse(response);
    const items = data[key];
    if (!items) throw new Error('GitHub returned an incomplete list of ' + key + '.');
    yield* items;
    if (items.length < perPage || page * perPage >= data.total_count) return;
  }
  throw new Error('Too many GitHub results. Limit the GitHub App to selected repositories.');
}

/** Both the app installation and the signed-in user must have write access. */
async function* writableRepositories(owner: BrowserWindow, user: GitHubUser) {
  for await (const entry of installationItems(
    owner,
    user.id,
    '/user/installations',
    'installations',
  )) {
    const installation = installationSchema.safeParse(entry);
    if (!installation.success || installation.data.account.id !== user.id) continue;
    const path = `/user/installations/${installation.data.id}/repositories`;
    for await (const item of installationItems(owner, user.id, path, 'repositories')) {
      const parsed = repositorySchema.safeParse(item);
      if (!parsed.success) continue;
      const repo = parsed.data;
      if (
        repo.owner.id === user.id &&
        repo.owner.login === user.login &&
        repo.full_name === user.login + '/' + repo.name
      )
        yield repo;
    }
    return;
  }
}

const accessFields = `
  nameWithOwner isPrivate isFork isArchived isDisabled viewerPermission
  owner { __typename login ... on User { databaseId } }
`;
const accessSchema = z.object({
  nameWithOwner: z.string(),
  isPrivate: z.boolean(),
  isFork: z.literal(false),
  isArchived: z.literal(false),
  isDisabled: z.literal(false),
  viewerPermission: z.enum(['ADMIN', 'MAINTAIN', 'WRITE']).nullable(),
  owner: z.object({ __typename: z.literal('User'), login: z.string(), databaseId: idSchema }),
});

function matchesInstallation(
  user: GitHubUser,
  repo: InstalledRepository,
  node: z.infer<typeof accessSchema>,
): boolean {
  // GitHub can omit REST permissions or return a null GraphQL permission for app auth.
  // Require a positive user write grant alongside the installation's contents grant.
  return (
    (node.viewerPermission !== null || repo.permissions?.push === true) &&
    node.owner.databaseId === user.id &&
    node.owner.login === user.login &&
    node.nameWithOwner === repo.full_name
  );
}

const branchQuery = `query WebRadBranch($id: ID!) {
  node(id: $id) {
    ... on Repository {
      ${accessFields}
      defaultBranchRef { id name target { ... on Commit { oid tree { oid } } } }
    }
  }
}`;
const branchSchema = z.object({
  node: accessSchema.extend({
    defaultBranchRef: z
      .object({
        id: z.string().min(1),
        name: z.string().min(1),
        target: z.object({ oid: oidSchema, tree: z.object({ oid: oidSchema }) }),
      })
      .nullable(),
  }),
});

async function graph(
  owner: BrowserWindow,
  userId: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<unknown> {
  const response = await githubRequest(owner, '/graphql', {
    method: 'POST',
    userId,
    body: { query, variables },
  });
  const result = z
    .object({ errors: z.array(z.unknown()).max(0).optional(), data: z.unknown() })
    .safeParse(response);
  if (!result.success)
    throw new Error(
      'GitHub rejected the operation. Check branch permissions and reopen the latest revision before retrying.',
    );
  return result.data.data;
}

const extensionsQuery = `query WebRadExtensions($ids: [ID!]!) {
  nodes(ids: $ids) {
    ... on Repository {
      id
      ${accessFields}
      object(expression: "HEAD:${directory}/package.json") { __typename oid }
    }
  }
}`;
const extensionNode = accessSchema.extend({
  id: z.string(),
  object: z.object({ __typename: z.literal('Blob'), oid: oidSchema }),
});

export async function listExtensionRepositories(
  owner: BrowserWindow,
  onlyExtensions = false,
): Promise<GitHubRepository[]> {
  const user = await requireGitHubUser(owner);
  const repositories = new Map<string, InstalledRepository>();
  for await (const repo of writableRepositories(owner, user)) repositories.set(repo.node_id, repo);

  const result: GitHubRepository[] = [];
  function add(repo: InstalledRepository, isPrivate: boolean): void {
    result.push({ id: repo.id, name: repo.name, fullName: repo.full_name, private: isPrivate });
  }
  if (onlyExtensions) {
    // Discover by path in batches. Opening a result still checks all files and its publisher.
    const ids = [...repositories.keys()];
    const batchSize = 100;
    for (let start = 0; start < ids.length; start += batchSize) {
      const data = await graph(owner, user.id, extensionsQuery, {
        ids: ids.slice(start, start + batchSize),
      });
      const { nodes } = z.object({ nodes: z.array(z.unknown()).max(batchSize) }).parse(data);
      for (const node of nodes) {
        const parsed = extensionNode.safeParse(node);
        if (!parsed.success) continue;
        const repo = repositories.get(parsed.data.id);
        if (repo && matchesInstallation(user, repo, parsed.data)) add(repo, parsed.data.isPrivate);
      }
    }
  } else {
    for (const repo of repositories.values()) add(repo, repo.private);
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

interface Branch {
  user: GitHubUser;
  repository: GitHubRepository;
  refId: string;
  branch: string;
  head: string;
  tree: string;
}

async function repositoryAccess(owner: BrowserWindow, repositoryId: number) {
  const user = await requireGitHubUser(owner);
  for await (const repo of writableRepositories(owner, user)) {
    if (repo.id !== repositoryId) continue;
    // Resolve by the immutable node ID from the installation, never a path supplied by the editor.
    const data = await graph(owner, user.id, branchQuery, { id: repo.node_id });
    const parsed = branchSchema.safeParse(data);
    if (!parsed.success || !matchesInstallation(user, repo, parsed.data.node)) break;
    const { nameWithOwner, defaultBranchRef: ref, isPrivate } = parsed.data.node;
    return {
      user,
      repository: { id: repo.id, name: repo.name, fullName: nameWithOwner, private: isPrivate },
      ref,
    };
  }
  throw new Error(
    'Choose a personal repository you own and grant the GitHub App write access. Forks and archived repositories are unsupported.',
  );
}

async function defaultBranch(owner: BrowserWindow, repositoryId: number): Promise<Branch> {
  const { user, repository, ref } = await repositoryAccess(owner, repositoryId);
  if (!ref)
    throw new Error('Initialize the GitHub repository with a README before using it in WebRAD.');
  return {
    user,
    repository,
    refId: ref.id,
    branch: ref.name,
    head: ref.target.oid,
    tree: ref.target.tree.oid,
  };
}

function checkPublisher(
  branch: Pick<Branch, 'user' | 'repository'>,
  publisher: GitHubPublisher,
  packageName: string,
): void {
  if (
    publisher.id !== branch.user.id ||
    publisher.login !== branch.user.login ||
    publisher.repositoryId !== branch.repository.id ||
    publisher.repository !== branch.repository.name ||
    publisher.packageName !== packageName
  )
    throw new Error(
      'The GitHub account, repository or package name no longer matches the linked publisher.',
    );
}

const treeEntrySchema = z.object({
  path: z.string(),
  type: z.string(),
  mode: z.string(),
  sha: oidSchema,
  size: z.number().int().nonnegative().optional(),
});
type TreeEntry = z.infer<typeof treeEntrySchema>;

async function tree(owner: BrowserWindow, branch: Branch, oid: string): Promise<TreeEntry[]> {
  const response = await githubRequest(
    owner,
    `/repos/${branch.repository.fullName}/git/trees/${oid}`,
    { userId: branch.user.id },
  );
  const result = z
    .object({
      sha: z.literal(oid),
      truncated: z.literal(false),
      tree: z.array(treeEntrySchema),
    })
    .safeParse(response);
  if (!result.success) throw new Error('GitHub did not return the complete repository tree.');
  return result.data.tree;
}

function entryNamed(entries: TreeEntry[], name: string): TreeEntry | undefined {
  const matches = entries.filter((entry) => entry.path.toLowerCase() === name.toLowerCase());
  if (matches.length > 1 || (matches[0] && matches[0].path !== name))
    throw new Error(`A path in this repository conflicts with ${name}.`);
  return matches[0];
}

async function readSource(owner: BrowserWindow, branch: Branch, entry: TreeEntry): Promise<string> {
  const response = await githubRequest(
    owner,
    `/repos/${branch.repository.fullName}/git/blobs/${entry.sha}`,
    { userId: branch.user.id },
  );
  const blob = z
    .object({
      sha: z.literal(entry.sha),
      encoding: z.literal('base64'),
      size: z.number().int().nonnegative().max(maximumSourceBytes),
      content: z.string(),
    })
    .parse(response);
  const encoded = blob.content.replace(/[\r\n]/gu, '');
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length !== blob.size || bytes.toString('base64') !== encoded)
    throw new Error(`GitHub returned incomplete data for ${entry.path}.`);
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
}

type ManagedFile = ExtensionFile | typeof archiveName;

interface RemoteExtension {
  entries: Record<ExtensionFile, TreeEntry> & Partial<Record<typeof archiveName, TreeEntry>>;
  packageJson: string;
  publisher: GitHubPublisher;
}

/** Inspect only immutable Git objects from one head. A broken or partial folder is never empty. */
async function remoteExtension(
  owner: BrowserWindow,
  branch: Branch,
  packageName?: string,
): Promise<RemoteExtension | undefined> {
  const folder = entryNamed(await tree(owner, branch, branch.tree), directory);
  if (!folder) return undefined;
  if (folder.type !== 'tree' || folder.mode !== '040000')
    throw new Error('The webrad-extension path already exists and is not a regular folder.');
  const contents = await tree(owner, branch, folder.sha);
  function regularFile(name: ManagedFile): TreeEntry {
    const file = entryNamed(contents, name);
    const limit = name === archiveName ? MAX_LOCAL_EXTENSION_BYTES : maximumSourceBytes;
    if (!file || file.type !== 'blob' || file.mode !== '100644' || (file.size ?? 0) > limit)
      throw new Error(`Expected a regular ${directory}/${name} file within the WebRAD size limit.`);
    return file;
  }
  const entries: RemoteExtension['entries'] = {
    'runtime.ts': regularFile('runtime.ts'),
    'preview.ts': regularFile('preview.ts'),
    'webrad.component.json': regularFile('webrad.component.json'),
    'package.json': regularFile('package.json'),
  };
  if (entryNamed(contents, archiveName)) entries[archiveName] = regularFile(archiveName);
  const packageJson = await readSource(owner, branch, entries['package.json']);
  const source = extensionSourcePackage({ 'package.json': packageJson });
  const { publisher } = source.webrad;
  if (!publisher) throw new Error('The existing GitHub folder has no linked WebRAD publisher.');
  checkPublisher(branch, publisher, packageName ?? source.name);
  return { entries, packageJson, publisher };
}

export async function resolvePublisher(
  owner: BrowserWindow,
  repositoryId: number,
  packageName: string,
): Promise<GitHubPublisher> {
  const branch = await defaultBranch(owner, repositoryId);
  const publisher = githubPublisherSchema.parse({
    provider: 'github',
    id: branch.user.id,
    login: branch.user.login,
    repositoryId,
    repository: branch.repository.name,
    packageName,
  });
  if (entryNamed(await tree(owner, branch, branch.tree), directory))
    throw new Error(
      'This repository already contains webrad-extension. Open it through My Extensions or select another repository.',
    );
  return publisher;
}

export async function readExtensionRepository(
  owner: BrowserWindow,
  repositoryId: number,
  pinned?: GitHubPublisher,
): Promise<{ publisher: GitHubPublisher; files: ExtensionSources; head: string } | undefined> {
  const branch = await defaultBranch(owner, repositoryId);
  if (pinned) checkPublisher(branch, pinned, pinned.packageName);
  const remote = await remoteExtension(owner, branch, pinned?.packageName);
  if (!remote) return undefined;
  const { publisher, entries, packageJson } = remote;
  const [runtime, preview, manifest] = await Promise.all([
    readSource(owner, branch, entries['runtime.ts']),
    readSource(owner, branch, entries['preview.ts']),
    readSource(owner, branch, entries['webrad.component.json']),
  ]);
  return {
    publisher,
    files: {
      'runtime.ts': runtime,
      'preview.ts': preview,
      'webrad.component.json': manifest,
      'package.json': packageJson,
    },
    head: branch.head,
  };
}

async function linkedBranch(owner: BrowserWindow, publisher: GitHubPublisher) {
  const branch = await defaultBranch(owner, publisher.repositoryId);
  checkPublisher(branch, publisher, publisher.packageName);
  const remote = await remoteExtension(owner, branch, publisher.packageName);
  return { branch, remote };
}

export async function repositoryBranch(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
): Promise<{ branch: string; head: string; private: boolean }> {
  const { branch } = await linkedBranch(owner, publisher);
  return { branch: branch.branch, head: branch.head, private: branch.repository.private };
}

export async function verifyPublisher(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
): Promise<void> {
  // An existing local copy must remain editable when a remote source is broken.
  // Sync, publication and importing a new clone still inspect the immutable tree.
  const access = await repositoryAccess(owner, publisher.repositoryId);
  checkPublisher(access, publisher, publisher.packageName);
}

const commitMutation = `mutation WebRadSync($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) { commit { oid } }
}`;

export async function commitExtension(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
  files: ExtensionSources,
  expectedHead: string | null,
  archive?: Buffer,
  confirmed?: Awaited<ReturnType<typeof repositoryBranch>>,
): Promise<string> {
  const { branch, remote } = await linkedBranch(owner, publisher);
  if (
    confirmed &&
    (confirmed.head !== branch.head ||
      confirmed.branch !== branch.branch ||
      confirmed.private !== branch.repository.private)
  )
    throw new Error('The repository changed while confirming. Review it and try again.');
  if (expectedHead === null ? remote !== undefined : !remote || expectedHead !== branch.head)
    throw new Error(
      'The repository changed. Open the latest extension from GitHub before syncing.',
    );
  const local = extensionSourcePackage(files).webrad.publisher;
  if (!local) throw new Error('Link this extension to GitHub before syncing.');
  checkPublisher(branch, local, publisher.packageName);

  const additions: { path: string; contents: string }[] = [];
  function add(name: ManagedFile, bytes: Buffer): void {
    const limit = name === archiveName ? MAX_LOCAL_EXTENSION_BYTES : maximumSourceBytes;
    if (bytes.length > limit) throw new Error(`${name} exceeds the WebRAD size limit.`);
    // Match the Git blob format to avoid creating empty commits on publication retries.
    const sha = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    if (remote?.entries[name]?.sha === sha) return;
    additions.push({ path: `${directory}/${name}`, contents: bytes.toString('base64') });
  }
  for (const name of extensionFiles) add(name, Buffer.from(files[name], 'utf8'));
  if (archive) add(archiveName, archive);
  if (additions.length === 0) return branch.head;

  // The immutable ref ID and expected head protect the entire set of additions in one mutation.
  const data = await graph(owner, branch.user.id, commitMutation, {
    input: {
      branch: { id: branch.refId },
      expectedHeadOid: branch.head,
      fileChanges: { additions },
      message: {
        headline: `${archive ? 'Package' : 'Sync'} WebRAD extension ${publisher.packageName}`,
      },
    },
  });
  return z
    .object({
      createCommitOnBranch: z.object({ commit: z.object({ oid: oidSchema }) }),
    })
    .parse(data).createCommitOnBranch.commit.oid;
}
