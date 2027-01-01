import { useState, type ReactElement } from 'react';
import type {
  ExtensionAuthoringRequest,
  ExtensionWorkspace,
  GitHubPublisher,
  GitHubRepository,
  GitHubSession,
  GitHubUser,
} from '../../../shared/extension-authoring-contracts';
import type { ExternalLinkTarget } from '../../../shared/external-links';
import { Icon } from './Icon';

type GitHubView = 'account' | 'mine' | 'publish' | 'link';

interface Actions {
  readonly busy: boolean;
  readonly execute: (request: ExtensionAuthoringRequest) => void;
  readonly openLink: (target: ExternalLinkTarget) => void;
}

interface Props extends Actions {
  readonly view: GitHubView;
  readonly session?: GitHubSession;
  readonly repositories?: readonly GitHubRepository[];
  readonly workspace: ExtensionWorkspace | null;
  readonly dirty: boolean;
  readonly onChoose: (repository: GitHubRepository) => void;
  readonly onAccount: () => void;
  readonly onEditor: () => void;
}

function InstallApp({
  slug,
  busy,
  execute,
}: Pick<Actions, 'busy' | 'execute'> & { readonly slug: string }): ReactElement {
  return (
    <button
      type="button"
      className="wr-extension-link"
      data-extension-install-app
      disabled={busy}
      onClick={() => execute({ action: 'github.installApp' })}
    >
      <Icon name="external-link" /> Install GitHub App · {slug}
    </button>
  );
}

function SignIn({
  session,
  busy,
  execute,
  openLink,
}: Actions & { readonly session: GitHubSession }): ReactElement {
  const [clientId, setClientId] = useState(session.clientId ?? '');
  const device = session.device;
  if (device) {
    return (
      <>
        <p>Enter this one-time code in your browser and approve access to your GitHub account.</p>
        <div className="wr-extension-device">
          <code data-extension-device-code>{device.code}</code>
          <span>
            Waiting for approval · Expires at {new Date(device.expiresAt).toLocaleTimeString()}
          </span>
        </div>
        <div className="wr-modal-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => execute({ action: 'github.cancel' })}
          >
            Cancel sign-in
          </button>
          <button type="button" onClick={() => openLink('githubDevice')}>
            <Icon name="external-link" /> Open GitHub
          </button>
        </div>
      </>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (clientId.trim()) execute({ action: 'github.signIn', clientId: clientId.trim() });
      }}
    >
      <p>
        Sign in to work with your own GitHub repositories. You can create, preview and export
        unlinked extensions locally without an account.
      </p>
      <label className="wr-extension-input">
        GitHub App Client ID
        <input
          data-extension-client-id
          autoComplete="off"
          required
          disabled={busy}
          value={clientId}
          maxLength={32}
          placeholder="Public Client ID"
          onChange={(event) => setClientId(event.currentTarget.value)}
        />
      </label>
      <p>Use only the public Client ID. Keep your client secret and tokens private.</p>
      {session.appSlug && clientId.trim() === session.clientId && (
        <InstallApp slug={session.appSlug} busy={busy} execute={execute} />
      )}
      <details open={!session.clientId}>
        <summary>Set up your own GitHub App</summary>
        <ol>
          <li>Register an app with a unique name and enable Device Flow.</li>
          <li>Allow read and write access to Contents, Actions and Workflows.</li>
          <li>Install the app on selected personal repositories. Paste its Client ID above.</li>
        </ol>
        <button
          type="button"
          className="wr-extension-link"
          onClick={() => openLink('githubRegister')}
        >
          <Icon name="external-link" /> Register GitHub App
        </button>
      </details>
      <div className="wr-modal-actions">
        <button type="submit" data-extension-sign-in disabled={busy} className="primary">
          <Icon name="log-in" /> Sign in with GitHub
        </button>
      </div>
    </form>
  );
}

function RepositoryAccess({ openLink }: Pick<Actions, 'openLink'>): ReactElement {
  return (
    <div className="wr-extension-links">
      <button
        type="button"
        className="wr-extension-link"
        onClick={() => openLink('githubInstallations')}
      >
        <Icon name="external-link" /> Manage repository access
      </button>
      <button
        type="button"
        className="wr-extension-link"
        onClick={() => openLink('githubNewRepository')}
      >
        <Icon name="external-link" /> New repository
      </button>
    </div>
  );
}

function AccountIdentity({ user }: { readonly user: GitHubUser }): ReactElement {
  return (
    <div className="wr-extension-account-identity">
      <Icon name="user-round" />
      <strong>@{user.login}</strong>
      {user.name && <span>{user.name}</span>}
    </div>
  );
}

function Repositories({
  repositories,
  execute,
  openLink,
  busy,
  view,
  workspace,
  onChoose,
}: Props): ReactElement {
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<number>();
  const matches = repositories?.filter((repo) =>
    repo.fullName.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = matches?.find((repo) => repo.id === selection);
  const opening = view === 'mine';
  return (
    <>
      <p>
        {opening ? (
          <>
            Choose a synced extension from your personal repositories. WebRAD downloads{' '}
            <code>webrad-extension/</code> into a new local folder.
          </>
        ) : (
          <>
            Choose a personal repository with an initial commit. Linking fixes the author and
            package name and requires this GitHub account for editing. Sources stay local until you
            sync or publish.
          </>
        )}
      </p>
      <div className="wr-extension-repository-search">
        <input
          type="search"
          placeholder="Filter authorized repositories"
          aria-label="Filter authorized repositories"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        <button
          type="button"
          className="wr-extension-link"
          disabled={busy}
          onClick={() => execute({ action: 'github.repositories', onlyExtensions: opening })}
        >
          <Icon name="refresh" /> Refresh
        </button>
      </div>
      {matches && (
        <div className="wr-extension-repositories" role="group" aria-label="Personal repositories">
          {matches.map((repo) => (
            <button
              type="button"
              key={repo.id}
              aria-pressed={repo.id === selection}
              data-extension-repository={repo.id}
              disabled={busy}
              onClick={() => setSelection(repo.id)}
            >
              <Icon name={repo.private ? 'lock' : 'globe'} />
              <strong>{repo.fullName}</strong>
              <span>{repo.private ? 'Private' : 'Public'}</span>
              {repo.id === selection && <Icon name="check" />}
            </button>
          ))}
          {!matches.length && (
            <p>
              {repositories?.length
                ? 'No repositories match this filter.'
                : opening
                  ? 'No synced extensions found. Sync a linked extension or grant the GitHub App access to its repository, then refresh.'
                  : 'No personal repositories available. Grant access to the GitHub App and refresh.'}
            </p>
          )}
        </div>
      )}
      <RepositoryAccess openLink={openLink} />
      {!opening && (
        <p>For a new repository, initialize it with a README and grant the app access.</p>
      )}
      <div className="wr-modal-actions">
        <button
          type="button"
          className="primary"
          data-extension-choose-repository
          disabled={busy || !selected}
          onClick={() => selected && onChoose(selected)}
        >
          <Icon name={opening ? 'folder-open' : 'link'} />
          {opening ? 'Open in New Folder…' : workspace ? 'Link Extension…' : 'Use Repository'}
        </button>
      </div>
    </>
  );
}

const workflow = '.github/workflows/webrad-publish.yml';
const sourceDirectory = 'webrad-extension/';

function Publication({
  repo,
  publisher,
  workspace,
  busy,
  execute,
  openLink,
}: Actions & {
  readonly repo: GitHubRepository;
  readonly publisher: GitHubPublisher;
  readonly workspace: ExtensionWorkspace;
}): ReactElement {
  let version: string | undefined;
  try {
    const meta: unknown = JSON.parse(workspace.files['package.json'].trimStart());
    if (meta && typeof meta === 'object' && 'version' in meta && typeof meta.version === 'string')
      version = meta.version;
  } catch {
    // Authors can save work in progress. The main process validates each release.
  }
  const visibility = repo.private ? 'private' : 'public';
  const release = publisher.packageName + '@' + (version || 'unknown');
  const upload = (action: 'github.sync' | 'github.publish' | 'github.workflow'): void => {
    // Main confirms the resolved owner, visibility and paths before a remote write.
    if (action === 'github.workflow') execute({ action, id: workspace.id });
    else execute({ action, id: workspace.id, files: workspace.files });
  };
  return (
    <>
      <div className="wr-extension-destination">
        <strong>
          <Icon name="package" /> {release}
        </strong>
        <span>
          <Icon name={repo.private ? 'lock' : 'globe'} /> {repo.fullName} · {visibility} · default
          branch
        </span>
        {workspace.head && (
          <span>
            Last known commit <code>{workspace.head.slice(0, 10)}</code>
          </span>
        )}
      </div>
      <div className="wr-extension-publish-step">
        <div>
          <strong>Sync sources</strong>
          <p>
            Commit the four saved editor files to <code>{sourceDirectory}</code>.
          </p>
        </div>
        <button
          type="button"
          data-extension-sync
          disabled={busy}
          onClick={() => upload('github.sync')}
        >
          <Icon name="cloud-upload" /> Sync…
        </button>
      </div>
      <div className="wr-extension-publish-step">
        <div>
          <strong>Install the publication workflow</strong>
          <p>
            Create <code>{workflow}</code> once. Existing workflows are preserved.
          </p>
        </div>
        <button
          type="button"
          data-extension-workflow
          disabled={busy}
          onClick={() => upload('github.workflow')}
        >
          <Icon name="workflow" /> Install…
        </button>
      </div>
      <div>
        <strong>Publish a new version to npm</strong>
        <ol>
          <li>Use the npm owner account to publish the first GitHub-linked .tgz.</li>
          <li>
            In npm Trusted Publishing, choose GitHub Actions, <code>{repo.fullName}</code> and{' '}
            <code>webrad-publish.yml</code>. Allow npm publish and leave the environment blank.
          </li>
          <li>Update the version in package.json and save before publishing.</li>
        </ol>
        <button
          type="button"
          className="wr-extension-link"
          onClick={() => openLink('npmPublishing')}
        >
          <Icon name="external-link" /> npm Trusted Publishing guide
        </button>
      </div>
      <div className="wr-extension-publish-step">
        <p>Upload sources and package.tgz, then start GitHub Actions for a public npm release.</p>
        <button
          type="button"
          data-extension-publish-version
          className="primary"
          disabled={busy || !version}
          onClick={() => upload('github.publish')}
        >
          <Icon name="send" /> Publish…
        </button>
      </div>
    </>
  );
}

function ConnectedActions(props: Props & { readonly user: GitHubUser }): ReactElement {
  const { workspace, view, user, repositories, busy, execute, openLink, dirty } = props;
  const publisher = workspace?.publisher;
  if (view === 'account') {
    return (
      <>
        <p>WebRAD can use the personal repositories you authorize for this GitHub App.</p>
        <RepositoryAccess openLink={openLink} />
        {publisher && (
          <p>
            {publisher.id === user.id && dirty
              ? 'Save your changes before signing out.'
              : 'Editing this extension requires the GitHub account @' + publisher.login + '.'}
          </p>
        )}
        <div className="wr-modal-actions">
          <button
            type="button"
            disabled={busy || (publisher?.id === user.id && dirty)}
            data-extension-sign-out
            onClick={() => execute({ action: 'github.signOut' })}
          >
            <Icon name="log-out" /> Sign out
          </button>
        </div>
      </>
    );
  }
  if (publisher && user.id !== publisher.id) {
    return (
      <>
        <p>This extension belongs to @{publisher.login}. Sign in with that account to continue.</p>
        <button type="button" className="wr-extension-link" onClick={props.onAccount}>
          <Icon name="user-round" /> Switch account
        </button>
      </>
    );
  }
  if (dirty) {
    return (
      <>
        <p>Save your changes in the editor before linking, syncing or publishing.</p>
        <button type="button" className="wr-extension-link" onClick={props.onEditor}>
          <Icon name="arrow-left" /> Return to editor
        </button>
      </>
    );
  }
  if (!workspace || !publisher) return <Repositories key={view} {...props} />;
  const repo = repositories?.find((item) => item.id === publisher.repositoryId);
  if (repo) {
    return <Publication {...props} workspace={workspace} publisher={publisher} repo={repo} />;
  }
  return (
    <>
      <p>
        {busy ? 'Checking repository access for ' : 'Repository access is required for '}
        {publisher.login}/{publisher.repository}.
      </p>
      <RepositoryAccess openLink={openLink} />
      <button
        type="button"
        className="wr-extension-link"
        disabled={busy}
        onClick={() => execute({ action: 'github.repositories' })}
      >
        <Icon name="refresh" /> Refresh repositories
      </button>
    </>
  );
}

export function ExtensionAuthoringGitHub(props: Props): ReactElement {
  const { session, busy, execute } = props;
  const user = session?.user;
  if (!session) {
    return (
      <div className="wr-extension-panel">
        <p>Check your GitHub account to continue.</p>
        <button
          type="button"
          className="wr-extension-link"
          disabled={busy}
          onClick={() => execute({ action: 'github.status' })}
        >
          <Icon name="refresh" /> Check account
        </button>
      </div>
    );
  }
  return (
    <div className="wr-extension-panel">
      {!user ? (
        <SignIn {...props} session={session} />
      ) : (
        <>
          <AccountIdentity user={user} />
          {session.appSlug && (props.view === 'account' || props.repositories?.length === 0) && (
            <InstallApp slug={session.appSlug} busy={busy} execute={execute} />
          )}
          <ConnectedActions {...props} user={user} />
        </>
      )}
    </div>
  );
}
