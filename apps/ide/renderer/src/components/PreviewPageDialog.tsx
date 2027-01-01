import type { WebRadProject } from '@webrad/project-model';
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import {
  previewRouteName,
  previewTargetPath,
  type PreviewTarget,
} from '../../../shared/preview-target';
import './preview-page-dialog.css';

interface PreviewPageDialogProps {
  project: WebRadProject;
  initialPage: string;
  onClose: () => void;
  onOpen: (target: PreviewTarget) => Promise<void>;
  onRestart?: () => Promise<void>;
}

export function PreviewPageDialog({
  project,
  initialPage,
  onClose,
  onOpen,
  onRestart,
}: PreviewPageDialogProps): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pageId, setPageId] = useState(initialPage);
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const page = project.pages.find((candidate) => candidate.id === pageId);
  const params = Object.hasOwn(drafts, pageId) ? (drafts[pageId] ?? {}) : {};
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (typeof element.showModal === 'function') element.showModal();
    else element.open = true;
    return () => element?.close?.();
  }, []);
  const open = async (restart: boolean): Promise<void> => {
    if (busy) return;
    const entry = project.pages.find(({ id }) => id === project.entryPage);
    if (
      restart &&
      entry?.parameters?.some((item) => item.required && item.defaultValue === undefined)
    ) {
      setPageId(entry.id);
      setError(
        'The entry page needs parameters. Fill in the required fields and choose Open page.',
      );
      return;
    }
    try {
      setBusy(true);
      if (restart && onRestart) await onRestart();
      else {
        const target = { pageId, params };
        previewTargetPath(
          {
            pages: project.pages,
            entryPage: project.entryPage,
            mode: project.settings.routingMode,
          },
          target,
        );
        await onOpen(target);
      }
      if (dialog.current) onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open this preview page.');
      setBusy(false);
    }
  };
  return (
    <dialog
      className="wr-modal wr-preview-page-dialog"
      aria-label="Preview page"
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void open(false);
        }}
      >
        <h2>Preview page</h2>
        <p>
          Opens a direct link. Sign-in and page initialization still apply. Start at the entry page
          if the page needs earlier steps.
        </p>
        <label>
          Page
          <select
            value={pageId}
            disabled={busy}
            onChange={(event) => {
              setPageId(event.currentTarget.value);
              setError('');
            }}
          >
            {project.pages.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} · {previewRouteName(candidate, project.entryPage)}
              </option>
            ))}
          </select>
        </label>
        {(page?.parameters?.length ?? 0) > 0 && (
          <p>Values appear in the URL. Leave fields blank to use defaults. Do not enter secrets.</p>
        )}
        {page?.parameters?.map(({ name, type, required, defaultValue }) => {
          const change = (value: string): void => {
            setDrafts({ ...drafts, [pageId]: { ...params, [name]: value } });
            setError('');
          };
          const hint = defaultValue === undefined ? type : `Default: ${String(defaultValue)}`;
          const mandatory = required && defaultValue === undefined;
          return (
            <label key={name}>
              {name}
              {mandatory ? ' (required)' : ''}
              {type === 'boolean' ? (
                <select
                  disabled={busy}
                  required={mandatory}
                  value={params[name] ?? ''}
                  onChange={(event) => change(event.currentTarget.value)}
                >
                  <option value="">{hint}</option>
                  <option value="true">true</option>
                  <option value="false">false</option>
                </select>
              ) : (
                <input
                  disabled={busy}
                  required={mandatory}
                  placeholder={hint}
                  maxLength={8192}
                  value={params[name] ?? ''}
                  onChange={(event) => change(event.currentTarget.value)}
                />
              )}
            </label>
          );
        })}
        {error && <p role="alert">{error}</p>}
        <footer className="wr-modal-actions">
          {onRestart && (
            <button type="button" disabled={busy} onClick={() => void open(true)}>
              Restart at entry
            </button>
          )}
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={busy || !page} className="primary">
            Open page
          </button>
        </footer>
      </form>
    </dialog>
  );
}
