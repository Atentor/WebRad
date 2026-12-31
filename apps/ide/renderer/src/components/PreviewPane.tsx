import type { ReactElement } from 'react';
import type { BuildDiagnostic } from '../../../shared/contracts';
import { Icon } from './Icon';

interface PreviewPaneProps {
  running: boolean;
  diagnostics: readonly BuildDiagnostic[];
  onReview: (diagnostic: BuildDiagnostic) => void;
}

export function PreviewPane({ running, diagnostics, onReview }: PreviewPaneProps): ReactElement {
  if (running) {
    return (
      <div className="wr-preview-state" role="status">
        <span className="wr-spinner" aria-hidden="true" />
        <strong>Building the browser application…</strong>
        <span>Preview will open automatically when the build finishes.</span>
      </div>
    );
  }

  const errors = diagnostics.filter((item) => item.category === 'error');
  return (
    <div className="wr-preview-state" role={errors.length ? 'alert' : 'status'}>
      <Icon name="alert-circle" />
      <strong>{errors.length ? 'Preview build failed' : 'Preview unavailable'}</strong>
      {errors.length ? (
        <>
          <span>
            {errors.length} {errors.length === 1 ? 'error' : 'errors'} · Select one to return to the
            IDE.
          </span>
          <ul className="wr-preview-diagnostics">
            {errors.map((item, index) => (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => onReview(item)}
                  title="Stop preview and review this error"
                >
                  <code>
                    {item.file ?? item.source ?? 'Build'}
                    {item.line !== undefined && `:${item.line}`}
                    {item.column !== undefined && `:${item.column}`}
                    {item.code !== undefined && ` · ${item.code}`}
                  </code>
                  <span>{item.message}</span>
                  <Icon name="chevron-right" />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <span>Stop preview and select Run to build again.</span>
      )}
    </div>
  );
}
