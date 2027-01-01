import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExtensionSearchResult } from '../../../shared/package-contracts';

const empty: ExtensionSearchResult = { extensions: [], nextOffset: null, failed: 0 };

export function useExtensionCatalog(query: string, enabled: boolean) {
  const active = useRef<string | null>(null);
  const [revision, setRevision] = useState(0);
  const term = query.trim();
  const key = JSON.stringify([term, revision]);
  const [result, setResult] = useState({ ...empty, key: '', loading: false, error: '' });
  const cancel = useCallback(() => {
    const id = active.current;
    active.current = null;
    if (id) void window.webrad.packages.cancel(id).catch(() => undefined);
  }, []);
  const search = useCallback(
    async (offset: number) => {
      cancel();
      const requestId = crypto.randomUUID();
      active.current = requestId;
      setResult((previous) => ({
        ...(offset === 0 ? empty : previous),
        key,
        loading: true,
        error: '',
      }));
      try {
        const page = await window.webrad.packages.extensions({ requestId, query: term, offset });
        if (active.current !== requestId) return;
        setResult((previous) => {
          const packages = new Map(previous.extensions.map((item) => [item.name, item]));
          for (const item of page.extensions) packages.set(item.name, item);
          return {
            ...previous,
            loading: false,
            extensions: [...packages.values()],
            nextOffset: page.nextOffset,
            failed: previous.failed + page.failed,
          };
        });
      } catch (failure) {
        if (active.current !== requestId) return;
        setResult((previous) => ({
          ...previous,
          loading: false,
          error: failure instanceof Error ? failure.message : String(failure),
        }));
      } finally {
        if (active.current === requestId) active.current = null;
      }
    },
    [cancel, key, term],
  );

  useEffect(() => {
    if (!enabled) {
      setResult({ ...empty, key: '', loading: false, error: '' });
      return;
    }
    const timer = window.setTimeout(() => void search(0), term ? 300 : 0);
    return () => {
      window.clearTimeout(timer);
      cancel();
    };
  }, [cancel, enabled, term, search]);

  const current = key === result.key ? result : { ...empty, error: '', loading: enabled };
  return {
    ...current,
    refresh: () => setRevision((value) => value + 1),
    loadMore: () => {
      if (!current.loading && current.nextOffset !== null) void search(current.nextOffset);
    },
  };
}
