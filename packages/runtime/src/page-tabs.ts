import { WebComponent, type WebComponentEventHandler } from './component.js';
import type { NavigateOptions } from './globals.js';
import {
  EMBEDDED_PARAMETER_PREFIX,
  getEmbeddingPageHost,
  getPageProvider,
  setEmbeddedNavigation,
  type RuntimePageInstance,
} from './page-host.js';
import type { PageParameterValue, PageParameterValues } from './page-parameters.js';
import type { WebPage } from './page.js';

export interface WebPageTabsOpenOptions {
  /** Identifies the tab. Defaults to the page name, so a page opens only once. */
  readonly key?: string;
  readonly caption?: string;
  readonly params?: PageParameterValues;
  readonly closable?: boolean;
  /** A hidden tab keeps its page mounted but has no header until it is shown. */
  readonly visible?: boolean;
}

export interface WebPageTabsEventDetail {
  readonly key: string;
  readonly pageName: string;
}

/** Structural copy of the Project Model's tab configuration. */
export interface WebPageTabsConfiguration {
  readonly tabs: readonly {
    readonly key: string;
    readonly pageId: string;
    readonly caption: string;
    readonly closable: boolean;
    readonly visible?: boolean;
  }[];
  readonly activeKey: string | null;
  readonly layout?: {
    readonly position: 'top' | 'bottom' | 'left' | 'right';
    readonly alignment: 'start' | 'center' | 'end' | 'stretch';
    readonly density: 'comfortable' | 'compact';
  };
}

interface Tab {
  readonly key: string;
  readonly pageId: string;
  readonly pageName: string;
  readonly params: PageParameterValues;
  closable: boolean;
  visible: boolean;
  caption: string;
  readonly header: HTMLElement;
  readonly label: HTMLButtonElement;
  readonly close: HTMLButtonElement;
  readonly panel: HTMLElement;
  readonly instance: RuntimePageInstance;
}

interface TabsState {
  readonly strip: HTMLElement;
  readonly body: HTMLElement;
  readonly tabs: Map<string, Tab>;
  activeKey: string;
  closable: boolean;
  openMenuInTabs: boolean;
  openHostMenuInTabs: boolean;
  navigateInTabs: boolean;
  persistTabs: boolean;
  syncUrl: boolean;
  signature: string;
  configured: boolean;
  /** Suppresses events, storage and URL writes while a saved layout is rebuilt. */
  restoring: boolean;
  disposed: boolean;
  stopMenu: (() => void) | undefined;
}

interface SavedTabs {
  readonly signature: string;
  readonly active: string;
  readonly tabs: readonly {
    readonly key: string;
    readonly pageId: string;
    readonly caption: string;
    readonly closable: boolean;
    readonly visible?: boolean;
    readonly params: PageParameterValues;
  }[];
}

// Shared by the mounted component and every authored wrapper of one element.
const states = new WeakMap<HTMLElement, TabsState>();

function createState(element: HTMLElement): TabsState {
  const document = element.ownerDocument;
  const strip = document.createElement('div');
  strip.className = 'wr-page-tabs-strip';
  strip.setAttribute('role', 'tablist');
  const body = document.createElement('div');
  body.className = 'wr-page-tabs-body';
  element.dataset.webradPageTabs = '';
  element.replaceChildren(strip, body);
  return {
    strip,
    body,
    tabs: new Map(),
    activeKey: '',
    closable: true,
    openMenuInTabs: false,
    openHostMenuInTabs: true,
    navigateInTabs: false,
    persistTabs: false,
    syncUrl: false,
    signature: '',
    configured: false,
    restoring: false,
    disposed: false,
    stopMenu: undefined,
  };
}

function isParameterValue(value: unknown): value is PageParameterValue {
  return (
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function parseSaved(text: string | null, signature: string): SavedTabs | null {
  if (text === null) return null;
  try {
    const value = JSON.parse(text) as Partial<SavedTabs> | null;
    if (value === null || value.signature !== signature || !Array.isArray(value.tabs)) return null;
    const tabs = value.tabs.flatMap((tab) =>
      typeof tab?.key === 'string' &&
      typeof tab.pageId === 'string' &&
      typeof tab.caption === 'string' &&
      typeof tab.closable === 'boolean' &&
      (tab.visible === undefined || typeof tab.visible === 'boolean') &&
      typeof tab.params === 'object' &&
      tab.params !== null &&
      Object.values(tab.params).every(isParameterValue)
        ? [tab]
        : [],
    );
    return { signature, active: typeof value.active === 'string' ? value.active : '', tabs };
  } catch {
    return null;
  }
}

/** Keeps several project pages mounted at once and shows one of them. */
export class WebPageTabs extends WebComponent<HTMLElement> {
  readonly #state: TabsState;

  public constructor(element: HTMLElement) {
    super(element);
    let state = states.get(element);
    if (state === undefined) {
      state = createState(element);
      states.set(element, state);
      setEmbeddedNavigation(element, (destination, options) =>
        this.#navigateEmbedded(destination, options),
      );
    }
    this.#state = state;
  }

  /** Key of the visible tab, or an empty string when no tab is open. */
  public get activeKey(): string {
    return this.#state.activeKey;
  }

  public set activeKey(key: string) {
    this.activate(key);
  }

  public get keys(): readonly string[] {
    return [...this.#state.tabs.keys()];
  }

  /** Keys of the tabs that have a header, in display order. */
  public get visibleKeys(): readonly string[] {
    return [...this.#state.tabs.values()].filter((tab) => tab.visible).map((tab) => tab.key);
  }

  public get activePage(): WebPage | null {
    return this.#state.tabs.get(this.#state.activeKey)?.instance.page ?? null;
  }

  /** Default for tabs opened afterwards. */
  public get closable(): boolean {
    return this.#state.closable;
  }

  public set closable(value: boolean) {
    this.#state.closable = value;
  }

  /** Opens page menu items of the owning page, and of its tabs, as tabs. */
  public get openMenuInTabs(): boolean {
    return this.#state.openMenuInTabs;
  }

  public set openMenuInTabs(value: boolean) {
    this.#state.openMenuInTabs = value;
    this.#state.stopMenu?.();
    this.#state.stopMenu = value ? this.#listenToMenu() : undefined;
  }

  /** Includes menus on the page containing this control when openMenuInTabs is enabled. */
  public get openHostMenuInTabs(): boolean {
    return this.#state.openHostMenuInTabs;
  }

  public set openHostMenuInTabs(value: boolean) {
    this.#state.openHostMenuInTabs = value;
  }

  /** Navigate() from a page shown in these tabs opens a tab instead of replacing the page. */
  public get navigateInTabs(): boolean {
    return this.#state.navigateInTabs;
  }

  public set navigateInTabs(value: boolean) {
    this.#state.navigateInTabs = value;
  }

  /** Restores the open tabs after a reload, for the current browser tab. */
  public get persistTabs(): boolean {
    return this.#state.persistTabs;
  }

  public set persistTabs(value: boolean) {
    this.#state.persistTabs = value;
  }

  /** Mirrors the active tab in a `tab_<name>` query parameter. */
  public get syncUrl(): boolean {
    return this.#state.syncUrl;
  }

  public set syncUrl(value: boolean) {
    this.#state.syncUrl = value;
  }

  /**
   * Opens the configured tabs, or the saved layout when it belongs to the same
   * configuration, then follows the address bar. Runs once per mounted control.
   */
  public applyConfiguration(configuration: WebPageTabsConfiguration): void {
    const state = this.#state;
    if (state.configured || state.disposed) return;
    const { layout, ...staticTabs } = configuration;
    const position = layout?.position ?? 'top';
    this.element.dataset.tabPosition = position;
    this.element.dataset.tabAlignment = layout?.alignment ?? 'start';
    this.element.dataset.tabDensity = layout?.density ?? 'comfortable';
    state.strip.setAttribute(
      'aria-orientation',
      position === 'left' || position === 'right' ? 'vertical' : 'horizontal',
    );
    const provider = getPageProvider(this.element.ownerDocument);
    if (provider === undefined) return;
    state.configured = true;
    state.signature = JSON.stringify(staticTabs);
    state.restoring = true;
    let requested: string;
    try {
      const saved = state.persistTabs
        ? parseSaved(this.#storage()?.getItem(this.#storageKey()) ?? null, state.signature)
        : null;
      const wanted = saved ?? {
        active: configuration.activeKey ?? configuration.tabs[0]?.key ?? '',
        tabs: configuration.tabs.map((tab) => ({ ...tab, params: {} })),
      };
      for (const tab of wanted.tabs) {
        try {
          this.#create(tab.pageId, {
            key: tab.key,
            caption: tab.caption,
            closable: tab.closable,
            visible: tab.visible !== false,
            params: tab.params,
          });
        } catch {
          // A tab whose page disappeared is dropped; the compiler reports static ones.
        }
      }
      requested = wanted.active;
      const fromUrl = state.syncUrl ? provider.getParameter(this.#parameterName()) : null;
      if (fromUrl !== null && fromUrl !== '') {
        let key = state.tabs.has(fromUrl) ? fromUrl : undefined;
        if (key === undefined && provider.describe(fromUrl) !== undefined) {
          try {
            key = this.#create(fromUrl, {}).key;
          } catch {
            // Ignore an address that points to a page that cannot be shown.
          }
        }
        if (key !== undefined) requested = key;
      }
    } finally {
      state.restoring = false;
    }
    const first =
      state.tabs.get(requested)?.visible === true ? requested : (this.visibleKeys[0] ?? '');
    if (first !== '') this.activate(first);
    else this.#sync();
  }

  /** Opens a page in a tab, or activates the tab that already has the same key. */
  public open(destination: string, options: WebPageTabsOpenOptions = {}): WebPage {
    const tab = this.#create(destination, options);
    // Opening a page is a request to see it, so it also shows a hidden tab.
    if (!tab.visible) this.setTabVisible(tab.key, true);
    this.activate(tab.key);
    return tab.instance.page;
  }

  public activate(key: string): void {
    const next = this.#state.tabs.get(key);
    if (next === undefined) throw new Error(`PageTabs has no tab "${key}".`);
    if (!next.visible) throw new Error(`PageTabs tab "${key}" is hidden. Show it first.`);
    if (this.#state.activeKey === key) return;
    const previous = this.#state.tabs.get(this.#state.activeKey);
    if (previous !== undefined) {
      previous.instance.page.hide();
      this.#setSelected(previous, false);
    }
    this.#state.activeKey = key;
    this.#setSelected(next, true);
    next.instance.page.show();
    this.#sync();
    this.emit('OnTabChange', { key, pageName: next.pageName } satisfies WebPageTabsEventDetail);
  }

  public isTabVisible(key: string): boolean {
    const tab = this.#state.tabs.get(key);
    if (tab === undefined) throw new Error(`PageTabs has no tab "${key}".`);
    return tab.visible;
  }

  /** Hides or shows a tab header. Hiding the active tab selects its nearest visible neighbor. */
  public setTabVisible(key: string, visible: boolean): void {
    const tab = this.#state.tabs.get(key);
    if (tab === undefined) throw new Error(`PageTabs has no tab "${key}".`);
    if (tab.visible === visible) return;
    if (!visible && this.#state.activeKey === key) {
      const keys = this.visibleKeys;
      const index = keys.indexOf(key);
      const neighbor = keys[index + 1] ?? keys[index - 1];
      if (neighbor !== undefined) this.activate(neighbor);
      else {
        tab.instance.page.hide();
        this.#setSelected(tab, false);
        this.#state.activeKey = '';
        this.emit('OnTabChange', { key: '', pageName: '' } satisfies WebPageTabsEventDetail);
      }
    }
    tab.visible = visible;
    tab.header.hidden = !visible;
    this.#sync();
  }

  public setCaption(key: string, caption: string): void {
    const tab = this.#state.tabs.get(key);
    if (tab === undefined) throw new Error(`PageTabs has no tab "${key}".`);
    tab.caption = caption;
    tab.label.textContent = caption;
    tab.close.setAttribute('aria-label', `Close ${caption}`);
    this.#sync();
  }

  /** Returns false when the tab does not exist or OnBeforeTabClose cancels. */
  public close(key: string): boolean {
    const tab = this.#state.tabs.get(key);
    if (tab === undefined) return false;
    const detail: WebPageTabsEventDetail = { key, pageName: tab.pageName };
    if (!this.emit('OnBeforeTabClose', detail)) return false;
    if (this.#state.tabs.get(key) !== tab) return false;
    const keys = this.visibleKeys;
    const index = keys.indexOf(key);
    const neighbor = keys[index + 1] ?? keys[index - 1];
    const wasActive = this.#state.activeKey === key;
    this.#remove(tab);
    this.#sync();
    this.emit('OnTabClose', detail);
    if (wasActive && this.#state.activeKey === '') {
      if (neighbor !== undefined && this.#state.tabs.get(neighbor)?.visible === true)
        this.activate(neighbor);
      else this.emit('OnTabChange', { key: '', pageName: '' } satisfies WebPageTabsEventDetail);
    }
    return true;
  }

  public set onTabChange(handler: WebComponentEventHandler<this> | null) {
    this.bindEvent('OnTabChange', handler);
  }

  public set onBeforeTabClose(handler: WebComponentEventHandler<this> | null) {
    this.bindEvent('OnBeforeTabClose', handler);
  }

  public set onTabClose(handler: WebComponentEventHandler<this> | null) {
    this.bindEvent('OnTabClose', handler);
  }

  /** Releases every tab when the owning page is removed; saved state is kept. */
  public override dispose(): void {
    // Authored wrappers and the mounted component share this idempotent cleanup.
    this.#state.disposed = true;
    this.#state.stopMenu?.();
    this.#state.stopMenu = undefined;
    setEmbeddedNavigation(this.element, null);
    for (const tab of [...this.#state.tabs.values()]) this.#remove(tab);
    super.dispose();
  }

  #create(destination: string, options: WebPageTabsOpenOptions): Tab {
    const provider = getPageProvider(this.element.ownerDocument);
    const route = provider?.describe(destination);
    if (provider === undefined) throw new Error('PageTabs requires a running WebPageRouter.');
    if (route === undefined) throw new Error(`No WebRAD page route matches "${destination}".`);
    const key = options.key ?? route.name;
    const existing = this.#state.tabs.get(key);
    if (existing !== undefined) return existing;
    if (this.#isAncestorPage(route.id))
      throw new Error(`PageTabs cannot open "${route.name}" inside itself.`);

    const document = this.element.ownerDocument;
    const params = options.params ?? {};
    const panel = document.createElement('div');
    panel.className = 'wr-page-tabs-panel';
    panel.dataset.webradPageScope = '';
    panel.setAttribute('role', 'tabpanel');
    // A page is shown only when its tab becomes active.
    panel.hidden = true;
    this.#state.body.append(panel);

    let instance: RuntimePageInstance;
    try {
      instance = provider.create(route.id, panel, params);
    } catch (error) {
      panel.remove();
      throw error;
    }

    const caption = options.caption ?? (instance.page.caption || route.name);
    const closable = options.closable ?? this.closable;
    const visible = options.visible ?? true;
    const header = document.createElement('div');
    header.className = 'wr-page-tabs-tab';
    header.hidden = !visible;
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'wr-page-tabs-label';
    label.setAttribute('role', 'tab');
    label.setAttribute('aria-selected', 'false');
    label.textContent = caption;
    label.addEventListener('click', () => this.activate(key));
    label.addEventListener('auxclick', (event) => {
      if (event.button === 1 && closable) void this.close(key);
    });
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'wr-page-tabs-close';
    close.setAttribute('aria-label', `Close ${caption}`);
    close.textContent = '×';
    close.hidden = !closable;
    close.addEventListener('click', () => void this.close(key));
    header.append(label, close);
    this.#state.strip.append(header);

    const tab: Tab = {
      key,
      pageId: route.id,
      pageName: route.name,
      params,
      closable,
      visible,
      caption,
      header,
      label,
      close,
      panel,
      instance,
    };
    this.#state.tabs.set(key, tab);
    return tab;
  }

  #remove(tab: Tab): void {
    this.#state.tabs.delete(tab.key);
    if (this.#state.activeKey === tab.key) this.#state.activeKey = '';
    try {
      tab.instance.dispose();
    } finally {
      tab.header.remove();
      tab.panel.remove();
    }
  }

  #setSelected(tab: Tab, selected: boolean): void {
    tab.panel.hidden = !selected;
    tab.header.dataset.webradActive = String(selected);
    tab.label.setAttribute('aria-selected', String(selected));
  }

  #parameterName(): string {
    return EMBEDDED_PARAMETER_PREFIX + (this.name || this.id);
  }

  #storage(): Storage | null {
    try {
      return this.element.ownerDocument.defaultView?.sessionStorage ?? null;
    } catch {
      return null;
    }
  }

  #storageKey(): string {
    const location = this.element.ownerDocument.defaultView?.location;
    const page = this.element.closest<HTMLElement>('[data-webrad-page-id]')?.dataset.webradPageId;
    return `webrad:page-tabs:${location?.pathname ?? ''}:${page ?? ''}:${this.id}`;
  }

  /** Mirrors the layout into session storage and the address bar. */
  #sync(): void {
    const state = this.#state;
    if (state.restoring || state.disposed || !state.configured) return;
    if (state.persistTabs) {
      const saved: SavedTabs = {
        signature: state.signature,
        active: state.activeKey,
        tabs: [...state.tabs.values()].map(
          ({ key, pageId, caption, closable, visible, params }) => ({
            key,
            pageId,
            caption,
            closable,
            visible,
            params,
          }),
        ),
      };
      try {
        this.#storage()?.setItem(this.#storageKey(), JSON.stringify(saved));
      } catch {
        // Storage can be full or blocked; tabs still work for this page load.
      }
    }
    if (state.syncUrl)
      getPageProvider(this.element.ownerDocument)?.setParameter(
        this.#parameterName(),
        state.activeKey === '' ? null : state.activeKey,
      );
  }

  #isAncestorPage(pageId: string): boolean {
    let current = this.element.closest<HTMLElement>('[data-webrad-page-id]');
    while (current !== null) {
      if (current.dataset.webradPageId === pageId) return true;
      current = current.parentElement?.closest<HTMLElement>('[data-webrad-page-id]') ?? null;
    }
    return false;
  }

  /** Turns a page Navigate() call into a tab; false keeps the normal navigation. */
  #navigateEmbedded(destination: string, options: NavigateOptions): boolean {
    if (!this.#state.navigateInTabs || options.paramsHandling === 'preserve') return false;
    const provider = getPageProvider(this.element.ownerDocument);
    const [name = '', query = ''] = destination.split('?');
    const route = provider?.describe(name);
    if (route === undefined || this.#isAncestorPage(route.id)) return false;
    const params: Record<string, PageParameterValue> = {};
    new URLSearchParams(query).forEach((value, key) => {
      params[key] = value;
    });
    for (const [key, value] of Object.entries(options.params ?? {}))
      if (value !== undefined) params[key] = value;
    const key =
      query === '' && options.params === undefined
        ? route.name
        : this.#parametersKey(route.name, params);
    try {
      this.open(route.id, { key, params });
    } catch {
      return false;
    }
    return true;
  }

  #parametersKey(pageName: string, params: Readonly<Record<string, PageParameterValue>>): string {
    const entries = Object.entries(params).sort(([left], [right]) => left.localeCompare(right));
    return entries.length === 0
      ? pageName
      : `${pageName}?${entries.map(([name, value]) => `${name}=${String(value)}`).join('&')}`;
  }

  #listenToMenu(): () => void {
    const document = this.element.ownerDocument;
    // Capture runs before the router, which would otherwise replace the whole page.
    const listener = (event: Event): void => {
      if (event.defaultPrevented || !(event instanceof CustomEvent)) return;
      const detail = event.detail as { destination?: unknown; target?: unknown; page?: unknown };
      if (detail?.page !== true || detail.target === '_blank') return;
      if (typeof detail.destination !== 'string') return;
      const source = event.target;
      if (!(source instanceof document.defaultView!.Element)) return;
      if (getEmbeddingPageHost(source) !== this.element) {
        if (!this.openHostMenuInTabs) return;
        const owner = this.element.closest<HTMLElement>('[data-webrad-page-id]');
        const sourcePage = source.closest('[data-webrad-page-id]');
        const floating = source.closest<HTMLElement>('[data-webrad-floating-owner]');
        if (
          owner === null ||
          (sourcePage !== owner &&
            (floating?.dataset.webradFloatingOwner !== owner.dataset.webradPageId ||
              floating?.parentElement !== owner.parentElement))
        )
          return;
      }
      const [name = '', query = ''] = detail.destination.split('?');
      const route = getPageProvider(document)?.describe(name);
      if (route === undefined || this.#isAncestorPage(route.id)) return;
      const params: Record<string, PageParameterValue> = {};
      new URLSearchParams(query).forEach((value, key) => {
        params[key] = value;
      });
      event.preventDefault();
      this.open(route.id, { key: this.#parametersKey(route.name, params), params });
    };
    document.addEventListener('webrad:menu-navigate', listener, true);
    return () => document.removeEventListener('webrad:menu-navigate', listener, true);
  }
}
