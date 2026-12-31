import { useLayoutEffect, useRef, type UIEvent } from 'react';

/** Keep the unfiltered list position while the search results scroll independently. */
export function useSidebarListScroll(query: string, documentId?: string) {
  const ref = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  useLayoutEffect(() => {
    position.current = 0;
  }, [documentId]);
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = query.trim() ? 0 : position.current;
  }, [documentId, query]);
  const onScroll = (event: UIEvent<HTMLDivElement>): void => {
    if (!query.trim()) position.current = event.currentTarget.scrollTop;
  };
  return { ref, onScroll };
}
