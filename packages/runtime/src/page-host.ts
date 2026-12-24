import type { NavigateOptions } from './globals.js';
import type { PageParameterValues } from './page-parameters.js';
import type { WebPage } from './page.js';

/** One independently mounted page, owned by the control that requested it. */
export interface RuntimePageInstance {
  readonly page: WebPage;
  /** Closes the page and releases its components and generated handlers. */
  dispose(): void;
}

/** Page creation and address-bar access offered by the router to embedding controls. */
export interface RuntimePageProvider {
  /** Stable page ID and name for a page name, ID or path. */
  describe(destination: string): { readonly id: string; readonly name: string } | undefined;
  create(destination: string, host: HTMLElement, params: PageParameterValues): RuntimePageInstance;
  /** Reads a control-owned query parameter of the current address. */
  getParameter(name: string): string | null;
  /** Replaces, without adding a history entry, a control-owned query parameter. */
  setParameter(name: string, value: string | null): void;
}

const providers = new WeakMap<Document, RuntimePageProvider>();

export function setPageProvider(document: Document, provider: RuntimePageProvider | null): void {
  if (provider === null) providers.delete(document);
  else providers.set(document, provider);
}

export function getPageProvider(document: Document): RuntimePageProvider | undefined {
  return providers.get(document);
}

/** Prefix of the query parameters that belong to embedding controls, not to a page. */
export const EMBEDDED_PARAMETER_PREFIX = 'tab_';

/** Handles Navigate() for pages shown by one control; false falls back to the router. */
export type EmbeddedNavigation = (destination: string, options: NavigateOptions) => boolean;

const embeddedNavigation = new WeakMap<Element, EmbeddedNavigation>();
const lastInteraction = new WeakMap<Document, WeakRef<Node>>();
const tracked = new WeakSet<Document>();

export function setEmbeddedNavigation(host: Element, handler: EmbeddedNavigation | null): void {
  if (handler === null) embeddedNavigation.delete(host);
  else embeddedNavigation.set(host, handler);
}

/**
 * Navigate() has no caller, so the page that last received input is the caller.
 * A page started by a timer after the user moved elsewhere can be misattributed.
 */
export function trackPageInteractions(document: Document): void {
  if (tracked.has(document)) return;
  tracked.add(document);
  const remember = (event: Event): void => {
    if (event.target instanceof document.defaultView!.Node)
      lastInteraction.set(document, new WeakRef(event.target));
  };
  for (const type of ['pointerdown', 'keydown', 'focusin', 'change'])
    document.addEventListener(type, remember, true);
}

/** Finds the nearest Page Tabs control that embeds the source page. */
export function getEmbeddingPageHost(target: Node): Element | null {
  const element = target instanceof Element ? target : target.parentElement;
  return element?.closest('[data-webrad-page-scope]')?.closest('[data-webrad-page-tabs]') ?? null;
}

/** Opens the destination in the source page's embedding control. */
export function navigateInEmbeddingPage(
  document: Document,
  destination: string,
  options: NavigateOptions,
  source?: Node,
): boolean {
  const target = source ?? lastInteraction.get(document)?.deref();
  if (target === undefined || !target.isConnected) return false;
  const host = getEmbeddingPageHost(target);
  const handler = host === null ? undefined : embeddedNavigation.get(host);
  return handler?.(destination, options) ?? false;
}
