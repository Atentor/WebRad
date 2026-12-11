import { importRestGoPublishedApis } from '@webrad/designer';
import { ApiClientConfigurationSchema } from '@webrad/project-model';
import { useState, type ReactElement } from 'react';
import { useRestGoApiCatalog } from './useRestGoApiCatalog';

interface RestGoOperationPropertyProps {
  readonly id: string;
  readonly value: unknown;
  readonly baseUrl: string;
  readonly disabled: boolean;
  readonly onChange: (value: unknown) => void;
}

export function RestGoOperationProperty({
  id,
  value,
  baseUrl,
  disabled,
  onChange,
}: RestGoOperationPropertyProps): ReactElement {
  const [opened, setOpened] = useState(false);
  const [filter, setFilter] = useState('');
  const [importError, setImportError] = useState('');
  const catalog = useRestGoApiCatalog(opened && !disabled && baseUrl !== '', baseUrl);
  const current = ApiClientConfigurationSchema.safeParse(value).data?.operations[0];
  const query = filter.trim().toLowerCase();
  const choices = catalog.apis
    .map((api) => ({
      api,
      label: `${api.method} ${api.database}/${api.endpoint} · v${api.apiVersion} · ${api.name}`,
    }))
    .filter(({ label }) => label.toLowerCase().includes(query));

  const select = (apiId: string): void => {
    const api = catalog.apis.find(({ id: candidate }) => candidate === apiId);
    if (!api) return;
    try {
      const configuration = importRestGoPublishedApis([api]);
      if (configuration.operations.length !== 1)
        throw new Error('This endpoint cannot be imported.');
      const operations = configuration.operations.map((operation) => {
        const browserOperation = { ...operation };
        delete browserOperation.restGoSource;
        return browserOperation;
      });
      onChange({ ...configuration, operations });
      setOpened(false);
      setImportError('');
    } catch (error) {
      setImportError(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div>
      <button
        id={id}
        type="button"
        className="wr-inspector-action"
        disabled={disabled || baseUrl === ''}
        aria-expanded={opened}
        onClick={() => setOpened(!opened)}
      >
        {current ? `${current.method} ${current.path}` : 'Browse RestGo endpoints'}
      </button>
      {opened && (
        <>
          <input
            type="search"
            className="wr-inspector-input"
            aria-label="Filter RestGo endpoints"
            value={filter}
            onChange={(event) => setFilter(event.currentTarget.value)}
          />
          <select
            className="wr-inspector-select"
            aria-label="Published RestGo operation"
            value=""
            disabled={catalog.loading || choices.length === 0}
            onChange={(event) => select(event.currentTarget.value)}
          >
            <option value="" disabled>
              {catalog.loading
                ? 'Loading…'
                : choices.length === 0
                  ? 'No matching endpoints'
                  : 'Choose a published operation'}
            </option>
            {choices.map(({ api, label }) => (
              <option key={api.id} value={api.id}>
                {label}
              </option>
            ))}
          </select>
          {(catalog.error || importError) && (
            <span role="status">{importError || catalog.error}</span>
          )}
        </>
      )}
      {current && (
        <button
          type="button"
          className="wr-inspector-action"
          disabled={disabled}
          onClick={() => onChange(null)}
        >
          Clear RestGo endpoint
        </button>
      )}
    </div>
  );
}
