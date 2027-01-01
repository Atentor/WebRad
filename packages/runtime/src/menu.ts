import { bindWebMenuPopovers } from './menu-popovers.js';
import { webMenuEventHost } from './menu-events.js';
import { setRuntimeLayoutProjection } from './layout.js';
import { projectWebMenuLayout, readWebMenuMargins } from './menu-layout.js';
import { runtimeEventName, WebComponent } from './component.js';
import { createLucideIconElement } from './icon.js';
import { Theme } from './theme.js';
import { bindWebMenuRestGoUser } from './menu-restgo.js';
import { openWebMenuUserSettings } from './menu-user-settings.js';
import { applyWebMenuAppearance, createWebMenuPanel, menuButton, menuElement } from './menu-dom.js';
import {
  createDefaultWebMenuConfiguration,
  parseWebMenuConfiguration,
  webMenuItemPath,
  type WebMenuConfiguration,
  type WebMenuItem,
  type WebMenuItemReference,
  type WebMenuItemEvent,
  type WebMenuStateEvent,
  type WebMenuSearchEvent,
} from './menu-model.js';

export interface WebMenuOptions {
  /** Keep the panel inline while its outer Floating Menu owns the overlay. */
  readonly anchored?: boolean;
  /** Static projections still use the identical DOM and appearance. */
  readonly interactive?: boolean;
  /** Show authored items while demonstrating Menu behavior in the IDE. */
  readonly designTime?: boolean;
  readonly viewportWidth?: number;
  /** Allows embedded previews to change their local theme without changing the application. */
  readonly onThemeToggle?: () => void;
  /** Supply additional event data when this Menu renders an anchored overlay. */
  readonly eventDetail?: (eventName: string, detail: unknown) => unknown;
  /** Confirm that an anchored Menu can still act on its original target. */
  readonly canActivateItem?: () => boolean;
  readonly onCloseOnSelect?: (detail: WebMenuItemEvent) => void;
}

/** A live view of a Menu settings group. Each assignment updates the mounted Menu. */
export type WebMenuSettingsReference<T> = { -readonly [K in keyof T]: T[K] };

function settingsReference<T extends object>(
  read: () => T,
  write: (settings: T) => void,
): WebMenuSettingsReference<T> {
  const reference = { ...read() };
  for (const key of Object.keys(reference) as (keyof T)[]) {
    Object.defineProperty(reference, key, {
      enumerable: true,
      get: () => read()[key],
      set: (value: T[keyof T]) => write({ ...read(), [key]: value }),
    });
  }
  return reference;
}

const scrollLocks = new WeakMap<Document, { count: number; overflow: string }>();
const menuInstances = new WeakMap<HTMLElement, WebMenu>();
const menuInitializers = new WeakMap<HTMLElement, (menu: WebMenu) => void>();
let menuSequence = 0;

function isActionableItem(item: WebMenuItem): boolean {
  return item.kind === undefined || item.kind === 'item';
}

function hasPrivilegeRules(items: readonly WebMenuItem[]): boolean {
  return items.some(
    (item) =>
      isActionableItem(item) &&
      (Boolean(item.allowedPrivilegeTags?.length) || hasPrivilegeRules(item.children ?? [])),
  );
}

function projectItems(
  items: readonly WebMenuItem[],
  privilegeTag: string | null | undefined,
): readonly WebMenuItem[] {
  const projected: WebMenuItem[] = [];
  for (const item of items) {
    if (item.visible === false) continue;
    if (!isActionableItem(item)) {
      projected.push(item);
      continue;
    }
    const allowed = item.allowedPrivilegeTags;
    if (privilegeTag !== null && allowed?.length && !allowed.includes(privilegeTag ?? '')) {
      if (item.deniedBehavior === 'disable')
        projected.push({ ...item, disabled: true, children: [] });
      continue;
    }
    const children = item.children && projectItems(item.children, privilegeTag);
    // An empty disclosure has no destination to activate when its submenu is unavailable.
    if (children === item.children) projected.push(item);
    else if (children?.some(isActionableItem)) projected.push({ ...item, children });
    else if (item.page || item.href) projected.push({ ...item, children: [] });
  }
  if (projected.length === items.length)
    return projected.every((item, index) => item === items[index]) ? items : projected;
  while (projected.at(-1)?.kind === 'separator') projected.pop();
  return projected.filter(
    (item, index) =>
      item.kind !== 'separator' || (index > 0 && projected[index - 1]?.kind !== 'separator'),
  );
}

function activeItemPath(items: readonly WebMenuItem[], id: string): readonly WebMenuItem[] {
  const path = webMenuItemPath(items, id);
  return path.some((item) => item.visible === false || item.disabled || !isActionableItem(item))
    ? []
    : path;
}

/** Responsive navigation with per-instance state, disclosure submenus and a modal mobile drawer. */
export class WebMenu extends WebComponent<HTMLElement> {
  readonly #definitionHandlers = new Map<string, () => void>();

  /** Apply the saved placement before the authored subclass constructor runs. */
  public static createDefinition(
    element: HTMLElement,
    factory: (element: HTMLElement) => WebMenu,
    initialize: (menu: WebMenu) => void,
  ): WebMenu {
    menuInitializers.set(element, initialize);
    try {
      return factory(element);
    } catch (error) {
      menuInstances.get(element)?.dispose();
      throw error;
    } finally {
      menuInitializers.delete(element);
    }
  }

  /** Resolve the concrete authored Menu already mounted for this element. */
  public static fromElement<T extends WebMenu>(
    element: HTMLElement,
    menuClass: new (element: HTMLElement) => T,
  ): T {
    const menu = menuInstances.get(element);
    if (!(menu instanceof menuClass))
      throw new Error('The mounted Menu does not match its definition.');
    return menu;
  }

  /** Shared handlers precede the containing page's ordinary event bindings. */
  protected bindDefinitionEvent(eventName: string, handlerName: string): void {
    const browserEventName = runtimeEventName(eventName);
    this.#definitionHandlers.get(browserEventName)?.();
    const listener: EventListener = (event) => {
      const handler: unknown = Reflect.get(this, handlerName);
      if (typeof handler === 'function') Reflect.apply(handler, this, [this, event]);
    };
    // At-target capture precedes the page's ordinary listener while preserving
    // the real event target and synchronous preventDefault semantics.
    this.element.addEventListener(browserEventName, listener, { capture: true });
    this.#definitionHandlers.set(browserEventName, () =>
      this.element.removeEventListener(browserEventName, listener, { capture: true }),
    );
  }

  public override emit(eventName: string, detail?: unknown): boolean {
    const event = new CustomEvent(runtimeEventName(eventName), {
      cancelable: true,
      detail: this.#options.eventDetail ? this.#options.eventDetail(eventName, detail) : detail,
    });
    this.element.dispatchEvent(event);
    const host = webMenuEventHost(this.element);
    if (host !== undefined && !this.#disposed) host.dispatchEvent(event);
    return !event.defaultPrevented;
  }

  readonly #onFocusOut = (): void => {
    queueMicrotask(() => {
      if (
        !this.#disposed &&
        !this.#mobile &&
        this.orientation === 'horizontal' &&
        this.#expanded.size &&
        !this.element.contains(this.element.ownerDocument.activeElement)
      ) {
        this.#expanded.clear();
        this.#render();
      }
    });
  };

  #disposePopovers: (() => void) | undefined;
  #themeObserver: MutationObserver | undefined;
  #themeMode(): 'light' | 'dark' {
    const host =
      this.element.closest<HTMLElement>('[data-webrad-theme]') ??
      this.element.ownerDocument.documentElement;
    return host.dataset.webradTheme === 'dark' ? 'dark' : 'light';
  }
  #syncThemeToggle(): void {
    if (this.#disposed) return;
    const dark = this.#themeMode() === 'dark';
    for (const control of this.element.querySelectorAll<HTMLButtonElement>(
      '[data-menu-action="theme"]',
    )) {
      const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
      control.setAttribute('aria-label', label);
      control.title = label;
      control.replaceChildren(
        createLucideIconElement(this.element.ownerDocument, dark ? 'sun' : 'moon'),
      );
    }
  }
  #layoutSignature = '';
  public get floatingZIndex(): number {
    return 1000;
  }

  #marginOwner(): HTMLElement {
    return (
      this.element.closest<HTMLElement>('.wr-webreusableelement[data-menu-managed="true"]') ??
      this.element
    );
  }
  #setMargin(
    property: 'margin' | 'marginTop' | 'marginRight' | 'marginBottom' | 'marginLeft',
    value: number,
  ): void {
    if (!Number.isFinite(value)) throw new RangeError(property + ' must be a finite number.');
    const owner = this.#marginOwner();
    owner.style[property] = String(value) + 'px';
    if (owner !== this.element) {
      this.element.style[property] = '0px';
      owner.dispatchEvent(new Event('webrad-placement-change'));
    }
    this.#render();
  }
  public override get margin(): number {
    return Number.parseFloat(this.#marginOwner().style.margin) || 0;
  }
  public override get marginTop(): number {
    return Number.parseFloat(this.#marginOwner().style.marginTop) || 0;
  }
  public override set marginTop(value: number) {
    this.#setMargin('marginTop', value);
  }
  public override get marginRight(): number {
    return Number.parseFloat(this.#marginOwner().style.marginRight) || 0;
  }
  public override set marginRight(value: number) {
    this.#setMargin('marginRight', value);
  }
  public override get marginBottom(): number {
    return Number.parseFloat(this.#marginOwner().style.marginBottom) || 0;
  }
  public override set marginBottom(value: number) {
    this.#setMargin('marginBottom', value);
  }
  public override get marginLeft(): number {
    return Number.parseFloat(this.#marginOwner().style.marginLeft) || 0;
  }
  public override set marginLeft(value: number) {
    this.#setMargin('marginLeft', value);
  }
  public override set margin(value: number) {
    this.#setMargin('margin', value);
  }
  public get placement(): 'floating' {
    return 'floating';
  }
  public get floatingHorizontalAnchor(): 'left' | 'center' | 'right' {
    const owner = this.element.closest<HTMLElement>(
      '.wr-webreusableelement[data-menu-managed="true"]',
    );
    const value =
      owner?.dataset.webradFloatingHorizontalAnchor ??
      this.element.dataset.webradFloatingHorizontalAnchor;
    return value === 'center' || value === 'right' ? value : 'left';
  }
  public set floatingHorizontalAnchor(value: 'left' | 'center' | 'right') {
    if (value !== 'left' && value !== 'center' && value !== 'right')
      throw new TypeError('Menu side must be left, center or right.');
    const owner = this.element.closest<HTMLElement>(
      '.wr-webreusableelement[data-menu-managed="true"]',
    );
    (owner ?? this.element).dataset.webradFloatingHorizontalAnchor = value;
    owner?.dispatchEvent(new Event('webrad-placement-change'));
    this.#render();
  }
  public get floatingVerticalAnchor(): 'top' | 'center' | 'bottom' {
    const owner = this.element.closest<HTMLElement>(
      '.wr-webreusableelement[data-menu-managed="true"]',
    );
    const value =
      owner?.dataset.webradFloatingVerticalAnchor ??
      this.element.dataset.webradFloatingVerticalAnchor;
    return value === 'center' || value === 'bottom' ? value : 'top';
  }
  public set floatingVerticalAnchor(value: 'top' | 'center' | 'bottom') {
    if (value !== 'top' && value !== 'center' && value !== 'bottom')
      throw new TypeError('Menu side must be top, center or bottom.');
    const owner = this.element.closest<HTMLElement>(
      '.wr-webreusableelement[data-menu-managed="true"]',
    );
    (owner ?? this.element).dataset.webradFloatingVerticalAnchor = value;
    owner?.dispatchEvent(new Event('webrad-placement-change'));
    this.#render();
  }

  #configuration = createDefaultWebMenuConfiguration();
  #restGoBinding: ReturnType<typeof bindWebMenuRestGoUser> | undefined;
  #closeUserSettings: (() => void) | undefined;
  #restGoUser: WebMenuConfiguration['user'] | null = null;
  #observePrivileges = false;
  #projectedItems:
    | {
        readonly source: readonly WebMenuItem[];
        readonly privilegeTag: string | null | undefined;
        readonly items: readonly WebMenuItem[];
      }
    | undefined;
  #renderedItems: readonly WebMenuItem[] | undefined;
  #renderedPrivilegeTag: string | undefined;

  #syncRestGoUser(): void {
    if (this.#disposed) return;
    const interactive = this.#options.interactive !== false;
    const observePrivileges =
      interactive && !this.#options.designTime && hasPrivilegeRules(this.#configuration.items);
    const bindUser = interactive && this.#configuration.user.bindToCurrentUser === true;
    const shouldBind = observePrivileges || bindUser;
    if (
      observePrivileges !== this.#observePrivileges ||
      shouldBind !== Boolean(this.#restGoBinding)
    ) {
      this.#restGoBinding?.dispose();
      if (!shouldBind) this.#restGoUser = null;
      this.#observePrivileges = observePrivileges;
      this.#restGoBinding = shouldBind
        ? bindWebMenuRestGoUser(this.element, observePrivileges, (user) => {
            const userChanged = JSON.stringify(user) !== JSON.stringify(this.#restGoUser);
            const privilegeChanged =
              this.#observePrivileges &&
              this.#restGoBinding?.privilegeTag !== this.#renderedPrivilegeTag;
            this.#restGoUser = user;
            if (privilegeChanged && this.#routeId && this.#selectRouteItem(this.#routeId)) return;
            if (privilegeChanged || (userChanged && this.#configuration.user.bindToCurrentUser))
              this.#render();
          })
        : undefined;
    }
    if (!this.#configuration.user.settings || !this.#configuration.user.bindToCurrentUser)
      this.closeUserSettings();
  }

  #visibleItems(): readonly WebMenuItem[] {
    const source = this.#configuration.items;
    // null bypasses privilege filtering. An undefined tag represents a signed-out visitor.
    const privilegeTag = this.#observePrivileges ? this.#restGoBinding?.privilegeTag : null;
    const cached = this.#projectedItems;
    if (cached?.source === source && cached.privilegeTag === privilegeTag) return cached.items;
    const items = projectItems(source, privilegeTag);
    this.#projectedItems = { source, privilegeTag, items };
    return items;
  }

  #projectedUser(): WebMenuConfiguration['user'] {
    const user = this.#configuration.user;
    if (!user.bindToCurrentUser || this.#options.interactive === false) return user;
    return this.#restGoUser
      ? {
          ...this.#restGoUser,
          visible: user.visible,
          settings: user.settings === true,
          settingsLanguage: user.settingsLanguage ?? 'en',
          emailConfirmationUrl: user.emailConfirmationUrl ?? '',
          passwordResetUrl: user.passwordResetUrl ?? '',
        }
      : { ...user, visible: false, name: '', description: '', avatar: '', status: 'none' };
  }
  #expanded = new Set<string>();
  #selectedItemId = '';
  #collapsed = false;
  #query = '';
  #open = false;
  #mobile = false;
  #disposed = false;
  #expandedWidth: { value: string; priority: string } | undefined;
  #desktopHeight: { value: string; priority: string } | undefined;
  #dialog: HTMLDialogElement | null = null;
  readonly #options: WebMenuOptions;
  readonly #idPrefix: string;
  #routeId = '';
  readonly #onRouteChange = (event: Event): void => {
    if (
      !(event instanceof CustomEvent) ||
      typeof event.detail !== 'string' ||
      !this.element.isConnected
    )
      return;
    this.#routeId = event.detail;
    this.#restGoBinding?.refreshPrivileges();
    this.#selectRouteItem(this.#routeId);
  };
  #selectRouteItem(routeId: string): boolean {
    const find = (items: readonly WebMenuItem[]): WebMenuItem | undefined => {
      for (const item of items) {
        if (item.visible === false || item.disabled || !isActionableItem(item)) continue;
        if (item.page === routeId) return item;
        const child = find(item.children ?? []);
        if (child) return child;
      }
      return undefined;
    };
    const active = find(this.#visibleItems());
    if (!active) return false;
    this.#selectItem(active.id);
    return true;
  }
  readonly #onResize = (): void => {
    if (this.#disposed) return;
    const wasMobile = this.#mobile;
    this.#render();
    if (wasMobile && !this.#mobile) this.#restGoBinding?.refreshPrivileges();
  };
  readonly #onOutsidePointer = (event: PointerEvent): void => {
    if (
      this.orientation !== 'horizontal' ||
      this.#mobile ||
      this.#expanded.size === 0 ||
      !(event.target instanceof Node) ||
      this.element.contains(event.target)
    )
      return;
    this.#expanded.clear();
    this.#render();
  };
  readonly #onClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const control = target.closest<HTMLElement>('[data-menu-action]');
    if (control === null || !this.element.contains(control)) return;
    if (control.dataset.menuAction === 'search') return;
    event.preventDefault();
    if (!this.enabled || control.getAttribute('aria-disabled') === 'true') return;
    const id = control.dataset.menuItem ?? '';
    switch (control.dataset.menuAction) {
      case 'open':
        this.open();
        break;
      case 'close':
        this.close();
        break;
      case 'collapse':
        this.collapsed = !this.collapsed;
        break;
      case 'user':
        this.emit('OnUserClick', { ...this.#projectedUser() });
        break;
      case 'user-settings':
        this.openUserSettings();
        break;
      case 'theme':
        if (this.#options.onThemeToggle) this.#options.onThemeToggle();
        else Theme.toggle();
        this.#syncThemeToggle();
        break;
      case 'brand':
        if (this.emit('OnBrandClick', { ...this.#configuration.brand }))
          this.#navigate(this.#configuration.brand.page, this.#configuration.brand.href);
        break;
      case 'submenu':
        this.toggleItem(id);
        break;
      case 'item':
        this.activateItem(id);
        break;
    }
  };
  readonly #onInput = (event: Event): void => {
    const input = event.target;
    if (
      !(input instanceof HTMLInputElement) ||
      input.dataset.menuAction !== 'search' ||
      !this.enabled ||
      this.#query === input.value
    )
      return;
    this.#query = input.value;
    if (this.searchMode === 'event') return;
    const start = input.selectionStart,
      end = input.selectionEnd;
    this.#render();
    const search = this.element.querySelector<HTMLInputElement>('.wr-menu-search-input');
    search?.focus();
    if (start !== null && end !== null) search?.setSelectionRange(start, end);
  };
  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (event.key === 'Escape') {
      if (this.#open) {
        event.preventDefault();
        this.close();
      } else if (this.#expanded.size) {
        event.preventDefault();
        const control =
          event.target instanceof Element
            ? event.target.closest<HTMLElement>('[data-menu-item]')
            : null;
        const path = activeItemPath(this.#visibleItems(), control?.dataset.menuItem ?? '');
        const owner = path.length > 1 ? path.at(-2) : path[0];
        if (owner) {
          this.collapseItem(owner.id);
          this.focusItem(owner.id);
        } else {
          this.#expanded.clear();
          this.#render();
        }
      }
      return;
    }
    if (event.target instanceof HTMLInputElement) {
      const input = event.target;
      if (input.dataset.menuAction === 'search' && event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        if (this.searchMode === 'event' && !event.repeat) {
          this.#query = input.value;
          this.emit('OnSearch', { text: this.#query } satisfies WebMenuSearchEvent);
        }
      }
      return;
    }
    if (!(event.target instanceof HTMLElement)) return;
    const control = event.target.closest<HTMLElement>('[data-menu-item]');
    if (control === null) return;
    const id = control.dataset.menuItem ?? '';
    const items = this.#visibleItems();
    const path = activeItemPath(items, id);
    const item = path.at(-1);
    if (!item) return;
    if (
      event.key === 'ArrowDown' &&
      this.orientation === 'horizontal' &&
      !this.#mobile &&
      path.length === 1 &&
      item.children?.length
    ) {
      event.preventDefault();
      this.expandItem(id);
      for (const child of item.children) {
        const next = this.#itemControl(child.id);
        if (!next?.getClientRects().length) continue;
        next.focus();
        break;
      }
      return;
    }
    if (event.key === 'ArrowRight' && item.children?.length) {
      event.preventDefault();
      this.expandItem(id);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (this.#expanded.has(id)) this.collapseItem(id);
      else {
        const parent = path.at(-2);
        if (parent) this.focusItem(parent.id);
      }
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const controls = [
      ...this.element.querySelectorAll<HTMLElement>('.wr-menu-item:not([aria-disabled="true"])'),
    ].filter((candidate) => candidate.getClientRects().length > 0);
    const index = controls.indexOf(control);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? controls.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + controls.length) % controls.length;
    const nextControl = controls[next];
    if (nextControl) this.focusItem(nextControl.dataset.menuItem ?? '');
  };

  public constructor(element: HTMLElement, options: WebMenuOptions = {}) {
    super(element);
    this.#options = options;
    this.#idPrefix = `wr-menu-${String(++menuSequence)}`;
    const existing = menuInstances.get(element);
    if (existing) return existing;
    menuInstances.set(element, this);
    element.classList.add('wr-webmenu');
    const themeHost =
      element.closest('[data-webrad-theme]') ?? element.ownerDocument.documentElement;
    this.#themeObserver = new MutationObserver(() => this.#syncThemeToggle());
    this.#themeObserver.observe(themeHost, {
      attributes: true,
      attributeFilter: ['data-webrad-theme'],
    });
    if (options.interactive !== false) {
      element.addEventListener('click', this.#onClick);
      element.addEventListener('input', this.#onInput);
      element.addEventListener('keydown', this.#onKeyDown);
      element.addEventListener('focusout', this.#onFocusOut);
      element.ownerDocument.addEventListener('pointerdown', this.#onOutsidePointer);
      element.ownerDocument.defaultView?.addEventListener('resize', this.#onResize);
      element.ownerDocument.defaultView?.addEventListener(
        'webrad:route-change',
        this.#onRouteChange,
      );
    }
    this.configuration = this.#configuration;
    menuInitializers.get(element)?.(this);
    queueMicrotask(() => {
      if (!this.#disposed && this.element.isConnected) this.#render();
    });
  }

  public get configuration(): WebMenuConfiguration {
    return structuredClone({
      ...this.#configuration,
      collapsed: this.#collapsed,
      // Copying a Floating Menu to another anchor must not promote the last click to a default.
      selectedItemId: this.#options.anchored
        ? this.#configuration.selectedItemId
        : this.#selectedItemId,
    });
  }
  public override get visible(): boolean {
    return super.visible;
  }
  public override set visible(value: boolean) {
    super.visible = value;
    if (!value) {
      this.closeUserSettings();
      this.close();
      if (this.orientation === 'horizontal' && this.#expanded.size) {
        this.#expanded.clear();
        this.#render();
      }
    }
  }
  public override get enabled(): boolean {
    return super.enabled;
  }
  public override set enabled(value: boolean) {
    super.enabled = value;
    this.element.inert = !value;
    if (!value) {
      this.closeUserSettings();
      this.close();
      this.#expanded.clear();
      this.#render();
    }
  }
  public set configuration(value: WebMenuConfiguration) {
    const parsed = parseWebMenuConfiguration(value);
    this.close();
    this.#configuration = parsed;
    this.#collapsed = parsed.collapsed;
    this.#resetNavigation();
    this.#syncRestGoUser();
    this.#render();
  }
  #resetNavigation(): void {
    const { items, orientation } = this.#configuration;
    this.#selectedItemId = this.#configuration.selectedItemId;
    this.#query = '';
    this.#expanded.clear();
    // Recheck defaults against current visibility and privileges even for an unchanged item list.
    this.#renderedItems = undefined;
    if (orientation !== 'vertical') return;
    const visit = (branch: readonly WebMenuItem[]): void => {
      for (const item of branch) {
        if (item.expanded) this.#expanded.add(item.id);
        if (item.children) visit(item.children);
      }
    };
    visit(items);
    if (this.#selectedItemId)
      for (const item of webMenuItemPath(items, this.#selectedItemId).slice(0, -1))
        this.#expanded.add(item.id);
  }
  public get items(): readonly WebMenuItem[] {
    return structuredClone(this.#configuration.items);
  }
  public set items(value: readonly WebMenuItem[]) {
    this.#replaceItems(value);
  }
  #replaceItems(value: readonly WebMenuItem[], applyExpansionFor?: string): void {
    const parsed = parseWebMenuConfiguration({
      ...this.configuration,
      items: value,
      selectedItemId: '',
    });
    const retainedSelection = (id: string): string =>
      id && webMenuItemPath(parsed.items, id).length ? id : '';
    const expanded = new Set(this.#expanded);
    this.#selectedItemId = retainedSelection(this.#selectedItemId);
    this.#configuration = {
      ...parsed,
      selectedItemId: this.#options.anchored
        ? retainedSelection(this.#configuration.selectedItemId)
        : this.#selectedItemId,
    };
    this.#expanded = new Set(
      [...expanded].filter((id) => webMenuItemPath(parsed.items, id).length > 0),
    );
    this.#syncRestGoUser();
    if (applyExpansionFor !== undefined) {
      const items = this.#visibleItems();
      const path = activeItemPath(items, applyExpansionFor);
      const item = path.at(-1);
      if (item?.children?.length) this.#applyExpansion(items, path, item, item.expanded === true);
    }
    this.#render();
  }
  public get accessibleLabel(): string {
    return this.#configuration.accessibleLabel;
  }
  public set accessibleLabel(value: string) {
    this.#patchConfiguration({ accessibleLabel: value });
  }
  public get collapsible(): boolean {
    return this.#configuration.collapsible;
  }
  public set collapsible(value: boolean) {
    this.#patchConfiguration({ collapsible: value });
  }
  public get accordion(): boolean {
    return this.#configuration.accordion;
  }
  public set accordion(value: boolean) {
    this.#patchConfiguration({ accordion: value });
  }
  public get searchable(): boolean {
    return this.#configuration.searchable;
  }
  public set searchable(value: boolean) {
    this.#patchConfiguration({ searchable: value });
  }
  public get searchPlaceholder(): string {
    return this.#configuration.searchPlaceholder;
  }
  public set searchPlaceholder(value: string) {
    this.#patchConfiguration({ searchPlaceholder: value });
  }
  public get emptyText(): string {
    return this.#configuration.emptyText;
  }
  public set emptyText(value: string) {
    this.#patchConfiguration({ emptyText: value });
  }
  public get footerText(): string {
    return this.#configuration.footerText;
  }
  public set footerText(value: string) {
    this.#patchConfiguration({ footerText: value });
  }
  public get closeOnSelect(): boolean {
    return this.#configuration.closeOnSelect;
  }
  public set closeOnSelect(value: boolean) {
    this.#patchConfiguration({ closeOnSelect: value });
  }
  public get mobileIconPosition(): WebMenuConfiguration['mobileIconPosition'] {
    return this.#configuration.mobileIconPosition;
  }
  public set mobileIconPosition(value: WebMenuConfiguration['mobileIconPosition']) {
    this.#patchConfiguration({ mobileIconPosition: value });
  }

  public get orientation(): WebMenuConfiguration['orientation'] {
    return this.#configuration.orientation;
  }
  public set orientation(value: WebMenuConfiguration['orientation']) {
    this.#patchConfiguration({ orientation: value });
  }
  public get brand(): WebMenuSettingsReference<WebMenuConfiguration['brand']> {
    return settingsReference(
      () => this.#configuration.brand,
      (brand) => this.#patchConfiguration({ brand }),
    );
  }
  public set brand(value: WebMenuConfiguration['brand']) {
    this.#patchConfiguration({ brand: value });
  }
  public get user(): WebMenuSettingsReference<WebMenuConfiguration['user']> {
    return settingsReference(
      () => this.#configuration.user,
      (user) => this.#patchConfiguration({ user }),
    );
  }
  public set user(value: WebMenuConfiguration['user']) {
    this.#patchConfiguration({ user: value });
  }
  public get appearance(): WebMenuSettingsReference<WebMenuConfiguration['appearance']> {
    return settingsReference(
      () => this.#configuration.appearance,
      (appearance) => this.#patchConfiguration({ appearance }),
    );
  }
  public set appearance(value: WebMenuConfiguration['appearance']) {
    this.#patchConfiguration({ appearance: value });
  }
  public get selectedItemId(): string {
    if (this.#selectedItemId && !activeItemPath(this.#visibleItems(), this.#selectedItemId).length)
      return '';
    return this.#selectedItemId;
  }
  public set selectedItemId(value: string) {
    this.#selectItem(value, this.#options.anchored);
  }
  #selectItem(value: string, setInitial = false): void {
    const path = webMenuItemPath(this.#configuration.items, value);
    if (value && !path.length) throw new RangeError(`Unknown menu item: ${value}`);
    if (value && !activeItemPath(this.#visibleItems(), value).length) return;
    if (setInitial) this.#configuration = { ...this.#configuration, selectedItemId: value };
    this.#selectedItemId = value;
    if (this.orientation === 'vertical')
      for (const item of path.slice(0, -1)) this.#expanded.add(item.id);
    this.#render();
  }
  public get collapsed(): boolean {
    return this.#collapsed;
  }
  public set collapsed(value: boolean) {
    if (typeof value !== 'boolean') throw new TypeError('collapsed must be boolean.');
    if (this.#collapsed === value) return;
    this.#collapsed = value;
    if (!value && !this.#mobile) this.#restGoBinding?.refreshPrivileges();
    this.#render();
    this.emit('OnCollapseChange', {
      collapsed: value,
      open: this.#open,
    } satisfies WebMenuStateEvent);
  }
  public get isOpen(): boolean {
    return this.#open;
  }
  public get isMobile(): boolean {
    return this.#mobile;
  }
  public get searchMode(): WebMenuConfiguration['searchMode'] {
    return this.#configuration.searchMode;
  }
  public get reserveSpace(): boolean {
    return this.#configuration.reserveSpace;
  }
  public set reserveSpace(value: boolean) {
    this.#patchConfiguration({ reserveSpace: value });
  }
  public get themeToggle(): boolean {
    return this.#configuration.themeToggle;
  }
  public set themeToggle(value: boolean) {
    this.#patchConfiguration({ themeToggle: value });
  }
  public set searchMode(value: WebMenuConfiguration['searchMode']) {
    this.#patchConfiguration({ searchMode: value });
  }
  public get searchText(): string {
    return this.#query;
  }
  public set searchText(value: string) {
    this.#query = String(value);
    this.#render();
  }
  public findItem(id: string): WebMenuItemReference | undefined {
    const currentItem = () => webMenuItemPath(this.#configuration.items, id).at(-1);
    const item = currentItem();
    if (!item) return undefined;
    const reference = structuredClone(item);
    for (const key of [
      'label',
      'kind',
      'icon',
      'badge',
      'description',
      'visible',
      'disabled',
      'expanded',
    ] as const) {
      Object.defineProperty(reference, key, {
        enumerable: true,
        get: () => {
          const current = currentItem();
          if (!current) return key === 'label' ? item.label : undefined;
          if (key === 'expanded') return this.#expanded.has(id);
          if (key === 'visible') return current.visible !== false;
          if (key === 'disabled') return current.disabled === true;
          return current[key];
        },
        set: (value: WebMenuItem[typeof key]) => this.updateItem(id, { [key]: value }),
      });
    }
    return reference;
  }
  public updateItem(id: string, changes: Partial<Omit<WebMenuItem, 'id'>>): void {
    if (!webMenuItemPath(this.#configuration.items, id).length)
      throw new RangeError(`Unknown menu item: ${id}`);
    const update = (items: readonly WebMenuItem[]): readonly WebMenuItem[] =>
      items.map((item) =>
        item.id === id
          ? { ...item, ...changes, id }
          : { ...item, ...(item.children ? { children: update(item.children) } : {}) },
      );
    this.#replaceItems(
      update(this.#configuration.items),
      Object.hasOwn(changes, 'expanded') ? id : undefined,
    );
  }
  public expandItem(id: string): void {
    this.#setExpanded(id, true);
  }
  public collapseItem(id: string): void {
    this.#setExpanded(id, false);
  }
  public toggleItem(id: string): void {
    this.#setExpanded(id, !this.#expanded.has(id));
  }
  #itemControl(id: string): HTMLElement | undefined {
    return Array.from(
      this.element.querySelectorAll<HTMLElement>('.wr-menu-item:not([aria-disabled="true"])'),
    ).find((control) => control.dataset.menuItem === id);
  }
  public focusItem(id: string): void {
    if (activeItemPath(this.#visibleItems(), id).length) this.#itemControl(id)?.focus();
  }
  public activateItem(id: string): void {
    const path = activeItemPath(this.#visibleItems(), id);
    const item = path.at(-1);
    if (!this.enabled || !item || this.#options.canActivateItem?.() === false) return;
    if (item.children?.length && !item.href && !item.page) {
      this.toggleItem(id);
      return;
    }
    const detail: WebMenuItemEvent = {
      item: structuredClone(webMenuItemPath(this.#configuration.items, id).at(-1) ?? item),
      itemId: id,
      path: path.map((entry) => entry.id),
    };
    if (
      !this.emit('OnItemClick', detail) ||
      this.#disposed ||
      !activeItemPath(this.#visibleItems(), id).length
    )
      return;
    this.#selectedItemId = id;
    this.emit('OnSelectionChange', detail);
    if (this.#disposed) return;
    if (this.#configuration.closeOnSelect) {
      if (this.orientation === 'horizontal') this.#expanded.clear();
      this.close();
      this.#options.onCloseOnSelect?.(detail);
    }
    this.#render();
    const destination = activeItemPath(this.#visibleItems(), id).at(-1);
    if (destination)
      this.#navigate(destination.page ?? '', destination.href ?? '', destination.target);
  }
  public open(): void {
    if (this.#options.interactive === false || this.#disposed || !this.enabled || !this.visible)
      return;
    if (this.#options.anchored) {
      this.#resetNavigation();
      this.#render({ resetScroll: true });
      return;
    }
    if (!this.#mobile) {
      this.collapsed = false;
      return;
    }
    if (this.#open) return;
    this.#open = true;
    this.#render();
    const dialog = this.#dialog;
    if (!dialog) return;
    try {
      dialog.showModal();
    } catch (error) {
      this.#open = false;
      this.#render();
      throw error;
    }
    const document = this.element.ownerDocument;
    const lock = scrollLocks.get(document) ?? { count: 0, overflow: document.body.style.overflow };
    lock.count++;
    scrollLocks.set(document, lock);
    document.body.style.overflow = 'hidden';
    this.#restGoBinding?.refreshPrivileges();
    this.emit('OnOpen', { open: true, collapsed: this.#collapsed } satisfies WebMenuStateEvent);
  }
  public close(): void {
    if (!this.#open) return;
    this.#open = false;
    this.#dialog?.close();
    const document = this.element.ownerDocument;
    const lock = scrollLocks.get(document);
    if (lock && --lock.count === 0) {
      document.body.style.overflow = lock.overflow;
      scrollLocks.delete(document);
    }
    this.#render();
    this.element.querySelector<HTMLButtonElement>('[data-menu-action="open"]')?.focus();
    this.emit('OnClose', { open: false, collapsed: this.#collapsed } satisfies WebMenuStateEvent);
  }
  public toggle(): void {
    if (this.#mobile) {
      if (this.#open) this.close();
      else this.open();
    } else this.collapsed = !this.collapsed;
  }
  /** Open the account editor when the saved Menu user settings option is enabled. */
  public openUserSettings(): void {
    if (
      this.#disposed ||
      this.#options.interactive === false ||
      !this.enabled ||
      !this.visible ||
      !this.#configuration.user.settings ||
      !this.#configuration.user.bindToCurrentUser ||
      !this.#restGoUser
    )
      return;
    if (this.#closeUserSettings) return;
    this.close();
    this.#closeUserSettings = openWebMenuUserSettings(
      this.element,
      this.#configuration,
      this.#idPrefix,
      () => {
        this.#closeUserSettings = undefined;
        this.element
          .querySelector<HTMLButtonElement>('[data-menu-action="user-settings"]')
          ?.focus();
      },
    );
  }
  public closeUserSettings(): void {
    this.#closeUserSettings?.();
    this.#closeUserSettings = undefined;
  }
  public override dispose(): void {
    if (this.#disposed) return;
    this.close();
    this.#disposed = true;
    this.closeUserSettings();
    this.#restGoBinding?.dispose();
    this.#restGoBinding = undefined;
    for (const dispose of this.#definitionHandlers.values()) dispose();
    this.#definitionHandlers.clear();
    this.#themeObserver?.disconnect();
    menuInstances.delete(this.element);
    this.element.removeEventListener('click', this.#onClick);
    this.element.removeEventListener('input', this.#onInput);
    this.element.removeEventListener('keydown', this.#onKeyDown);
    this.element.removeEventListener('focusout', this.#onFocusOut);
    this.element.ownerDocument.removeEventListener('pointerdown', this.#onOutsidePointer);
    this.element.ownerDocument.defaultView?.removeEventListener('resize', this.#onResize);
    this.element.ownerDocument.defaultView?.removeEventListener(
      'webrad:route-change',
      this.#onRouteChange,
    );
    this.#restoreWidth();
    this.#restoreHeight();
    setRuntimeLayoutProjection(this.element, null);
    this.#disposePopovers?.();
    this.#disposePopovers = undefined;
    super.dispose();
  }
  #setExpanded(id: string, expanded: boolean): void {
    const items = this.#visibleItems();
    const path = activeItemPath(items, id);
    const item = path.at(-1);
    if (!item?.children?.length) return;
    this.#applyExpansion(items, path, item, expanded);
    const authoredItem = webMenuItemPath(this.#configuration.items, id).at(-1) ?? item;
    this.#render();
    this.focusItem(id);
    if (this.#disposed || !activeItemPath(this.#visibleItems(), id).length) return;
    this.emit('OnItemToggle', {
      item: structuredClone(authoredItem),
      itemId: id,
      path: path.map((entry) => entry.id),
      expanded,
    });
  }
  #applyExpansion(
    items: readonly WebMenuItem[],
    path: readonly WebMenuItem[],
    item: WebMenuItem,
    expanded: boolean,
  ): void {
    const closeBranch = (entry: WebMenuItem): void => {
      this.#expanded.delete(entry.id);
      for (const child of entry.children ?? []) closeBranch(child);
    };
    if (!expanded) {
      closeBranch(item);
      return;
    }
    if (this.#collapsed && !this.#mobile) this.#collapsed = false;
    if (this.#configuration.accordion || this.orientation === 'horizontal') {
      const siblings = path.at(-2)?.children ?? items;
      for (const sibling of siblings) if (sibling.id !== item.id) closeBranch(sibling);
    }
    for (const entry of path) this.#expanded.add(entry.id);
  }
  #patchConfiguration(changes: Partial<WebMenuConfiguration>): void {
    const configuration = parseWebMenuConfiguration({ ...this.configuration, ...changes });
    if (
      configuration.orientation !== this.orientation ||
      (configuration.accordion && !this.#configuration.accordion)
    )
      this.#expanded.clear();
    if (!configuration.searchable && this.#configuration.searchable) this.#query = '';
    this.#configuration = configuration;
    this.#syncRestGoUser();
    this.#render();
  }
  #navigate(page: string, href: string, target?: '_self' | '_blank'): void {
    if (!page && !href) return;
    const request = new CustomEvent('webrad:menu-navigate', {
      bubbles: true,
      cancelable: true,
      detail: { destination: page || href, target, page: Boolean(page) },
    });
    if (!this.element.dispatchEvent(request)) return;
    if (page) throw new Error('Menu page navigation requires WebPageRouter.');
    const window = this.element.ownerDocument.defaultView;
    if (target === '_blank') window?.open(href, '_blank', 'noopener,noreferrer');
    else window?.location.assign(href);
  }
  #restoreWidth(): void {
    if (!this.#expandedWidth) return;
    if (this.#expandedWidth.value)
      this.element.style.setProperty(
        'width',
        this.#expandedWidth.value,
        this.#expandedWidth.priority,
      );
    else this.element.style.removeProperty('width');
    this.#expandedWidth = undefined;
  }
  #restoreHeight(): void {
    if (!this.#desktopHeight) return;
    if (this.#desktopHeight.value)
      this.element.style.setProperty(
        'height',
        this.#desktopHeight.value,
        this.#desktopHeight.priority,
      );
    else this.element.style.removeProperty('height');
    this.#desktopHeight = undefined;
  }
  #render({ resetScroll = false } = {}): void {
    if (this.#disposed) return;
    const document = this.element.ownerDocument;
    const viewport = this.#options.viewportWidth ?? document.defaultView?.innerWidth ?? 1024;
    const mobile = !this.#options.anchored && viewport < this.#configuration.mobileBreakpoint;
    if (!mobile && this.#open) {
      this.close();
      return;
    }
    const items = this.#visibleItems();
    if (items !== this.#renderedItems) {
      if (!activeItemPath(items, this.#selectedItemId).length) this.#selectedItemId = '';
      for (const id of this.#expanded)
        if (!activeItemPath(items, id).at(-1)?.children?.length) this.#expanded.delete(id);
    }
    this.#renderedItems = items;
    this.#renderedPrivilegeTag = this.#restGoBinding?.privilegeTag;
    this.#mobile = mobile;
    const collapsed = this.#collapsed && !mobile && this.orientation === 'vertical';
    const layoutConfiguration = { ...this.#configuration, collapsed: this.#collapsed };
    const horizontalAnchor = this.floatingHorizontalAnchor;
    const verticalAnchor = this.floatingVerticalAnchor;
    const liveMargins = readWebMenuMargins(this.element);
    const viewportHeight = document.defaultView?.innerHeight;
    const managed = setRuntimeLayoutProjection(this.element, (node) =>
      projectWebMenuLayout(
        {
          ...node,
          props: {
            ...node.props,
            ...liveMargins,
            floatingHorizontalAnchor: horizontalAnchor,
            floatingVerticalAnchor: verticalAnchor,
          },
        },
        viewport,
        layoutConfiguration,
        undefined,
        viewportHeight,
      ),
    );
    if (!managed && this.#options.interactive !== false && collapsed && this.element.isConnected) {
      this.#expandedWidth ??= {
        value: this.element.style.getPropertyValue('width'),
        priority: this.element.style.getPropertyPriority('width'),
      };
      this.element.style.setProperty(
        'width',
        `${String(this.#configuration.appearance.collapsedWidth)}px`,
        'important',
      );
    } else if (managed) this.#expandedWidth = undefined;
    else this.#restoreWidth();
    if (!managed && this.#options.interactive !== false && mobile && this.element.isConnected) {
      this.#desktopHeight ??= {
        value: this.element.style.getPropertyValue('height'),
        priority: this.element.style.getPropertyPriority('height'),
      };
      this.element.style.setProperty('height', '48px', 'important');
    } else if (managed) this.#desktopHeight = undefined;
    else this.#restoreHeight();
    applyWebMenuAppearance(this.element, this.#configuration);
    const owner =
      this.element.closest<HTMLElement>('.wr-webreusableelement[data-menu-managed="true"]') ??
      this.element;
    const style = document.defaultView?.getComputedStyle(owner);
    const minimum = Number.parseFloat(style?.minWidth ?? '') || 0;
    const maximum = Number.parseFloat(style?.maxWidth ?? '') || Number.POSITIVE_INFINITY;
    const preferred =
      Number(owner.dataset.menuPreferredWidth ?? this.element.dataset.menuPreferredWidth) || 288;
    this.element.style.setProperty(
      '--wr-menu-drawer-width',
      `${Math.max(0, Math.min(viewport * 0.92, Math.max(minimum, Math.min(preferred, maximum))))}px`,
    );
    this.element.dataset.menuOrientation = this.orientation;
    this.element.dataset.menuMobile = String(mobile);
    this.element.dataset.menuCollapsed = String(collapsed);
    this.element.dataset.menuReserveSpace = String(this.#configuration.reserveSpace);
    this.element.dataset.menuStatic = String(this.#options.interactive === false);
    const focus = document.activeElement;
    const focused = focus instanceof HTMLElement && this.element.contains(focus) ? focus : null;
    const focusedItem = focused?.dataset.menuItem;
    const focusedAction = focused?.dataset.menuAction;
    const scrollTop = resetScroll
      ? 0
      : (this.element.querySelector<HTMLElement>('.wr-menu-navigation')?.scrollTop ?? 0);
    this.#disposePopovers?.();
    this.#disposePopovers = undefined;
    const panelHost = mobile ? this.#dialog : this.element;
    const panel = createWebMenuPanel(
      document,
      { ...this.#configuration, items, user: this.#projectedUser() },
      {
        idPrefix: this.#idPrefix,
        themeMode: this.#themeMode(),
        collapsed,
        mobile,
        query: this.#query,
        expanded: this.#expanded,
        selectedItemId: this.#selectedItemId,
      },
      panelHost?.querySelector<HTMLDivElement>(':scope > .wr-menu-panel') ?? undefined,
    );
    if (mobile) {
      const trigger = menuButton(
        document,
        'open',
        this.#configuration.accessibleLabel || 'Open menu',
        'menu',
      );
      trigger.classList.add('wr-menu-mobile-trigger');
      trigger.setAttribute('aria-expanded', String(this.#open));
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls', `${this.#idPrefix}-drawer`);
      const label = menuElement(
        document,
        'span',
        'wr-menu-label',
        this.#configuration.brand.caption,
      );
      if (this.#configuration.mobileIconPosition === 'right') trigger.prepend(label);
      else trigger.append(label);
      if (!this.#dialog) {
        this.#dialog = menuElement(document, 'dialog', 'wr-menu-dialog');
        this.#dialog.id = `${this.#idPrefix}-drawer`;
        this.#dialog.addEventListener('cancel', (event) => {
          event.preventDefault();
          this.close();
        });
        const dialog = this.#dialog;
        dialog.addEventListener('click', (event) => {
          if (event.target === dialog) {
            const bounds = dialog.getBoundingClientRect();
            if (
              event.clientX < bounds.left ||
              event.clientX > bounds.right ||
              event.clientY < bounds.top ||
              event.clientY > bounds.bottom
            )
              this.close();
          }
        });
      }
      this.#dialog.setAttribute('aria-label', this.#configuration.accessibleLabel);
      this.#dialog.dataset.side = this.floatingHorizontalAnchor;
      if (panel.parentElement !== this.#dialog) this.#dialog.replaceChildren(panel);
      // Keep an open dialog connected; removing it would discard its top-layer state.
      if (this.#dialog.parentElement === this.element) {
        for (const child of [...this.element.children]) if (child !== this.#dialog) child.remove();
        this.element.prepend(trigger);
      } else this.element.replaceChildren(trigger, this.#dialog);
    } else {
      this.#dialog = null;
      if (panel.parentElement !== this.element) this.element.replaceChildren(panel);
    }
    const navigation = this.element.querySelector<HTMLElement>('.wr-menu-navigation');
    if (navigation) navigation.scrollTop = scrollTop;
    if (!mobile && this.orientation === 'horizontal' && this.#options.interactive !== false)
      this.#disposePopovers = bindWebMenuPopovers(this.element);
    if (focusedItem && focused && !focused.isConnected) {
      if (activeItemPath(items, focusedItem).length) this.#itemControl(focusedItem)?.focus();
      else {
        const fallback = panel.querySelectorAll<HTMLElement>(
          '.wr-menu-item:not([aria-disabled="true"]), .wr-menu-search-input, button:not(:disabled)',
        );
        Array.from(fallback)
          .find((control) => control.getClientRects().length > 0)
          ?.focus();
      }
    } else if (focusedAction && focused && !focused.isConnected)
      for (const control of this.element.querySelectorAll<HTMLElement>('[data-menu-action]'))
        if (control.dataset.menuAction === focusedAction) {
          control.focus();
          break;
        }
    if (this.#options.interactive === false)
      for (const control of this.element.querySelectorAll<HTMLElement>('a,button,input'))
        control.tabIndex = -1;

    const signature = `${mobile}:${collapsed}:${this.orientation}:${this.floatingHorizontalAnchor}:${this.floatingVerticalAnchor}:${this.#configuration.appearance.collapsedWidth}`;
    if (managed && signature !== this.#layoutSignature) {
      this.#layoutSignature = signature;
      this.element.dispatchEvent(new Event('webrad:menu-layout-change', { bubbles: true }));
    }
  }
}
