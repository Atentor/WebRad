import type { ReactElement, ReactNode } from 'react';
import { applicationIconUrl } from '../application-assets';
import { Icon } from './Icon';
import { useShortcuts } from '../shortcuts';

export type ViewMode = 'design' | 'code';

const documentViews = [
  { view: 'design', label: 'Design', icon: 'layout' },
  { view: 'code', label: 'Code', icon: 'code' },
] as const;

export interface DocumentTab {
  id: string;
  label: string;
  dirty: boolean;
  kind: 'page' | 'reusable' | 'menu' | 'code' | 'asset' | 'styles' | 'restgo';
}

interface EditorWorkspaceProps {
  documents: readonly DocumentTab[];
  activeDocumentId: string | null;
  activeView: ViewMode;
  designerControls?: ReactNode;
  onSelectView: (view: ViewMode) => void;
  onNewProject?: () => void;
  onExploreExample?: () => void;
  onOpenProject?: () => void;
  children: ReactNode;
}

export function EditorWorkspace({
  documents,
  activeDocumentId,
  activeView,
  designerControls,
  onSelectView,
  onNewProject,
  onExploreExample,
  onOpenProject,
  children,
}: EditorWorkspaceProps): ReactElement {
  const shortcuts = useShortcuts();
  const activeDocument = documents.find((document) => document.id === activeDocumentId);
  const stylesDocumentActive =
    activeDocument?.kind === 'styles' ||
    activeDocument?.kind === 'restgo' ||
    activeDocument?.kind === 'asset';
  const hasDocumentViews = activeDocument !== undefined && !stylesDocumentActive;
  const enabledViews = documentViews.filter(
    ({ view }) => view !== 'design' || activeDocument?.kind !== 'code',
  );

  return (
    <section
      aria-label={activeDocument?.label ?? 'Editor workspace'}
      data-document-id={activeDocumentId ?? undefined}
      data-document-dirty={activeDocument?.dirty ?? false}
      className={
        hasDocumentViews
          ? 'wr-editor-workspace wr-editor-workspace-with-views'
          : 'wr-editor-workspace'
      }
    >
      {hasDocumentViews && activeView === 'design' && designerControls}
      {hasDocumentViews && (
        <div className="wr-view-tabs" role="tablist" aria-label="Document view">
          {documentViews.map(({ view, label, icon }) => (
            <button
              key={view}
              id={`wr-view-tab-${view}`}
              type="button"
              role="tab"
              aria-label={label}
              title={shortcuts.title(label, 'view.toggleEditor')}
              aria-keyshortcuts={shortcuts.aria('view.toggleEditor')}
              aria-controls="wr-document-view-panel"
              aria-selected={activeView === view}
              tabIndex={activeView === view ? 0 : -1}
              onKeyDown={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                const index = enabledViews.findIndex((item) => item.view === view);
                let nextIndex = 0;
                if (event.key === 'End') nextIndex = enabledViews.length - 1;
                else if (event.key !== 'Home') {
                  const offset = event.key === 'ArrowRight' ? 1 : -1;
                  nextIndex = (index + offset + enabledViews.length) % enabledViews.length;
                }
                const nextView = enabledViews[nextIndex]?.view;
                if (nextView === undefined) return;
                onSelectView(nextView);
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>(`#wr-view-tab-${nextView}`)
                  ?.focus();
              }}
              onClick={() => onSelectView(view)}
              disabled={view === 'design' && activeDocument?.kind === 'code'}
            >
              <Icon name={icon} />
              <span className="wr-view-tab-label">{label}</span>
              {activeDocument?.dirty && activeView === view && (
                <span aria-label="Unsaved changes">
                  <Icon name="circle" className="wr-unsaved-dot" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {activeDocumentId ? (
        stylesDocumentActive ? (
          <div className="wr-editor-content wr-editor-content-full">{children}</div>
        ) : (
          <div
            id="wr-document-view-panel"
            className="wr-editor-content"
            role="tabpanel"
            aria-labelledby={`wr-view-tab-${activeView}`}
          >
            {children}
          </div>
        )
      ) : (
        <div className="wr-welcome">
          <img className="wr-welcome-mark" src={applicationIconUrl} alt="" aria-hidden="true" />
          <h1>WebRAD</h1>
          <p>
            Build browser applications with pages, components, properties, events, and TypeScript.
          </p>
          <div className="wr-welcome-shortcuts">
            <button
              type="button"
              className="wr-welcome-action"
              aria-label="New Project"
              onClick={onNewProject}
            >
              <Icon name="add" />
              New Project
            </button>
            <kbd>{shortcuts.key('file.newProject')}</kbd>
            <button
              type="button"
              className="wr-welcome-action"
              aria-label="Open Project"
              onClick={onOpenProject}
            >
              <Icon name="folder-open" />
              Open Project
            </button>
            <kbd>{shortcuts.key('file.openProject')}</kbd>
            {onExploreExample && (
              <button
                type="button"
                className="wr-welcome-action"
                aria-label="Explore an example"
                onClick={onExploreExample}
              >
                <Icon name="page" />
                Explore an example
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
