import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import type { PackageAction } from '../../../shared/package-contracts';
import { Icon, type IconName } from '../components/Icon';
import type { useProjectPackages } from '../use-project-packages';
import { ExtensionDetails, ExtensionIdentity, type ExtensionSelection } from './ExtensionDetails';
import { useExtensionCatalog } from './use-extension-catalog';
import {
  storeEntries,
  type ExtensionKind,
  type ExtensionSection,
  type ProjectExtension,
} from './project-extensions';
import './extension-store.css';

const sections: readonly { id: ExtensionSection; label: string; icon: IconName }[] = [
  { id: 'discover', label: 'Discover', icon: 'compass' },
  { id: 'installed', label: 'Installed', icon: 'package-check' },
  { id: 'updates', label: 'Updates', icon: 'download-cloud' },
  { id: 'missing', label: 'Missing', icon: 'warning' },
];

interface ExtensionStoreProps {
  readonly initialSection: ExtensionSection;
  readonly projectName?: string;
  readonly projectExtensions: readonly ProjectExtension[];
  readonly controller: ReturnType<typeof useProjectPackages>;
  readonly blocked: boolean;
  readonly hidden: boolean;
  readonly onCreate: () => void;
  readonly onManage: () => void;
  readonly onOpenProject: () => void;
  readonly onClose: () => void;
}

export function ExtensionStore({
  initialSection,
  projectName,
  projectExtensions,
  controller,
  blocked,
  hidden,
  onCreate,
  onManage,
  onOpenProject,
  onClose,
}: ExtensionStoreProps): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState(initialSection);
  const [kind, setKind] = useState<ExtensionKind>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelection] = useState<ExtensionSelection>();
  const [fileError, setFileError] = useState('');
  const [choosing, setChoosing] = useState(false);
  const [operation, setOperation] = useState(controller.busy);
  const discovering = section === 'discover';
  const catalog = useExtensionCatalog(query, discovering);
  const { refresh, busy, status, refreshing } = controller;
  const unknown = !!projectName && !status;
  const rollback = status?.rollback;
  const checkedExtensions = unknown ? [] : projectExtensions;
  const disabled = blocked || busy || choosing || !status?.toolchain.available;
  const missing = checkedExtensions.filter((entry) => entry.issue);
  const needsReplacement = missing.some((entry) => entry.dependency?.extensionRequiresUpdate);
  const updateErrors = checkedExtensions.filter((entry) => entry.dependency?.extensionUpdateError);
  const installed = checkedExtensions.find((entry) => entry.name === selected?.name);
  const selection = selected && {
    ...selected,
    installed,
    catalog: selected.local ?? (discovering ? selected.catalog : installed?.dependency?.extension),
  };
  const counts = {
    installed: projectExtensions.length - missing.length,
    updates: projectExtensions.filter((item) => item.dependency?.extensionUpdate && !item.issue)
      .length,
    missing: missing.length,
  };
  const entries = storeEntries(section, catalog.extensions, checkedExtensions, query, kind);
  const loading = discovering ? catalog.loading : refreshing || busy;

  useLayoutEffect(() => {
    if (hidden) return;
    const node = dialog.current;
    node?.showModal();
    search.current?.focus();
    return () => node?.close();
  }, [hidden]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openSection = (next: ExtensionSection): void => {
    setSelection(undefined);
    setSection(next);
    setQuery('');
    setKind('all');
    setFileError('');
  };
  const back = (): void => {
    setSelection(undefined);
    window.requestAnimationFrame(() => search.current?.focus());
  };
  const chooseFile = async (): Promise<void> => {
    setFileError('');
    setChoosing(true);
    try {
      const local = await window.webrad.packages.chooseExtension();
      if (!local) return;
      setSelection({ name: local.name, release: local, local });
    } catch (failure) {
      setFileError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setChoosing(false);
    }
  };

  const run = (action: PackageAction, version?: string): void => {
    if (disabled || !projectName) return;
    setOperation(true);
    const name = action === 'restore' ? undefined : selection?.name;
    void controller.run(action, name, version, {
      extension: true,
      localToken: selection?.local?.token,
    });
    openSection('installed');
  };
  const restore = (): void => run('restore');
  const revert = (): void => {
    if (!rollback || disabled) return;
    setOperation(true);
    void controller.run('update', rollback.name, rollback.version, {
      extension: true,
      rollback: true,
    });
  };
  const reload = (): void => {
    setFileError('');
    setOperation(false);
    void refresh();
    if (discovering) catalog.refresh();
  };
  const noMatches = query.trim().length > 0 || kind !== 'all';
  const showEmpty =
    (discovering || !unknown) &&
    !loading &&
    !entries.length &&
    !(discovering && (catalog.error || catalog.failed)) &&
    !(section === 'updates' && (updateErrors.length || controller.error));
  const emptyMessages = {
    discover: 'No compatible extensions found on npm',
    installed: 'No extensions installed in this project',
    updates: 'No available updates found',
    missing: 'No missing extensions detected',
  };
  return (
    <dialog
      ref={dialog}
      className="wr-extension-store"
      aria-label="Extensions"
      data-extension-store
      onCancel={(event) => {
        event.preventDefault();
        if (busy || choosing) return;
        if (selection) back();
        else if (query) setQuery('');
        else onClose();
      }}
    >
      <header>
        <h2>
          <Icon name="blocks" /> Extensions
        </h2>
        <button
          type="button"
          data-install-extension-file
          onClick={() => void chooseFile()}
          disabled={busy || choosing || !projectName}
        >
          <Icon name="folder-open" /> Install from File…
        </button>
        <button type="button" onClick={onCreate} disabled={busy || choosing} data-create-extension>
          <Icon name="add" /> Create Extension…
        </button>
        <button
          type="button"
          aria-label="Close Extensions"
          title="Close Extensions (Esc)"
          disabled={busy || choosing}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="wr-extension-body">
        <nav aria-label="Extension views">
          {sections.map(({ id, icon, label }) => (
            <button
              type="button"
              key={id}
              data-extension-section={id}
              aria-pressed={section === id}
              disabled={id !== 'discover' && !projectName}
              onClick={() => openSection(id)}
            >
              <Icon name={icon} /> {label}
              {id !== 'discover' && projectName && status && <span>{counts[id]}</span>}
            </button>
          ))}
          <button
            type="button"
            data-store-my-extensions
            disabled={busy || choosing}
            onClick={onManage}
          >
            <Icon name="user" /> My Extensions
          </button>
          {projectName && (
            <div className="wr-extension-project">
              <Icon name="folder-open" />
              <strong>{projectName}</strong>
            </div>
          )}
        </nav>
        <div className="wr-extension-content">
          {!projectName && (
            <div className="wr-extension-notice">
              <span>Open a project to install extensions.</span>
              <button type="button" onClick={onOpenProject}>
                Open Project…
              </button>
            </div>
          )}
          {blocked && <p>Stop Preview, Debug or the active build before modifying extensions.</p>}
          {unknown && !refreshing && !busy && (
            <div className="wr-extension-notice">
              <span>Project installation status is unavailable.</span>
              <button type="button" onClick={reload}>
                Check again
              </button>
            </div>
          )}
          {rollback && !selection && section === 'installed' && !busy && (
            <div className="wr-extension-notice">
              <span>
                Restore {rollback.name} and the dependencies saved before its last update.
              </span>
              <button type="button" data-extension-rollback onClick={revert} disabled={disabled}>
                Revert to v{rollback.version}
              </button>
            </div>
          )}
          {status?.toolchain.available === false && (
            <p className="wr-extension-warning">
              {status.toolchain.message || 'Project packages require Node.js and npm.'}
            </p>
          )}
          {needsReplacement && !selection && (
            <div className="wr-extension-notice">
              <span>
                Replace extensions with unsupported text patterns before restoring dependencies.
              </span>
              {section !== 'missing' && (
                <button type="button" onClick={() => openSection('missing')}>
                  Review extensions
                </button>
              )}
            </div>
          )}
          {missing.length > 0 && !needsReplacement && !selection && (
            <div className="wr-extension-notice">
              <span>
                Restore all project dependencies at their saved versions to recover{' '}
                {missing.length === 1 ? 'the missing extension' : `${missing.length} extensions`}.
              </span>
              <button type="button" className="primary" onClick={restore} disabled={disabled}>
                Install missing
              </button>
            </div>
          )}
          {fileError && <p role="alert">{fileError}</p>}
          {selection ? (
            <ExtensionDetails
              key={selection.local?.token ?? selection.name}
              entry={selection}
              disabled={disabled}
              projectName={projectName}
              onInstall={(version) => run(selection.installed ? 'update' : 'install', version)}
              onRemove={() => run('remove')}
              onRestore={restore}
              onBack={back}
            />
          ) : (
            <>
              <div className="wr-extension-search">
                <label>
                  <Icon name="search" />
                  <input
                    ref={search}
                    type="search"
                    aria-label="Search extensions"
                    placeholder={
                      discovering
                        ? 'Search npm by keyword, name or name@version'
                        : 'Search project extensions'
                    }
                    maxLength={discovering ? 343 : 240}
                    spellCheck={false}
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                  />
                </label>
                <select
                  aria-label="Component type"
                  value={kind}
                  onChange={(event) => setKind(event.currentTarget.value as ExtensionKind)}
                >
                  <option value="all">All components</option>
                  <option value="visual">Visual</option>
                  <option value="nonvisual">Nonvisual</option>
                </select>
                <button
                  type="button"
                  aria-label="Refresh extensions"
                  title="Refresh extensions"
                  disabled={loading || busy}
                  onClick={reload}
                >
                  <Icon name="refresh" />
                </button>
              </div>
              <div
                className="wr-extension-results"
                aria-busy={loading}
                key={section + query + kind}
              >
                {discovering && catalog.error && (
                  <div role="alert" className="wr-extension-notice">
                    <span>{catalog.error}</span>
                    <button type="button" onClick={catalog.refresh}>
                      Retry
                    </button>
                  </div>
                )}
                {discovering && catalog.failed > 0 && (
                  <p>Some packages could not be checked. Refresh to try again.</p>
                )}
                {section === 'updates' &&
                  !loading &&
                  updateErrors.map((item) => (
                    <p key={item.name} className="wr-extension-warning">
                      <strong>{item.name}</strong> {item.dependency?.extensionUpdateError}
                    </p>
                  ))}
                {entries.map((item) => (
                  <button
                    type="button"
                    className="wr-extension-row"
                    data-extension-name={item.name}
                    key={item.name}
                    disabled={busy}
                    onClick={() => setSelection(item)}
                  >
                    <ExtensionIdentity name={item.name} release={item.release} />
                    <span className="wr-extension-row-end">
                      {item.installed?.dependency?.extensionRequiresUpdate
                        ? 'Requires update'
                        : item.installed?.issue
                          ? 'Restore'
                          : item.installed?.dependency?.extensionUpdate
                            ? 'Update available'
                            : item.installed
                              ? 'Installed'
                              : 'Details'}
                      <Icon name="chevron-right" />
                    </span>
                    {item.release.description && (
                      <span className="wr-extension-summary">{item.release.description}</span>
                    )}
                  </button>
                ))}
                {loading && !busy && (
                  <p role="status">
                    {discovering ? 'Searching npm…' : 'Checking project extensions…'}
                  </p>
                )}
                {showEmpty && (
                  <div className="wr-extension-empty">
                    <Icon name={noMatches ? 'search' : 'blocks'} />
                    <strong>{noMatches ? 'No matching extensions' : emptyMessages[section]}</strong>
                    {noMatches ? (
                      <button type="button" onClick={() => openSection(section)}>
                        Clear filters
                      </button>
                    ) : discovering ? (
                      <p>
                        Packages published with the webrad-extension keyword appear here after npm
                        indexes them.
                      </p>
                    ) : (
                      <button type="button" onClick={() => openSection('discover')}>
                        Discover extensions
                      </button>
                    )}
                  </div>
                )}
                {discovering && catalog.nextOffset !== null && (
                  <button type="button" disabled={loading} onClick={catalog.loadMore}>
                    Load more
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {(controller.error || busy || (operation && controller.message)) && (
        <footer>
          <div role={controller.error ? 'alert' : 'status'}>
            {controller.error || controller.message}
          </div>
          {controller.logs.length > 0 && (
            <details>
              <summary>Operation log</summary>
              <pre>{controller.logs.join('\n')}</pre>
            </details>
          )}
          {busy && (
            <button type="button" onClick={() => void controller.cancel()}>
              Cancel
            </button>
          )}
        </footer>
      )}
    </dialog>
  );
}
