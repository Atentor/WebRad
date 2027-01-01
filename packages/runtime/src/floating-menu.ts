import { WebComponent } from './component.js';
import { getDataGridRowContext, type WebDataGridRowContext } from './data-grid.js';
import {
  createDefaultWebFloatingMenuConfiguration,
  floatingMenuConfigurationFromMenu,
  floatingMenuContentConfiguration,
  parseWebFloatingMenuConfiguration,
  type WebFloatingMenuConfiguration,
} from './floating-menu-model.js';
import { WebMenu, type WebMenuSettingsReference } from './menu.js';
import type {
  WebMenuAppearance,
  WebMenuBrand,
  WebMenuConfiguration,
  WebMenuItem,
  WebMenuItemEvent,
  WebMenuItemReference,
  WebMenuItemToggleEvent,
  WebMenuSearchEvent,
  WebMenuStateEvent,
} from './menu-model.js';
import {
  getRepeatingGroupCurrentRow,
  type WebRepeatingGroupCurrentRow,
} from './repeating-group.js';

export interface WebFloatingMenuContext {
  readonly anchor: HTMLElement;
  /** The innermost clicked row. Data Grid rows take precedence inside a repeating row. */
  readonly row: unknown;
  readonly rowIndex: number | undefined;
  readonly dataGridRow: WebDataGridRowContext | undefined;
  readonly repeatingRow: WebRepeatingGroupCurrentRow | undefined;
}

export interface WebFloatingMenuItemEvent extends WebMenuItemEvent {
  readonly context: WebFloatingMenuContext | null;
}

export interface WebFloatingMenuItemToggleEvent extends WebMenuItemToggleEvent {
  readonly context: WebFloatingMenuContext | null;
}

export interface WebFloatingMenuSearchEvent extends WebMenuSearchEvent {
  readonly context: WebFloatingMenuContext | null;
}

export interface WebFloatingMenuBrandEvent extends WebMenuBrand {
  readonly context: WebFloatingMenuContext | null;
}

export interface WebFloatingMenuStateEvent extends WebMenuStateEvent {
  readonly context: WebFloatingMenuContext;
}

const instances = new WeakMap<HTMLElement, WebFloatingMenu>();
const anchorTabStops = new WeakMap<HTMLElement, number>();
const nativeTriggers = 'button, a[href], input, select, textarea, summary';
const repeatingRowSelector = '.wr-repeating-group-row';
const anchorCandidates = `[data-webrad-id], ${repeatingRowSelector}`;

function isRowOfGroup(row: HTMLElement, group: HTMLElement): boolean {
  return row.matches(repeatingRowSelector) && row.parentElement?.parentElement === group;
}

function findClickedRepeatingRow(target: HTMLElement, group: HTMLElement): HTMLElement | null {
  let row = target.closest<HTMLElement>(repeatingRowSelector);
  while (row && group.contains(row)) {
    if (isRowOfGroup(row, group)) return row;
    row = row.parentElement?.closest<HTMLElement>(repeatingRowSelector) ?? null;
  }
  return null;
}

function sourceElement(source: WebComponent | HTMLElement | Event): HTMLElement | null {
  if (source instanceof WebComponent) return source.element;
  if (source instanceof HTMLElement) return source;
  if (source instanceof CustomEvent && source.detail?.anchor instanceof HTMLElement)
    return source.detail.anchor;
  let target = source.target;
  while (target instanceof Element && !(target instanceof HTMLElement))
    target = target.parentElement;
  return target instanceof HTMLElement ? target : null;
}

function eventContext(anchor: HTMLElement, source: HTMLElement): WebFloatingMenuContext {
  const dataGridRow = getDataGridRowContext(source);
  const repeatingRow = getRepeatingGroupCurrentRow(source);
  return Object.freeze({
    anchor,
    row: dataGridRow ? dataGridRow.row : repeatingRow?.value,
    rowIndex: dataGridRow ? dataGridRow.rowIndex : repeatingRow?.index,
    dataGridRow,
    repeatingRow,
  });
}

/** A Menu panel anchored to a concrete component or rendered row control. */
export class WebFloatingMenu extends WebComponent<HTMLElement> {
  readonly #menu!: WebMenu;
  readonly #itemContexts = new WeakMap<object, WebFloatingMenuContext | null>();
  #settings = createDefaultWebFloatingMenuConfiguration();
  #context: WebFloatingMenuContext | null = null;
  #anchorRow: HTMLElement | null = null;
  #offsetX = 0;
  #offsetY = 0;
  #anchorOrigin: Comment | null = null;
  #anchorRoots: readonly HTMLElement[] = [];
  #resolveAnchor: ((target: HTMLElement, componentId: string) => HTMLElement | null) | undefined;
  #frame: number | undefined;
  #intersection: IntersectionObserver | undefined;
  #anchorObserver: MutationObserver | undefined;
  #tabStops = new Set<HTMLElement>();
  #disposed = false;

  public constructor(element: HTMLElement) {
    super(element);
    const existing = instances.get(element);
    if (existing) return existing;
    instances.set(element, this);
    element.classList.add('wr-webfloatingmenu');
    element.popover = 'manual';
    element.tabIndex = -1;
    this.#menu = new WebMenu(element, {
      anchored: true,
      eventDetail: (name, detail) => this.#withContext(name, detail),
      canActivateItem: () => {
        if (!this.#context) return false;
        if (this.#hasLiveAnchor()) return true;
        this.#close(false);
        return false;
      },
      onCloseOnSelect: (detail) => {
        if (this.#itemContexts.get(detail) === this.#context) this.close();
      },
    });
    this.configuration = this.#settings;
  }

  public get configuration(): WebFloatingMenuConfiguration {
    return floatingMenuConfigurationFromMenu(
      this.#menu.configuration,
      this.#settings.anchorComponentId,
      this.#settings.anchorColumnId,
    );
  }

  public set configuration(value: WebFloatingMenuConfiguration) {
    const configuration = parseWebFloatingMenuConfiguration(value);
    this.close();
    this.#settings = configuration;
    this.#menu.configuration = floatingMenuContentConfiguration(configuration);
    this.#observeAnchorTabStops();
  }

  public override get visible(): boolean {
    return super.visible;
  }

  public override set visible(value: boolean) {
    super.visible = value;
    if (!value) this.close();
  }

  public override get enabled(): boolean {
    return super.enabled;
  }

  public override set enabled(value: boolean) {
    this.#menu.enabled = value;
    if (!value) this.close();
  }

  public get isOpen(): boolean {
    return this.#context !== null;
  }

  /** Horizontal offset from the normal anchor position in CSS pixels. */
  public get offsetX(): number {
    return this.#offsetX;
  }

  public set offsetX(value: number) {
    if (!Number.isFinite(value)) throw new RangeError('offsetX must be finite.');
    this.#offsetX = value;
  }

  /** Vertical offset from the normal anchor position in CSS pixels. */
  public get offsetY(): number {
    return this.#offsetY;
  }

  public set offsetY(value: number) {
    if (!Number.isFinite(value)) throw new RangeError('offsetY must be finite.');
    this.#offsetY = value;
  }

  public get context(): WebFloatingMenuContext | null {
    return this.#context;
  }

  public get items(): readonly WebMenuItem[] {
    return this.#menu.items;
  }

  public set items(value: readonly WebMenuItem[]) {
    this.#menu.items = value;
  }

  public get accessibleLabel(): string {
    return this.#menu.accessibleLabel;
  }
  public set accessibleLabel(value: string) {
    this.#menu.accessibleLabel = value;
  }

  public get accordion(): boolean {
    return this.#menu.accordion;
  }
  public set accordion(value: boolean) {
    this.#menu.accordion = value;
  }

  public get searchable(): boolean {
    return this.#menu.searchable;
  }
  public set searchable(value: boolean) {
    this.#menu.searchable = value;
  }

  public get searchPlaceholder(): string {
    return this.#menu.searchPlaceholder;
  }
  public set searchPlaceholder(value: string) {
    this.#menu.searchPlaceholder = value;
  }

  public get emptyText(): string {
    return this.#menu.emptyText;
  }
  public set emptyText(value: string) {
    this.#menu.emptyText = value;
  }

  public get footerText(): string {
    return this.#menu.footerText;
  }
  public set footerText(value: string) {
    this.#menu.footerText = value;
  }

  public get closeOnSelect(): boolean {
    return this.#menu.closeOnSelect;
  }
  public set closeOnSelect(value: boolean) {
    this.#menu.closeOnSelect = value;
  }

  public get orientation(): WebMenuConfiguration['orientation'] {
    return this.#menu.orientation;
  }

  public set orientation(value: WebMenuConfiguration['orientation']) {
    this.#menu.orientation = value;
  }

  public get brand(): WebMenuSettingsReference<WebMenuBrand> {
    return this.#menu.brand;
  }

  public set brand(value: WebMenuBrand) {
    this.#menu.brand = value;
  }

  public get appearance(): WebMenuSettingsReference<WebMenuAppearance> {
    return this.#menu.appearance;
  }

  public set appearance(value: WebMenuAppearance) {
    this.#menu.appearance = value;
  }

  public get searchMode(): WebMenuConfiguration['searchMode'] {
    return this.#menu.searchMode;
  }

  public set searchMode(value: WebMenuConfiguration['searchMode']) {
    this.#menu.searchMode = value;
  }

  public get themeToggle(): boolean {
    return this.#menu.themeToggle;
  }

  public set themeToggle(value: boolean) {
    this.#menu.themeToggle = value;
  }

  public get selectedItemId(): string {
    return this.#menu.selectedItemId;
  }

  public set selectedItemId(value: string) {
    this.#menu.selectedItemId = value;
  }

  public get searchText(): string {
    return this.#menu.searchText;
  }

  public set searchText(value: string) {
    this.#menu.searchText = value;
  }

  public findItem(id: string): WebMenuItemReference | undefined {
    return this.#menu.findItem(id);
  }

  public updateItem(id: string, changes: Partial<Omit<WebMenuItem, 'id'>>): void {
    this.#menu.updateItem(id, changes);
  }

  public expandItem(id: string): void {
    this.#menu.expandItem(id);
  }

  public collapseItem(id: string): void {
    this.#menu.collapseItem(id);
  }

  public toggleItem(id: string): void {
    this.#menu.toggleItem(id);
  }

  public focusItem(id: string): void {
    this.#menu.focusItem(id);
  }

  public activateItem(id: string): void {
    if (this.isOpen) this.#menu.activateItem(id);
  }

  /** Open beneath the supplied component, element or event's physical sender. */
  public open(source: WebComponent | HTMLElement | Event): void {
    const target = sourceElement(source);
    if (!target) return;
    const anchor =
      source instanceof Event && !(source instanceof CustomEvent)
        ? (target.closest<HTMLElement>('button, input, select, textarea, a[href]') ?? target)
        : target;
    this.#openAt(anchor, target);
  }

  public close(): void {
    this.#close(true);
  }

  /** The renderer resolves saved IDs in the physical page, reusable or row placement. */
  public bindAnchor(
    roots: readonly HTMLElement[],
    resolve: (target: HTMLElement, componentId: string) => HTMLElement | null,
  ): void {
    if (this.#disposed) return;
    this.#unbindAnchor();
    this.#anchorRoots = roots;
    this.#resolveAnchor = resolve;
    for (const root of roots) {
      root.addEventListener('click', this.#onAnchorActivation);
      root.addEventListener('keydown', this.#onAnchorActivation);
      root.addEventListener('webrad:grid-boolean-anchor', this.#onAnchorActivation);
    }
    this.#observeAnchorTabStops();
  }

  public override dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#close(false);
    this.#unbindAnchor();
    this.#menu.dispose();
    instances.delete(this.element);
    super.dispose();
  }

  #unbindAnchor(): void {
    for (const root of this.#anchorRoots) {
      root.removeEventListener('click', this.#onAnchorActivation);
      root.removeEventListener('keydown', this.#onAnchorActivation);
      root.removeEventListener('webrad:grid-boolean-anchor', this.#onAnchorActivation);
    }
    this.#anchorRoots = [];
    this.#resolveAnchor = undefined;
    this.#observeAnchorTabStops();
  }

  #observeAnchorTabStops(): void {
    this.#anchorObserver?.disconnect();
    this.#anchorObserver = undefined;
    this.#refreshTabStops();
    if (!this.#settings.anchorComponentId || !this.#anchorRoots.length) return;
    this.#anchorObserver = new MutationObserver((records) => {
      if (
        records.some(({ addedNodes, removedNodes }) =>
          [...addedNodes, ...removedNodes].some(
            (node) =>
              node instanceof HTMLElement &&
              (node.matches(anchorCandidates) || node.querySelector(anchorCandidates)),
          ),
        )
      )
        this.#refreshTabStops();
    });
    for (const root of this.#anchorRoots)
      this.#anchorObserver.observe(root, { childList: true, subtree: true });
  }

  #refreshTabStops(): void {
    const { anchorComponentId } = this.#settings;
    const next = new Set<HTMLElement>();
    if (anchorComponentId && this.#resolveAnchor) {
      for (const root of this.#anchorRoots) {
        for (const target of [root, ...root.querySelectorAll<HTMLElement>(anchorCandidates)]) {
          const owner = this.#resolveAnchor(target, anchorComponentId);
          if (!owner) continue;
          const type = owner.dataset.webradType;
          const receivesFocus =
            type === 'WebRepeatingGroup'
              ? isRowOfGroup(target, owner)
              : target === owner && type !== 'WebDataGrid';
          if (
            target.matches(nativeTriggers) ||
            !receivesFocus ||
            (target.hasAttribute('tabindex') && !anchorTabStops.has(target))
          )
            continue;
          next.add(target);
          if (this.#tabStops.has(target)) continue;
          target.tabIndex = 0;
          anchorTabStops.set(target, (anchorTabStops.get(target) ?? 0) + 1);
        }
      }
    }
    for (const target of this.#tabStops) {
      if (next.has(target)) continue;
      const count = anchorTabStops.get(target) ?? 1;
      if (count > 1) anchorTabStops.set(target, count - 1);
      else {
        anchorTabStops.delete(target);
        if (target.getAttribute('tabindex') === '0') target.removeAttribute('tabindex');
      }
    }
    this.#tabStops = next;
  }

  #withContext(name: string, detail: unknown): unknown {
    if (typeof detail !== 'object' || detail === null) return detail;
    if (name === 'OnItemClick') this.#itemContexts.set(detail, this.#context);
    const context = this.#itemContexts.has(detail) ? this.#itemContexts.get(detail) : this.#context;
    return { ...detail, context };
  }

  readonly #onAnchorActivation = (event: Event): void => {
    const { anchorComponentId, anchorColumnId } = this.#settings;
    if (!anchorComponentId || !this.#resolveAnchor) return;
    const target = sourceElement(event);
    if (!target || target.closest('.wr-webfloatingmenu[popover]')) return;
    const owner = this.#resolveAnchor(target, anchorComponentId);
    if (!owner) return;

    let anchor = owner;
    let source = target;
    if (owner.dataset.webradType === 'WebDataGrid') {
      if (target.closest('[data-webrad-type="WebDataGrid"]') !== owner) return;
      const cell = target.closest<HTMLElement>('[role="gridcell"]');
      if (!cell || !getDataGridRowContext(cell)) return;
      if (anchorColumnId && cell.dataset.webradDataGridColumn !== anchorColumnId) return;
      if (
        event.type === 'click' &&
        target
          .closest('.wr-data-grid-toggle, .wr-data-grid-checkbox-control')
          ?.matches('.wr-data-grid-toggle:enabled, :has(input:enabled)')
      )
        return;
      anchor = target.closest<HTMLElement>('button, input, a[href]') ?? cell;
    } else if (owner.dataset.webradType === 'WebRepeatingGroup') {
      const row = findClickedRepeatingRow(target, owner);
      if (!row) return;
      const trigger = target.closest<HTMLElement>(nativeTriggers);
      anchor = trigger && row.contains(trigger) ? trigger : row;
      source = row;
    }
    if (event instanceof KeyboardEvent) {
      // Native controls already emit click for keyboard activation.
      if (
        (owner.dataset.webradType === 'WebDataGrid'
          ? target.getAttribute('role') !== 'gridcell'
          : target !== anchor || anchor.matches(nativeTriggers)) ||
        (event.key !== 'Enter' && event.key !== ' ') ||
        event.repeat ||
        event.isComposing
      )
        return;
      event.preventDefault();
    }
    this.#openAt(anchor, source);
  };

  readonly #onOutsidePointer = (event: PointerEvent): void => {
    const target = event.target;
    if (
      target instanceof Node &&
      !this.element.contains(target) &&
      !this.#context?.anchor.contains(target)
    )
      this.#close(false);
  };

  readonly #onEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    this.close();
  };

  readonly #onFocusIn = (event: FocusEvent): void => {
    if (event.target instanceof Node && !this.element.contains(event.target)) this.#close(false);
  };

  #openAt(anchor: HTMLElement, source: HTMLElement): void {
    const document = this.element.ownerDocument;
    if (
      this.#disposed ||
      !this.enabled ||
      !this.visible ||
      !this.element.isConnected ||
      anchor.ownerDocument !== document ||
      this.element.contains(anchor) ||
      anchor.getClientRects().length === 0
    )
      return;
    const context = eventContext(anchor, source);
    if (
      this.#context?.anchor === anchor &&
      this.#context.dataGridRow === context.dataGridRow &&
      this.#context.repeatingRow === context.repeatingRow
    )
      return;
    this.#close(false);
    if (this.#disposed || this.#context || !anchor.isConnected) return;
    const modal = anchor.closest('dialog:modal');
    if (modal && !modal.contains(this.element)) {
      this.#anchorOrigin = document.createComment('Floating Menu');
      this.element.before(this.#anchorOrigin);
      modal.append(this.element);
    }
    try {
      this.element.showPopover();
    } catch (error) {
      this.#restoreOrigin();
      throw error;
    }
    this.#context = context;
    this.#anchorRow = source.closest<HTMLElement>(repeatingRowSelector);
    // Restore the panel before measuring it so the previous submenu cannot affect placement.
    this.#menu.open();
    this.#trackAnchor();
    if (this.#context !== context) return;
    const view = document.defaultView;
    if (view?.IntersectionObserver) {
      this.#intersection = new view.IntersectionObserver(([entry]) => {
        if (this.#context === context && entry && !entry.isIntersecting) this.#close(false);
      });
      this.#intersection.observe(anchor);
    }
    document.addEventListener('pointerdown', this.#onOutsidePointer, true);
    document.addEventListener('focusin', this.#onFocusIn);
    this.element.addEventListener('keydown', this.#onEscape, true);
    const first = this.element.querySelector<HTMLElement>(
      '.wr-menu-search-input, .wr-menu-item:not([aria-disabled="true"])',
    );
    (first ?? this.element).focus({ preventScroll: true });
    this.emit('OnOpen', {
      open: true,
      collapsed: false,
      context,
    } satisfies WebFloatingMenuStateEvent);
  }

  readonly #trackAnchor = (): void => {
    this.#frame = undefined;
    const view = this.element.ownerDocument.defaultView;
    const anchor = this.#context?.anchor;
    if (!view || !anchor) return;
    if (
      !this.element.matches(':popover-open') ||
      !this.#hasLiveAnchor() ||
      (this.#anchorOrigin && !this.#anchorOrigin.isConnected) ||
      anchor.getClientRects().length === 0 ||
      view.getComputedStyle(anchor).visibility !== 'visible'
    ) {
      this.#close(false);
      return;
    }
    const viewport = view.visualViewport;
    const left = (viewport?.offsetLeft ?? 0) + 8;
    const top = (viewport?.offsetTop ?? 0) + 8;
    const right = left + (viewport?.width ?? view.innerWidth) - 16;
    const bottom = top + (viewport?.height ?? view.innerHeight) - 16;
    const bounds = anchor.getBoundingClientRect();
    if (
      bounds.bottom < top - 8 ||
      bounds.top > bottom + 8 ||
      bounds.right < left - 8 ||
      bounds.left > right + 8
    ) {
      this.#close(false);
      return;
    }
    const { style } = this.element;
    style.setProperty('--wr-menu-overlay-max-width', `${Math.max(0, right - left)}px`);
    style.setProperty('--wr-menu-overlay-max-height', `${Math.max(0, bottom - top)}px`);
    style.setProperty('--wr-menu-overlay-height', style.height || '100vh');
    const { width, height } = this.element.getBoundingClientRect();
    const below = bottom - bounds.bottom;
    const above = bounds.top - top;
    const y = below < height + 6 && above > below ? bounds.top - height - 6 : bounds.bottom + 6;
    style.left = `${Math.max(left, Math.min(bounds.left + this.#offsetX, right - width))}px`;
    style.top = `${Math.max(top, Math.min(y + this.#offsetY, bottom - height))}px`;
    this.#frame = view.requestAnimationFrame(this.#trackAnchor);
  };

  #hasLiveAnchor(): boolean {
    return this.#context?.anchor.isConnected === true && this.#anchorRow?.isConnected !== false;
  }

  #restoreOrigin(): void {
    if (!this.#anchorOrigin) return;
    this.#anchorOrigin.replaceWith(this.element);
    this.#anchorOrigin = null;
  }

  #close(restoreFocus: boolean): void {
    const context = this.#context;
    if (!context) return;
    this.#context = null;
    this.#anchorRow = null;
    this.#intersection?.disconnect();
    this.#intersection = undefined;
    const document = this.element.ownerDocument;
    const hadFocus = this.element.contains(document.activeElement);
    document.removeEventListener('pointerdown', this.#onOutsidePointer, true);
    document.removeEventListener('focusin', this.#onFocusIn);
    this.element.removeEventListener('keydown', this.#onEscape, true);
    if (this.#frame !== undefined) document.defaultView?.cancelAnimationFrame(this.#frame);
    this.#frame = undefined;
    if (this.element.matches(':popover-open')) this.element.hidePopover();
    this.#restoreOrigin();
    // Refresh the shared panel after hiding it to also dismiss any horizontal flyouts.
    this.#menu.searchText = '';
    if (restoreFocus && hadFocus && context.anchor.isConnected)
      context.anchor.focus({ preventScroll: true });
    if (!this.#disposed)
      this.emit('OnClose', {
        open: false,
        collapsed: false,
        context,
      } satisfies WebFloatingMenuStateEvent);
  }
}
