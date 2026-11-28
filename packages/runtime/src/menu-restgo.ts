import type { RestGoClient } from '@webrad/restgo-sdk';
import { isWebMenuLink, type WebMenuUser } from './menu-model.js';
import { getRestGoClient, RestGoNotConfiguredError, subscribeRestGoClient } from './restgo.js';
import { observeSession } from './restgo-page-events.js';

interface WebMenuRestGoBinding {
  readonly privilegeTag: string | undefined;
  dispose(): void;
}

/** Uses the application session, never an IDE development/admin identity. */
export function bindWebMenuRestGoUser(
  document: Document,
  observePrivileges: boolean,
  update: (user: WebMenuUser | null) => void,
): WebMenuRestGoBinding {
  let client: RestGoClient | null = null;
  let revision = 0;
  let unsubscribe: (() => void) | undefined;
  let stopMonitor: (() => void) | undefined;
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
      value && observePrivileges
        ? observeSession(value, document, () => {
            void value.getSession();
          })
        : undefined;
  };
  try {
    connect(getRestGoClient());
  } catch (error) {
    if (!(error instanceof RestGoNotConfiguredError)) throw error;
    connect(null);
  }
  const unsubscribeClient = subscribeRestGoClient(connect);
  return {
    get privilegeTag() {
      const current = client?.CurrentUser;
      return current?.ativo === true ? current.privilegeTag : undefined;
    },
    dispose() {
      revision++;
      unsubscribeClient();
      unsubscribe?.();
      stopMonitor?.();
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
