import { useRef, useState } from 'react';

function emptyFilter(selection: string) {
  return { selection, query: '', boundOnly: false, collapsed: new Set<string>() };
}

/** Filtering temporarily reveals matches without changing the user's section choices. */
export function useInspectorView(selection: string) {
  const scroll = useRef({ selection, top: 0 });
  const [filter, setFilter] = useState(() => emptyFilter(selection));
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const [showDescriptions, setShowDescriptions] = useState(false);
  const [groups, setGroups] = useState<{ selection: string; bySection: Map<string, string> }>(
    () => ({ selection, bySection: new Map() }),
  );
  if (filter.selection !== selection) setFilter(emptyFilter(selection));
  const filtering = filter.query.trim().length > 0 || filter.boundOnly;
  return {
    selection,
    scroll,
    query: filter.query,
    boundOnly: filter.boundOnly,
    setQuery: (query: string) => setFilter({ ...filter, query, collapsed: new Set() }),
    reveal: (query: string) => setFilter({ ...emptyFilter(selection), query }),
    groupFor: (section: string) =>
      groups.selection === selection ? groups.bySection.get(section) : undefined,
    chooseGroup: (section: string, group: string) =>
      setGroups((previous) => ({
        selection,
        bySection: new Map<string, string>(
          previous.selection === selection ? previous.bySection : [],
        ).set(section, group),
      })),
    toggleBound: () => setFilter({ ...filter, boundOnly: !filter.boundOnly, collapsed: new Set() }),
    collapsed: filtering ? filter.collapsed : collapsed,
    setCollapsed: (next: Set<string>) => {
      if (filtering) setFilter({ ...filter, collapsed: next });
      else setCollapsed(next);
    },
    reset: () => {
      setFilter(emptyFilter(selection));
      setCollapsed(new Set());
      scroll.current = { selection, top: 0 };
    },
    showDescriptions,
    setShowDescriptions,
  };
}
