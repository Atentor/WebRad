import { useId, useLayoutEffect, useRef, type ReactElement } from 'react';

interface DeleteComponentsDialogProps {
  readonly names: readonly string[];
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

export function DeleteComponentsDialog({
  names,
  onCancel,
  onConfirm,
}: DeleteComponentsDialogProps): ReactElement {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    cancelRef.current?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="wr-modal wr-delete-components-dialog"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <header className="wr-modal-header">
        <h2 id={titleId}>{names.length === 1 ? 'Delete component?' : 'Delete components?'}</h2>
      </header>
      <form
        className="wr-delete-components-form"
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm();
        }}
      >
        <p id={descriptionId} className="wr-modal-description">
          {names.length === 1 ? (
            <>
              Delete <strong>{names[0]}</strong> from this document?
            </>
          ) : (
            `Delete these ${names.length} components from this document?`
          )}
        </p>
        {names.length > 1 && (
          <ul className="wr-delete-component-names">
            {names.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        )}
        <footer className="wr-modal-actions">
          <button ref={cancelRef} type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="wr-confirm-component-delete">
            Delete
          </button>
        </footer>
      </form>
    </dialog>
  );
}
