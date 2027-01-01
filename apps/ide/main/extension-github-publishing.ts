import { createHash } from 'node:crypto';
import { dialog, type BrowserWindow } from 'electron';
import { z } from 'zod';
import type { GitHubPublisher } from '../shared/extension-github-repository';
import { githubPublisherSchema } from '../shared/extension-github-repository';
import { githubRequest } from './extension-github-auth';
import { repositoryBranch } from './extension-github-repository';
import {
  RegistryPackageNotFound,
  RegistryResponseTooLarge,
  registryRelease,
  registryVersions,
} from './package-registry';
import template from './templates/webrad-publish.yml?raw';
import { isNewerVersion, stableVersionSchema } from './update-release';

const workflowName = 'webrad-publish.yml';
const workflowPath = '.github/workflows/' + workflowName;
const workflowFile = z.object({
  type: z.literal('file'),
  encoding: z.literal('base64'),
  content: z.string().max(32_768),
});
type Destination = Awaited<ReturnType<typeof repositoryBranch>>;
type RemoteOperation = 'github.sync' | 'github.publish' | 'github.workflow';

function repo(publisher: GitHubPublisher): string {
  return '/repos/' + publisher.login + '/' + publisher.repository;
}

function workflow(publisher: GitHubPublisher): string {
  return template
    .replaceAll('\r\n', '\n')
    .replaceAll('__OWNER_ID__', String(publisher.id))
    .replaceAll('__REPOSITORY_ID__', String(publisher.repositoryId))
    .replaceAll('__PACKAGE_NAME__', publisher.packageName);
}

/** Match the exact workflow at the resolved commit before dispatching it. */
async function hasWorkflow(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
  head: string,
): Promise<boolean> {
  const value = await githubRequest(
    owner,
    repo(publisher) + '/contents/' + workflowPath + '?ref=' + head,
    { userId: publisher.id, allowMissing: true },
  );
  if (value === undefined) return false;
  const file = workflowFile.safeParse(value);
  if (
    !file.success ||
    Buffer.from(file.data.content, 'base64').toString('utf8') !== workflow(publisher)
  )
    throw new Error(
      'The existing ' +
        workflowPath +
        ' differs from the WebRAD workflow. Review it in GitHub. WebRAD will not overwrite it.',
    );
  return true;
}

export async function confirmGitHubWrite(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
  operation: RemoteOperation,
  version: string,
  target: Destination,
): Promise<boolean> {
  const title = {
    'github.sync': 'Sync extension sources',
    'github.publish': 'Publish public npm package',
    'github.workflow': 'Install publishing workflow',
  }[operation];
  const description = {
    'github.sync':
      'Commit runtime.ts, preview.ts, package.json and webrad.component.json under webrad-extension/.',
    'github.publish':
      'Commit the four source files and package.tgz under webrad-extension/ and request a GitHub Actions run to publish this version publicly on npm.',
    'github.workflow':
      'Create ' +
      workflowPath +
      ' with permission to request an npm publishing identity. This step does not publish a package.',
  }[operation];
  const result = await dialog.showMessageBox(owner, {
    type: 'question',
    title: 'WebRAD Extensions',
    message: title + '?',
    detail: [
      publisher.packageName + '@' + version,
      publisher.login + '/' + publisher.repository + ' · ' + target.branch,
      target.private ? 'Private repository' : 'Public repository. Committed files are public.',
      '',
      description,
    ].join('\n'),
    defaultId: 0,
    cancelId: 0,
    buttons: ['Cancel', title],
    noLink: true,
  });
  return result.response === 1;
}

export async function installPublishWorkflow(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
  target: Destination,
): Promise<string> {
  const latest = await repositoryBranch(owner, publisher);
  if (
    target.branch !== latest.branch ||
    target.head !== latest.head ||
    target.private !== latest.private
  )
    throw new Error('The repository changed while confirming. Review it and try again.');
  if (await hasWorkflow(owner, publisher, target.head))
    return 'The publishing workflow is already installed.';
  // Omitting the existing blob SHA makes this request create-only.
  await githubRequest(owner, repo(publisher) + '/contents/' + workflowPath, {
    method: 'PUT',
    userId: publisher.id,
    body: {
      branch: target.branch,
      message: 'Install the WebRAD extension publishing workflow',
      content: Buffer.from(workflow(publisher), 'utf8').toString('base64'),
    },
  });
  return (
    'Workflow installed. Configure npm Trusted Publishing for ' +
    workflowName +
    ' with permission to publish from this repository.'
  );
}

export async function preparePublication(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
  target: Destination,
  version: string,
): Promise<void> {
  if (!(await hasWorkflow(owner, publisher, target.head)))
    throw new Error('Install the WebRAD publishing workflow before publishing.');
  // An authenticated GitHub user alone has no claim to an existing npm name.
  const signal = AbortSignal.timeout(15_000);
  let raw: unknown;
  try {
    const index = await registryVersions(publisher.packageName, signal, 'index');
    // The latest tag can point behind another stable release. npm will reject
    // duplicates and will not implicitly move latest behind a higher stable version.
    if (Object.hasOwn(index.versions, version))
      throw new Error(
        'Version ' + version + ' already exists on npm. Increment the package version.',
      );
    const highest = index.stable[0];
    if (highest && !isNewerVersion(version, highest))
      throw new Error('Choose a version newer than ' + highest + ' in package.json.');
    if (
      !stableVersionSchema.safeParse(index.latest).success ||
      !Object.hasOwn(index.versions, index.latest)
    )
      throw new Error(
        'The npm latest tag must point to a stable linked release before publishing.',
      );
    raw = await registryRelease(publisher.packageName, index.latest, signal);
  } catch (error) {
    if (error instanceof RegistryResponseTooLarge)
      throw new Error(
        'The npm version history is too large to verify this release. No files were committed.',
        { cause: error },
      );
    if (!(error instanceof RegistryPackageNotFound)) throw error;
    throw new Error(
      'First publish the linked .tgz from your npm account, configure Trusted Publishing and increment the version before publishing here.',
      { cause: error },
    );
  }
  const previous = z
    .object({
      name: z.literal(publisher.packageName),
      version: stableVersionSchema,
      webrad: z.object({ publisher: githubPublisherSchema }),
    })
    .safeParse(raw);
  if (!previous.success)
    throw new Error(
      'The latest npm release has no GitHub binding. Publish a linked .tgz from the npm owner account first.',
    );
  const prior = previous.data.webrad.publisher;
  if (
    prior.id !== publisher.id ||
    prior.login !== publisher.login ||
    prior.repositoryId !== publisher.repositoryId ||
    prior.repository !== publisher.repository ||
    prior.packageName !== publisher.packageName
  )
    throw new Error('The npm package is linked to a different GitHub publisher or repository.');
  if (!isNewerVersion(version, previous.data.version))
    throw new Error('Choose a version newer than ' + previous.data.version + ' in package.json.');
}

export async function dispatchPublication(
  owner: BrowserWindow,
  publisher: GitHubPublisher,
  head: string,
  branch: string,
  archive: Buffer,
): Promise<string> {
  const target = await repositoryBranch(owner, publisher);
  if (
    target.head !== head ||
    target.branch !== branch ||
    !(await hasWorkflow(owner, publisher, head))
  )
    throw new Error('The remote branch or publishing workflow changed before dispatch.');
  const run = await githubRequest(
    owner,
    repo(publisher) + '/actions/workflows/' + workflowName + '/dispatches',
    {
      method: 'POST',
      userId: publisher.id,
      body: {
        ref: branch,
        inputs: { commit: head, sha256: createHash('sha256').update(archive).digest('hex') },
      },
    },
  );
  const result = z.object({ workflow_run_id: z.number().int().positive() }).safeParse(run);
  const actions = 'https://github.com/' + publisher.login + '/' + publisher.repository + '/actions';
  return result.success ? actions + '/runs/' + String(result.data.workflow_run_id) : actions;
}
