import type { WebComponent, WebNonvisualComponent } from './component.js';
import { WebPanel } from './controls.js';
import { refreshTabFitContent } from './fit-content-refresh.js';
import type { RuntimeContainerLayoutMode } from './layout.js';
import { bindPageIntegrationEvents } from './page-event-hooks.js';
import {
  getRepeatingGroupCurrentRow,
  type WebRepeatingGroupCurrentRow,
} from './repeating-group.js';
import { getPageParameters } from './page-parameters.js';

export type { WebPageLoginEventDetail, WebPageLogoutEventDetail } from './restgo-page-events.js';

export interface ClosePageOptions {
  readonly remove?: boolean;
}

interface DocumentPageTitle {
  readonly applicationName: string;
  activePage: HTMLElement | null;
}

const documentPageTitles = new WeakMap<Document, DocumentPageTitle>();

function documentPageTitle(document: Document): DocumentPageTitle {
  let title = documentPageTitles.get(document);
  if (title === undefined) {
    title = {
      applicationName: document.documentElement.dataset.webradApplicationName ?? document.title,
      activePage: null,
    };
    documentPageTitles.set(document, title);
  }
  return title;
}

function floatingLayersForPage(element: HTMLElement): readonly HTMLElement[] {
  const pageId = element.dataset.webradPageId;
  if (pageId === undefined) return [];
  // Embedded pages keep their overlays beside them. Searching the document would
  // also reach another tab that holds the same page.
  const embedded = element.parentElement?.dataset.webradPageScope !== undefined;
  const roots = [element.parentElement, embedded ? null : element.ownerDocument].filter(
    (root): root is HTMLElement | Document => root !== null,
  );
  const seen = new Set<HTMLElement>();
  const layers: HTMLElement[] = [];
  for (const root of roots) {
    for (const layer of root.querySelectorAll<HTMLElement>('[data-webrad-floating-owner]')) {
      if (layer.dataset.webradFloatingOwner !== pageId || seen.has(layer)) continue;
      seen.add(layer);
      layers.push(layer);
    }
  }
  return layers;
}

/** The root container's current responsive layout mode. */
export type WebPageLayoutMode = RuntimeContainerLayoutMode;

/**
 * Shared authored-code surface for a page and one mounted reusable instance.
 * It owns only generated event disposers; the Project Model remains the source
 * of component identity and the DOM remains its runtime projection.
 */
export class WebComponentScope extends WebPanel {
  readonly #generatedBindings = new Set<() => void>();
  readonly #components: ReadonlyMap<string, WebComponent> | undefined;

  public constructor(element: HTMLElement, components?: ReadonlyMap<string, WebComponent>) {
    super(element);
    this.#components = components;
  }

  /** Resolves a physical runtime component ID inside this authored scope. */
  public requireComponentElement(componentId: string): HTMLElement {
    if (this.element.dataset.webradId === componentId) return this.element;
    const fromMountedComponents = this.#components?.get(componentId);
    if (fromMountedComponents !== undefined) return fromMountedComponents.element;
    for (const candidate of this.element.querySelectorAll<HTMLElement>('[data-webrad-id]')) {
      if (candidate.dataset.webradId === componentId) return candidate;
    }
    const outsideScope = this.findComponentElementOutsideScope(componentId);
    if (outsideScope !== undefined) return outsideScope;
    throw new Error(`Component element "${componentId}" was not found in "${this.name}".`);
  }

  /** Page scopes extend this to search their viewport-owned floating layer. */
  protected findComponentElementOutsideScope(componentId: string): HTMLElement | undefined {
    void componentId;
    return undefined;
  }

  /** Binds a registered event to a method on the authored scope. */
  protected bindGeneratedEvent(
    component: WebComponent | WebNonvisualComponent,
    eventName: string,
    handlerName: string,
    currentRow?: unknown,
  ): () => void {
    const unbind = component.bindEvent(eventName, (sender, event) => {
      const handler = Reflect.get(this, handlerName);
      if (typeof handler !== 'function') return;
      const row =
        currentRow ??
        ('element' in sender && sender.element instanceof HTMLElement
          ? getRepeatingGroupCurrentRow(sender.element)
          : undefined);
      return Reflect.apply(handler, this, [sender, event, row]) as void | Promise<void>;
    });
    const dispose = (): void => {
      unbind();
      this.#generatedBindings.delete(dispose);
    };
    this.#generatedBindings.add(dispose);
    if (component === this) this.onRootGeneratedEventBound(eventName);
    return dispose;
  }

  /** Binds calculation after row values are applied and before the next paint. */
  protected bindGeneratedRowCalculation(
    component: WebComponent,
    handlerName: string,
    currentRow: WebRepeatingGroupCurrentRow,
    primaryValue: {
      readonly property: string;
      readonly kind: 'string' | 'number' | 'boolean' | 'icon';
    } | null,
  ): () => void {
    const unbind = this.bindGeneratedEvent(component, 'OnCalcRow', handlerName, currentRow);
    let active = true;
    let calculating = false;
    let revision = 0;
    const calculate = (): void => {
      if (!active || calculating) return;
      calculating = true;
      let acceptingValue = true;
      try {
        const currentValue =
          primaryValue === null
            ? undefined
            : (Reflect.get(component, primaryValue.property) as unknown);
        const valueKind = primaryValue?.kind === 'icon' ? 'string' : primaryValue?.kind;
        if (primaryValue !== null && typeof currentValue !== valueKind)
          throw new TypeError(`OnCalcRow requires a ${primaryValue.kind} primary property.`);
        const detail =
          primaryValue === null
            ? { rowIndex: currentRow.index }
            : {
                rowIndex: currentRow.index,
                value: currentValue,
                setValue: (value: unknown): void => {
                  if (!acceptingValue || !active) return;
                  if (typeof value !== valueKind)
                    throw new TypeError(`OnCalcRow setValue expects ${primaryValue.kind}.`);
                  if (!Reflect.set(component, primaryValue.property, value))
                    throw new TypeError('OnCalcRow primary property is not writable.');
                },
              };
        component.emit('OnCalcRow', detail);
      } finally {
        acceptingValue = false;
        calculating = false;
      }
    };
    const onBindingsChanged = (): void => {
      revision += 1;
      calculate();
    };
    component.element.addEventListener('webrad:row-bindings-change', onBindingsChanged);
    const initialRevision = revision;
    queueMicrotask(() => {
      if (active && revision === initialRevision) calculate();
    });
    const dispose = (): void => {
      if (!active) return;
      active = false;
      component.element.removeEventListener('webrad:row-bindings-change', onBindingsChanged);
      unbind();
      this.#generatedBindings.delete(dispose);
    };
    this.#generatedBindings.add(dispose);
    return dispose;
  }

  /** Allows mounted authored scopes to observe registered root events. */
  protected onRootGeneratedEventBound(eventName: string): void {
    void eventName;
  }

  public override dispose(): void {
    for (const dispose of [...this.#generatedBindings]) dispose();
    super.dispose();
  }
}

/**
 * Authored-code scope for one physical placement of a reusable definition.
 * A definition can be used many times, and each placement gets its own class
 * instance, component wrappers, event subscriptions, and mutable state.
 */
export class WebReusableElementInstance extends WebComponentScope {
  readonly #componentIds: ReadonlyMap<string, string>;
  #restGoEvents: (() => void) | undefined;

  public constructor(
    element: HTMLElement,
    public readonly instanceId: string,
    components: ReadonlyMap<string, WebComponent>,
    componentIds: ReadonlyMap<string, string>,
  ) {
    super(element, components);
    this.#componentIds = componentIds;
  }

  /**
   * User-facing name of the page that contains this physical placement.
   * Unlike `name`, this remains the host page name when a reusable definition
   * is placed more than once or inside another reusable definition.
   */
  public get pageName(): string {
    return this.element.dataset.webradPageName ?? '';
  }

  /** Resolves a stable definition-component ID for this physical placement. */
  public componentId(templateComponentId: string): string {
    const componentId = this.#componentIds.get(templateComponentId);
    if (componentId === undefined) {
      throw new Error(
        `Reusable component "${this.name}" has no mounted component "${templateComponentId}".`,
      );
    }
    return componentId;
  }

  protected override onRootGeneratedEventBound(eventName: string): void {
    if (eventName === 'OnLogin' || eventName === 'OnLogout' || eventName === 'OnUnauthenticated')
      this.#restGoEvents ??= bindPageIntegrationEvents(this);
  }

  public override dispose(): void {
    this.#restGoEvents?.();
    this.#restGoEvents = undefined;
    super.dispose();
  }
}

export class WebPage<Parameters extends object = object> extends WebComponentScope {
  readonly #documentTitle: DocumentPageTitle;
  #created = false;
  #restGoEvents: (() => void) | undefined;

  public constructor(element: HTMLElement, components?: ReadonlyMap<string, WebComponent>) {
    super(element, components);
    this.#documentTitle = documentPageTitle(element.ownerDocument);
  }

  /** Compiled application-relative route path, configured before publication. */
  public get routePath(): string {
    return this.element.dataset.webradRoutePath ?? '';
  }

  /** Validated, immutable inputs for this physical page activation. */
  public get params(): Readonly<Parameters> {
    return getPageParameters(this.element) as unknown as Readonly<Parameters>;
  }

  /** Browser tab title; blank values retain the application's original title. */
  public get browserTitle(): string {
    return this.element.dataset.webradBrowserTitle ?? '';
  }

  public set browserTitle(value: string) {
    // The renderer and authored page class wrap the same root element.
    this.element.dataset.webradBrowserTitle = value;
    this.#applyBrowserTitle();
  }

  #applyBrowserTitle(): void {
    if (
      this.#documentTitle.activePage === this.element &&
      this.visible &&
      this.element.isConnected
    ) {
      this.element.ownerDocument.title =
        this.browserTitle.trim() || this.#documentTitle.applicationName;
    }
  }

  #deactivateBrowserTitle(): void {
    if (this.#documentTitle.activePage === this.element) this.#documentTitle.activePage = null;
  }

  #stopRestGoEvents(): void {
    this.#restGoEvents?.();
    this.#restGoEvents = undefined;
  }

  public get layoutMode(): WebPageLayoutMode {
    const layout = this.element.dataset.webradLayout;
    return layout === 'align-to-parent' || layout === 'row' || layout === 'column'
      ? layout
      : 'fixed';
  }

  public set layoutMode(value: WebPageLayoutMode) {
    this.element.dataset.webradLayout = value;
    if (value === 'row' || value === 'column') {
      this.element.dataset.webradLayoutDisplay = 'flex';
      if (!this.element.hidden) this.element.style.setProperty('display', 'flex', 'important');
      this.element.style.setProperty('flex-direction', value, 'important');
      return;
    }
    delete this.element.dataset.webradLayoutDisplay;
    this.element.style.removeProperty('display');
    this.element.style.removeProperty('flex-direction');
  }

  public override show(): void {
    super.show();
    this.#documentTitle.activePage = this.element;
    this.#applyBrowserTitle();
    this.#restGoEvents ??= bindPageIntegrationEvents(this);
    for (const layer of floatingLayersForPage(this.element)) layer.hidden = false;
    if (!this.#created) {
      this.#created = true;
      this.emit('OnCreate');
    }
    const panel = this.element.parentElement;
    if (panel?.dataset.webradPageScope !== undefined) refreshTabFitContent(panel);
    this.emit('OnShow');
  }

  public close(options: ClosePageOptions = {}): void {
    this.#deactivateBrowserTitle();
    this.#stopRestGoEvents();
    this.emit('OnHide');
    if (options.remove === true) {
      const floatingLayers = floatingLayersForPage(this.element);
      this.element.remove();
      for (const layer of floatingLayers) layer.remove();
    } else {
      this.hide();
    }
  }

  public override hide(): void {
    this.#deactivateBrowserTitle();
    this.#stopRestGoEvents();
    super.hide();
    for (const layer of floatingLayersForPage(this.element)) layer.hidden = true;
  }

  protected override findComponentElementOutsideScope(
    componentId: string,
  ): HTMLElement | undefined {
    for (const layer of floatingLayersForPage(this.element)) {
      for (const candidate of layer.querySelectorAll<HTMLElement>('[data-webrad-id]')) {
        if (candidate.dataset.webradId === componentId) return candidate;
      }
    }
    return undefined;
  }

  public override dispose(): void {
    this.#deactivateBrowserTitle();
    this.#stopRestGoEvents();
    for (const layer of floatingLayersForPage(this.element)) layer.remove();
    super.dispose();
  }
}
