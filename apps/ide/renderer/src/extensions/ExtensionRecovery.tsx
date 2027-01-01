import { useState, type ReactElement } from 'react';
import { Icon } from '../components/Icon';
import type { ProjectExtension } from './project-extensions';

interface RecoveryProps {
  readonly missing: readonly ProjectExtension[];
  readonly disabled: boolean;
  readonly onReview: () => void;
  readonly onRestore: () => void;
}

export function ExtensionRecovery({
  missing,
  disabled,
  onReview,
  onRestore,
}: RecoveryProps): ReactElement | null {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  const needsReplacement = missing.some((entry) => entry.dependency?.extensionRequiresUpdate);
  return (
    <aside
      className="wr-extension-recovery"
      aria-label="Missing extensions"
      data-extension-recovery
    >
      <div>
        <Icon name="warning" />
        <strong>
          {needsReplacement
            ? 'Extension update required'
            : missing.length === 1
              ? 'Missing extension'
              : `${missing.length} missing extensions`}
        </strong>
        <button
          type="button"
          aria-label="Dismiss missing extensions"
          onClick={() => setDismissed(true)}
        >
          <Icon name="close" />
        </button>
      </div>
      <p role="status">
        {missing
          .slice(0, 2)
          .map((entry) => `${entry.name}@${entry.saved.version}`)
          .join(', ')}
        {missing.length > 2 && ` and ${missing.length - 2} more`}.{' '}
        {needsReplacement
          ? 'Replace extensions that use unsupported text patterns.'
          : 'Restore the saved project dependencies to run the application.'}
      </p>
      <div>
        {!needsReplacement && (
          <button type="button" className="primary" disabled={disabled} onClick={onRestore}>
            Install missing
          </button>
        )}
        <button type="button" onClick={onReview}>
          View extensions
        </button>
      </div>
    </aside>
  );
}
