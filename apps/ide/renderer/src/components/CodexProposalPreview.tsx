import { useEffect, useMemo, useRef, useState } from 'react';
import { DESIGNER_VIEWPORTS, type DesignerViewportName } from '@webrad/designer';
import {
  resolveMenuDocument,
  type PageModel,
  type ResolvedThemeMode,
  type WebRadProject,
} from '@webrad/project-model';
import type { CodexProposal } from '../../../shared/codex-contracts';
import { ProjectVisualResources } from '../ProjectVisualResources';
import { DesignerSurface } from './DesignerSurface';
import { ErrorBoundary } from './ErrorBoundary';
import { Icon } from './Icon';
import './codex-proposal-preview.css';

const noEdit = (): void => undefined;
const noSelection: readonly string[] = [];

interface PreviewReceipt {
  readonly proposal: CodexProposal;
  readonly onViewed: (proposal: CodexProposal) => void;
}

function MarkPreviewViewed({ proposal, onViewed }: PreviewReceipt) {
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => onViewed(proposal));
    return () => window.cancelAnimationFrame(frame);
  }, [onViewed, proposal]);
  return null;
}

export function CodexProposalPreview({
  proposal,
  currentPage,
  project,
  theme,
  onClose,
  onViewed,
}: PreviewReceipt & {
  readonly currentPage: PageModel;
  readonly project: WebRadProject;
  readonly theme: ResolvedThemeMode;
  readonly onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [version, setVersion] = useState<'current' | 'proposed'>('proposed');
  const [viewport, setViewport] = useState<DesignerViewportName>('desktop');
  const [zoom, setZoom] = useState(100);
  const [result, setResult] = useState<{ css: string } | { error: string } | null>(null);
  const styles = useMemo(
    () => [...project.styles, ...proposal.styles],
    [project.styles, proposal.styles],
  );
  const versionStyles = version === 'proposed' ? styles : project.styles;
  const page = useMemo(
    () => resolveMenuDocument(version === 'proposed' ? proposal.page : currentPage, project.menus),
    [version, proposal.page, currentPage, project.menus],
  );
  const reusable = useMemo(
    () => project.reusableElements.map((element) => resolveMenuDocument(element, project.menus)),
    [project.reusableElements, project.menus],
  );

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    let active = true;
    void window.webrad.styles.compile({ styles }).then(
      ({ css }) => {
        if (active) setResult({ css });
      },
      (error: unknown) => {
        if (active) setResult({ error: error instanceof Error ? error.message : String(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [styles]);

  return (
    <dialog
      ref={dialog}
      className="wr-codex-proposal-preview"
      aria-labelledby="wr-codex-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="wr-codex-preview-header">
        <div>
          <h2 id="wr-codex-preview-title">Preview Codex changes</h2>
          <p>{currentPage.name}</p>
        </div>
        <button
          type="button"
          className="wr-modal-close"
          aria-label="Close Codex preview"
          onClick={onClose}
          autoFocus
        >
          <Icon name="x" />
        </button>
      </header>
      <div className="wr-codex-preview-controls">
        <div role="group" aria-label="Preview version">
          <button
            type="button"
            aria-pressed={version === 'current'}
            onClick={() => setVersion('current')}
          >
            Current
          </button>
          <button
            type="button"
            aria-pressed={version === 'proposed'}
            onClick={() => setVersion('proposed')}
          >
            Proposed
          </button>
        </div>
        <label>
          Viewport
          <select
            value={viewport}
            onChange={(event) => setViewport(event.target.value as DesignerViewportName)}
          >
            {Object.entries(DESIGNER_VIEWPORTS).map(([value, option]) => (
              <option key={value} value={value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Zoom
          <select value={zoom} onChange={(event) => setZoom(Number(event.target.value))}>
            {[50, 75, 100, 125, 150].map((value) => (
              <option key={value} value={value}>
                {value}%
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="wr-codex-preview-body">
        {result === null ? (
          <p role="status">Preparing visual preview…</p>
        ) : 'error' in result ? (
          <p role="alert">Could not prepare the visual preview. {result.error}</p>
        ) : (
          <ProjectVisualResources
            assets={project.assets ?? []}
            styles={versionStyles}
            themes={project.settings.themes}
            themeMode={theme}
          >
            <ErrorBoundary area="Codex visual preview">
              <DesignerSurface
                page={page}
                reusableElements={reusable}
                settings={project.settings}
                styles={versionStyles}
                compiledStylesCss={result.css}
                previewTheme={theme}
                viewportName={viewport}
                zoom={zoom}
                readOnly
                showToolbar={false}
                selectedIds={noSelection}
                selectedPaletteType={null}
                onSelect={noEdit}
                onAddComponent={noEdit}
                onMoveComponents={noEdit}
                onResizeComponent={noEdit}
                onDeleteSelection={noEdit}
                onCopy={noEdit}
                onPaste={noEdit}
                onUndo={noEdit}
                onRedo={noEdit}
                onBringToFront={noEdit}
                onSendToBack={noEdit}
                onZoomChange={setZoom}
              />
              {version === 'proposed' && (
                <MarkPreviewViewed proposal={proposal} onViewed={onViewed} />
              )}
            </ErrorBoundary>
          </ProjectVisualResources>
        )}
      </div>
    </dialog>
  );
}
