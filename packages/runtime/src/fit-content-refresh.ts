const refreshers = new WeakMap<HTMLElement, Set<() => void>>();

export function registerFitContentRefresh(target: HTMLElement, refresh: () => void): () => void {
  let callbacks = refreshers.get(target);
  if (callbacks === undefined) {
    callbacks = new Set();
    refreshers.set(target, callbacks);
    target.dataset.webradFitContent = '';
  }
  callbacks.add(refresh);
  return () => {
    callbacks.delete(refresh);
    if (callbacks.size === 0) {
      refreshers.delete(target);
      delete target.dataset.webradFitContent;
    }
  };
}

/** Measure the visible descendants first so each parent reads their updated sizes. */
export function refreshTabFitContent(panel: HTMLElement): void {
  const targets = panel.querySelectorAll<HTMLElement>('[data-webrad-fit-content]');
  for (const target of Array.from(targets).reverse()) {
    if (target.closest('[hidden]') !== null) continue;
    refreshers.get(target)?.forEach((refresh) => refresh());
  }
}
