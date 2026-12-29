import { WebLine, projectLine } from './line.js';
import { WebToast } from './toast.js';
import { WebMessageDialog, projectMessageDialogSettings } from './message-dialog.js';
import { WebCrudToolbar } from './crud-toolbar.js';
import { normalizeLabelTextWrap } from './visual.js';
import { projectWebMenuLayout, reusableMenuNode } from './menu-layout.js';
import { bindReusableMenuLayout } from './reusable-menu-layout.js';
import { bindMenuSpaceReservation, type MenuReservationEntry } from './menu-reservation.js';
import { WebProgressBar, projectProgressBar } from './progress-bar.js';
import { WebPageTabs, type WebPageTabsConfiguration } from './page-tabs.js';
import { WebIcon, projectIcon } from './icon.js';
import { WebHtml } from './html.js';
import { WebDate, configureWebDate } from './date.js';
import { configureWebEdit } from './edit.js';
import { WebMenu } from './menu.js';
import { WebFloatingMenu } from './floating-menu.js';
import {
  createDefaultWebFloatingMenuConfiguration,
  parseWebFloatingMenuConfiguration,
} from './floating-menu-model.js';
import { WebLogin } from './login.js';
import { createDefaultWebLoginConfiguration, parseWebLoginConfiguration } from './login-model.js';
import { createDefaultWebMenuConfiguration, parseWebMenuConfiguration } from './menu-model.js';
import { WebComponent } from './component.js';
import {
  WebToggle,
  WebButton,
  WebCheckBox,
  WebComboBox,
  WebEdit,
  WebImage,
  WebLabel,
  WebListBox,
  WebPanel,
  WebGroup,
  WebPopup,
  WebReusableElement,
  WebTextArea,
  type WebImageObjectFit,
  type WebSelectItem,
} from './controls.js';
import { WebPage } from './page.js';
import { WebDataGrid, normalizeWebDataGridConfiguration } from './data-grid.js';
import { WebCharts } from './charts.js';
import { normalizeWebChartsConfiguration } from './charts-data.js';
import {
  WebRepeatingGroup,
  applyCurrentRowBindings,
  bindRepeatingGroupRowContext,
  normalizeWebRepeatingGroupConfiguration,
  projectRepeatingGroupRowStyle,
  type WebRepeatingGroupConfiguration,
  type WebRepeatingGroupRow,
} from './repeating-group.js';
import { WebVideoPlayer } from './video-player.js';
import {
  normalizeVideoPlayerSource,
  type WebVideoPlayerObjectFit,
  type WebVideoPlayerAspectRatio,
} from './video-player-types.js';
import { normalizeWebComboBoxConfiguration } from './combo-box-data.js';
import { createWebRadIconElement, isWebRadIconName } from './icons.js';
import {
  applyRuntimeContainerLayout,
  applyRuntimeLayout,
  isFloatingLayoutNode,
  getFloatingPanelAlignment,
  bindRuntimeFitContent,
  normalizeWebAspectRatio,
  resolveRuntimeContainerLayout,
  type RuntimeFitContentBinding,
  type RuntimeComponentLayout,
  type RuntimeContainerLayout,
} from './layout.js';
import {
  projectComponentVisual,
  readBooleanProperty,
  readIntegerProperty,
  readStringProperty,
  readStringListProperty,
  tokenizeTailwindClasses,
  type RuntimeComponentStyle,
  PANEL_BACKGROUND_SIZES,
  PANEL_BACKGROUND_POSITIONS,
  PANEL_BACKGROUND_REPEATS,
} from './visual.js';

function applyFloatingProperties(component: WebPanel, node: RuntimeComponentNode): void {
  component.floatingAlignment = getFloatingPanelAlignment(node);
  component.placement =
    readStringProperty(node, 'placement') === 'floating' ? 'floating' : 'in-flow';
  const horizontalAnchor = readStringProperty(node, 'floatingHorizontalAnchor');
  component.floatingHorizontalAnchor =
    horizontalAnchor === 'center' || horizontalAnchor === 'right' ? horizontalAnchor : 'left';
  const verticalAnchor = readStringProperty(node, 'floatingVerticalAnchor');
  component.floatingVerticalAnchor =
    verticalAnchor === 'center' || verticalAnchor === 'bottom' ? verticalAnchor : 'top';
  const zIndex = node.props.floatingZIndex;
  component.floatingZIndex = typeof zIndex === 'number' && Number.isFinite(zIndex) ? zIndex : 100;
}

export interface RuntimeBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface RuntimeComponentNode {
  readonly id: string;
  /** Stable source-node identity when this node was expanded from a reusable definition. */
  readonly templateId?: string;
  /** Authored identity before a repeating row receives a physical scope. */
  readonly repeatingTemplateId?: string;
  /** True only for the definition root mounted inside a reusable instance. */
  readonly reusableRoot?: boolean;
  /** Stable reusable-definition ID that owns this expanded definition node. */
  readonly reusableDefinitionId?: string;
  /** Physical wrapper ID that owns this expanded definition node. */
  readonly reusableInstanceId?: string;
  readonly type: string;
  readonly name: string;
  readonly parentId: string | null;
  /** Instance-owned responsive layout. */
  readonly layout: RuntimeComponentLayout;
  readonly bounds: RuntimeBounds;
  readonly props: Readonly<Record<string, unknown>>;
  readonly children: readonly string[];
  /** Resolved at compile time so generated apps do not ship a Tailwind runtime. */
  readonly styleClassName?: string;
  readonly embeddedStyleCatalog?: readonly RuntimeComponentStyle[];
  readonly menuEmbedded?: boolean;
}

/** Browser-safe reusable definition supplied by the compiler alongside a page. */
export interface RuntimeReusableElementModel {
  readonly id: string;
  readonly name: string;
  readonly caption: string;
  readonly width: number;
  readonly height: number;
  readonly components: readonly RuntimeComponentNode[];
  readonly rootComponentId: string;
}

export interface RuntimePageModel {
  readonly id: string;
  readonly name: string;
  readonly caption: string;
  readonly width: number;
  readonly height: number;
  readonly components: readonly RuntimeComponentNode[];
  readonly rootComponentId: string;
  /** Definitions are expanded into each placement at mount time. */
  readonly reusableElements?: readonly RuntimeReusableElementModel[];
}

export interface RuntimeComponentAdapter<T extends WebComponent = WebComponent> {
  readonly createElement: (document: Document, node: RuntimeComponentNode) => HTMLElement;
  readonly createComponent: (element: HTMLElement, node: RuntimeComponentNode) => T;
  readonly applyProperties?: (component: T, node: RuntimeComponentNode) => void;
  /**
   * Optional structural host for child components. This keeps composite
   * browser controls free to own a shell around their child layout surface.
   */
  readonly getChildrenHost?: (component: T, node: RuntimeComponentNode) => HTMLElement;
  /** False for browser-owned overlays that must not receive page layout CSS. */
  readonly participatesInLayout?: boolean;
  /** Release resources when a mounted page or row is removed. */
  readonly disposeOnUnmount?: boolean;
}

function buttonElement(element: HTMLElement): HTMLButtonElement {
  if (!(element instanceof HTMLButtonElement)) throw new TypeError('Expected a button element.');
  return element;
}

function textAreaElement(element: HTMLElement): HTMLTextAreaElement {
  if (!(element instanceof HTMLTextAreaElement))
    throw new TypeError('Expected a textarea element.');
  return element;
}

function selectElement(element: HTMLElement): HTMLSelectElement {
  if (!(element instanceof HTMLSelectElement)) throw new TypeError('Expected a select element.');
  return element;
}

function imageElement(element: HTMLElement): HTMLImageElement {
  if (!(element instanceof HTMLImageElement)) throw new TypeError('Expected an image element.');
  return element;
}

function selectItems(node: RuntimeComponentNode): readonly (string | WebSelectItem)[] {
  const items = node.props.items;
  const values = readStringListProperty(node, 'values');
  if (!Array.isArray(items)) return [];
  return items.flatMap((item, index): readonly (string | WebSelectItem)[] => {
    if (typeof item === 'string') return [{ label: item, value: values[index] ?? item }];
    if (typeof item !== 'object' || item === null) return [];
    const value = Reflect.get(item, 'value');
    const label = Reflect.get(item, 'label');
    const disabled = Reflect.get(item, 'disabled');
    if (typeof value !== 'string' || typeof label !== 'string') return [];
    return [{ value, label, disabled: typeof disabled === 'boolean' ? disabled : undefined }];
  });
}

export class RuntimeComponentRegistry {
  readonly #adapters = new Map<string, RuntimeComponentAdapter>();

  public register<T extends WebComponent>(type: string, adapter: RuntimeComponentAdapter<T>): this {
    if (this.#adapters.has(type))
      throw new Error(`Runtime component "${type}" is already registered.`);
    const applyProperties = adapter.applyProperties;
    const getChildrenHost = adapter.getChildrenHost;
    this.#adapters.set(type, {
      createElement: adapter.createElement,
      createComponent: adapter.createComponent,
      ...(adapter.participatesInLayout === false ? { participatesInLayout: false } : {}),
      ...(adapter.disposeOnUnmount === true ? { disposeOnUnmount: true } : {}),
      ...(getChildrenHost === undefined
        ? {}
        : {
            getChildrenHost: (component, node) => getChildrenHost(component as T, node),
          }),
      applyProperties:
        applyProperties === undefined
          ? undefined
          : (component, node) => {
              applyProperties(component as T, node);
            },
    });
    return this;
  }

  public has(type: string): boolean {
    return this.#adapters.has(type);
  }

  public require(type: string): RuntimeComponentAdapter {
    const adapter = this.#adapters.get(type);
    if (adapter === undefined) throw new Error(`No runtime adapter is registered for "${type}".`);
    return adapter;
  }

  public create(
    document: Document,
    node: RuntimeComponentNode,
    menuFactories?: ReadonlyMap<string, RuntimeMenuFactory>,
  ): WebComponent {
    const adapter = this.require(node.type);
    const element = adapter.createElement(document, node);
    const menuId = node.type === 'WebMenu' ? node.props.menuDefinitionId : undefined;
    const menuFactory = typeof menuId === 'string' ? menuFactories?.get(menuId) : undefined;
    if (typeof menuId === 'string' && !menuFactory)
      throw new Error(`No factory is registered for Menu definition "${menuId}".`);
    const component = menuFactory
      ? WebMenu.createDefinition(element, menuFactory, (menu) =>
          adapter.applyProperties?.(menu, node),
        )
      : adapter.createComponent(element, node);
    if (!menuFactory) adapter.applyProperties?.(component, node);
    return component;
  }
}

function applyCommon(
  component: WebComponent,
  node: RuntimeComponentNode,
  options: { readonly participatesInLayout?: boolean } = {},
): void {
  const { element } = component;
  const visual = projectComponentVisual(node);
  element.dataset.webradId = node.id;
  if (node.templateId !== undefined) element.dataset.webradTemplateId = node.templateId;
  if (node.repeatingTemplateId !== undefined)
    element.dataset.webradRepeatingTemplateId = node.repeatingTemplateId;
  element.dataset.webradName = node.name;
  element.dataset.webradType = node.type;
  component.currentRowBindings = Array.isArray(node.props.currentRowBindings)
    ? node.props.currentRowBindings.flatMap((binding: unknown) => {
        if (typeof binding !== 'object' || binding === null) return [];
        const property = Reflect.get(binding, 'property') as unknown;
        const fieldPath = Reflect.get(binding, 'fieldPath') as unknown;
        return typeof property === 'string' && typeof fieldPath === 'string'
          ? [{ property, fieldPath }]
          : [];
      })
    : [];
  element.classList.add(
    ...visual.classNames,
    ...tokenizeTailwindClasses(node.styleClassName ?? ''),
  );
  component.width = node.bounds.width;
  component.height = node.bounds.height;
  if (visual.style.margin !== undefined) element.style.margin = visual.style.margin;
  for (const name of ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const) {
    const value = visual.style[name];
    if (value !== undefined) element.style[name] = value;
  }
  // A selected Tailwind style owns paint unless the Inspector explicitly
  // overrides it. Layout is applied after the hierarchy exists.
  if (node.styleClassName === undefined) {
    component.backgroundColor = visual.style.backgroundColor ?? '';
    component.color = visual.style.color ?? '';
    component.borderColor = visual.style.borderColor ?? '';
    element.style.borderStyle = visual.style.borderStyle ?? '';
    element.style.borderWidth = visual.style.borderWidth ?? '';
  } else if (Array.isArray(node.props.webradPaintOverrides)) {
    if (node.props.webradPaintOverrides.includes('backgroundColor')) {
      component.backgroundColor = visual.style.backgroundColor ?? '';
      element.style.backgroundImage = 'none';
    }
    if (node.props.webradPaintOverrides.includes('color'))
      component.color = visual.style.color ?? '';
    if (node.props.webradPaintOverrides.includes('borderColor'))
      component.borderColor = visual.style.borderColor ?? '';
  }
  if (node.parentId !== null && options.participatesInLayout !== false) {
    // Preserve the historic registry.create() behavior for callers that create
    // a standalone node. mountPage() replaces this legacy fallback with the
    // responsive projection below.
    element.style.position = 'absolute';
    component.x = node.bounds.x;
    component.y = node.bounds.y;
  }
  component.collapseWhenHidden = visual.collapseWhenHidden;
  component.visible = visual.visible;
  component.enabled = visual.enabled;
  if (visual.tabIndex !== undefined) component.tabIndex = visual.tabIndex;
  if (visual.title !== undefined) element.title = visual.title;
}

function isPageTabsConfiguration(value: unknown): value is WebPageTabsConfiguration {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { tabs?: unknown }).tabs) &&
    (value as { tabs: readonly unknown[] }).tabs.every(
      (tab) =>
        typeof tab === 'object' &&
        tab !== null &&
        typeof (tab as { key?: unknown }).key === 'string' &&
        typeof (tab as { pageId?: unknown }).pageId === 'string' &&
        typeof (tab as { caption?: unknown }).caption === 'string' &&
        typeof (tab as { closable?: unknown }).closable === 'boolean',
    )
  );
}

function elementFactory(tagName: string): RuntimeComponentAdapter['createElement'] {
  return (document) => document.createElement(tagName);
}

function popupChildrenHost(component: WebPopup): HTMLElement {
  const host = component.element.querySelector<HTMLElement>('[data-webrad-popup-children]');
  if (host === null) throw new Error('WebPopup did not create its child layout host.');
  return host;
}

export const runtimeComponentRegistry = new RuntimeComponentRegistry();

const mountedPackageComponents = new WeakMap<HTMLElement, WebComponent>();

/** Registers a browser component supplied by an installed package. */
export function registerPackageComponent<T extends WebComponent>(
  type: string,
  Component: new (element: HTMLElement) => T,
  properties: readonly Extract<keyof T, string>[],
  defaults: Readonly<Record<string, unknown>>,
): void {
  runtimeComponentRegistry.register<T>(type, {
    createElement: elementFactory('div'),
    createComponent: (element) => {
      const component = new Component(element);
      if (!(component instanceof WebComponent) || component.element !== element)
        throw new TypeError(`${type} must extend WebComponent and use the supplied element.`);
      mountedPackageComponents.set(element, component);
      return component;
    },
    applyProperties: (component, node) => {
      applyCommon(component, node);
      for (const property of properties) {
        const value = Object.hasOwn(node.props, property)
          ? node.props[property]
          : defaults[property];
        if (!(property in component) || !Reflect.set(component, property, structuredClone(value)))
          throw new TypeError(`Cannot set ${type}.${property}.`);
      }
    },
    disposeOnUnmount: true,
  });
}

/** Returns the package instance already mounted for this element. */
export function getMountedPackageComponent<T extends WebComponent>(element: HTMLElement): T {
  const component = mountedPackageComponents.get(element);
  if (component === undefined) throw new Error('The packaged component has not been mounted.');
  return component as T;
}

runtimeComponentRegistry
  .register<WebLogin>('WebLogin', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebLogin(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.styleCatalog = node.embeddedStyleCatalog ?? [];
      component.configuration =
        node.props.configuration === undefined
          ? createDefaultWebLoginConfiguration()
          : parseWebLoginConfiguration(node.props.configuration);
    },
  })
  .register<WebMenu>('WebMenu', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebMenu(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.element.dataset.menuPreferredWidth = String(node.bounds.width);
      component.floatingHorizontalAnchor =
        node.props.floatingHorizontalAnchor === 'right' ||
        node.props.floatingHorizontalAnchor === 'center'
          ? node.props.floatingHorizontalAnchor
          : 'left';
      component.floatingVerticalAnchor =
        node.props.floatingVerticalAnchor === 'bottom' ||
        node.props.floatingVerticalAnchor === 'center'
          ? node.props.floatingVerticalAnchor
          : 'top';
      component.configuration =
        node.props.configuration === undefined
          ? createDefaultWebMenuConfiguration()
          : parseWebMenuConfiguration(node.props.configuration);
    },
  })
  .register<WebFloatingMenu>('WebFloatingMenu', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebFloatingMenu(element),
    participatesInLayout: false,
    disposeOnUnmount: true,
    applyProperties: (component, node) => {
      applyCommon(component, node, { participatesInLayout: false });
      component.offsetX = typeof node.props.offsetX === 'number' ? node.props.offsetX : 0;
      component.offsetY = typeof node.props.offsetY === 'number' ? node.props.offsetY : 0;
      component.configuration =
        node.props.configuration === undefined
          ? createDefaultWebFloatingMenuConfiguration()
          : parseWebFloatingMenuConfiguration(node.props.configuration);
    },
  })
  .register<WebIcon>('WebIcon', {
    createElement: elementFactory('button'),
    createComponent: (element) => new WebIcon(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      const state = projectIcon(node.props);
      component.icon = state.icon;
      component.mode = state.mode;
      component.accessibleLabel = state.accessibleLabel;
      component.strokeWidth = state.strokeWidth;
    },
  })
  .register<WebPage>('WebPage', {
    createElement: elementFactory('section'),
    createComponent: (element) => new WebPage(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.element.setAttribute('role', 'application');
      component.caption = readStringProperty(node, 'caption', node.name);
      component.browserTitle = readStringProperty(node, 'browserTitle');
      component.element.dataset.webradRoutePath = '/' + node.name.toLowerCase();
    },
  })
  .register<WebPanel>('WebPanel', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebPanel(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.aspectRatio = normalizeWebAspectRatio(node.props.aspectRatio);
      applyFloatingProperties(component, node);
      component.element.dataset.webradPanelStyled = String(node.styleClassName !== undefined);
      component.caption = readStringProperty(node, 'caption');
      component.backgroundSize =
        PANEL_BACKGROUND_SIZES.find((value) => value === node.props.backgroundSize) ?? 'cover';
      component.backgroundPosition =
        PANEL_BACKGROUND_POSITIONS.find((value) => value === node.props.backgroundPosition) ??
        'center';
      component.backgroundRepeat =
        PANEL_BACKGROUND_REPEATS.find((value) => value === node.props.backgroundRepeat) ??
        'no-repeat';
      component.backgroundImage = readStringProperty(node, 'backgroundImage');
      if (
        node.styleClassName !== undefined &&
        Array.isArray(node.props.webradPaintOverrides) &&
        node.props.webradPaintOverrides.includes('backgroundColor') &&
        component.backgroundImage.trim() === ''
      )
        component.element.style.backgroundImage = 'none';
      component.progressValue =
        typeof node.props.progressValue === 'number' && Number.isFinite(node.props.progressValue)
          ? node.props.progressValue
          : 0;
      component.progressEnabled = readBooleanProperty(node, 'progressEnabled', false);
    },
  })
  .register<WebGroup>('WebGroup', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebGroup(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.aspectRatio = normalizeWebAspectRatio(node.props.aspectRatio);
      component.caption = readStringProperty(node, 'caption', node.name);
    },
  })
  .register<WebToast>('WebToast', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebToast(element),
    participatesInLayout: false,
    disposeOnUnmount: true,
    applyProperties: (component, node) => {
      applyCommon(component, node, { participatesInLayout: false });
      component.element.classList.add('wr-toast-host');
      Object.assign(component.element.style, {
        background: 'transparent',
        border: '0',
        boxShadow: 'none',
        padding: '0',
      });
      component.duration = readIntegerProperty(node, 'duration', 4000);
      const position = readStringProperty(node, 'position', 'top-right');
      try {
        component.position = position as WebToast['position'];
      } catch {
        component.position = 'top-right';
      }
      for (const [state, property] of [
        ['sucess', 'sucessIcon'],
        ['alert', 'alertIcon'],
        ['danger', 'dangerIcon'],
        ['notifier', 'notifierIcon'],
      ] as const) {
        const value = node.props[state + 'Icon'];
        if (value === '' || isWebRadIconName(value)) component[property] = value;
      }
    },
  })
  .register<WebMessageDialog>('WebMessageDialog', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebMessageDialog(element),
    participatesInLayout: false,
    disposeOnUnmount: true,
    applyProperties: (component, node) => {
      applyCommon(component, node, { participatesInLayout: false });
      Object.assign(component, projectMessageDialogSettings(node.props));
    },
  })
  .register<WebPopup>('WebPopup', {
    createElement: elementFactory('dialog'),
    createComponent: (element) => new WebPopup(element),
    getChildrenHost: (component) => popupChildrenHost(component),
    participatesInLayout: false,
    applyProperties: (component, node) => {
      applyCommon(component, node, { participatesInLayout: false });
      component.element.setAttribute('aria-label', node.name);
      component.modal = readBooleanProperty(node, 'modal', true);
    },
  })
  .register<WebReusableElement>('WebReusableElement', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebReusableElement(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.caption = readStringProperty(node, 'caption');
      component.reusableElementId = readStringProperty(node, 'reusableElementId');
      applyFloatingProperties(component, node);
      component.element.dataset.webradReusableInstance = 'true';
    },
  })
  .register<WebLabel>('WebLabel', {
    createElement: (document) => {
      const element = document.createElement('span');
      const textContent = document.createElement('span');
      textContent.dataset.webradTextContent = '';
      element.append(textContent);
      return element;
    },
    createComponent: (element) => new WebLabel(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.element.dataset.webradLabelFitHeight = String(
        node.layout.item.height === 'fit-content',
      );
      component.caption = readStringProperty(
        node,
        'caption',
        readStringProperty(node, 'text', node.name),
      );
      if (node.props.textWrap !== undefined) {
        component.textWrap = normalizeLabelTextWrap(node.props.textWrap);
      }
      component.autoSize = readBooleanProperty(node, 'autoSize');
    },
  })
  .register<WebHtml>('WebHtml', {
    createElement: elementFactory('iframe'),
    createComponent: (element) => new WebHtml(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.aspectRatio = normalizeWebAspectRatio(node.props.aspectRatio);
      component.title = readStringProperty(node, 'title', 'HTML content');
      component.html = readStringProperty(node, 'html');
    },
  })
  .register<WebDate>('WebDate', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebDate(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      configureWebDate(component, node.props, node.name);
    },
  })
  .register<WebEdit>('WebEdit', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebEdit(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      configureWebEdit(component, node.props);
    },
  })
  .register<WebTextArea>('WebTextArea', {
    createElement: elementFactory('textarea'),
    createComponent: (element) => new WebTextArea(textAreaElement(element)),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.element.toggleAttribute(
        'data-webrad-textarea-fit-height',
        node.layout?.item.height === 'fit-content',
      );
      component.value = readStringProperty(node, 'value');
      component.placeholder = readStringProperty(node, 'placeholder');
      component.readOnly = readBooleanProperty(node, 'readOnly');
      component.spellCheck = readBooleanProperty(node, 'spellCheck', true);
      const rows = readIntegerProperty(node, 'rows');
      if (rows !== undefined && rows > 0) {
        component.rows = rows;
      }
    },
  })
  .register<WebButton>('WebButton', {
    createElement: (document, node) => {
      const element = document.createElement('button');
      element.type = 'button';
      const requestedIcon = readStringProperty(node, 'icon', 'add');
      const icon = createWebRadIconElement(
        document,
        isWebRadIconName(requestedIcon) ? requestedIcon : 'add',
      );
      icon.classList.add('wr-button-icon');
      icon.dataset.webradButtonIcon = '';
      const textContent = document.createElement('span');
      textContent.dataset.webradTextContent = '';
      textContent.classList.add('wr-button-text');
      element.append(icon, textContent);
      return element;
    },
    createComponent: (element) => new WebButton(buttonElement(element)),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      const requestedIcon = readStringProperty(node, 'icon', 'add');
      component.icon = isWebRadIconName(requestedIcon) ? requestedIcon : 'add';
      component.caption = readStringProperty(node, 'caption', node.name);
    },
  })
  .register<WebCheckBox>('WebCheckBox', {
    createElement: (document) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      const caption = document.createElement('span');
      caption.dataset.webradCheckboxCaption = '';
      caption.dataset.webradTextContent = '';
      label.append(input, caption);
      return label;
    },
    createComponent: (element) => new WebCheckBox(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.caption = readStringProperty(node, 'caption', node.name);
      component.checked = readBooleanProperty(node, 'checked');
    },
  })
  .register<WebToggle>('WebToggle', {
    createElement: (document, node) => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', node.name);
      const track = document.createElement('span');
      track.className = 'wr-toggle-track';
      track.setAttribute('aria-hidden', 'true');
      const thumb = document.createElement('span');
      thumb.className = 'wr-toggle-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      button.append(track, thumb);
      return button;
    },
    createComponent: (element) => new WebToggle(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.checked = readBooleanProperty(node, 'checked');
    },
  })
  .register<WebLine>('WebLine', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebLine(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      const state = projectLine(node.props);
      component.orientation = state.orientation;
      component.caption = state.caption;
      component.icon = state.icon;
      component.accessibleLabel = state.accessibleLabel;
    },
  })
  .register<WebProgressBar>('WebProgressBar', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebProgressBar(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      const state = projectProgressBar(node.props);
      component.setRange(state.min, state.max);
      component.value = state.value;
      component.format = state.format;
      component.showValue = state.showValue;
    },
  })
  .register<WebPageTabs>('WebPageTabs', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebPageTabs(element),
    disposeOnUnmount: true,
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.closable = readBooleanProperty(node, 'closable', true);
      component.openMenuInTabs = readBooleanProperty(node, 'openMenuInTabs', true);
      component.openHostMenuInTabs = readBooleanProperty(node, 'openHostMenuInTabs', true);
      component.navigateInTabs = readBooleanProperty(node, 'navigateInTabs', true);
      component.persistTabs = readBooleanProperty(node, 'persistTabs', true);
      component.syncUrl = readBooleanProperty(node, 'syncUrl', true);
      const configuration = isPageTabsConfiguration(node.props.tabsConfig)
        ? node.props.tabsConfig
        : undefined;
      const legacyPage = readStringProperty(node, 'initialPage');
      const layout = configuration?.layout;
      // The page is attached and the router registered after mounting returns.
      queueMicrotask(() => {
        if (component.element.isConnected)
          component.applyConfiguration(
            configuration !== undefined && configuration.tabs.length > 0
              ? configuration
              : {
                  // Older projects stored one page name, shown as a fixed first tab.
                  tabs:
                    legacyPage === ''
                      ? []
                      : [
                          {
                            key: legacyPage,
                            pageId: legacyPage,
                            caption: legacyPage,
                            closable: false,
                          },
                        ],
                  activeKey: legacyPage || null,
                  ...(layout === undefined ? {} : { layout }),
                },
          );
      });
    },
  })
  .register<WebComboBox>('WebComboBox', {
    createElement: elementFactory('select'),
    createComponent: (element) => new WebComboBox(selectElement(element)),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.items = selectItems(node);
      component.comboBoxConfig = normalizeWebComboBoxConfiguration(node.props.comboBoxConfig);
      const selectedIndex = readIntegerProperty(node, 'selectedIndex');
      if (component.comboBoxConfig !== null) {
        component.value = readStringProperty(node, 'value');
      } else if (selectedIndex !== undefined && selectedIndex >= 0) {
        component.selectedIndex = selectedIndex;
      } else {
        component.value = readStringProperty(node, 'value');
      }
    },
  })
  .register<WebImage>('WebImage', {
    createElement: elementFactory('img'),
    createComponent: (element) => new WebImage(imageElement(element)),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.src = readStringProperty(node, 'src');
      component.placeholder = readStringProperty(node, 'placeholder') === 'user' ? 'user' : 'image';
      component.alt = readStringProperty(node, 'alt', node.name);
      const objectFit = readStringProperty(node, 'objectFit');
      if (objectFit.length > 0) component.objectFit = objectFit as WebImageObjectFit;
    },
  })
  .register<WebVideoPlayer>('WebVideoPlayer', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebVideoPlayer(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.aspectRatio = readStringProperty(
        node,
        'aspectRatio',
        'none',
      ) as WebVideoPlayerAspectRatio;
      component.controls = readBooleanProperty(node, 'controls', true);
      component.autoplay = readBooleanProperty(node, 'autoplay');
      component.muted = readBooleanProperty(node, 'muted');
      component.loop = readBooleanProperty(node, 'loop');
      component.playsInline = readBooleanProperty(node, 'playsInline', true);
      component.volume = typeof node.props.volume === 'number' ? node.props.volume : 1;
      component.playbackRate =
        typeof node.props.playbackRate === 'number' ? node.props.playbackRate : 1;
      if (node.styleClassName === undefined)
        component.objectFit = readStringProperty(
          node,
          'objectFit',
          'contain',
        ) as WebVideoPlayerObjectFit;
      component.poster = readStringProperty(node, 'poster');
      component.quality = typeof node.props.quality === 'number' ? node.props.quality : 'auto';
      component.source = normalizeVideoPlayerSource(node.props.source);
    },
  })
  .register<WebListBox>('WebListBox', {
    createElement: (document) => {
      const element = document.createElement('select');
      element.size = 4;
      return element;
    },
    createComponent: (element) => new WebListBox(selectElement(element)),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.items = selectItems(node);
      component.multiple = readBooleanProperty(node, 'multiple');
      const selectedIndex = readIntegerProperty(node, 'selectedIndex');
      if (selectedIndex !== undefined) {
        component.selectedIndex = selectedIndex;
      } else {
        component.value = readStringProperty(node, 'value');
      }
    },
  })
  .register<WebCharts>('WebCharts', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebCharts(element),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.chartsConfig = normalizeWebChartsConfiguration(node.props.chartsConfig);
    },
  })
  .register<WebCrudToolbar>('WebCrudToolbar', {
    createElement: elementFactory('div'),
    createComponent: (element, node) => new WebCrudToolbar(element, node.props),
    disposeOnUnmount: true,
    applyProperties: applyCommon,
  })
  .register<WebDataGrid>('WebDataGrid', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebDataGrid(element),
    disposeOnUnmount: true,
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.autoLoad = readBooleanProperty(node, 'autoLoad', true);
      component.dataGridConfig = normalizeWebDataGridConfiguration(node.props.dataGridConfig);
    },
  })
  .register<WebRepeatingGroup>('WebRepeatingGroup', {
    createElement: elementFactory('div'),
    createComponent: (element) => new WebRepeatingGroup(element),
    getChildrenHost: (component) => component.getTemplateHost(),
    applyProperties: (component, node) => {
      applyCommon(component, node);
      component.repeatingGroupConfig = normalizeWebRepeatingGroupConfiguration(
        node.props.repeatingGroupConfig,
      );
      component.element.classList.add('wr-repeating-group');
      component.element.style.overflow = 'auto';
    },
  });

export interface MountedRuntimePage {
  readonly element: HTMLElement;
  readonly page: WebPage;
  readonly components: ReadonlyMap<string, WebComponent>;
  /** Every physical reusable placement mounted for this page, including nested definitions. */
  readonly reusableInstances: readonly MountedReusableElementInstance[];
  /** Releases browser observers installed for dynamic fit-content containers. */
  dispose(): void;
}

/** DOM and identity inputs used to construct one authored reusable class. */
export interface MountedReusableElementInstance {
  /** Physical ID of the `WebReusableElement` wrapper for this placement. */
  readonly instanceId: string;
  /** Stable Project Model ID of the reusable definition. */
  readonly reusableElementId: string;
  /** The expanded definition root that forms this class instance's scope. */
  readonly element: HTMLElement;
  /** Maps stable definition component IDs to this placement's physical IDs. */
  readonly componentIds: ReadonlyMap<string, string>;
}

export interface MountPageOptions {
  readonly replaceHostContents?: boolean;
  readonly registry?: RuntimeComponentRegistry;
  readonly menuFactories?: ReadonlyMap<string, RuntimeMenuFactory>;
}

export type RuntimeMenuFactory = (element: HTMLElement) => WebMenu;

function scopedReusableComponentId(
  scope: string,
  templateId: string,
  occupiedIds: Set<string>,
): string {
  const base = `${scope}:${templateId}`;
  let candidate = base;
  let disambiguator = 2;
  while (occupiedIds.has(candidate)) {
    candidate = `${base}#${String(disambiguator)}`;
    disambiguator += 1;
  }
  occupiedIds.add(candidate);
  return candidate;
}

function isReusableElement(node: RuntimeComponentNode): boolean {
  return node.type === 'WebReusableElement';
}

function fitContentMeasurementHost(
  node: RuntimeComponentNode,
  component: WebComponent,
  nodes: ReadonlyMap<string, RuntimeComponentNode>,
  components: ReadonlyMap<string, WebComponent>,
  registry: RuntimeComponentRegistry,
): HTMLElement | undefined {
  if (!isReusableElement(node)) {
    const host =
      registry.require(node.type).getChildrenHost?.(component, node) ?? component.element;
    const { mode } = resolveRuntimeContainerLayout(node.layout);
    // Flow children already contribute to the browser's intrinsic size. Writing
    // their stretched dimensions back as pixels would lock the parent at its
    // old size when a nested child later shrinks or disappears.
    if (
      host === component.element &&
      node.reusableRoot !== true &&
      !isFloatingLayoutNode(node) &&
      (mode === 'row' || mode === 'column')
    ) {
      return undefined;
    }
    return host;
  }

  // The reusable wrapper is followed by an expanded definition root whose
  // width/height intentionally fill the placement. Measuring that percentage
  // root alone would create a zero-size cycle when the wrapper is fit-content,
  // so measure the definition's own child surface while writing the result to
  // the instance wrapper.
  const definitionRootId = node.children.find((childId) => nodes.get(childId)?.reusableRoot);
  const definitionRoot = definitionRootId === undefined ? undefined : nodes.get(definitionRootId);
  const definitionComponent =
    definitionRootId === undefined ? undefined : components.get(definitionRootId);
  if (definitionRoot === undefined || definitionComponent === undefined) return component.element;
  return (
    registry.require(definitionRoot.type).getChildrenHost?.(definitionComponent, definitionRoot) ??
    definitionComponent.element
  );
}

function isRuntimeLayoutChild(
  child: HTMLElement,
  nodes: ReadonlyMap<string, RuntimeComponentNode>,
  registry: RuntimeComponentRegistry,
): boolean {
  const childId = child.dataset.webradId;
  const node = childId === undefined ? undefined : nodes.get(childId);
  if (child.classList.contains('wr-panel-floating-layer')) return false;
  return (
    node === undefined ||
    (!isFloatingLayoutNode(node) && registry.require(node.type).participatesInLayout !== false)
  );
}

/**
 * Materializes browser-only instance trees without changing the Project Model.
 * Every definition node receives an instance-scoped physical ID, so two
 * placements of the same reusable element never share DOM or runtime state.
 */
export function expandReusableElements(model: RuntimePageModel): RuntimePageModel {
  const reusableElements = model.reusableElements ?? [];
  if (
    reusableElements.length === 0 &&
    !model.components.some((node) => isReusableElement(node) || node.type === 'WebMenu')
  )
    return model;
  const reusableById = new Map(reusableElements.map((element) => [element.id, element]));
  const expanded = new Map<string, RuntimeComponentNode>();
  // Component IDs are opaque strings, so an instance-scoped ID can still be
  // equal to a persisted page ID (or another scoped ID). Reserve all original
  // page IDs first and allocate a deterministic suffix when that happens.
  const occupiedIds = new Set(model.components.map((node) => node.id));

  const resolveReusableInstance = (
    instance: RuntimeComponentNode,
    stack: readonly string[],
  ): string => {
    const reusableElementId = instance.props.reusableElementId;
    if (typeof reusableElementId !== 'string' || reusableElementId.length === 0) {
      throw new Error(`Reusable instance "${instance.id}" does not declare a reusableElementId.`);
    }
    const reusableElement = reusableById.get(reusableElementId);
    if (reusableElement === undefined) {
      throw new Error(
        `Reusable instance "${instance.id}" references unknown reusable component "${reusableElementId}".`,
      );
    }
    if (stack.includes(reusableElementId)) {
      throw new Error(`Reusable component "${reusableElementId}" is recursively referenced.`);
    }
    const nodes = new Map(reusableElement.components.map((node) => [node.id, node]));
    const root = nodes.get(reusableElement.rootComponentId);
    if (root === undefined) {
      throw new Error(`Reusable component "${reusableElement.name}" has no root component.`);
    }

    const cloneDefinitionNode = (
      sourceId: string,
      parentId: string,
      scope: string,
      isRoot = false,
    ): string => {
      const source = nodes.get(sourceId);
      if (source === undefined) {
        throw new Error(
          `Reusable component "${reusableElement.name}" references unknown component "${sourceId}".`,
        );
      }
      const id = scopedReusableComponentId(scope, source.id, occupiedIds);
      const node: RuntimeComponentNode = {
        ...source,
        id,
        templateId: source.id,
        parentId,
        bounds: isRoot
          ? { x: 0, y: 0, width: instance.bounds.width, height: instance.bounds.height }
          : source.bounds,
        children: [],
        reusableDefinitionId: reusableElement.id,
        reusableInstanceId: instance.id,
        ...(isRoot ? { reusableRoot: true } : {}),
        menuEmbedded: reusableMenuNode(reusableElement)?.id === source.id,
      };
      if (node.type === 'WebMenu') Object.assign(node, managedMenuNode(node));
      if (isRoot && reusableMenuNode(reusableElement))
        Object.assign(node, {
          layout: {
            ...node.layout,
            container: {
              ...node.layout.container,
              mode: 'column',
              paddingTop: 0,
              paddingRight: 0,
              paddingBottom: 0,
              paddingLeft: 0,
              gap: 0,
            },
            item: { ...node.layout.item, width: 'stretch', height: 'stretch' },
          },
        });
      expanded.set(id, node);
      const children = source.children.map((childId) => cloneDefinitionNode(childId, id, scope));
      if (source.type === 'WebReusableElement') {
        children.push(resolveReusableInstance(node, [...stack, reusableElementId]));
      }
      expanded.set(id, { ...node, children });
      return id;
    };

    return cloneDefinitionNode(root.id, instance.id, instance.id, true);
  };

  const managedMenuNode = (
    source: RuntimeComponentNode,
    definition?: RuntimeReusableElementModel,
  ): RuntimeComponentNode => {
    const menu = source.type === 'WebMenu' ? source : reusableMenuNode(definition);
    if (!menu) return source;
    return projectWebMenuLayout(
      source,
      Number.POSITIVE_INFINITY,
      {
        ...parseWebMenuConfiguration(
          menu.props?.configuration ?? createDefaultWebMenuConfiguration(),
        ),
        collapsed: false,
      },
      source.menuEmbedded === true,
    );
  };
  const pageNodes = new Map(model.components.map((node) => [node.id, node]));
  const clonePageNode = (sourceId: string): string => {
    const source = pageNodes.get(sourceId);
    if (source === undefined) {
      throw new Error(`Runtime page references unknown component "${sourceId}".`);
    }
    const node: RuntimeComponentNode = {
      ...(source.type === 'WebMenu'
        ? managedMenuNode(source)
        : managedMenuNode(source, reusableById.get(String(source.props.reusableElementId)))),
      children: [],
    };
    expanded.set(node.id, node);
    const children = source.children.map(clonePageNode);
    if (source.type === 'WebReusableElement') children.push(resolveReusableInstance(node, []));
    expanded.set(node.id, { ...node, children });
    return node.id;
  };

  clonePageNode(model.rootComponentId);
  return { ...model, components: [...expanded.values()], reusableElements: [] };
}

function collectMountedReusableInstances(
  nodes: Iterable<RuntimeComponentNode>,
  components: ReadonlyMap<string, WebComponent>,
): readonly MountedReusableElementInstance[] {
  const allNodes = [...nodes];
  const maps = new Map<string, Map<string, string>>();
  for (const node of allNodes) {
    if (node.reusableInstanceId === undefined || node.templateId === undefined) continue;
    let map = maps.get(node.reusableInstanceId);
    if (map === undefined) {
      map = new Map();
      maps.set(node.reusableInstanceId, map);
    }
    map.set(node.templateId, node.id);
  }
  return allNodes.flatMap((node) => {
    const component = components.get(node.id);
    return node.reusableRoot !== true ||
      node.reusableDefinitionId === undefined ||
      node.reusableInstanceId === undefined ||
      component === undefined
      ? []
      : [
          {
            instanceId: node.reusableInstanceId,
            reusableElementId: node.reusableDefinitionId,
            element: component.element,
            componentIds: maps.get(node.reusableInstanceId) ?? new Map<string, string>(),
          },
        ];
  });
}

function bindFloatingMenuAnchors(
  nodes: ReadonlyMap<string, RuntimeComponentNode>,
  components: ReadonlyMap<string, WebComponent>,
  roots: readonly HTMLElement[],
): void {
  const menus = [...components.values()].filter(
    (component) => component instanceof WebFloatingMenu,
  );
  if (!menus.length) return;
  const scopes = new Map<string | undefined, Map<string, string>>();
  for (const node of nodes.values()) {
    let scope = scopes.get(node.reusableInstanceId);
    if (!scope) {
      scope = new Map();
      scopes.set(node.reusableInstanceId, scope);
    }
    scope.set(
      node.templateId ?? node.repeatingTemplateId ?? node.id,
      node.repeatingTemplateId ?? node.id,
    );
  }
  for (const menu of menus) {
    const scope = scopes.get(nodes.get(menu.id)?.reusableInstanceId);
    menu.bindAnchor(roots, (target, componentId) => {
      const id = scope?.get(componentId);
      const root = roots.find((candidate) => candidate.contains(target));
      if (!id || !root) return null;
      for (let element: HTMLElement | null = target; element; element = element.parentElement) {
        if (element.dataset.webradId === id || element.dataset.webradRepeatingTemplateId === id)
          return element;
        if (element === root) break;
      }
      return null;
    });
  }
}

function mountRepeatingGroupRow(
  group: RuntimeComponentNode,
  index: number,
  value: unknown,
  configuration: WebRepeatingGroupConfiguration,
  sourceNodes: ReadonlyMap<string, RuntimeComponentNode>,
  registry: RuntimeComponentRegistry,
  document: Document,
  pageName: string,
  menuFactories?: ReadonlyMap<string, RuntimeMenuFactory>,
): WebRepeatingGroupRow {
  const scope = `@wr-row:${encodeURIComponent(group.id)}:${String(index)}`;
  const rowElement = document.createElement('div');
  rowElement.className = 'wr-repeating-group-row';
  rowElement.dataset.webradRepeatingRow = String(index);
  rowElement.setAttribute('role', 'listitem');
  const originals = new Map<string, RuntimeComponentNode>();
  const collect = (id: string): void => {
    if (originals.has(id)) return;
    const source = sourceNodes.get(id);
    if (source === undefined)
      throw new Error(`Repeating Group template references unknown component "${id}".`);
    originals.set(id, source);
    for (const child of source.children) collect(child);
  };
  for (const child of group.children) collect(child);
  const occupiedIds = new Set(sourceNodes.keys());
  const physicalIds = new Map(
    [...originals.keys()].map((id) => [
      id,
      scopedReusableComponentId(scope, encodeURIComponent(id), occupiedIds),
    ]),
  );
  const nodes = new Map<string, RuntimeComponentNode>();
  const componentIds = new Map<string, string>();
  for (const source of originals.values()) {
    const id = physicalIds.get(source.id);
    if (id === undefined) throw new Error('Repeating Group physical identity was not allocated.');
    componentIds.set(source.id, id);
    componentIds.set(source.repeatingTemplateId ?? source.id, id);
    if (source.templateId !== undefined && !componentIds.has(source.templateId))
      componentIds.set(source.templateId, id);
    nodes.set(id, {
      ...source,
      id,
      repeatingTemplateId: source.repeatingTemplateId ?? source.id,
      parentId:
        source.parentId === group.id ? null : (physicalIds.get(source.parentId ?? '') ?? null),
      children: source.children.map((child) => physicalIds.get(child) ?? child),
      ...(source.reusableInstanceId === undefined
        ? {}
        : {
            reusableInstanceId:
              physicalIds.get(source.reusableInstanceId) ?? source.reusableInstanceId,
          }),
    });
  }
  const components = new Map<string, WebComponent>();
  const observers: RuntimeFitContentBinding[] = [];
  const bindingDisposers: Array<() => void> = [];
  let disposed = false;
  try {
    const createBranch = (id: string): HTMLElement => {
      const node = nodes.get(id);
      if (node === undefined)
        throw new Error(`Repeating Group row references unknown component "${id}".`);
      const component = registry.create(document, node, menuFactories);
      components.set(id, component);
      applyCurrentRowBindings(component, node.props.currentRowBindings, value);
      const updateBindings = (): void =>
        applyCurrentRowBindings(component, component.currentRowBindings, value);
      component.element.addEventListener('webrad:row-bindings-change', updateBindings);
      bindingDisposers.push(() =>
        component.element.removeEventListener('webrad:row-bindings-change', updateBindings),
      );
      if (node.reusableRoot === true) component.element.dataset.webradPageName = pageName;
      if (component instanceof WebRepeatingGroup) {
        component.configureRowTemplate((childIndex, childValue, childConfiguration) =>
          mountRepeatingGroupRow(
            node,
            childIndex,
            childValue,
            childConfiguration,
            nodes,
            registry,
            document,
            pageName,
            menuFactories,
          ),
        );
      } else {
        const host =
          registry.require(node.type).getChildrenHost?.(component, node) ?? component.element;
        for (const child of node.children) host.append(createBranch(child));
      }
      return component.element;
    };
    const rootIds = group.children.map((id) => physicalIds.get(id) ?? id);
    for (const id of rootIds) rowElement.append(createBranch(id));
    applyRuntimeContainerLayout(rowElement, group);
    for (const [property, style] of Object.entries(
      projectRepeatingGroupRowStyle(
        configuration,
        group.layout,
        group.children.flatMap((id) => {
          const node = sourceNodes.get(id);
          return node === undefined ? [] : [node.bounds];
        }),
      ),
    ))
      rowElement.style.setProperty(property, style, 'important');
    const applyBranch = (id: string, parentLayout: RuntimeContainerLayout): void => {
      const node = nodes.get(id);
      const component = components.get(id);
      if (node === undefined || component === undefined) return;
      const adapter = registry.require(node.type);
      if (adapter.participatesInLayout !== false)
        applyRuntimeLayout(
          component.element,
          component instanceof WebRepeatingGroup
            ? {
                ...node,
                layout: { ...node.layout, container: { ...node.layout.container, mode: 'fixed' } },
              }
            : node,
          parentLayout,
          { isReusableRoot: node.reusableRoot },
        );
      if (component instanceof WebRepeatingGroup) return;
      const childHost = adapter.getChildrenHost?.(component, node);
      if (childHost !== undefined) applyRuntimeContainerLayout(childHost, node);
      const container = resolveRuntimeContainerLayout(node.layout);
      for (const child of node.children) applyBranch(child, container);
      if (
        node.children.length > 0 &&
        adapter.participatesInLayout !== false &&
        (node.layout.item.width === 'fit-content' || node.layout.item.height === 'fit-content')
      ) {
        const host = fitContentMeasurementHost(node, component, nodes, components, registry);
        if (host !== undefined) {
          observers.push(
            bindRuntimeFitContent(component.element, host, node.layout, {
              isLayoutChild: (child) => isRuntimeLayoutChild(child, nodes, registry),
            }),
          );
        }
      }
    };
    const parentContainer = resolveRuntimeContainerLayout(group.layout);
    for (const id of rootIds) applyBranch(id, parentContainer);
    const fitRowWidth = group.layout.item.width === 'fit-content';
    const fitRowHeight =
      configuration.rowHeightMode === 'dynamic' &&
      (parentContainer.mode === 'fixed' || parentContainer.mode === 'align-to-parent');
    if (fitRowWidth || fitRowHeight) {
      // Rows are assembled off-DOM. Measuring a flex row before attachment
      // would write zero pixels and shrink its children before their first paint.
      queueMicrotask(() => {
        if (disposed) return;
        observers.push(
          bindRuntimeFitContent(
            rowElement,
            rowElement,
            {
              ...group.layout,
              item: {
                ...group.layout.item,
                width: fitRowWidth ? 'fit-content' : 'stretch',
                height: fitRowHeight ? 'fit-content' : 'fixed',
                minHeight: configuration.minRowHeight,
                maxHeight: configuration.maxRowHeight,
              },
            },
            { isLayoutChild: (child) => isRuntimeLayoutChild(child, nodes, registry) },
          ),
        );
      });
    }
    const row: WebRepeatingGroupRow = {
      index,
      value,
      element: rowElement,
      components,
      componentIds,
      reusableInstances: collectMountedReusableInstances(nodes.values(), components),
      component: <C extends WebComponent>(templateId: string): C => {
        const id = componentIds.get(templateId);
        const component = id === undefined ? undefined : components.get(id);
        if (component === undefined)
          throw new Error(`Repeating Group row ${String(index)} has no component "${templateId}".`);
        return component as C;
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        for (const observer of observers) observer.dispose();
        for (const dispose of bindingDisposers) dispose();
        for (const component of components.values()) component.dispose();
      },
    };
    bindRepeatingGroupRowContext(rowElement, row);
    bindFloatingMenuAnchors(nodes, components, [rowElement]);
    for (const component of components.values())
      bindRepeatingGroupRowContext(component.element, row);
    return row;
  } catch (error) {
    for (const observer of observers) observer.dispose();
    for (const dispose of bindingDisposers) dispose();
    for (const component of components.values()) component.dispose();
    throw error;
  }
}

export function mountPage(
  model: RuntimePageModel,
  host: HTMLElement = document.body,
  options: MountPageOptions = {},
): MountedRuntimePage {
  const expandedModel = expandReusableElements(model);
  const registry = options.registry ?? runtimeComponentRegistry;
  const nodes = new Map(expandedModel.components.map((node) => [node.id, node]));
  const components = new Map<string, WebComponent>();
  // Floating reusable instances must not live below styled page containers:
  // CSS transforms on those ancestors would otherwise turn `fixed` into a
  // local containing block. This sibling layer preserves the model parentage
  // for layout while placing the browser overlay outside that visual tree.
  const floatingLayer = host.ownerDocument.createElement('div');
  floatingLayer.className = 'wr-floating-layer';
  floatingLayer.dataset.webradFloatingOwner = expandedModel.id;
  const panelLayer = host.ownerDocument.createElement('div');
  panelLayer.className = 'wr-panel-floating-layer';
  const placementOrigins = new Map<string, Comment>();

  const createBranch = (nodeId: string): HTMLElement => {
    const node = nodes.get(nodeId);
    if (node === undefined)
      throw new Error(`Runtime page references unknown component "${nodeId}".`);
    const component = registry.create(host.ownerDocument, node, options.menuFactories);
    if (node.reusableRoot === true) {
      // A floating reusable lives in a sibling overlay layer rather than below
      // the page root, so the host page cannot reliably be discovered by
      // walking DOM ancestors. Keep the page name on every instance root.
      component.element.dataset.webradPageName = expandedModel.name;
    }
    components.set(node.id, component);
    if (component instanceof WebRepeatingGroup) {
      component.configureRowTemplate((index, value, configuration) =>
        mountRepeatingGroupRow(
          node,
          index,
          value,
          configuration,
          nodes,
          registry,
          host.ownerDocument,
          expandedModel.name,
          options.menuFactories,
        ),
      );
      return component.element;
    }
    const childrenHost = registry.require(node.type).getChildrenHost?.(component, node);
    for (const childId of node.children) {
      const child = nodes.get(childId);
      const childElement = createBranch(childId);
      if (child?.type === 'WebPanel') {
        const origin = host.ownerDocument.createComment('Panel placement');
        (childrenHost ?? component.element).append(origin);
        placementOrigins.set(child.id, origin);
      }
      if (child !== undefined && isFloatingLayoutNode(child)) {
        (child.type === 'WebPanel' ? panelLayer : floatingLayer).append(childElement);
      } else {
        (childrenHost ?? component.element).append(childElement);
      }
    }
    return component.element;
  };

  const rootElement = createBranch(expandedModel.rootComponentId);
  rootElement.append(panelLayer);
  const rootComponent = components.get(expandedModel.rootComponentId);
  if (!(rootComponent instanceof WebPage))
    throw new Error('The runtime root component must be WebPage.');
  rootComponent.width = expandedModel.width;
  rootComponent.height = expandedModel.height;
  rootComponent.caption = expandedModel.caption;

  const applyBranchLayout = (
    nodeId: string,
    parentContainer: RuntimeContainerLayout | undefined,
    isPageRoot = false,
  ): void => {
    const node = nodes.get(nodeId);
    const component = components.get(nodeId);
    if (node === undefined || component === undefined) {
      throw new Error(`Runtime page layout references unknown component "${nodeId}".`);
    }
    const adapter = registry.require(node.type);
    const reusablePlacement = node.parentId === null ? undefined : nodes.get(node.parentId);
    const reusableRootFitContent =
      node.reusableRoot === true && reusablePlacement !== undefined
        ? {
            width: reusablePlacement.layout.item.width === 'fit-content',
            height: reusablePlacement.layout.item.height === 'fit-content',
            hasMaxWidth: reusablePlacement.layout.item.maxWidth !== null,
            hasMaxHeight: reusablePlacement.layout.item.maxHeight !== null,
          }
        : undefined;
    if (adapter.participatesInLayout !== false) {
      applyRuntimeLayout(
        component.element,
        component instanceof WebRepeatingGroup
          ? {
              ...node,
              layout: { ...node.layout, container: { ...node.layout.container, mode: 'fixed' } },
            }
          : node,
        parentContainer,
        {
          isPageRoot,
          isEmbeddedPageRoot: isPageRoot && host.dataset.webradPageScope !== undefined,
          isReusableRoot: node.reusableRoot,
          reusableRootFitContent,
        },
      );
    }
    if (component instanceof WebRepeatingGroup) return;
    const childrenHost = adapter.getChildrenHost?.(component, node);
    if (childrenHost !== undefined) applyRuntimeContainerLayout(childrenHost, node);
    const container = resolveRuntimeContainerLayout(node.layout);
    for (const childId of node.children) applyBranchLayout(childId, container);
  };
  const reusableLayoutDisposers: (() => void)[] = [];
  for (const node of nodes.values()) {
    if (node.type !== 'WebReusableElement') continue;
    const rootId = node.children.find((id) => nodes.get(id)?.reusableRoot);
    const root = rootId === undefined ? undefined : nodes.get(rootId);
    if (!root || root.children.length !== 1) continue;
    const menuNode = nodes.get(root.children[0] ?? '');
    const menu = menuNode === undefined ? undefined : components.get(menuNode.id);
    const element = components.get(node.id)?.element;
    if (!(menu instanceof WebMenu) || !element || !menuNode) continue;
    element.dataset.menuPreferredWidth = String(node.bounds.width);
    reusableLayoutDisposers.push(
      bindReusableMenuLayout(
        element,
        { rootComponentId: root.id, components: [root, menuNode] },
        menu,
      ),
    );
  }
  applyBranchLayout(expandedModel.rootComponentId, undefined, true);
  const placementDisposers: (() => void)[] = [];
  for (const [id, origin] of placementOrigins) {
    const component = components.get(id);
    const initialNode = nodes.get(id);
    if (!(component instanceof WebPanel) || initialNode === undefined) continue;
    const updatePlacement = (): void => {
      const node = {
        ...initialNode,
        props: {
          ...initialNode.props,
          placement: component.placement,
          floatingAlignment: component.floatingAlignment,
          floatingHorizontalAnchor: component.floatingHorizontalAnchor,
          floatingVerticalAnchor: component.floatingVerticalAnchor,
          floatingZIndex: component.floatingZIndex,
        },
      };
      nodes.set(id, node);
      if (isFloatingLayoutNode(node)) {
        if (component.element.parentElement !== panelLayer) panelLayer.append(component.element);
      } else if (origin.nextSibling !== component.element) {
        origin.after(component.element);
      }
      const parent = node.parentId === null ? undefined : nodes.get(node.parentId);
      applyBranchLayout(
        id,
        parent === undefined ? undefined : resolveRuntimeContainerLayout(parent.layout),
      );
      bindBranchFitContent(id);
    };
    component.element.addEventListener('webrad-placement-change', updatePlacement);
    placementDisposers.push(() =>
      component.element.removeEventListener('webrad-placement-change', updatePlacement),
    );
  }

  rootElement.dataset.webradLayout = resolveRuntimeContainerLayout(
    nodes.get(expandedModel.rootComponentId)?.layout,
  ).mode;
  rootElement.dataset.webradPageId = expandedModel.id;
  const hostChildren =
    floatingLayer.childElementCount > 0 ? [rootElement, floatingLayer] : [rootElement];
  if (options.replaceHostContents ?? true) host.replaceChildren(...hostChildren);
  else host.append(...hostChildren);
  bindFloatingMenuAnchors(nodes, components, hostChildren);

  // Layout projection alone is sufficient for flow children. Anchored and
  // fixed children, however, are out of CSS normal flow and therefore do not
  // contribute to an ancestor's intrinsic dimensions. Bind observers only
  // after every branch has its final structural styles.
  const fitContentBindings = new Map<string, RuntimeFitContentBinding>();
  const bindBranchFitContent = (nodeId: string): void => {
    fitContentBindings.get(nodeId)?.dispose();
    fitContentBindings.delete(nodeId);
    const node = nodes.get(nodeId);
    const component = components.get(nodeId);
    if (node === undefined || component === undefined) {
      throw new Error(`Runtime fit-content layout references unknown component "${nodeId}".`);
    }
    const adapter = registry.require(node.type);
    if (component instanceof WebRepeatingGroup) return;
    const item = node.layout.item;
    // Bind structural containers only. Leaf controls retain native intrinsic
    // sizing; containers measure fixed or anchored visual children. Floating
    // Panels and reusable placements retain the same responsive measurement.
    if (
      adapter.participatesInLayout !== false &&
      node.children.length > 0 &&
      (item.width === 'fit-content' ||
        item.height === 'fit-content' ||
        node.type === 'WebReusableElement')
    ) {
      const childrenHost = fitContentMeasurementHost(node, component, nodes, components, registry);
      if (childrenHost !== undefined) {
        fitContentBindings.set(
          nodeId,
          bindRuntimeFitContent(component.element, childrenHost, node.layout, {
            isLayoutChild: (child) => isRuntimeLayoutChild(child, nodes, registry),
          }),
        );
      }
    }
    for (const childId of node.children) bindBranchFitContent(childId);
  };
  bindBranchFitContent(expandedModel.rootComponentId);
  const menuEntries: MenuReservationEntry[] = [];
  for (const [id, menu] of components) {
    const node = nodes.get(id);
    if (!(menu instanceof WebMenu) || node === undefined) continue;
    // An embedded Menu's box is the reusable placement that contains its root Panel.
    const root = node.parentId === null ? undefined : nodes.get(node.parentId);
    const owner =
      node.menuEmbedded === true && root?.parentId
        ? components.get(root.parentId)?.element
        : menu.element;
    if (owner) menuEntries.push({ owner, menu });
  }
  const disposeMenuReservation = bindMenuSpaceReservation(rootElement, menuEntries);
  const reusableInstances = collectMountedReusableInstances(expandedModel.components, components);
  return {
    element: rootElement,
    page: rootComponent,
    components,
    reusableInstances,
    dispose: () => {
      disposeMenuReservation();
      for (const dispose of reusableLayoutDisposers) dispose();
      for (const dispose of placementDisposers) dispose();
      for (const binding of fitContentBindings.values()) binding.dispose();
      for (const [id, component] of components) {
        const node = nodes.get(id);
        if (
          component instanceof WebRepeatingGroup ||
          component instanceof WebCharts ||
          component instanceof WebLogin ||
          (node !== undefined && registry.require(node.type).disposeOnUnmount === true)
        )
          component.dispose();
      }
    },
  };
}
