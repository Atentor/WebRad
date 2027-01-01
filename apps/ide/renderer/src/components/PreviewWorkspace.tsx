import { DESIGNER_VIEWPORTS, type DesignerViewportName } from '@webrad/designer';
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { usePreviewBounds } from './usePreviewBounds';
import type { BuildDiagnostic } from '../../../shared/contracts';
import { Icon, type IconName } from './Icon';
import { useShortcuts } from '../shortcuts';
import { PreviewPane } from './PreviewPane';
import { PreviewDimension, PreviewResizeHandles } from './PreviewSizing';
import { previewDimensions, type PreviewViewport } from './preview-viewport';
import { ErrorBoundary } from './ErrorBoundary';
import { previewPageAddress } from '../../../shared/preview-route';
import type { WebRadProject } from '@webrad/project-model';
import { previewRouteName } from '../../../shared/preview-target';
import { PreviewPageDialog } from './PreviewPageDialog';

interface PreviewWorkspaceProps {
  project?: WebRadProject | null;
  projectName: string;
  url: string | null;
  building: boolean;
  diagnostics: readonly BuildDiagnostic[];
  visible: boolean;
  debug?: {
    sessionId: string | null;
    path?: string;
    boundsVersion?: 2;
    onAction: (action: 'pause' | 'restart') => void;
  };
  onError: (error: unknown) => void;
  onStop: (diagnostic?: BuildDiagnostic) => void;
}

const PRESETS = ['desktop', 'tablet', 'mobile'] as const;
const VIEWPORT_ICONS: Record<DesignerViewportName, IconName> = {
  desktop: 'monitor',
  tablet: 'tablet',
  mobile: 'smartphone',
};

export function PreviewWorkspace({
  project,
  projectName,
  url,
  building,
  diagnostics,
  visible,
  debug,
  onError,
  onStop,
}: PreviewWorkspaceProps): ReactElement {
  const shortcuts = useShortcuts();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const publicationId = url ? new URL(url).pathname.split('/')[1] : undefined;
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const viewportRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [copyStatus, setCopyStatus] = useState('');
  const [choosing, setChoosing] = useState(false);
  const addressRef = useRef<HTMLInputElement>(null);
  const { width, height } = previewDimensions(viewport);
  useEffect(() => {
    const element = viewportRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!copyStatus) return;
    const timeout = window.setTimeout(() => setCopyStatus(''), 1800);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);
  const [route, setRoute] = useState<{ url: string; path: string } | null>(null);
  const active = Boolean(url || debug?.sessionId);
  const pageAddress = debug?.path ?? (route?.url === url ? route.path : previewPageAddress(url));
  const buildFailed = !building && !active && diagnostics.some((item) => item.category === 'error');
  const copyRoute = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(pageAddress);
      setCopyStatus('Route copied');
    } catch {
      addressRef.current?.focus();
      setCopyStatus('Route selected. Copy it with the keyboard.');
    }
  };
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !visible) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.open = true;
    stopButton.current?.focus();
    return () => {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.open = false;
    };
  }, [visible]);
  useLayoutEffect(() => {
    if (!publicationId || !url) return;
    return window.webrad.debugger.subscribePreview((event) => {
      if (event.sessionId !== publicationId) return;
      if ('error' in event) onError(new Error(event.error));
      else setRoute({ url, path: event.path });
    });
  }, [publicationId, url, onError]);
  usePreviewBounds(
    viewportRef,
    visible && !choosing ? (debug?.sessionId ?? publicationId ?? null) : null,
    debug ? debug.boundsVersion : 2,
    onError,
  );

  return (
    <dialog
      ref={dialogRef}
      className="wr-preview-workspace"
      data-mode={debug ? 'debug' : 'preview'}
      aria-label={debug ? 'Debug preview' : 'Application preview'}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        onStop();
      }}
    >
      {choosing && project && publicationId && !debug && (
        <PreviewPageDialog
          project={project}
          initialPage={
            project.pages.find(
              (page) => previewRouteName(page, project.entryPage) === pageAddress.split('?')[0],
            )?.id ?? project.entryPage
          }
          onClose={() => setChoosing(false)}
          onOpen={(target) => window.webrad.build.navigatePreview(publicationId, target)}
          onRestart={() => window.webrad.build.navigatePreview(publicationId, null)}
        />
      )}
      <header className="wr-preview-toolbar" aria-label="Preview controls">
        <div
          className="wr-preview-brand"
          data-state={building ? 'building' : active ? 'ready' : 'failed'}
        >
          <Icon name={building ? 'clock' : !active ? 'alert-circle' : debug ? 'bug' : 'play'} />
          <strong className="wr-preview-title">{debug ? 'Debug' : 'Preview'}</strong>
          <span className="wr-preview-project" title={projectName}>
            {projectName}
          </span>
        </div>
        {project && publicationId && route?.url === url && !debug && (
          <button
            type="button"
            className="wr-preview-page-picker"
            aria-label="Choose preview page"
            title="Choose a page or restart at entry"
            onClick={() => setChoosing(true)}
          >
            <Icon name="page" />
            <span>Page</span>
          </button>
        )}
        <div className="wr-preview-address">
          <Icon name="globe" />
          <input
            ref={addressRef}
            className="wr-preview-url"
            type="text"
            aria-label="Preview URL"
            value={pageAddress}
            placeholder={building ? 'Building...' : 'Preview unavailable'}
            title={pageAddress || undefined}
            readOnly
            spellCheck={false}
            onFocus={(event) => event.currentTarget.select()}
          />
          {pageAddress && (
            <button
              type="button"
              aria-label="Copy preview route"
              title={copyStatus || 'Copy preview route'}
              onClick={() => void copyRoute()}
            >
              <Icon name={copyStatus === 'Route copied' ? 'check' : 'copy'} />
            </button>
          )}
          {copyStatus && <span role="status">{copyStatus}</span>}
        </div>
        <div className="wr-preview-viewports" role="group" aria-label="Preview viewport">
          {PRESETS.map((name, index) => {
            const preset = DESIGNER_VIEWPORTS[name];
            const label = name === 'desktop' ? 'Desktop' : preset.label;
            return (
              <button
                key={name}
                className="wr-preview-viewport-button"
                type="button"
                aria-label={label}
                aria-pressed={viewport === name}
                title={
                  preset.width === null
                    ? `${label} (available width)`
                    : `${label} (${preset.width} px)`
                }
                onClick={() => setViewport(name)}
                onKeyDown={(event) => {
                  const count = PRESETS.length;
                  const positions: Record<string, number> = {
                    ArrowLeft: (index + count - 1) % count,
                    ArrowRight: (index + 1) % count,
                    Home: 0,
                    End: count - 1,
                  };
                  const next = positions[event.key];
                  if (typeof next !== 'number') return;
                  event.preventDefault();
                  const button =
                    event.currentTarget.parentElement?.querySelectorAll('button')[next];
                  button?.focus();
                  button?.click();
                }}
              >
                <Icon name={VIEWPORT_ICONS[name]} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        <div
          className="wr-preview-size"
          title="Width × height in pixels. Enter applies edits. Esc cancels. Desktop fits the available space."
        >
          <PreviewDimension
            axis="width"
            value={width ?? size.width}
            onChange={(next) => setViewport({ width: next, height })}
          />
          <span aria-hidden="true">×</span>
          <PreviewDimension
            axis="height"
            value={height ?? size.height}
            onChange={(next) => setViewport({ width, height: next })}
          />
          <small>px</small>
          <button
            type="button"
            aria-label="Swap preview width and height"
            title="Swap width and height"
            disabled={!active || !size.width || !size.height}
            onClick={() =>
              setViewport({ width: height ?? size.height, height: width ?? size.width })
            }
          >
            <Icon name="rotate-cw" />
          </button>
        </div>
        {debug?.sessionId && (
          <div className="wr-preview-debug-controls" role="group" aria-label="Debug controls">
            <button
              type="button"
              title={shortcuts.title('Pause and inspect code', 'debug.pause')}
              aria-label="Pause debugging"
              onClick={() => debug.onAction('pause')}
            >
              <Icon name="pause" />
              <span>Pause</span>
            </button>
            <button
              type="button"
              title={shortcuts.title('Restart debugging', 'debug.restart')}
              aria-label="Restart debugging"
              onClick={() => debug.onAction('restart')}
            >
              <Icon name="rotate-ccw" />
            </button>
          </div>
        )}
        <button
          ref={stopButton}
          className="wr-preview-stop"
          type="button"
          aria-label={debug ? 'Stop debugging' : 'Stop preview'}
          title={
            buildFailed
              ? 'Stop and review Problems'
              : debug
                ? shortcuts.title('Stop debugging', 'debug.stop')
                : shortcuts.title('Stop preview and return to the IDE', 'run.stop')
          }
          onClick={() => onStop()}
        >
          <Icon name="stop" />
          <span>{buildFailed ? 'Stop and review errors' : 'Stop'}</span>
        </button>
      </header>
      <main className="wr-preview-content">
        <div
          className="wr-preview-frame"
          data-resizable={active || undefined}
          style={active ? { width: width ?? undefined, height: height ?? undefined } : undefined}
        >
          <div
            ref={viewportRef}
            className="wr-preview-viewport"
            title={url ? 'WebRAD application preview' : undefined}
            data-preview-url={route?.url === url ? route.url : undefined}
            data-viewport={typeof viewport === 'string' ? viewport : 'custom'}
          >
            <ErrorBoundary area="Preview">
              {!active && (
                <PreviewPane running={building} diagnostics={diagnostics} onReview={onStop} />
              )}
            </ErrorBoundary>
          </div>
          {active && visible && <PreviewResizeHandles viewport={viewport} onChange={setViewport} />}
        </div>
      </main>
    </dialog>
  );
}
