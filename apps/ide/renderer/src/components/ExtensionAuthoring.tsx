import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import {
  extensionFiles,
  type ExtensionAuthoringRequest,
  type ExtensionFile,
  type ExtensionSources,
  type ExtensionView,
  type ExtensionWorkspace,
  type GitHubRepository,
  type GitHubSession,
} from '../../../shared/extension-authoring-contracts';
import type { ExternalLinkTarget } from '../../../shared/external-links';
import { useShortcuts } from '../shortcuts';
import { ExtensionAuthoringEditor } from './ExtensionAuthoringEditor';
import { ExtensionAuthoringGitHub } from './ExtensionAuthoringGitHub';
import { ExtensionAuthoringTemplate } from './ExtensionAuthoringTemplate';
import { Icon } from './Icon';
import './extension-authoring.css';

interface Props {
  readonly initialView?: ExtensionView;
  readonly theme: 'dark' | 'light';
  readonly onClose: () => void;
  readonly onPendingChangesChange: (dirty: boolean) => void;
}

type View = ExtensionView | 'link' | 'editor';

interface RepositoryListing {
  readonly onlyExtensions: boolean;
  readonly items: readonly GitHubRepository[];
}

const titles: Record<View, string> = {
  create: 'Create Extension',
  open: 'Open Extension',
  mine: 'My Extensions',
  link: 'Link GitHub Repository',
  publish: 'Publish Extension',
  editor: 'Extension Editor',
  account: 'GitHub Account',
};

const operationLabels: Record<ExtensionAuthoringRequest['action'], string> = {
  create: 'Creating extension…',
  open: 'Opening extension…',
  save: 'Saving files…',
  package: 'Preparing package…',
  preview: 'Building preview…',
  close: 'Closing extension…',
  'github.status': 'Checking GitHub account…',
  'github.installApp': 'Opening GitHub App installation…',
  'github.signIn': 'Requesting a sign-in code…',
  'github.poll': 'Checking for approval…',
  'github.cancel': 'Canceling sign-in…',
  'github.signOut': 'Signing out…',
  'github.repositories': 'Loading authorized repositories…',
  'github.link': 'Linking local extension…',
  'github.open': 'Opening extension from GitHub…',
  'github.openRun': 'Opening GitHub Actions…',
  'github.sync': 'Syncing sources…',
  'github.workflow': 'Installing GitHub Actions workflow…',
  'github.publish': 'Preparing npm release…',
};

export function ExtensionAuthoring({
  theme,
  initialView = 'create',
  onClose,
  onPendingChangesChange,
}: Props): ReactElement {
  const titleId = useId();
  const dialog = useRef<HTMLElement>(null);
  const requestInFlight = useRef(false);
  const shortcuts = useShortcuts();
  const [view, setView] = useState<View>(initialView);
  const [github, setGitHub] = useState<GitHubSession>();
  const [listing, setListing] = useState<RepositoryListing>();
  const [templateRepo, setTemplateRepo] = useState<GitHubRepository>();
  const [openToPublish, setOpenToPublish] = useState(false);
  const [runUrl, setRunUrl] = useState<string>();
  const [workspace, setWorkspace] = useState<ExtensionWorkspace | null>(null);
  const [files, setFiles] = useState<ExtensionSources | null>(null);
  const [file, setFile] = useState<ExtensionFile>('runtime.ts');
  const [operation, setOperation] = useState<ExtensionAuthoringRequest['action'] | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const busy = operation !== null;
  const dirty =
    !!workspace && !!files && extensionFiles.some((name) => files[name] !== workspace.files[name]);
  const editing = view === 'editor';
  const accountRequired = !!workspace?.publisher && workspace.publisher.id !== github?.user?.id;
  const needsGitHub =
    view === 'account' || view === 'mine' || view === 'link' || (view === 'publish' && !!workspace);
  const needsRepositories =
    needsGitHub && view !== 'account' && !accountRequired && !dirty && !!github?.user;
  const onlyExtensions = view === 'mine';
  const navigate = (next: View, publishAfterOpen = false): void => {
    if (busy) return;
    setOpenToPublish(publishAfterOpen);
    setView(next);
    setMessage('');
    setError('');
  };
  const onChange = useCallback((name: ExtensionFile, value: string) => {
    setFiles((current) => current && { ...current, [name]: value });
    setMessage('');
    setError('');
  }, []);
  useLayoutEffect(() => {
    onPendingChangesChange(dirty || busy);
  }, [busy, dirty, onPendingChangesChange]);
  useLayoutEffect(() => {
    const previous = document.activeElement;
    return () => {
      onPendingChangesChange(false);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [onPendingChangesChange]);
  useLayoutEffect(() => {
    if (view === 'create')
      dialog.current?.querySelector<HTMLInputElement>('[data-extension-type]')?.focus();
    else if (view !== 'editor') dialog.current?.focus();
  }, [view]);

  const updateAccount = (next: GitHubSession): void => {
    if (next.user?.id !== github?.user?.id) {
      setListing(undefined);
      setTemplateRepo(undefined);
      setRunUrl(undefined);
    }
    setGitHub(next);
  };

  const execute = async (request: ExtensionAuthoringRequest): Promise<void> => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setOperation(request.action);
    if (request.action === 'github.publish') setRunUrl(undefined);
    setMessage('');
    setError('');
    try {
      const result = await window.webrad.extensionAuthoring.execute(request);
      if (result.github) updateAccount(result.github);
      if (result.workspace) {
        setWorkspace(result.workspace);
        setFiles(result.workspace.files);
        if (
          request.action === 'create' ||
          request.action === 'open' ||
          request.action === 'github.open'
        ) {
          setView(view === 'publish' || openToPublish ? 'publish' : 'editor');
        }
      }
      if (request.action === 'github.repositories' && result.repositories)
        setListing({ onlyExtensions: !!request.onlyExtensions, items: result.repositories });
      if (result.runUrl) setRunUrl(result.runUrl);
      setMessage(result.message ?? '');
      // Sync may have advanced the repository even when workflow dispatch failed.
      if (result.error) throw new Error(result.error);
      if (request.action === 'close') onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
      // The main process can expire a session or remove a declined challenge.
      if (
        request.action !== 'github.status' &&
        (request.action.startsWith('github.') ||
          workspace?.publisher ||
          (request.action === 'open' && github?.user) ||
          (request.action === 'create' && templateRepo))
      ) {
        try {
          const status = await window.webrad.extensionAuthoring.execute({
            action: 'github.status',
          });
          if (status.github) updateAccount(status.github);
        } catch {
          setGitHub(undefined);
        }
      }
    } finally {
      requestInFlight.current = false;
      setOperation(null);
    }
  };
  const request = useEffectEvent(
    (action: 'github.status' | 'github.poll' | 'github.repositories') => {
      if (action === 'github.repositories') void execute({ action, onlyExtensions });
      else void execute({ action });
    },
  );
  useEffect(() => {
    if (!needsGitHub || github) return;
    const timer = window.setTimeout(() => request('github.status'), 0);
    return () => window.clearTimeout(timer);
  }, [needsGitHub, github]);
  // Refresh locally on expiry or when returning from another IDE window.
  // Only the main process can authorize a write to the linked folder.
  const refreshSession = useEffectEvent(async () => {
    if (requestInFlight.current || github?.device) return;
    try {
      const result = await window.webrad.extensionAuthoring.execute({ action: 'github.status' });
      if (!requestInFlight.current && result.github) updateAccount(result.github);
    } catch {
      if (!requestInFlight.current) setGitHub(undefined);
    }
  });
  useEffect(() => {
    if (!workspace?.publisher && !needsGitHub) return;
    const refresh = (): void => {
      void refreshSession();
    };
    window.addEventListener('focus', refresh);
    const timer =
      !busy && github?.expiresAt
        ? window.setTimeout(refresh, Math.max(0, github.expiresAt - Date.now() + 100))
        : undefined;
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [workspace?.publisher, needsGitHub, github?.expiresAt, busy]);
  useEffect(() => {
    if (!needsRepositories) return;
    const timer = window.setTimeout(() => request('github.repositories'), 0);
    return () => window.clearTimeout(timer);
  }, [needsRepositories, onlyExtensions, github?.user?.id]);
  useEffect(() => {
    const device = github?.device;
    if (!needsGitHub || !device || busy) return;
    const delay = Math.max(0, Math.min(device.interval, device.expiresAt - Date.now()));
    const timer = window.setTimeout(() => request('github.poll'), delay);
    return () => window.clearTimeout(timer);
  }, [needsGitHub, github?.device, busy]);

  const close = async (): Promise<void> => {
    if (busy || (dirty && !window.confirm('Discard unsaved extension changes?'))) return;
    if (github?.device) await execute({ action: 'github.cancel' });
    if (workspace) void execute({ action: 'close', id: workspace.id });
    else onClose();
  };
  const chooseRepository = (repository: GitHubRepository): void => {
    if (view === 'mine') {
      void execute({ action: 'github.open', repositoryId: repository.id });
    } else if (workspace && !dirty) {
      const prompt =
        'Link this extension to ' +
        repository.fullName +
        '?\n\nThis locks the package name and changes the author to @' +
        github?.user?.login +
        ' in your local package.json. No files will be uploaded.';
      if (!window.confirm(prompt)) return;
      void execute({
        action: 'github.link',
        id: workspace.id,
        files: workspace.files,
        repositoryId: repository.id,
      });
    } else if (!workspace) {
      setTemplateRepo(repository);
      navigate('create');
    }
  };
  const openLink = (target: ExternalLinkTarget): void => {
    void window.webrad.links
      .open(target)
      .catch(() => setError('Could not open your browser. Please try again.'));
  };
  const run = (action: 'save' | 'preview' | 'package'): void => {
    if (editing && workspace && files && !accountRequired)
      void execute({ action, id: workspace.id, files });
  };
  const runShortcut = useEffectEvent(run);
  useEffect(() => {
    const preview = (): void => runShortcut('preview');
    const save = (): void => runShortcut('save');
    window.addEventListener('webrad:extension-preview', preview);
    window.addEventListener('webrad:extension-save', save);
    return () => {
      window.removeEventListener('webrad:extension-preview', preview);
      window.removeEventListener('webrad:extension-save', save);
    };
  }, []);

  return (
    <div
      className="wr-modal-backdrop wr-extension-backdrop"
      role="presentation"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          void close();
        }
        if (event.key !== 'Tab' || event.defaultPrevented) return;
        const focusable = Array.from(
          dialog.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), summary, .monaco-editor textarea',
          ) ?? [],
        ).filter((node) => node.getClientRects().length);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <section
        className="wr-modal wr-extension-authoring"
        data-extension-authoring
        tabIndex={-1}
        data-editing={editing}
        data-view={view}
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy}
      >
        <header className="wr-modal-header">
          <div>
            <h2 id={titleId}>{titles[view]}</h2>
            {workspace && <p title={workspace.folder}>{workspace.folder}</p>}
          </div>
          <button
            type="button"
            className="wr-modal-close"
            disabled={busy}
            data-extension-close
            aria-label="Close extension editor"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </header>
        <nav aria-label="Extension workspace">
          <button
            type="button"
            data-extension-back
            disabled={busy}
            aria-pressed={editing || view === 'create'}
            onClick={() => navigate(workspace ? 'editor' : 'create')}
          >
            <Icon name={workspace ? 'code' : 'plus'} /> {workspace ? 'Editor' : 'Create'}
          </button>
          {!workspace && (
            <>
              <button
                type="button"
                disabled={busy}
                aria-pressed={view === 'open'}
                onClick={() => navigate('open')}
              >
                <Icon name="folder-open" /> Open
              </button>
              <button
                type="button"
                data-extension-mine
                disabled={busy}
                aria-pressed={view === 'mine'}
                onClick={() => navigate('mine')}
              >
                <Icon name="git-branch" /> My Extensions
              </button>
            </>
          )}
          <button
            type="button"
            data-extension-publish
            disabled={busy}
            aria-pressed={view === 'publish'}
            onClick={() => navigate('publish')}
          >
            <Icon name="cloud-upload" />
            {!workspace ? 'Publish' : workspace.publisher ? 'Sync & Publish' : 'Link & Publish'}
          </button>
          <button
            type="button"
            data-extension-account
            disabled={busy}
            aria-pressed={view === 'account'}
            onClick={() => navigate('account')}
          >
            <Icon name="user-round" />
            <span title={github?.user?.login}>
              {github?.user ? '@' + github.user.login : 'GitHub'}
            </span>
          </button>
        </nav>
        {workspace && files ? (
          <div className="wr-extension-workbench" hidden={!editing}>
            <nav aria-label="Extension files">
              {extensionFiles.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === file}
                  onClick={() => setFile(name)}
                >
                  <Icon name={name.endsWith('.ts') ? 'code' : 'braces'} />
                  {name}
                  {files[name] !== workspace.files[name] && <span aria-label="Unsaved">●</span>}
                </button>
              ))}
            </nav>
            {workspace.publisher && accountRequired ? (
              <div className="wr-extension-binding">
                <Icon name="lock" /> Sign in as @{workspace.publisher.login} to continue editing.
                <button
                  type="button"
                  className="wr-extension-link"
                  disabled={busy}
                  onClick={() => navigate('account')}
                >
                  GitHub account
                </button>
              </div>
            ) : (
              workspace.publisher &&
              file === 'package.json' && (
                <div className="wr-extension-binding">
                  <Icon name="lock" /> Author @{workspace.publisher.login}, package name and GitHub
                  publisher are fixed.
                </div>
              )
            )}
            <ExtensionAuthoringEditor
              key={workspace.id}
              workspace={workspace}
              file={file}
              theme={theme}
              busy={busy || !editing || accountRequired}
              active={editing}
              onChange={onChange}
            />
          </div>
        ) : (
          <ExtensionAuthoringTemplate
            active={view === 'create'}
            busy={busy}
            repository={templateRepo}
            login={github?.user?.login}
            onLink={() => navigate('link')}
            onUnlink={() => setTemplateRepo(undefined)}
            create={(template) =>
              void execute({
                action: 'create',
                template,
                ...(templateRepo && { repositoryId: templateRepo.id }),
              })
            }
            open={() => void execute({ action: 'open' })}
          />
        )}
        {(view === 'open' || (view === 'publish' && !workspace)) && (
          <div className="wr-extension-panel">
            <p>
              {view === 'publish'
                ? 'Open your extension to link its repository, sync sources or publish to npm through GitHub Actions.'
                : 'Open an existing source folder or download an extension from a repository you own.'}
            </p>
            <div className="wr-extension-templates">
              <button
                type="button"
                data-extension-open
                disabled={busy}
                onClick={() => void execute({ action: 'open' })}
              >
                <Icon name="folder-open" />
                <span>
                  <strong>Open Folder…</strong>Choose a local extension folder
                </span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => navigate('mine', view === 'publish')}
              >
                <Icon name="git-branch" />
                <span>
                  <strong>My Extensions</strong>Open a new copy from GitHub
                </span>
              </button>
            </div>
          </div>
        )}
        {needsGitHub && (
          <ExtensionAuthoringGitHub
            view={view}
            session={github}
            repositories={
              listing && listing.onlyExtensions === onlyExtensions ? listing.items : undefined
            }
            workspace={workspace}
            dirty={dirty}
            busy={busy}
            execute={(request) => void execute(request)}
            openLink={openLink}
            onChoose={chooseRepository}
            onAccount={() => navigate('account')}
            onEditor={() => navigate('editor')}
          />
        )}
        {error && (
          <div role="alert" className="wr-extension-error">
            {error}
            {!needsGitHub && !accountRequired && (workspace?.publisher || !workspace) && (
              <button
                type="button"
                className="wr-extension-link"
                disabled={busy}
                onClick={() => navigate('account')}
              >
                GitHub account
              </button>
            )}
          </div>
        )}
        {(operation || message) && (
          <div role="status" className="wr-extension-status">
            {operation ? operationLabels[operation] : message}
          </div>
        )}
        {runUrl && workspace && view === 'publish' && (
          <div className="wr-extension-run">
            <input
              type="text"
              aria-label="GitHub Actions URL"
              value={runUrl}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
            <button
              type="button"
              className="wr-extension-link"
              disabled={busy}
              onClick={() => void execute({ action: 'github.openRun', id: workspace.id })}
            >
              <Icon name="external-link" /> Open GitHub Actions
            </button>
          </div>
        )}
        {workspace && editing && (
          <footer className="wr-modal-actions">
            <button
              type="button"
              data-extension-save
              disabled={busy || accountRequired || !dirty}
              onClick={() => run('save')}
              title={shortcuts.title('Save all extension files', 'file.save')}
            >
              <Icon name="save" /> Save
            </button>
            <button
              type="button"
              data-extension-preview
              disabled={busy || accountRequired}
              onClick={() => run('preview')}
              title={shortcuts.title('Preview', 'run.run')}
            >
              <Icon name="play" /> Preview {shortcuts.key('run.run')}
            </button>
            <button
              type="button"
              data-extension-export
              className="primary"
              disabled={busy || accountRequired}
              onClick={() => run('package')}
            >
              <Icon name="package" /> Export .tgz…
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
