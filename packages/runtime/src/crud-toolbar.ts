import { WebComponent, type WebComponentEventHandler } from './component.js';
import { createLucideIconElement } from './icon.js';
import type { WebApiClient } from './api-client.js';
import type { WebGraphQLSource } from './graphql.js';
import {
  CrudAction,
  crudToolbarButtons,
  crudToolbarRecord,
  normalizeCrudToolbarConfiguration,
  type CrudActionType,
  type CrudToolbarConfiguration,
  type CrudToolbarRecord,
  type CrudToolbarRequestKind,
  type CrudToolbarState,
} from './crud-toolbar-model.js';
import {
  CrudToolbarSource,
  type CrudToolbarPage,
  type CrudToolbarPageRequest,
} from './crud-toolbar-source.js';

export type { CrudToolbarPage, CrudToolbarPageRequest } from './crud-toolbar-source.js';

export interface CrudToolbarEventArgs {
  readonly action: CrudActionType;
  readonly currentRecord: CrudToolbarRecord | null;
  readonly state: CrudToolbarState;
  readonly pageIndex: number | null;
  readonly recordIndex: number | null;
  readonly recordCount: number | null;
  readonly pageRequest: CrudToolbarPageRequest;
  readonly signal: AbortSignal;
  cancel: boolean;
  payload: CrudToolbarRecord;
  readonly result?: unknown;
  replaceWith(execute: (args: CrudToolbarEventArgs) => unknown | Promise<unknown>): void;
}

export interface CrudToolbarErrorEventArgs extends CrudToolbarEventArgs {
  readonly error: unknown;
}

export type CrudToolbarEventName =
  | 'BeforeAction'
  | 'AfterAction'
  | 'BeforeInsert'
  | 'AfterInsert'
  | 'BeforeEdit'
  | 'AfterEdit'
  | 'BeforeDelete'
  | 'AfterDelete'
  | 'BeforeCancel'
  | 'AfterCancel'
  | 'BeforeScroll'
  | 'AfterScroll'
  | 'OnError';

export type CrudToolbarHandler<TSender, TDetail = CrudToolbarEventArgs> = (
  sender: TSender,
  event: CustomEvent<TDetail>,
) => void | Promise<void>;

const specificEvents: Partial<Record<CrudActionType, string>> = {
  first: 'Scroll',
  prior: 'Scroll',
  next: 'Scroll',
  last: 'Scroll',
  insert: 'Insert',
  edit: 'Edit',
  delete: 'Delete',
  cancel: 'Cancel',
};

const events = new Set([
  'BeforeAction',
  'AfterAction',
  'OnError',
  ...Object.values(specificEvents).flatMap((name) => ['Before' + name, 'After' + name]),
]);
const mounted = new WeakMap<HTMLElement, WebCrudToolbar>();

interface LoadedPage {
  readonly request: CrudToolbarPageRequest;
  readonly page: CrudToolbarPage;
}

function shortcut(event: KeyboardEvent): string {
  return [
    event.ctrlKey ? 'ctrl' : '',
    event.altKey ? 'alt' : '',
    event.shiftKey ? 'shift' : '',
    event.metaKey ? 'meta' : '',
    event.key === ' ' ? 'space' : event.key.toLowerCase(),
  ]
    .filter(Boolean)
    .join('+');
}

/** Controls navigation and the draft of a single record in one document placement. */
export class WebCrudToolbar extends WebComponent<HTMLElement> {
  readonly #buttons = new Map<CrudActionType, HTMLButtonElement>();
  readonly #handlers = new Map<string, WebComponentEventHandler<this>>();
  readonly #configuration: CrudToolbarConfiguration;
  readonly #pages = new Map<number, LoadedPage>();
  readonly #status: HTMLElement;
  #source: CrudToolbarSource;
  #stopGraphQL?: () => void;
  #loaded: LoadedPage | null = null;
  #index = -1;
  #draft: CrudToolbarRecord = {};
  #state: CrudToolbarState = 'browse';
  #work: AbortController | null = null;
  #disposed = false;
  #error = '';
  #memoryRows: readonly CrudToolbarRecord[] | null = null;

  public constructor(element: HTMLElement, props: CrudToolbarRecord = {}) {
    super(element);
    mounted.set(element, this);
    this.#configuration = normalizeCrudToolbarConfiguration(props);
    this.#source = new CrudToolbarSource(this.#configuration, null, null);
    const document = element.ownerDocument;
    const controls = document.createElement('div');
    controls.className = 'wr-crud-toolbar-buttons';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Record actions');
    controls.dataset.wrap = String(this.#configuration.wrap);
    controls.dataset.orientation = this.#configuration.orientation;
    controls.style.setProperty(
      '--wr-crud-toolbar-button-size',
      `${this.#configuration.buttonSize}px`,
    );
    for (const { action, label, icon } of crudToolbarButtons) {
      if (!this.#configuration.visibleButtons.includes(action)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'wr-crud-toolbar-button';
      button.dataset.action = action;
      button.setAttribute('aria-label', label);
      const key = this.#configuration.shortcuts[action];
      button.title = key ? `${label} (${key})` : label;
      if (key) button.setAttribute('aria-keyshortcuts', key);
      button.append(createLucideIconElement(document, this.#configuration.icons[action] ?? icon));
      button.addEventListener('click', () => {
        void this.execute(action);
      });
      this.#buttons.set(action, button);
      controls.append(button);
    }
    this.#status = document.createElement('span');
    this.#status.className = 'wr-crud-toolbar-status';
    this.#status.setAttribute('role', 'status');
    element.replaceChildren(controls, this.#status);
    document.addEventListener('keydown', this.#keydown);
    this.#update();
  }

  public static fromElement(element: HTMLElement): WebCrudToolbar {
    const component = mounted.get(element);
    if (!component) throw new Error('The CRUD Toolbar has not been mounted.');
    return component;
  }

  public get configuration(): CrudToolbarConfiguration {
    return this.#configuration;
  }
  public get state(): CrudToolbarState {
    return this.#state;
  }
  public get currentRecord(): CrudToolbarRecord | null {
    return this.#loaded?.page.rows[this.#index] ?? null;
  }
  public get records(): readonly CrudToolbarRecord[] {
    return this.#loaded?.page.rows ?? [];
  }
  public get draft(): CrudToolbarRecord {
    return this.#draft;
  }
  public get loading(): boolean {
    return this.#work !== null;
  }
  public get pageIndex(): number | null {
    const index = this.#loaded?.request.pageIndex;
    return index === undefined || index < 0 ? null : index;
  }
  public get recordIndex(): number | null {
    if (!this.currentRecord || this.pageIndex === null) return null;
    if (!this.#source.cursorMode)
      return this.pageIndex * this.configuration.pagination.size + this.#index;
    let index = this.#index;
    for (let page = 0; page < this.pageIndex; page++) {
      const loaded = this.#pages.get(page);
      if (!loaded) return null;
      index += loaded.page.rows.length;
    }
    return index;
  }
  public get recordCount(): number | null {
    const total = this.#loaded?.page.total;
    if (total != null) return total;
    if (!this.#loaded || !this.isLastPage || this.recordIndex === null) return null;
    return this.recordIndex - this.#index + this.#loaded.page.rows.length;
  }
  public get isFirstPage(): boolean {
    return this.#loaded?.request.pageIndex === 0;
  }
  public get isLastPage(): boolean {
    return this.#loaded?.page.hasNext === false;
  }
  public get isFirstRecord(): boolean {
    return this.currentRecord !== null && this.isFirstPage && this.#index === 0;
  }
  public get isLastRecord(): boolean {
    return (
      this.currentRecord !== null && this.isLastPage && this.#index === this.records.length - 1
    );
  }

  public override get enabled(): boolean {
    return super.enabled;
  }
  public override set enabled(value: boolean) {
    super.enabled = value;
    this.#update();
  }

  public bindSources(api: WebApiClient | null, graphql: WebGraphQLSource | null): void {
    this.#source.dispose();
    this.#stopGraphQL?.();
    this.#source = new CrudToolbarSource(this.#configuration, api, graphql);
    this.#stopGraphQL =
      this.configuration.source === 'graphql'
        ? graphql?.subscribe((change) => {
            if (
              change.kind === 'session' ||
              (change.kind === 'parameters' && this.#source.matchesQuery(change.operationId))
            ) {
              this.#work?.abort();
              this.#work = null;
              this.#loaded = null;
              this.#pages.clear();
              this.#index = -1;
              this.#draft = {};
              this.#state = 'browse';
              this.#update();
              this.start();
            }
          })
        : undefined;
    this.#update();
  }

  public start(): void {
    queueMicrotask(() => {
      if (
        this.configuration.autoLoad &&
        !this.#loaded &&
        this.#source.ready &&
        (this.#source.available('query') || this.#handlers.has('BeforeAction'))
      )
        void this.Refresh();
    });
  }

  public setDraft(values: object): void {
    if (this.#state === 'browse')
      throw new Error('Begin inserting or editing before changing the draft.');
    this.#draft = { ...crudToolbarRecord(values) };
  }

  public setRecords(rows: readonly object[]): void {
    if (this.loading || this.state !== 'browse') throw new Error('The CRUD Toolbar is busy.');
    this.#memoryRows = rows.map((row) => ({ ...crudToolbarRecord(row) }));
    this.#pages.clear();
    this.#display(
      {
        request: this.#pageRequest(0),
        page: { rows: this.#memoryRows, total: rows.length, hasNext: false },
      },
      0,
    );
    this.#update();
  }

  public First(): Promise<boolean> {
    return this.execute(CrudAction.First);
  }
  public Prior(): Promise<boolean> {
    return this.execute(CrudAction.Prior);
  }
  public Next(): Promise<boolean> {
    return this.execute(CrudAction.Next);
  }
  public Last(): Promise<boolean> {
    return this.execute(CrudAction.Last);
  }
  public Insert(): Promise<boolean> {
    return this.execute(CrudAction.Insert);
  }
  public Edit(): Promise<boolean> {
    return this.execute(CrudAction.Edit);
  }
  public Delete(): Promise<boolean> {
    return this.execute(CrudAction.Delete);
  }
  public Post(values?: object): Promise<boolean> {
    if (values && this.#state !== 'browse' && !this.loading) this.setDraft(values);
    return this.execute(CrudAction.Post);
  }
  public Cancel(): Promise<boolean> {
    return this.execute(CrudAction.Cancel);
  }
  public Refresh(): Promise<boolean> {
    return this.execute(CrudAction.Refresh);
  }

  public on<TEvent extends CrudToolbarEventName>(
    name: TEvent,
    handler: CrudToolbarHandler<
      this,
      TEvent extends 'OnError' ? CrudToolbarErrorEventArgs : CrudToolbarEventArgs
    >,
  ): () => void {
    return this.bindEvent(name, (sender, event) =>
      handler(
        sender,
        event as CustomEvent<
          TEvent extends 'OnError' ? CrudToolbarErrorEventArgs : CrudToolbarEventArgs
        >,
      ),
    );
  }

  public override bindEvent(
    eventName: string,
    handler: WebComponentEventHandler<this> | null,
  ): () => void {
    if (!events.has(eventName)) return super.bindEvent(eventName, handler);
    if (handler) this.#handlers.set(eventName, handler);
    else this.#handlers.delete(eventName);
    this.#update();
    return () => {
      if (this.#handlers.get(eventName) === handler) this.#handlers.delete(eventName);
    };
  }

  async #emitAction(name: string, args: CrudToolbarEventArgs): Promise<void> {
    const event = new CustomEvent(name, { cancelable: true, detail: args });
    await this.#handlers.get(name)?.(this, event);
    if (!this.element.dispatchEvent(event)) args.cancel = true;
  }

  public async execute(action: CrudActionType): Promise<boolean> {
    if (!this.#can(action)) return false;
    const work = new AbortController();
    this.#work = work;
    this.#error = '';
    this.#update();
    const specific = specificEvents[action];
    const navigation = this.#navigation(action);
    let replacement: ((args: CrudToolbarEventArgs) => unknown | Promise<unknown>) | undefined;
    const args = (): CrudToolbarEventArgs => ({
      action,
      cancel: false,
      payload: this.#draft,
      currentRecord: this.currentRecord,
      state: this.state,
      pageIndex: this.pageIndex,
      recordIndex: this.recordIndex,
      recordCount: this.recordCount,
      pageRequest: navigation.request,
      signal: work.signal,
      replaceWith(execute) {
        replacement = execute;
      },
    });
    const before = args();
    if (action === CrudAction.Edit || action === CrudAction.Delete)
      before.payload = { ...this.currentRecord };
    try {
      await this.#emitAction('BeforeAction', before);
      if (!before.cancel && specific) await this.#emitAction('Before' + specific, before);
      if (before.cancel) return false;
      work.signal.throwIfAborted();
      const alternate =
        replacement === undefined ? undefined : { value: await replacement(before) };
      work.signal.throwIfAborted();
      const result = await this.#apply(action, before, navigation, alternate);
      work.signal.throwIfAborted();
      const after = { ...args(), payload: before.payload, result };
      if (specific) await this.#emitAction('After' + specific, after);
      await this.#emitAction('AfterAction', after);
      return true;
    } catch (error) {
      if (!work.signal.aborted) {
        this.#error = error instanceof Error ? error.message : String(error);
        const detail: CrudToolbarErrorEventArgs = { ...args(), error };
        try {
          await this.#emitAction('OnError', detail);
        } catch (handlerError) {
          this.#error += ` (${String(handlerError)})`;
        }
      }
      return false;
    } finally {
      if (this.#work === work) {
        this.#work = null;
        this.#update();
      }
    }
  }

  #pageRequest(pageIndex: number, cursor: string | null = null): CrudToolbarPageRequest {
    return { pageIndex, cursor, pageSize: this.configuration.pagination.size };
  }

  #targetLast(): CrudToolbarPageRequest | null {
    if (this.#loaded && this.isLastPage) return this.#loaded.request;
    for (const known of this.#pages.values())
      if (known.page.hasNext === false) return known.request;
    const page = this.#loaded?.page;
    if (!page) return null;
    const totalPages =
      page.totalPages ??
      (page.total == null || this.#source.cursorMode
        ? undefined
        : Math.ceil(page.total / this.configuration.pagination.size));
    if (this.#source.cursorMode) {
      if (!page.lastCursor) return null;
      return this.#pageRequest(totalPages === undefined ? -1 : totalPages - 1, page.lastCursor);
    }
    return totalPages === undefined || totalPages < 1 ? null : this.#pageRequest(totalPages - 1);
  }

  #targetNext(): CrudToolbarPageRequest | null {
    const loaded = this.#loaded;
    if (!loaded) return this.#pageRequest(0);
    if (loaded.page.hasNext === false) return null;
    if (this.#source.cursorMode && !loaded.page.nextCursor) return null;
    const index = loaded.request.pageIndex;
    return this.#pageRequest(index === -1 ? -1 : index + 1, loaded.page.nextCursor ?? null);
  }

  #targetPrior(): CrudToolbarPageRequest | null {
    const loaded = this.#loaded;
    if (!loaded || this.isFirstPage) return null;
    const index = loaded.request.pageIndex - 1;
    if (this.#source.cursorMode) {
      const cached = this.#pages.get(index);
      if (cached) return cached.request;
      return loaded.page.prevCursor ? this.#pageRequest(index, loaded.page.prevCursor) : null;
    }
    return this.#pageRequest(index);
  }

  #navigation(action: CrudActionType) {
    const current = this.#loaded?.request ?? this.#pageRequest(0);
    switch (action) {
      case CrudAction.First:
      case CrudAction.Refresh:
        return { request: this.#pageRequest(0), index: 0 };
      case CrudAction.Prior:
        return this.#index > 0
          ? { request: current, index: this.#index - 1 }
          : { request: this.#targetPrior() ?? current, index: -1 };
      case CrudAction.Next:
        return this.#index + 1 < this.records.length
          ? { request: current, index: this.#index + 1 }
          : { request: this.#targetNext() ?? current, index: 0 };
      case CrudAction.Last:
        return { request: this.#targetLast() ?? current, index: -1 };
      default:
        return { request: current, index: this.#index };
    }
  }

  #can(action: CrudActionType): boolean {
    if (this.#disposed || this.loading || !this.enabled) return false;
    const configuredEvent = this.#handlers.has('BeforeAction');
    const available = (kind: CrudToolbarRequestKind) =>
      this.#source.available(kind) || configuredEvent;
    if (action === CrudAction.Post)
      return this.state !== 'browse' && available(this.state === 'insert' ? 'insert' : 'update');
    if (action === CrudAction.Cancel) return this.state !== 'browse';
    if (this.state !== 'browse') return false;
    switch (action) {
      case CrudAction.Insert:
        return available('insert') || this.#handlers.has('BeforeInsert');
      case CrudAction.Edit:
        return (
          this.currentRecord !== null && (available('update') || this.#handlers.has('BeforeEdit'))
        );
      case CrudAction.Delete:
        return (
          this.currentRecord !== null && (available('delete') || this.#handlers.has('BeforeDelete'))
        );
      case CrudAction.Refresh:
        return available('query') || this.#memoryRows !== null;
      case CrudAction.First:
        return this.#loaded
          ? !this.isFirstPage || this.#index > 0
          : available('query') || this.#handlers.has('BeforeScroll');
      case CrudAction.Prior:
        return this.#index > 0 || this.#targetPrior() !== null;
      case CrudAction.Next:
        return (
          this.#index + 1 < this.records.length ||
          (this.#loaded !== null && this.#targetNext() !== null)
        );
      case CrudAction.Last:
        return (
          !this.isLastRecord &&
          this.#targetLast() !== null &&
          (this.records.length > 0 || !this.isLastPage)
        );
    }
  }

  async #apply(
    action: CrudActionType,
    args: CrudToolbarEventArgs,
    navigation: { request: CrudToolbarPageRequest; index: number },
    alternate: { value: unknown } | undefined,
  ): Promise<unknown> {
    switch (action) {
      case CrudAction.Insert:
        this.#draft = { ...args.payload };
        this.#state = 'insert';
        return alternate?.value;
      case CrudAction.Edit:
        this.#draft = { ...this.currentRecord, ...args.payload };
        this.#state = 'edit';
        return alternate?.value;
      case CrudAction.Cancel:
        this.#draft = {};
        this.#state = 'browse';
        return alternate?.value;
      case CrudAction.Post:
      case CrudAction.Delete: {
        const kind =
          action === CrudAction.Delete ? 'delete' : this.state === 'insert' ? 'insert' : 'update';
        if (!alternate && !this.#source.available(kind))
          throw new Error('Provide a replacement for this CRUD write.');
        const result =
          alternate ??
          (await this.#source.execute(
            kind,
            this.currentRecord,
            args.payload,
            navigation.request,
            args.signal,
          ));
        args.signal.throwIfAborted();
        this.#draft = {};
        this.#state = 'browse';
        this.#pages.clear();
        this.#loaded = null;
        this.#index = -1;
        if (this.#source.available('query')) {
          try {
            await this.#load(this.#pageRequest(0), 0, args, undefined);
          } catch (error) {
            if (!args.signal.aborted) {
              const message = error instanceof Error ? error.message : String(error);
              this.#error = `Record change completed. Reload failed: ${message}`;
              const detail: CrudToolbarErrorEventArgs = { ...args, error, result: result.value };
              await this.#emitAction('OnError', detail);
            }
          }
        } else if (alternate && this.#isPage(alternate.value)) {
          if (this.#memoryRows !== null) this.#memoryRows = alternate.value.rows;
          this.#display({ request: this.#pageRequest(0), page: alternate.value }, 0);
        }
        return result.value;
      }
      default:
        if (action === CrudAction.Refresh) this.#pages.clear();
        return this.#load(navigation.request, navigation.index, args, alternate);
    }
  }

  #isPage(value: unknown): value is CrudToolbarPage {
    return typeof value === 'object' && value !== null && Array.isArray(Reflect.get(value, 'rows'));
  }

  async #load(
    request: CrudToolbarPageRequest,
    index: number,
    args: CrudToolbarEventArgs,
    alternate: { value: unknown } | undefined,
  ): Promise<unknown> {
    if (alternate && !this.#isPage(alternate.value))
      throw new TypeError('Provide a CRUD page with a rows array.');
    const cached = this.#pages.get(request.pageIndex);
    const reuse =
      !alternate &&
      this.configuration.loadMode === 'memory' &&
      cached?.request.cursor === request.cursor
        ? cached
        : undefined;
    const local = this.#memoryRows;
    let page: CrudToolbarPage;
    let result: unknown;
    if (alternate && this.#isPage(alternate.value)) page = alternate.value;
    else if (local) page = { rows: local, total: local.length, hasNext: false };
    else if (reuse) page = reuse.page;
    else {
      const loaded = await this.#source.execute(
        'query',
        this.currentRecord,
        args.payload,
        request,
        args.signal,
      );
      if (!loaded.page) throw new Error('The CRUD query returned no page.');
      page = loaded.page;
      result = loaded.value;
    }
    args.signal.throwIfAborted();
    page = { ...page, hasNext: page.hasNext ?? Boolean(page.nextCursor) };
    if (
      page.rows.length === 0 &&
      page.hasNext !== true &&
      args.action === CrudAction.Next &&
      this.#loaded
    ) {
      const last = { ...this.#loaded, page: { ...this.#loaded.page, hasNext: false } };
      this.#display(last, last.page.rows.length - 1);
    } else {
      this.#display({ request, page }, index);
    }
    return result ?? page;
  }

  #display(loaded: LoadedPage, index: number): void {
    this.#loaded = loaded;
    this.#pages.set(loaded.request.pageIndex, loaded);
    this.#index =
      loaded.page.rows.length === 0
        ? -1
        : index < 0
          ? loaded.page.rows.length - 1
          : Math.min(index, loaded.page.rows.length - 1);
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      !this.element.isConnected ||
      this.element.getClientRects().length === 0
    )
      return;
    const target = event.target;
    if (target instanceof Element) {
      const owner = target.closest('[data-webrad-type="WebCrudToolbar"]');
      if (owner && owner !== this.element) return;
    }
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest('input,select,textarea')) &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    )
      return;
    const key = shortcut(event);
    for (const action of this.#buttons.keys()) {
      if (
        this.configuration.shortcuts[action]?.toLowerCase().replaceAll(' ', '') === key &&
        this.#can(action)
      ) {
        event.preventDefault();
        void this.execute(action);
        return;
      }
    }
  };

  #update(): void {
    for (const [action, button] of this.#buttons) button.disabled = !this.#can(action);
    this.element.setAttribute('aria-busy', String(this.loading));
    this.#status.textContent = this.loading ? 'Loading…' : this.#error;
  }

  public override dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#work?.abort();
    this.#stopGraphQL?.();
    this.#source.dispose();
    this.element.ownerDocument.removeEventListener('keydown', this.#keydown);
    this.#handlers.clear();
    mounted.delete(this.element);
    super.dispose();
  }
}
