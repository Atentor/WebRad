import type { RestGoClient } from '@webrad/restgo-sdk';
import { isWebMenuLink, type WebMenuUser } from './menu-model.js';
import { getRestGoClient, RestGoNotConfiguredError, subscribeRestGoClient } from './restgo.js';
import { observeSession } from './restgo-page-events.js';

interface WebMenuRestGoBinding {
  readonly privilegeTag: string | undefined;
  refreshPrivileges(): void;
  dispose(): void;
}

function menuIsShown(element: HTMLElement): boolean {
  return (
    element.isConnected &&
    element.getClientRects().length > 0 &&
    element.ownerDocument.defaultView?.getComputedStyle(element).visibility === 'visible'
  );
}

function observeMenuAppearance(element: HTMLElement, onShow: () => void): () => void {
  const document = element.ownerDocument;
  const view = document.defaultView;
  if (!view) return () => undefined;
  let ancestors: readonly HTMLElement[] = [];
  let connected = false;
  let wasShown = false;

  function update(): void {
    const next = [element];
    for (let node = element.parentElement; node; node = node.parentElement) next.push(node);
    const isConnected = element.isConnected;
    if (
      isConnected !== connected ||
      next.length !== ancestors.length ||
      next.some((node, index) => ancestors[index] !== node)
    ) {
      connected = isConnected;
      ancestors = next;
      observer.disconnect();
      // A Menu can be configured before its floating or reusable host is mounted.
      if (!connected) observer.observe(document, { childList: true, subtree: true });
      for (const node of ancestors) {
        observer.observe(node, {
          attributes: true,
          attributeFilter: ['hidden', 'open', 'data-webrad-visible', 'class', 'style'],
          childList: node !== element,
        });
      }
    }
    const shown = menuIsShown(element);
    const justShown = shown && !wasShown;
    wasShown = shown;
    if (justShown) onShow();
  }

  const observer = new view.MutationObserver(update);
  update();
  return () => observer.disconnect();
}

/** Uses the application session, never an IDE development/admin identity. */
export function bindWebMenuRestGoUser(
  element: HTMLElement,
  observePrivileges: boolean,
  update: (user: WebMenuUser | null) => void,
): WebMenuRestGoBinding {
  const document = element.ownerDocument;
  let client: RestGoClient | null = null;
  let revision = 0;
  let unsubscribe: (() => void) | undefined;
  let stopMonitor: (() => void) | undefined;
  const revalidate = (fresh = false): void => {
    if (observePrivileges) void client?.auth.getSession({ fresh });
  };
  const connect = (value: RestGoClient | null): void => {
    unsubscribe?.();
    stopMonitor?.();
    client = value;
    const publish = (avatarUrl: string | null): void => {
      const scheduled = ++revision;
      // Leave the SDK's notification before updating mounted component DOM.
      queueMicrotask(() => {
        if (scheduled !== revision) return;
        const current = client?.CurrentUser;
        const avatar =
          value && avatarUrl && isWebMenuLink(avatarUrl, true)
            ? new URL(avatarUrl, value.baseUrl + '/').href
            : '';
        update(current ? profile(current.nome, current.email, avatar) : null);
      });
    };
    publish(null);
    unsubscribe = value?.onAuthStateChange((_event, session) => {
      publish(session?.user.avatarUrl ?? null);
    }).unsubscribe;
    stopMonitor =
      value && observePrivileges ? observeSession(value, document, revalidate) : undefined;
  };
  try {
    connect(getRestGoClient());
  } catch (error) {
    if (!(error instanceof RestGoNotConfiguredError)) throw error;
    connect(null);
  }
  const unsubscribeClient = subscribeRestGoClient(connect);
  const stopAppearance = observePrivileges
    ? observeMenuAppearance(element, () => revalidate(true))
    : undefined;
  return {
    get privilegeTag() {
      const current = client?.CurrentUser;
      return current?.ativo === true ? current.privilegeTag : undefined;
    },
    refreshPrivileges() {
      if (observePrivileges && menuIsShown(element)) revalidate(true);
    },
    dispose() {
      revision++;
      unsubscribeClient();
      unsubscribe?.();
      stopMonitor?.();
      stopAppearance?.();
      client = null;
    },
  };
}

function profile(name: string, email: string, avatar: string): WebMenuUser {
  return {
    visible: true,
    bindToCurrentUser: true,
    name: name || email,
    description: email,
    avatar: isWebMenuLink(avatar, true) ? avatar : '',
    status: 'online',
  };
}
