import {
  WEB_DATA_GRID_LABEL_KEYS,
  WEB_DATA_GRID_LABEL_LANGUAGES,
} from '@webrad/runtime/data-grid-labels';
import messageDialogTypings from './message-dialog-typings.generated.json';
import crudToolbarTypings from './crud-toolbar-typings.generated.json';
import timerTypings from './timer-typings.generated.json';
import paymentsTypings from './payments-typings.generated.json';
import graphqlTypings from './graphql-typings.generated.json';
import htmlTypings from './html-typings.generated.json';
import dateTypings from './date-typings.generated.json';
import editTypings from './edit-typings.generated.json';
import themeTypings from './theme-typings.generated.json';
import menuTypings from './menu-typings.generated.json';
import floatingMenuTypings from './floating-menu-typings.generated.json';
import loginTypings from './login-typings.generated.json';
import reportBuilderTypings from './report-builder-typings.generated.json';
import apiClientTypings from './api-client-typings.generated.json';
import fileDownloadTypings from './file-download-typings.generated.json';
import videoUploadTypings from './video-upload-typings.generated.json';
import videoPlayerTypings from './video-player-typings.generated.json';
import repeatingGroupTypings from './repeating-group-typings.generated.json';
import chartsTypings from './charts-typings.generated.json';
import { WEBRAD_ICON_NAMES } from '@webrad/runtime/icons';
import { LUCIDE_ICON_NAMES } from '@webrad/runtime/icon';

import restGoTypings from './restgo-typings.generated.json';

const WEB_BUTTON_ICON_TYPINGS = WEBRAD_ICON_NAMES.map((icon) => `    | '${icon}'`).join('\n');

const RUNTIME_TYPINGS = `declare module '@webrad/runtime' {
  export {};

  export type WebLineOrientation = 'horizontal' | 'vertical';
  export type WebLineIcon = WebButtonIcon | '';
  export class WebLine extends WebComponent<HTMLElement> {
    constructor(element: HTMLElement);
    orientation: WebLineOrientation;
    caption: string;
    icon: WebLineIcon;
    accessibleLabel: string;
    set onClick(handler: WebComponentEventHandler<this> | null);
  }

  export function normalizeLabelTextWrap(value: unknown): WebLabelTextWrap;
  export function projectLabelTextWrap(value: WebLabelTextWrap): {
    whiteSpace: 'nowrap' | 'pre-wrap';
    overflowWrap: 'normal' | 'anywhere';
    wordBreak: 'normal' | 'break-all';
  };
  export const Sucess: 'Sucess';
  export const Alert: 'Alert';
  export const Danger: 'Danger';
  export const Notifier: 'Notifier';
  export type WebToastState = typeof Sucess | typeof Alert | typeof Danger | typeof Notifier;
  export type WebToastPosition = 'top-left' | 'top-center' | 'top-right' | 'middle-left' | 'middle-center' | 'middle-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
  export interface WebToastEventDetail { readonly message: string; readonly state: WebToastState; }
  export class WebToast extends WebComponent {
    duration: number;
    position: WebToastPosition;
    sucessIcon: WebButtonIcon | ''; alertIcon: WebButtonIcon | ''; dangerIcon: WebButtonIcon | ''; notifierIcon: WebButtonIcon | '';
    Success(message: string): void;
    Alert(message: string): void;
    Danger(message: string): void;
    Notifier(message: string): void;
    Clear(): void;
    set onShow(handler: WebComponentEventHandler<this> | null);
    set onClose(handler: WebComponentEventHandler<this> | null);
  }
  export type LucideIconName = ${LUCIDE_ICON_NAMES.map((name) => `'${name}'`).join(' | ')};
  export type WebIconMode = 'icon' | 'button';
  export class WebIcon extends WebComponent<HTMLButtonElement> {
    constructor(element: HTMLElement);
    icon: LucideIconName;
    mode: WebIconMode;
    accessibleLabel: string;
    strokeWidth: number;
    click(): void;
    set onClick(handler: WebComponentEventHandler<this> | null);
  }
${messageDialogTypings.source}
${crudToolbarTypings.source}
${timerTypings.source}
${paymentsTypings.source}
${graphqlTypings.source}
${htmlTypings.source}
${dateTypings.source}
${editTypings.source}
${themeTypings.source}
${menuTypings.source}
${floatingMenuTypings.source}
${loginTypings.source}
${reportBuilderTypings.source}
${repeatingGroupTypings.source}
${chartsTypings.source}
  export interface RestGoRuntimeConfiguration {
    readonly enabled: boolean;
    readonly baseUrl: string;
    readonly apiToken?: string;
    readonly apiVersion: number;
    readonly defaultDatabase: string;
    readonly persistSession: boolean;
    readonly sessionStorage: 'local' | 'session' | 'memory';
    readonly storageKey: string;
  }
  export class RestGoNotConfiguredError extends Error {
    constructor();
  }
  export function configureRestGo(configuration: RestGoRuntimeConfiguration): import('@webrad/restgo-sdk').RestGoClient | null;
  export function getRestGoClient(): import('@webrad/restgo-sdk').RestGoClient;
  export const RestGO: import('@webrad/restgo-sdk').RestGoClient;

  /** Handler used by every WebRAD component event. */
  export type WebComponentEventHandler<TSender = WebComponent> = (
    sender: TSender,
    event: Event,
  ) => void | Promise<void>;

  /** Converts a WebRAD event name, such as OnClick, to its browser event name. */
  export function runtimeEventName(eventName: string): string;

  export interface WebNonvisualComponentOptions {
    readonly id?: string;
    readonly name?: string;
  }

  /** Browser-safe identity shared by services that do not own a DOM element. */
  export class WebNonvisualComponent {
    constructor(options?: WebNonvisualComponentOptions);
    readonly id: string;
    readonly name: string;
    bindEvent(eventName: string, handler: WebComponentEventHandler<this> | null): () => void;
    emit(eventName: string, detail?: unknown): boolean;
    dispose(): void;
  }

  export function createNonvisualPackageComponent<T extends WebNonvisualComponent>(
    component: new (identity: WebNonvisualComponentOptions) => T,
    identity: WebNonvisualComponentOptions,
    properties: Readonly<Partial<Record<Extract<keyof T, string>, unknown>>>,
  ): T;

  export const WEB_DATA_GRID_CELL_KINDS: readonly ['text', 'datetime', 'currency', 'image', 'button', 'checkbox', 'toggle'];
  export type WebDataGridCellKind = (typeof WEB_DATA_GRID_CELL_KINDS)[number];

  export const WEB_DATA_GRID_COLUMN_WIDTH_MODES: readonly ['fixed', 'dynamic'];
  export type WebDataGridColumnWidthMode = (typeof WEB_DATA_GRID_COLUMN_WIDTH_MODES)[number];

  export const WEB_DATA_GRID_ROW_HEIGHT_MODES: readonly ['fixed', 'dynamic'];
  export type WebDataGridRowHeightMode = (typeof WEB_DATA_GRID_ROW_HEIGHT_MODES)[number];

  export const WEB_DATA_GRID_HORIZONTAL_ALIGNMENTS: readonly ['start', 'center', 'end'];
  export type WebDataGridHorizontalAlignment = (typeof WEB_DATA_GRID_HORIZONTAL_ALIGNMENTS)[number];

  export interface WebDataGridColumn {
    readonly id: string;
    readonly header: string;
    readonly fieldPath: string;
    readonly cellKind: WebDataGridCellKind;
    /** Display mask using yyyy, MM, dd, HH, mm and ss. Defaults to dd/MM/yyyy HH:mm. */
    readonly dateFormat?: string;
    /** Currency display mask. Defaults to R$ #.##0,00. */
    readonly currencyFormat?: string;
    readonly fixedCaption: string;
    readonly buttonIcon: WebButtonIcon | null;
    readonly footer: string;
    readonly widthMode: WebDataGridColumnWidthMode;
    readonly width: number;
    readonly minWidth: number;
    readonly maxWidth: number | null;
    readonly flex: number;
    readonly headerAlign: WebDataGridHorizontalAlignment;
    readonly cellAlign: WebDataGridHorizontalAlignment;
  }

  export type WebDataGridLabel = ${WEB_DATA_GRID_LABEL_KEYS.map((key) => JSON.stringify(key)).join(' | ')};
  export type WebDataGridLabelLanguage = ${WEB_DATA_GRID_LABEL_LANGUAGES.map((language) => JSON.stringify(language)).join(' | ')};
  export type WebDataGridLabels = Readonly<Partial<Record<WebDataGridLabel, string>>>;

  export interface WebDataGridConfiguration {
    readonly schemaVersion: number;
    readonly apiClientId: string | null;
    readonly operationId: string | null;
    readonly autoLoadRequest?: string;
    readonly listPath: string;
    readonly graphql?: WebDataGridGraphQLConfiguration;
    readonly labelLanguage?: WebDataGridLabelLanguage;
    readonly labels?: WebDataGridLabels;
    readonly editorFieldLabels?: Readonly<Record<string, string>>;
    readonly showSaveButton?: boolean;
    readonly columnCount: number;
    readonly showHeader: boolean;
    readonly stickyHeader: boolean;
    readonly showFooter: boolean;
    readonly stickyFooter: boolean;
    readonly rowHeightMode: WebDataGridRowHeightMode;
    readonly fixedRowHeight: number;
    readonly minRowHeight: number;
    readonly maxRowHeight: number | null;
    readonly cellPaddingHorizontal: number;
    readonly cellPaddingVertical: number;
    readonly wrapText: boolean;
    readonly stripedRows: boolean;
    readonly showHorizontalLines: boolean;
    readonly showVerticalLines: boolean;
    readonly emptyMessage: string;
    readonly columns: readonly WebDataGridColumn[];
  }

  export type WebDataGridRowValues<TRow = unknown> = Readonly<TRow> & {
    <T = unknown>(fieldNameOrPath: string): T | undefined;
  };

  export interface WebDataGridCalcCellEventDetail<TRow = unknown> {
    readonly rowIndex: number;
    readonly columnIndex: number;
    readonly row: TRow;
    readonly value: unknown;
    readonly getValue: WebDataGridRowValues<TRow>;
    readonly setValue: (value: unknown) => void;
  }

  export type WebDataGridCalcCellEventHandler<TSender = WebDataGrid, TRow = unknown> = (
    sender: TSender,
    event: CustomEvent<WebDataGridCalcCellEventDetail<TRow>>,
  ) => void;

  export interface WebDataGridRowContext<TRow = unknown> {
    readonly rowIndex: number;
    readonly row: TRow;
    /** Original field value of the activated cell, or undefined without a field. */
    readonly value: unknown;
    readonly getValue: WebDataGridRowValues<TRow>;
  }

  export function getDataGridRowContext(element: Element): WebDataGridRowContext | undefined;

  export interface WebDataGridCellEventDetail<TRow = unknown> extends WebDataGridRowContext<TRow> {
    readonly columnIndex: number;
    readonly column: WebDataGridColumn;
    readonly anchor: HTMLElement;
    readonly displayValue: unknown;
  }

  export function normalizeWebDataGridConfiguration(value: unknown): WebDataGridConfiguration;

  export class WebDataGrid extends WebComponent<HTMLDivElement> {
    constructor(element: HTMLElement);
    configuration: WebDataGridConfiguration;
    dataGridConfig: WebDataGridConfiguration;
    autoLoad: boolean;
    set onCalcCell(handler: WebDataGridCalcCellEventHandler<this> | null);
    bindApiClient(apiClient: WebApiClient | null): void;
    bindGraphQLClient(client: WebGraphQLSource | null): void;
    readonly pendingChanges: readonly WebDataGridPendingChange[];
    Refresh(variables?: WebDataGridMutationValues): Promise<void>;
    NextPage(): Promise<void>;
    PreviousPage(): Promise<void>;
    Insert(values: WebDataGridMutationValues): void;
    Update(row: object, values: WebDataGridMutationValues): void;
    Delete(row: object): void;
    CancelChanges(): void;
    SaveChanges(): Promise<void>;
    set onChangesChanged(handler: WebDataGridGraphQLEventHandler<this, WebDataGridChangesEventDetail> | null);
    set onSaveChanges(handler: WebDataGridGraphQLEventHandler<this, WebDataGridSaveChangesEventDetail> | null);
    set onSaveError(handler: WebDataGridGraphQLEventHandler<this, WebDataGridSaveErrorEventDetail> | null);
  }

  /** Base browser-side wrapper shared by every visual WebRAD component. */
  export interface WebCurrentRowBinding {
    readonly property: string;
    readonly fieldPath: string;
  }

  export class WebComponent<TElement extends HTMLElement = HTMLElement> {
    currentRowBindings: readonly WebCurrentRowBinding[];
    readonly element: TElement;
    constructor(element: TElement);
    readonly id: string;
    readonly name: string;
    visible: boolean;
    collapseWhenHidden: boolean;
    enabled: boolean;
    x: number;
    y: number;
    width: number;
    height: number;
    /** Outer spacing on all four sides, in pixels. */
    margin: number;
    marginTop: number;
    marginRight: number;
    marginBottom: number;
    marginLeft: number;
    alignSelf: RuntimeLayoutAlignSelf;
    tabIndex: number;
    backgroundColor: string;
    color: string;
    borderColor: string;
    focus(options?: FocusOptions): void;
    show(): void;
    hide(): void;
    bindEvent(eventName: string, handler: WebComponentEventHandler<this> | null): () => void;
    emit(eventName: string, detail?: unknown): boolean;
    dispose(): void;
  }

  /** Visual container used to group controls. */
  export type WebPanelBackgroundSize = 'cover' | 'contain' | 'auto' | 'stretch';
  export type WebPanelBackgroundPosition = 'center' | 'top' | 'bottom' | 'left' | 'right' | 'left top' | 'right top' | 'left bottom' | 'right bottom';
  export type WebPanelBackgroundRepeat = 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
  export const PANEL_BACKGROUND_SIZES: readonly ['cover', 'contain', 'auto', 'stretch'];
  export const PANEL_BACKGROUND_POSITIONS: readonly ['center', 'top', 'bottom', 'left', 'right', 'left top', 'right top', 'left bottom', 'right bottom'];
  export const PANEL_BACKGROUND_REPEATS: readonly ['no-repeat', 'repeat', 'repeat-x', 'repeat-y'];
  export class WebPanel extends WebComponent<HTMLElement> {
    aspectRatio: WebAspectRatio;
    floatingAlignment: WebPanelFloatingAlignment;
    placement: 'in-flow' | 'floating';
    floatingHorizontalAnchor: 'left' | 'center' | 'right';
    floatingVerticalAnchor: 'top' | 'center' | 'bottom';
    floatingZIndex: number;
    caption: string;
    progressEnabled: boolean;
    progressValue: number;
    readonly progressVisible: boolean;
    backgroundImage: string;
    backgroundSize: WebPanelBackgroundSize;
    backgroundPosition: WebPanelBackgroundPosition;
    backgroundRepeat: WebPanelBackgroundRepeat;
  }
  export class WebGroup extends WebPanel {}


  /** Browser-native floating child container that can be shown or closed from page code. */
  export class WebPopup extends WebComponent<HTMLDialogElement> {
    constructor(element: HTMLElement);
    modal: boolean;
    readonly open: boolean;
    returnValue: string;
    show(): void;
    hide(): void;
    close(returnValue?: string): void;
  }

  /** One instance of a shared reusable component definition. */
  export class WebReusableElement extends WebPanel {
    reusableElementId: string;
  }

  export interface ClosePageOptions {
    /** Remove the page element from the document instead of hiding it. */
    readonly remove?: boolean;
  }

  export type RuntimeContainerLayoutMode = 'fixed' | 'align-to-parent' | 'row' | 'column';
  export type RuntimeLayoutItemSizingMode = 'fixed' | 'stretch' | 'fit-content';
  export type RuntimeLayoutAnchor = 'start' | 'center' | 'end' | 'stretch';
  export type RuntimeLayoutJustifyContent =
    | 'start'
    | 'center'
    | 'end'
    | 'space-between'
    | 'space-around';
  export type RuntimeLayoutAlignItems = 'start' | 'center' | 'end' | 'stretch';
  export type RuntimeLayoutAlignSelf = 'auto' | RuntimeLayoutAlignItems;

  export interface RuntimeContainerLayout {
    readonly mode: RuntimeContainerLayoutMode;
    readonly paddingTop: number;
    readonly paddingRight: number;
    readonly paddingBottom: number;
    readonly paddingLeft: number;
    readonly gap: number;
    readonly wrap: boolean;
    readonly justifyContent: RuntimeLayoutJustifyContent;
    readonly alignItems: RuntimeLayoutAlignItems;
  }

  export interface RuntimeLayoutItem {
    readonly width: RuntimeLayoutItemSizingMode;
    readonly height: RuntimeLayoutItemSizingMode;
    readonly minWidth: number;
    readonly maxWidth: number | null;
    readonly minHeight: number;
    readonly maxHeight: number | null;
    readonly grow: number;
    readonly shrink: boolean;
    readonly alignSelf?: RuntimeLayoutAlignSelf;
    readonly horizontalAnchor: RuntimeLayoutAnchor;
    readonly verticalAnchor: RuntimeLayoutAnchor;
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
  }

  export interface RuntimeComponentLayout {
    readonly container: RuntimeContainerLayout;
    readonly item: RuntimeLayoutItem;
  }

  export interface RuntimeLayoutBounds {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }

  /** Structural node subset accepted by the browser-safe layout projector. */
  export interface RuntimeLayoutNode {
    readonly type?: string;
    readonly bounds: RuntimeLayoutBounds;
    readonly children?: readonly string[];
    readonly props?: Readonly<Record<string, unknown>>;
    readonly layout?: RuntimeComponentLayout;
  }

  export interface RuntimeLayoutProjection {
    readonly container: Readonly<Record<string, string>>;
    readonly item: Readonly<Record<string, string>>;
  }

  export interface ApplyRuntimeLayoutOptions {
    readonly isPageRoot?: boolean;
    readonly isReusableRoot?: boolean;
    readonly reusableRootFitContent?: {
      readonly width: boolean;
      readonly height: boolean;
      readonly hasMaxWidth: boolean;
      readonly hasMaxHeight: boolean;
    };
  }

  export interface RuntimeFitContentSize {
    readonly width?: number;
    readonly height?: number;
  }

  export interface RuntimeFitContentMeasurementOptions {
    readonly scale?: number;
    readonly isLayoutChild?: (child: HTMLElement) => boolean;
  }

  export interface RuntimeFitContentBinding {
    refresh(): void;
    dispose(): void;
  }

  export function resolveRuntimeContainerLayout(
    layout: RuntimeComponentLayout | undefined,
  ): RuntimeContainerLayout;
  export function isFloatingLayoutNode(node: RuntimeLayoutNode): boolean;
  export type WebPanelFloatingAlignment = 'none' | 'top' | 'bottom' | 'left' | 'right' | 'client';
  export function getFloatingPanelAlignment(node: Pick<RuntimeLayoutNode, 'type' | 'props'>): WebPanelFloatingAlignment;
  export function projectFloatingPanelBounds(node: RuntimeLayoutNode, pageSize: Pick<RuntimeLayoutBounds, 'width' | 'height'>): RuntimeLayoutBounds | undefined;
  export function projectRuntimeLayout(
    node: RuntimeLayoutNode,
    parentContainer?: RuntimeContainerLayout,
  ): RuntimeLayoutProjection;
  export function setRuntimeLayoutAspectRatio(
    element: HTMLElement,
    ratio: WebAspectRatio,
  ): void;
  export const WEB_ASPECT_RATIOS: readonly ['none', '1:1', '4:3', '3:4', '16:9', '9:16'];
  export type WebAspectRatio = (typeof WEB_ASPECT_RATIOS)[number];
  export function normalizeWebAspectRatio(value: unknown): WebAspectRatio;
  export function getRuntimeLayoutAspectRatio(element: HTMLElement): WebAspectRatio;
  export type RuntimeLayoutNodeProjector = (node: RuntimeLayoutNode) => RuntimeLayoutNode;
  export function setRuntimeLayoutProjection(
    element: HTMLElement,
    projector: RuntimeLayoutNodeProjector | null,
  ): boolean;
  export function measureRuntimeFitContentSize(
    target: HTMLElement,
    contentHost: HTMLElement,
    layout: RuntimeComponentLayout | undefined,
    options?: RuntimeFitContentMeasurementOptions,
  ): RuntimeFitContentSize;
  export function bindRuntimeFitContent(
    target: HTMLElement,
    contentHost: HTMLElement,
    layout: RuntimeComponentLayout | undefined,
    options?: RuntimeFitContentMeasurementOptions,
  ): RuntimeFitContentBinding;
  export function applyMenuSpace(
    root: HTMLElement,
    space: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number },
  ): void;
  export function applyRuntimeContainerLayout(
    element: HTMLElement,
    node: RuntimeLayoutNode,
  ): RuntimeLayoutProjection;
  export function applyRuntimeLayout(
    element: HTMLElement,
    node: RuntimeLayoutNode,
    parentContainer?: RuntimeContainerLayout,
    options?: ApplyRuntimeLayoutOptions,
  ): RuntimeLayoutProjection;

  export type WebPageLayoutMode = RuntimeContainerLayoutMode;

  /** Shared event-binding and component lookup surface for authored scopes. */
  export class WebComponentScope extends WebPanel {
    constructor(element: HTMLElement, components?: ReadonlyMap<string, WebComponent>);
    requireComponentElement(componentId: string): HTMLElement;
    protected bindGeneratedEvent(
      component: WebComponent | WebNonvisualComponent,
      eventName: string,
      handlerName: string,
      currentRow?: WebRepeatingGroupCurrentRow,
    ): () => void;
    protected bindGeneratedRowCalculation(
      component: WebComponent,
      handlerName: string,
      currentRow: WebRepeatingGroupCurrentRow,
      primaryValue: { readonly property: string; readonly kind: 'string' | 'number' | 'boolean' | 'icon' } | null,
    ): () => void;
    dispose(): void;
  }

  /** One isolated authored-code scope for a mounted reusable placement. */
  export class WebReusableElementInstance extends WebComponentScope {
    constructor(
      element: HTMLElement,
      instanceId: string,
      components: ReadonlyMap<string, WebComponent>,
      componentIds: ReadonlyMap<string, string>,
    );
    readonly instanceId: string;
    /** User-facing name of the page that contains this reusable placement. */
    readonly pageName: string;
    componentId(templateComponentId: string): string;
  }

  /** Current user delivered when a shown page receives an authenticated session. */
  export interface WebPageLoginEventDetail {
    readonly user: import('@webrad/restgo-sdk').RestGoUser;
    readonly restored: boolean;
  }

  export interface WebPageLogoutEventDetail {
    readonly user: import('@webrad/restgo-sdk').RestGoUser;
  }

  /** Base class for generated and user-authored pages. */
  export class WebPage<Parameters extends object = object> extends WebComponentScope {
    /** Browser tab title; blank values retain the application's original title. */
    browserTitle: string;
    readonly routePath: string;
    readonly params: Readonly<Parameters>;
    layoutMode: WebPageLayoutMode;
    show(): void;
    close(options?: ClosePageOptions): void;
  }

  export type WebLabelTextWrap = 'none' | 'word' | 'break-word' | 'character';

  export class WebLabel extends WebComponent<HTMLElement> {
    textWrap: WebLabelTextWrap;
    caption: string;
    text: string;
    autoSize: boolean;
  }

  export class WebTextArea extends WebComponent<HTMLTextAreaElement> {
    constructor(element: HTMLElement);
    value: string;
    placeholder: string;
    readOnly: boolean;
    rows: number;
    spellCheck: boolean;
    clear(): void;
    set onChange(handler: WebComponentEventHandler<this> | null);
    set onInput(handler: WebComponentEventHandler<this> | null);
  }

  export type WebButtonIcon =
${WEB_BUTTON_ICON_TYPINGS};

  export class WebButton extends WebComponent<HTMLButtonElement> {
    constructor(element: HTMLElement);
    caption: string;
    icon: WebButtonIcon;
    click(): void;
    set onClick(handler: WebComponentEventHandler<this> | null);
  }

  export interface WebFileUploadOptions {
    readonly isPublic?: boolean;
    readonly name?: string;
    readonly description?: string;
    readonly tag?: string;
    readonly filter?: string;
    readonly signal?: AbortSignal;
  }

  export interface WebFileUploadConfiguration extends WebNonvisualComponentOptions {
    readonly accept?: string;
    readonly isPublic?: boolean;
    readonly description?: string;
    readonly tag?: string;
    readonly filter?: string;
    readonly enabled?: boolean;
  }

  export interface WebFileUploadSelection {
    readonly name: string;
    readonly path: string | null;
    readonly size: number;
    readonly extension: string;
  }

  export interface WebFileUploadResult extends Readonly<import('@webrad/restgo-sdk').RestGoStoredFile> {
    readonly url: string;
  }

  export type WebFileUploadChangeEventDetail = WebFileUploadSelection | null;

  export type WebFileUploadProgressEventDetail = import('@webrad/restgo-sdk').RestGoUploadProgress;

  export interface WebFileUploadCompleteEventDetail {
    readonly result: WebFileUploadResult | null;
    readonly error: Error | null;
  }

  /** Selects a local file and uploads it through the configured RestGO client. */
  export class WebFileUpload extends WebNonvisualComponent {
    constructor(configuration?: WebFileUploadConfiguration);
    accept: string;
    isPublic: boolean;
    description: string;
    tag: string;
    filter: string;
    enabled: boolean;
    readonly selectedFile: File | null;
    readonly selection: WebFileUploadSelection | null;
    readonly fileName: string;
    readonly uploading: boolean;
    readonly progress: number | null;
    readonly result: WebFileUploadResult | null;
    readonly lastError: Error | null;
    OpenFile(): Promise<WebFileUploadSelection | null>;
    SendToRestGO(options?: WebFileUploadOptions): Promise<WebFileUploadResult>;
    Clear(): void;
    set onChange(handler: WebComponentEventHandler<this> | null);
    set onSuccess(handler: WebComponentEventHandler<this> | null);
    set onError(handler: WebComponentEventHandler<this> | null);
    set onComplete(handler: WebComponentEventHandler<this> | null);
    set onProgress(handler: WebComponentEventHandler<this> | null);
  }

  export class WebToggle extends WebComponent<HTMLButtonElement> {
    constructor(element: HTMLElement);
    checked: boolean;
    click(): void;
    set onChange(handler: WebComponentEventHandler<this> | null);
    set onClick(handler: WebComponentEventHandler<this> | null);
  }
  export interface WebPageTabsOpenOptions {
    readonly key?: string;
    readonly caption?: string;
    readonly params?: PageParameterValues;
    readonly closable?: boolean;
    readonly visible?: boolean;
  }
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
  export interface WebPageTabsEventDetail {
    readonly key: string;
    readonly pageName: string;
  }
  export class WebPageTabs extends WebComponent<HTMLElement> {
    constructor(element: HTMLElement);
    activeKey: string;
    readonly keys: readonly string[];
    readonly visibleKeys: readonly string[];
    readonly activePage: WebPage | null;
    closable: boolean;
    openMenuInTabs: boolean;
    openHostMenuInTabs: boolean;
    navigateInTabs: boolean;
    persistTabs: boolean;
    syncUrl: boolean;
    open(destination: string, options?: WebPageTabsOpenOptions): WebPage;
    activate(key: string): void;
    setCaption(key: string, caption: string): void;
    isTabVisible(key: string): boolean;
    setTabVisible(key: string, visible: boolean): void;
    close(key: string): boolean;
    set onTabChange(handler: WebComponentEventHandler<this> | null);
    set onBeforeTabClose(handler: WebComponentEventHandler<this> | null);
    set onTabClose(handler: WebComponentEventHandler<this> | null);
  }

  export type WebProgressBarFormat = 'bars' | 'dunnet' | 'circus';
  export class WebProgressBar extends WebComponent<HTMLElement> {
    constructor(element: HTMLElement);
    value: number;
    min: number;
    max: number;
    format: WebProgressBarFormat;
    showValue: boolean;
    readonly percentage: number;
    setRange(min: number, max: number): void;
    increment(amount?: number): void;
    reset(): void;
    set onChange(handler: WebComponentEventHandler<this> | null);
  }


  export class WebCheckBox extends WebComponent<HTMLElement> {
    constructor(element: HTMLElement);
    checked: boolean;
    caption: string;
    enabled: boolean;
    set onChange(handler: WebComponentEventHandler<this> | null);
  }

  export interface WebSelectItem {
    readonly value: string;
    readonly label: string;
    readonly disabled?: boolean;
  }

  export interface WebComboBoxConfiguration {
    readonly schemaVersion: 1;
    readonly apiClientId: string | null;
    readonly operationId: string | null;
    readonly listPath: string;
    readonly graphqlClientId?: string;
    readonly displayField: string;
    readonly keyField: string;
  }

  export class WebComboBox extends WebComponent<HTMLSelectElement> {
    constructor(element: HTMLElement);
    value: string;
    selectedIndex: number;
    get values(): readonly string[];
    set values(values: readonly string[]);
    get items(): readonly WebSelectItem[];
    set items(items: readonly (string | WebSelectItem)[]);
    comboBoxConfig: WebComboBoxConfiguration | null;
    bindApiClient(apiClient: WebApiClient | null): void;
    bindGraphQLClient(client: WebGraphQLSource | null): void;
    override dispose(): void;
    set onChange(handler: WebComponentEventHandler<this> | null);
  }

  export class WebImage extends WebComponent<HTMLImageElement> {
    constructor(element: HTMLElement);
    get src(): string;
    set src(value: string | null);
    placeholder: WebImagePlaceholder;
    alt: string;
    objectFit: WebImageObjectFit;
  }

  export type WebImageObjectFit = 'style' | 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  export type WebImagePlaceholder = 'image' | 'user';

  export class WebListBox extends WebComponent<HTMLSelectElement> {
    constructor(element: HTMLElement);
    value: string;
    selectedIndex: number;
    multiple: boolean;
    get items(): readonly WebSelectItem[];
    set items(items: readonly (string | WebSelectItem)[]);
    selectedValues: readonly string[];
    set onChange(handler: WebComponentEventHandler<this> | null);
  }

  export type PageParameterValue = string | number | boolean;
  export type PageParameterValues = Readonly<Record<string, PageParameterValue | undefined>>;
  export interface PageParameterDefinition {
    readonly name: string;
    readonly type: 'string' | 'number' | 'boolean';
    readonly required: boolean;
    readonly defaultValue?: PageParameterValue;
  }
  export interface PageParametersChangedEventDetail {
    readonly previous: PageParameterValues;
    readonly params: PageParameterValues;
  }
  export class PageParameterError extends Error {
    readonly pageName: string;
    readonly parameterName: string;
    constructor(pageName: string, parameterName: string, reason: string);
  }
  export interface WebRadPageParameters {}
  export type PageDestination = keyof WebRadPageParameters | (string & {}) | URL;
  export type NavigateArguments<Destination extends string | URL> = Destination extends keyof WebRadPageParameters
    ? {} extends WebRadPageParameters[Destination]
      ? [options?: Omit<NavigateOptions, 'params'> & { readonly params?: WebRadPageParameters[Destination] }]
      : [options: Omit<NavigateOptions, 'params'> & { readonly params: WebRadPageParameters[Destination] }]
    : [options?: NavigateOptions];
  export interface NavigateOptions {
    readonly replace?: boolean;
    readonly newWindow?: boolean;
    readonly target?: string;
    readonly params?: PageParameterValues;
    readonly paramsHandling?: 'replace' | 'merge' | 'preserve';
  }

  /** Shows a browser message to the application user. */
  export function Message(message: unknown): void;
  /** Asks the application user to confirm an action. */
  export function Confirm(message: unknown): boolean;
  /**
   * Navigates an internal project page when its name or ID is provided by a
   * compiled app; otherwise navigates the browser or opens another window.
   */
  export function Navigate<Destination extends PageDestination>(destination: Destination, ...args: NavigateArguments<Destination>): void;
  export const message: typeof Message;
  export const confirm: typeof Confirm;
  export const navigate: typeof Navigate;

  ${apiClientTypings.source}
  ${fileDownloadTypings.source}
  ${videoUploadTypings.source}
  ${videoPlayerTypings.source}
  export interface RuntimeBounds {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }

  export interface RuntimeComponentNode {
    readonly embeddedStyleCatalog?: readonly RuntimeComponentStyle[];
    readonly id: string;
    readonly templateId?: string;
    readonly reusableRoot?: boolean;
    readonly reusableDefinitionId?: string;
    readonly reusableInstanceId?: string;
    readonly type: string;
    readonly name: string;
    readonly parentId: string | null;
    readonly layout: RuntimeComponentLayout;
    readonly bounds: RuntimeBounds;
    readonly props: Readonly<Record<string, unknown>>;
    readonly children: readonly string[];
    readonly styleClassName?: string;
  }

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
    readonly reusableElements?: readonly RuntimeReusableElementModel[];
  }

  export interface RuntimeComponentAdapter<T extends WebComponent = WebComponent> {
    readonly createElement: (document: Document, node: RuntimeComponentNode) => HTMLElement;
    readonly createComponent: (element: HTMLElement) => T;
    readonly applyProperties?: (component: T, node: RuntimeComponentNode) => void;
    readonly getChildrenHost?: (component: T, node: RuntimeComponentNode) => HTMLElement;
    readonly participatesInLayout?: boolean;
  }

  export class RuntimeComponentRegistry {
    register<T extends WebComponent>(type: string, adapter: RuntimeComponentAdapter<T>): this;
    has(type: string): boolean;
    require(type: string): RuntimeComponentAdapter;
    create(document: Document, node: RuntimeComponentNode, menuFactories?: ReadonlyMap<string, RuntimeMenuFactory>): WebComponent;
  }

  export const runtimeComponentRegistry: RuntimeComponentRegistry;
  export function registerPackageComponent<T extends WebComponent>(
    type: string,
    component: new (element: HTMLElement) => T,
    properties: readonly Extract<keyof T, string>[],
    defaults: Readonly<Record<string, unknown>>,
  ): void;
  export function getMountedPackageComponent<T extends WebComponent>(element: HTMLElement): T;

  export function expandReusableElements(model: RuntimePageModel): RuntimePageModel;

  export interface MountedRuntimePage {
    readonly element: HTMLElement;
    readonly page: WebPage;
    readonly components: ReadonlyMap<string, WebComponent>;
    readonly reusableInstances: readonly MountedReusableElementInstance[];
    dispose(): void;
  }

  export interface MountedReusableElementInstance {
    readonly instanceId: string;
    readonly reusableElementId: string;
    readonly element: HTMLElement;
    readonly componentIds: ReadonlyMap<string, string>;
  }

  export interface MountPageOptions {
    readonly replaceHostContents?: boolean;
    readonly registry?: RuntimeComponentRegistry;
    readonly menuFactories?: ReadonlyMap<string, RuntimeMenuFactory>;
  }

  export type RuntimeMenuFactory = (element: HTMLElement) => WebMenu;

  export function mountPage(
    model: RuntimePageModel,
    host?: HTMLElement,
    options?: MountPageOptions,
  ): MountedRuntimePage;

  /** Creates the authored wrapper for a page after its visual DOM is mounted. */
  export type RuntimePageFactory = (element: HTMLElement) => WebPage;

  /** Creates authored classes for reusable placements after a page is mounted. */
  export type RuntimeReusableElementFactory = (
    mounted: MountedRuntimePage,
  ) => readonly WebReusableElementInstance[];

  /** One route that can be mounted by the browser-side page router. */
  export interface RuntimePageRoute {
    readonly id: string;
    readonly name: string;
    readonly model: RuntimePageModel;
    readonly path?: string;
    readonly parameters?: readonly PageParameterDefinition[];
    readonly createPage: RuntimePageFactory;
    readonly createReusableElements?: RuntimeReusableElementFactory;
    readonly menuFactories?: ReadonlyMap<string, RuntimeMenuFactory>;
  }

  /** Mounts one authored project page at a time and resolves IDs or page names. */
  export class WebPageRouter {
    constructor(routes: readonly RuntimePageRoute[], host?: HTMLElement, options?: { readonly mode?: 'history' | 'hash'; readonly basePath?: string });
    readonly activePage: WebPage | null;
    readonly activeRoute: RuntimePageRoute | null;
    findRoute(destination: string): RuntimePageRoute | undefined;
    start(entryDestination: string): WebPage;
    navigateBrowser(destination: string | URL, options?: NavigateOptions): void;
    navigate(destination: string): WebPage;
    dispose(): void;
  }

  export interface VisualPropertySource {
    readonly props: Readonly<Record<string, unknown>>;
  }

  export function projectPanelBackground(props: Readonly<Record<string, unknown>>, styled?: boolean): {
    '--wr-panel-background-image': string;
    backgroundImage: string;
    backgroundSize: string;
    backgroundPosition: string;
    backgroundRepeat: string;
  };

  export interface VisualComponentSource extends VisualPropertySource {
    readonly type: string;
    readonly bounds: {
      readonly width: number;
      readonly height: number;
    };
  }

  export interface DataGridColumnTrackSource {
    readonly widthMode: 'fixed' | 'dynamic';
    readonly width: number;
    readonly minWidth: number;
    readonly maxWidth: number | null;
    readonly flex: number;
  }

  export type ComponentStyleStateName = 'base' | 'hover' | 'focus' | 'active' | 'disabled';
  export type StyleLengthUnit = 'px' | 'rem' | '%' | 'vw' | 'vh';

  export interface StyleLengthValue {
    readonly value: number;
    readonly unit: StyleLengthUnit;
  }

  export type LinearGradientDirection =
    | 'to-right'
    | 'to-bottom-right'
    | 'to-bottom'
    | 'to-bottom-left'
    | 'to-left'
    | 'to-top-left'
    | 'to-top'
    | 'to-top-right';

  export interface BackgroundGradientValue {
    readonly kind: 'linear';
    readonly direction: LinearGradientDirection;
    readonly from: string;
    readonly to: string;
  }

  export const STYLE_RADIUS_CORNERS: readonly ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];
  export const STYLE_RADIUS_PRESETS: readonly ['none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full'];
  export type StyleCornerRadius = StyleLengthValue | (typeof STYLE_RADIUS_PRESETS)[number];
  export type StyleCornerRadii = Readonly<
    { kind: 'corners' } & Record<(typeof STYLE_RADIUS_CORNERS)[number], StyleCornerRadius>
  >;
  export type StylePropertyValue = string | number | StyleLengthValue | BackgroundGradientValue | StyleCornerRadii;
  export type TailwindStyleProperties = Readonly<
    Record<string, StylePropertyValue | undefined>
  >;

  export interface TailwindStyleSource {
    readonly componentType?: string;
    readonly states: Readonly<Record<ComponentStyleStateName, TailwindStyleProperties>>;
    readonly themeOverrides?: Readonly<Partial<Record<'light' | 'dark', Partial<Record<ComponentStyleStateName, TailwindStyleProperties>>>>>;
  }

  export interface RuntimeComponentStyle {
    readonly id: string;
    readonly componentType: string;
    readonly preset?: string;
    readonly className: string;
  }

  export function tokenizeTailwindClasses(value: string): readonly string[];
  export function paletteColorId(value: unknown): string | undefined;
  export function paletteColorReference(id: string): string;
  export function resolveDataGridColumnTrackWidths(
    columns: readonly DataGridColumnTrackSource[],
    availableWidth: number,
  ): readonly number[];
  export function resolveStylePropertyCandidate(
    propertyName: string,
    value: StylePropertyValue,
  ): string | undefined;
  export function resolveComponentStyleStateClassNames(
    properties: TailwindStyleProperties | null | undefined,
  ): readonly string[];
  export function resolveComponentStyleClassNames(
    style: TailwindStyleSource | null | undefined,
  ): readonly string[];
  export function resolveComponentStyleClassName(
    style: TailwindStyleSource | null | undefined,
  ): string;
  export function resolveComponentStylePreviewClassName(
    style: TailwindStyleSource | null | undefined,
    stateName: ComponentStyleStateName,
  ): string;
  export function resolveThemedStyle(style: TailwindStyleSource, mode: ResolvedThemeMode): TailwindStyleSource;

  export type VisualSizingMode = 'bounds' | 'fill';

  export interface ComponentVisualStyle {
    readonly width: string;
    readonly height: string;
    readonly backgroundColor?: string;
    readonly color?: string;
    readonly borderColor?: string;
    readonly borderStyle?: 'solid';
    readonly borderWidth?: string;
  }

  export interface ComponentVisualProjection {
    readonly classNames: readonly string[];
    readonly style: ComponentVisualStyle;
    readonly visible: boolean;
    readonly collapseWhenHidden: boolean;
    readonly enabled: boolean;
    readonly title?: string;
    readonly tabIndex?: number;
  }

  export function readStringProperty(
    source: VisualPropertySource,
    name: string,
    fallback?: string,
  ): string;
  export function readBooleanProperty(
    source: VisualPropertySource,
    name: string,
    fallback?: boolean,
  ): boolean;
  export function readIntegerProperty(
    source: VisualPropertySource,
    name: string,
  ): number | undefined;
  export function readIntegerProperty(
    source: VisualPropertySource,
    name: string,
    fallback: number,
  ): number;
  export function readStringListProperty(
    source: VisualPropertySource,
    name: string,
  ): readonly string[];
  export function projectComponentVisual(
    source: VisualComponentSource,
    sizing?: VisualSizingMode,
  ): ComponentVisualProjection;
  export const WEBRAD_COMPONENT_CSS: string;
  export const WEBRAD_PROJECT_CSS: string;
}

declare module '@webrad/runtime/theme' {
  export { Theme, WebTheme, THEME_MODES, THEME_COLOR_NAMES, themeColorId, themeColorReference, customThemeColorId, customThemeColorReference, initializeTheme, themeBootstrapSource } from '@webrad/runtime';
  export type { ThemeMode, ResolvedThemeMode, ThemeColorName, ThemeRuntimeConfiguration, ThemeChangeDetail, ThemeChangeHandler } from '@webrad/runtime';
}

declare module '@webrad/runtime/login' {
  export { WebLogin } from '@webrad/runtime';
  export type { WebLoginOptions, WebLoginControls, WebLoginUserEvent, WebLoginErrorEvent, WebLoginViewEvent, WebLoginRecoveryEvent } from '@webrad/runtime';
}

declare module '@webrad/runtime/login-model' {
  export { createDefaultWebLoginConfiguration, createDefaultWebLoginRecoveryConfiguration, parseWebLoginConfiguration, WEB_LOGIN_STYLE_SLOTS } from '@webrad/runtime';
  export type { WebLoginView, WebLoginPresentation, WebLoginField, WebLoginAppearance, WebLoginTexts, WebLoginConfiguration, WebLoginRecoveryConfiguration, WebLoginStyleSlot, WebLoginStyleBindings } from '@webrad/runtime';
}

declare module '@webrad/runtime/image-display' {
  export type WebImagePlaceholder = 'image' | 'user';
  export function imagePlaceholderSource(placeholder: WebImagePlaceholder): string;
  export function bindImageResampling(element: HTMLImageElement): () => void;
}

/** Globally available WebRAD dialog helper. */
declare const Message: typeof import('@webrad/runtime').Message;
/** Globally available WebRAD confirmation helper. */
declare const Confirm: typeof import('@webrad/runtime').Confirm;
/** Globally available WebRAD navigation helper. */
declare const Navigate: typeof import('@webrad/runtime').Navigate;
/** Application theme service, available without an import. */
declare const Theme: typeof import('@webrad/runtime').Theme;
/** The RestGO client configured in Project Settings, shared by all pages. */
declare const RestGO: import('@webrad/restgo-sdk').RestGoClient;

declare const Sucess: typeof import('@webrad/runtime').Sucess;
declare const Alert: typeof import('@webrad/runtime').Alert;
declare const Danger: typeof import('@webrad/runtime').Danger;
declare const Notifier: typeof import('@webrad/runtime').Notifier;
`;

const COMPLETE_RUNTIME_TYPINGS = `${RUNTIME_TYPINGS}\n${restGoTypings}`;

/** Ambient declarations suitable for Monaco's `addExtraLib`. */
export function generateRuntimeTypings(): string {
  return COMPLETE_RUNTIME_TYPINGS;
}

export const runtimeTypings = COMPLETE_RUNTIME_TYPINGS;
