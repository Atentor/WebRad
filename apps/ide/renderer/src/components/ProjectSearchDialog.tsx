import type { WebRadProject } from '@webrad/project-model';
import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { searchDocuments } from '../project-documents';
import {
  searchFields,
  type SearchMatch,
  type SearchOptions,
  type SearchRequest,
  type SearchResponse,
} from '../project-search';
import SearchWorker from '../project-search.worker?worker';
import { Icon } from './Icon';
import './project-search.css';

export interface ProjectSearchState {
  readonly options: SearchOptions;
  readonly index: number;
}

interface Props {
  readonly project: WebRadProject;
  readonly sources: Readonly<Record<string, string>>;
  readonly currentId: string | null;
  readonly openIds: readonly string[];
  readonly previous?: ProjectSearchState;
  readonly onClose: (state: ProjectSearchState, match?: SearchMatch) => void;
}

const defaults: SearchOptions = {
  query: '',
  fields: searchFields,
  scope: 'project',
  caseSensitive: false,
  wholeWord: false,
  regex: false,
};

const modifiers = [
  ['caseSensitive', 'Match case', 'Aa'],
  ['wholeWord', 'Match whole word', 'ab'],
  ['regex', 'Use regular expression', '.*'],
] as const;

const fieldIcons = {
  Files: 'file-text',
  Components: 'boxes',
  Text: 'text',
  Events: 'link',
  Code: 'code',
} as const;

function useSearch(request: SearchRequest): SearchResponse | undefined {
  const [result, setResult] = useState<{ request: SearchRequest; response: SearchResponse }>();
  useEffect(() => {
    if (!request.options.query || !request.options.fields.length) return;
    let worker: Worker | undefined;
    let timeout: number | undefined;
    let active = true;
    const finish = (response: SearchResponse): void => {
      if (active) setResult({ request, response });
      active = false;
      worker?.terminate();
      window.clearTimeout(timeout);
    };
    const failed = (): void => finish({ matches: [], error: 'Could not search this project.' });
    // Superseded or pathological expressions must never block the workbench.
    const timer = window.setTimeout(() => {
      try {
        worker = new SearchWorker();
        worker.onmessage = (event: MessageEvent<SearchResponse>) => finish(event.data);
        worker.onerror = failed;
        worker.onmessageerror = failed;
        worker.postMessage(request);
        timeout = window.setTimeout(
          () =>
            finish({
              matches: [],
              error: 'Search took too long. Simplify the pattern or narrow the scope.',
            }),
          4000,
        );
      } catch {
        failed();
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(timeout);
      worker?.terminate();
    };
  }, [request]);
  return result?.request === request ? result.response : undefined;
}

export function ProjectSearchDialog({
  project,
  sources,
  currentId,
  openIds,
  previous,
  onClose,
}: Props): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selected = useRef<HTMLDivElement>(null);
  const id = useId();
  const [options, setOptions] = useState<SearchOptions>(() => {
    const saved = previous?.options ?? defaults;
    return (saved.scope === 'current' && !currentId) || (saved.scope === 'open' && !openIds.length)
      ? { ...saved, scope: 'project' }
      : saved;
  });
  const [index, setIndex] = useState(previous?.index ?? 0);
  const documents = useMemo(() => searchDocuments(project, sources), [project, sources]);
  const request = useMemo<SearchRequest>(
    () => ({
      options,
      documents: documents.filter(
        ({ id }) =>
          options.scope === 'project' ||
          (options.scope === 'current' ? id === currentId : openIds.includes(id)),
      ),
    }),
    [documents, options, currentId, openIds],
  );
  const response = useSearch(request);
  const matches = response?.matches ?? [];
  const active = Math.min(index, Math.max(0, matches.length - 1));
  const counts = new Map<string, number>();
  for (const match of matches)
    counts.set(match.documentId, (counts.get(match.documentId) ?? 0) + 1);
  const count = counts.size;
  const message = !options.query
    ? 'Search component names, scripts, text, handlers and file names.'
    : !options.fields.length
      ? 'Select at least one category.'
      : !response
        ? 'Searching…'
        : (response.error ??
          (!matches.length ? 'No matches. Try another term or broaden the scope.' : ''));
  const change = (patch: Partial<SearchOptions>): void => {
    setOptions({ ...options, ...patch });
    setIndex(0);
  };
  const close = (match?: SearchMatch): void =>
    onClose(
      {
        options,
        index: match ? matches.indexOf(match) : active,
      },
      match,
    );

  useLayoutEffect(() => {
    const element = dialog.current!;
    if (typeof element.showModal === 'function') element.showModal();
    else element.open = true;
    input.current?.focus();
    input.current?.select();
    return () => element.close?.();
  }, []);
  useLayoutEffect(() => {
    selected.current?.scrollIntoView?.({ block: 'nearest' });
  }, [response, active]);

  return (
    <dialog
      className="wr-modal wr-project-search-dialog"
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className="wr-modal-header">
        <h2 id={id}>
          <Icon name="search" />
          Find in Project
        </h2>
        <button className="wr-modal-close" aria-label="Close search" onClick={() => close()}>
          <Icon name="close" />
        </button>
      </header>
      <div className="wr-find-controls">
        <div className="wr-find-query">
          <input
            ref={input}
            role="combobox"
            aria-expanded={matches.length > 0}
            aria-controls={id + '-results'}
            aria-activedescendant={matches.length ? id + '-' + active : undefined}
            aria-label="Search project"
            placeholder={options.regex ? 'Regular expression' : 'Search project'}
            spellCheck={false}
            autoComplete="off"
            value={options.query}
            onChange={(event) => change({ query: event.currentTarget.value })}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || !matches.length) return;
              if (event.key === 'Enter') {
                event.preventDefault();
                if (!event.repeat) close(matches[active]);
              } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setIndex(
                  (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length,
                );
              }
            }}
          />
          {options.query && (
            <button
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                change({ query: '' });
                input.current?.focus();
              }}
            >
              <Icon name="close" />
            </button>
          )}
          {modifiers.map(([key, label, symbol]) => (
            <button
              key={key}
              aria-pressed={options[key]}
              title={label}
              aria-label={label}
              data-option={key}
              onClick={() => {
                change({ [key]: !options[key] });
                input.current?.focus();
              }}
            >
              {symbol}
            </button>
          ))}
        </div>
        <select
          aria-label="Search scope"
          value={options.scope}
          onChange={(event) =>
            change({ scope: event.currentTarget.value as SearchOptions['scope'] })
          }
        >
          <option value="project">Entire project</option>
          <option value="open" disabled={!openIds.length}>
            Open documents
          </option>
          <option value="current" disabled={!currentId}>
            Current document
          </option>
        </select>
        <div className="wr-find-fields" role="group" aria-label="Search in">
          {searchFields.map((field) => {
            const enabled = options.fields.includes(field);
            return (
              <button
                key={field}
                aria-pressed={enabled}
                onClick={() => {
                  change({
                    fields: enabled
                      ? options.fields.filter((item) => item !== field)
                      : [...options.fields, field],
                  });
                  input.current?.focus();
                }}
              >
                <Icon name={fieldIcons[field]} />
                {field === 'Events' ? 'Handlers' : field}
              </button>
            );
          })}
        </div>
      </div>
      <div className="wr-find-status" role="status">
        {message || (
          <>
            {response?.truncated && 'First '}
            {matches.length} {matches.length === 1 ? 'match' : 'matches'}
            {' in '}
            {count} {count === 1 ? 'document' : 'documents'}
            {response?.truncated && ' · Narrow your search for more precise results'}
          </>
        )}
      </div>
      <div
        className="wr-find-results"
        role="listbox"
        aria-label="Search results"
        id={id + '-results'}
        aria-busy={Boolean(options.query && options.fields.length && !response)}
      >
        {matches.map((item, position) => (
          <Fragment key={position}>
            {item.documentId !== matches[position - 1]?.documentId && (
              <div className="wr-find-path" aria-hidden="true" title={item.path}>
                <Icon name="page" />
                <strong>{item.path.slice(item.path.lastIndexOf('/') + 1)}</strong>
                <small>{item.path.slice(0, item.path.lastIndexOf('/'))}</small>
                <b>{counts.get(item.documentId)}</b>
              </div>
            )}
            <div
              role="option"
              aria-selected={active === position}
              data-field={item.field}
              id={id + '-' + position}
              ref={active === position ? selected : null}
              aria-label={`${item.path} ${item.field} ${item.label} ${item.before}${item.match}${item.after}`}
              onClick={() => close(item)}
            >
              <Icon name={fieldIcons[item.field]} />
              <code>
                {item.before}
                <mark>{item.match}</mark>
                {item.after}
              </code>
              <span title={`${item.field} · ${item.label}`}>
                {item.field === 'Code' ? `Ln ${item.line}, Col ${item.column}` : item.label}
              </span>
            </div>
          </Fragment>
        ))}
      </div>
      <footer>
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> Navigate
        </span>
        <span>
          <kbd>Enter</kbd> Open
        </span>
        <span>
          <kbd>Esc</kbd> Close
        </span>
      </footer>
    </dialog>
  );
}
