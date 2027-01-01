import type { ApiClientOperation, ApiClientResponseSchema } from '@webrad/project-model';
import { apiClientTestTarget } from '@webrad/designer';
import { apiOperationPath } from '@webrad/runtime';
import { isDataGridReadMethod } from '@webrad/runtime/data-grid-request';
import { useState, type ReactElement } from 'react';
import {
  inferApiClientResponseSchema,
  reconcileApiClientResponseSchema,
} from '../api-client-schema';
import { Icon } from './Icon';
import './data-grid-source.css';

interface DataGridApiFieldsProps {
  readonly operation: ApiClientOperation;
  readonly baseUrl: string;
  readonly schema: ApiClientResponseSchema | null | undefined;
  readonly hasLists: boolean;
  readonly sample: string;
  readonly onSampleChange: (sample: string) => void;
  readonly fetching: boolean;
  readonly autoLoad: boolean;
  readonly approved: boolean;
  readonly onApprove: (approved: boolean) => void;
  readonly onFetch: () => void;
  readonly onApply: (schema: ApiClientResponseSchema, saveSchema: boolean) => void;
}

/** Match the tester's URL resolution without putting credentials or query values on screen. */
function requestDestination(baseUrl: string, operation: ApiClientOperation): string | undefined {
  try {
    const url = apiClientTestTarget(
      baseUrl,
      apiOperationPath(operation.path, operation.apiVersion),
    );
    return url.origin + url.pathname;
  } catch {
    return undefined;
  }
}

export function DataGridApiFields({
  operation,
  baseUrl,
  schema,
  hasLists,
  sample,
  onSampleChange,
  fetching,
  autoLoad,
  approved,
  onApprove,
  onFetch,
  onApply,
}: DataGridApiFieldsProps): ReactElement {
  const [panel, setPanel] = useState<'import' | 'confirm' | null>(sample ? 'import' : null);
  const [sampleError, setSampleError] = useState('');
  const method = operation.method.toUpperCase();
  const readOnly = isDataGridReadMethod(method);
  const destination = requestDestination(baseUrl, operation);
  const importSample = (): void => {
    try {
      const inferred = inferApiClientResponseSchema(JSON.parse(sample) as unknown);
      onApply(reconcileApiClientResponseSchema(inferred, schema), true);
      setPanel(null);
      onSampleChange('');
      setSampleError('');
    } catch (error) {
      setSampleError(
        error instanceof SyntaxError
          ? 'Paste valid JSON with an array of records, for example [{"id":1}].'
          : error instanceof Error
            ? error.message
            : String(error),
      );
    }
  };

  return (
    <div
      className="wr-grid-source-tools"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && panel !== null) {
          event.stopPropagation();
          event.preventDefault();
          setPanel(null);
        }
      }}
    >
      <p className="wr-grid-source-target">
        <strong>{method}</strong>
        {destination ? (
          <code>{destination}</code>
        ) : (
          'Set a valid URL in Configure API Client to fetch fields.'
        )}
      </p>
      <p>
        {hasLists
          ? 'Use the saved response to create columns, or choose a list and open Columns → Add all fields.'
          : 'No saved list yet. Import a JSON sample to create columns without sending a request.'}
      </p>
      <div className="wr-grid-source-actions">
        <button
          type="button"
          disabled={!hasLists || fetching}
          onClick={() => {
            setPanel(null);
            if (schema) onApply(schema, false);
          }}
        >
          Use saved fields
        </button>
        <button
          type="button"
          disabled={fetching}
          aria-expanded={panel === 'import'}
          onClick={() => setPanel(panel === 'import' ? null : 'import')}
        >
          Import JSON
        </button>
        <button
          type="button"
          disabled={fetching || panel === 'confirm' || !destination}
          onClick={() => {
            if (!readOnly) setPanel('confirm');
            else {
              setPanel(null);
              onFetch();
            }
          }}
        >
          <Icon name="refresh" />
          {fetching ? 'Fetching…' : 'Fetch fields from endpoint'}
        </button>
      </div>
      {panel === 'import' && (
        <>
          <label>
            Paste a JSON response. Only the field definitions are saved with the grid.
            <textarea
              aria-label="Data Grid JSON sample"
              rows={4}
              placeholder={'{"items":[{"id":1,"name":"Alex"}]}'}
              spellCheck={false}
              value={sample}
              onChange={(event) => {
                onSampleChange(event.currentTarget.value);
                setSampleError('');
              }}
            />
          </label>
          {sampleError && (
            <p className="wr-modal-error" role="alert">
              {sampleError}
            </p>
          )}
          <div className="wr-grid-source-actions">
            <button type="button" disabled={!sample.trim()} onClick={importSample}>
              Use JSON fields
            </button>
            <button
              type="button"
              onClick={() => {
                setPanel(null);
                onSampleChange('');
                setSampleError('');
              }}
            >
              Cancel import
            </button>
          </div>
        </>
      )}
      {panel === 'confirm' && (
        <div className="wr-grid-request-confirmation">
          <p role="alert">
            This {method} request can change server data. Send it once to discover fields?
          </p>
          <div className="wr-grid-source-actions">
            <button type="button" onClick={() => setPanel(null)}>
              Cancel request
            </button>
            <button
              type="button"
              onClick={() => {
                setPanel(null);
                onFetch();
              }}
            >
              Send {method} once
            </button>
          </div>
        </div>
      )}
      {!readOnly && (
        <label className="wr-grid-request-approval">
          <input
            type="checkbox"
            checked={approved}
            onChange={(event) => onApprove(event.currentTarget.checked)}
          />
          Allow Auto load to send this {method} request each time the page opens, including Preview.
          This can change server data.
        </label>
      )}
      <p>
        {!autoLoad
          ? 'Auto load is off in the Inspector. Call Refresh() to load rows manually.'
          : !readOnly && !approved
            ? 'Auto load is blocked for this operation. Use Refresh() to run it manually.'
            : 'Auto load will run this request when the page opens. Turn it off in the Inspector to load rows manually.'}
      </p>
    </div>
  );
}
