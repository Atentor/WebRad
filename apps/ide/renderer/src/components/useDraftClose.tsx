import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './settings-dialog-ux.css';

/** Compare only persistable fields. Moving the selection should never block closing. */
export function useChangedDraft(value: unknown): boolean {
  const [initial] = useState(() => JSON.stringify(value));
  return initial !== JSON.stringify(value);
}

export function useDraftClose(dirty: boolean, onClose: () => void) {
  const [confirming, setConfirming] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    if (!dirty) return;
    const notify = (pending: boolean): void => {
      window.dispatchEvent(
        new CustomEvent('webrad:editor-draft-state', {
          detail: { id: title, pending },
        }),
      );
    };
    notify(true);
    return () => notify(false);
  }, [dirty, title]);
  useLayoutEffect(() => {
    if (!confirming) return;
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.open = true;
    return () => dialog?.close?.();
  }, [confirming]);
  const requestClose = (): void => {
    if (dirty) setConfirming(true);
    else onClose();
  };
  const confirmation =
    confirming &&
    createPortal(
      <dialog
        ref={ref}
        className="wr-modal wr-settings-discard-confirmation wr-draft-confirmation"
        role="alertdialog"
        aria-labelledby={title}
        onCancel={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setConfirming(false);
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') {
            event.preventDefault();
            setConfirming(false);
          }
        }}
      >
        <header className="wr-modal-header">
          <h2 id={title}>Discard changes?</h2>
        </header>
        <p>Changes in this editor have not been applied to the project.</p>
        <footer className="wr-modal-actions">
          <button type="button" className="primary" onClick={() => setConfirming(false)}>
            Keep editing
          </button>
          <button type="button" onClick={onClose}>
            Discard changes
          </button>
        </footer>
      </dialog>,
      document.body,
    );
  return { requestClose, confirmation };
}
