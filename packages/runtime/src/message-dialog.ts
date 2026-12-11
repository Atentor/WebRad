import { WebComponent } from './component.js';
import { createLucideIconElement, isLucideIconName, type LucideIconName } from './icon.js';

export const WEB_MESSAGE_DIALOG_VARIANTS = ['info', 'success', 'warning', 'danger'] as const;
export const WEB_MESSAGE_DIALOG_MIN_WIDTH = 240;
export const WEB_MESSAGE_DIALOG_MAX_WIDTH = 960;
export type WebMessageDialogVariant = (typeof WEB_MESSAGE_DIALOG_VARIANTS)[number];
export type WebMessageDialogButton = 'yes' | 'ok' | 'no' | 'cancel';
export type WebMessageDialogResult = WebMessageDialogButton | 'dismissed';

export const WEB_MESSAGE_DIALOG_BUTTON_SETS = {
  ok: ['ok'],
  'yes-no': ['yes', 'no'],
  'ok-cancel': ['ok', 'cancel'],
  'yes-no-cancel': ['yes', 'no', 'cancel'],
  'yes-ok-no-cancel': ['yes', 'ok', 'no', 'cancel'],
} as const satisfies Record<string, readonly WebMessageDialogButton[]>;

export type WebMessageDialogButtonSet = keyof typeof WEB_MESSAGE_DIALOG_BUTTON_SETS;

export interface WebMessageDialogSettings {
  title: string;
  message: string;
  variant: WebMessageDialogVariant;
  buttonSet: WebMessageDialogButtonSet;
  showIcon: boolean;
  infoIcon: LucideIconName | '';
  successIcon: LucideIconName | '';
  warningIcon: LucideIconName | '';
  dangerIcon: LucideIconName | '';
  yesText: string;
  okText: string;
  noText: string;
  cancelText: string;
  dialogWidth: number;
  showCloseButton: boolean;
  closeOnEscape: boolean;
  closeOnBackdrop: boolean;
}

export const WEB_MESSAGE_DIALOG_DEFAULTS = {
  title: '',
  message: '',
  variant: 'info',
  buttonSet: 'ok',
  showIcon: true,
  infoIcon: 'info',
  successIcon: 'circle-check',
  warningIcon: 'triangle-alert',
  dangerIcon: 'circle-x',
  yesText: 'Yes',
  okText: 'OK',
  noText: 'No',
  cancelText: 'Cancel',
  dialogWidth: 480,
  showCloseButton: true,
  closeOnEscape: true,
  closeOnBackdrop: false,
} as const satisfies WebMessageDialogSettings;

export interface WebMessageDialogOptions {
  readonly title?: string;
  readonly variant?: WebMessageDialogVariant;
  /** Action buttons in display order. Omit to use the Inspector button set. */
  readonly buttons?: readonly WebMessageDialogButton[];
  readonly labels?: Readonly<Partial<Record<WebMessageDialogButton, string>>>;
  readonly showIcon?: boolean;
  /** Override the variant icon. An empty string hides it. */
  readonly icon?: LucideIconName | '';
  readonly dialogWidth?: number;
  readonly showCloseButton?: boolean;
  readonly closeOnEscape?: boolean;
  readonly closeOnBackdrop?: boolean;
  /** The highlighted action. Set to null for neutral buttons. */
  readonly primaryButton?: WebMessageDialogButton | null;
  readonly focusButton?: WebMessageDialogButton;
  /** Accessible name when the dialog has no title. */
  readonly ariaLabel?: string;
  readonly closeLabel?: string;
}

export interface WebMessageDialogResultEventDetail {
  readonly result: WebMessageDialogResult;
}

function readText(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function readLabel(value: unknown, fallback: string): string {
  return readText(value, fallback).trim() || fallback;
}

function readFlag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function readIcon(value: unknown, fallback: LucideIconName | ''): LucideIconName | '' {
  return isLucideIconName(value) || value === '' ? value : fallback;
}

export function isWebMessageDialogWidth(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= WEB_MESSAGE_DIALOG_MIN_WIDTH &&
    value <= WEB_MESSAGE_DIALOG_MAX_WIDTH
  );
}

/** Projects stored settings with the same defaults in the Designer and browser. */
export function projectMessageDialogSettings(
  props: Readonly<Record<string, unknown>> | Readonly<WebMessageDialogSettings>,
): WebMessageDialogSettings {
  const defaults = WEB_MESSAGE_DIALOG_DEFAULTS;
  const variant = WEB_MESSAGE_DIALOG_VARIANTS.find((value) => value === props.variant);
  const buttonSet = Object.keys(WEB_MESSAGE_DIALOG_BUTTON_SETS).find(
    (value) => value === props.buttonSet,
  ) as WebMessageDialogButtonSet | undefined;
  return {
    title: readText(props.title, defaults.title),
    message: readText(props.message, defaults.message),
    variant: variant ?? defaults.variant,
    buttonSet: buttonSet ?? defaults.buttonSet,
    showIcon: readFlag(props.showIcon, defaults.showIcon),
    infoIcon: readIcon(props.infoIcon, defaults.infoIcon),
    successIcon: readIcon(props.successIcon, defaults.successIcon),
    warningIcon: readIcon(props.warningIcon, defaults.warningIcon),
    dangerIcon: readIcon(props.dangerIcon, defaults.dangerIcon),
    yesText: readLabel(props.yesText, defaults.yesText),
    okText: readLabel(props.okText, defaults.okText),
    noText: readLabel(props.noText, defaults.noText),
    cancelText: readLabel(props.cancelText, defaults.cancelText),
    dialogWidth: isWebMessageDialogWidth(props.dialogWidth)
      ? props.dialogWidth
      : defaults.dialogWidth,
    showCloseButton: readFlag(props.showCloseButton, defaults.showCloseButton),
    closeOnEscape: readFlag(props.closeOnEscape, defaults.closeOnEscape),
    closeOnBackdrop: readFlag(props.closeOnBackdrop, defaults.closeOnBackdrop),
  };
}

interface MessageDialogPresentation {
  readonly title: string;
  readonly message: string;
  readonly variant: WebMessageDialogVariant;
  readonly buttons: readonly WebMessageDialogButton[];
  readonly labels: Readonly<Record<WebMessageDialogButton, string>>;
  readonly icon: LucideIconName | '';
  readonly dialogWidth: number;
  readonly showCloseButton: boolean;
  readonly closeOnEscape: boolean;
  readonly closeOnBackdrop: boolean;
  readonly primaryButton: WebMessageDialogButton | undefined;
  readonly focusButton: WebMessageDialogButton | undefined;
  readonly ariaLabel: string;
  readonly closeLabel: string;
}

function projectMessageDialogPresentation(
  settings: WebMessageDialogSettings,
  message: string,
  options: WebMessageDialogOptions,
): MessageDialogPresentation {
  const variant =
    WEB_MESSAGE_DIALOG_VARIANTS.find((value) => value === options.variant) ?? settings.variant;
  const variantIcon = settings[`${variant}Icon`];
  const labels = {
    yes: readLabel(options.labels?.yes, settings.yesText),
    ok: readLabel(options.labels?.ok, settings.okText),
    no: readLabel(options.labels?.no, settings.noText),
    cancel: readLabel(options.labels?.cancel, settings.cancelText),
  };
  const buttons = [
    ...new Set(options.buttons ?? WEB_MESSAGE_DIALOG_BUTTON_SETS[settings.buttonSet]),
  ].filter((button) => Object.hasOwn(labels, button));
  const showCloseButton = options.showCloseButton ?? settings.showCloseButton;
  const closeOnEscape = options.closeOnEscape ?? settings.closeOnEscape;
  const closeOnBackdrop = options.closeOnBackdrop ?? settings.closeOnBackdrop;
  if (buttons.length === 0 && !showCloseButton && !closeOnEscape) {
    throw new RangeError(
      'A message dialog requires an action, a close button, or Escape dismissal.',
    );
  }
  const primaryButton =
    options.primaryButton === null
      ? undefined
      : (buttons.find((button) => button === options.primaryButton) ??
        buttons.find((button) => button === 'yes') ??
        buttons.find((button) => button === 'ok') ??
        buttons[0]);
  const safeButton =
    variant === 'danger' || variant === 'warning'
      ? (buttons.find((button) => button === 'cancel') ?? buttons.find((button) => button === 'no'))
      : undefined;
  return {
    title: (options.title ?? settings.title).trim(),
    message,
    variant,
    buttons,
    labels,
    icon: (options.showIcon ?? settings.showIcon) ? readIcon(options.icon, variantIcon) : '',
    dialogWidth: isWebMessageDialogWidth(options.dialogWidth)
      ? options.dialogWidth
      : settings.dialogWidth,
    showCloseButton,
    closeOnEscape,
    closeOnBackdrop,
    primaryButton,
    focusButton:
      buttons.find((button) => button === options.focusButton) ??
      safeButton ??
      primaryButton ??
      buttons[0],
    ariaLabel: readLabel(options.ariaLabel, 'Mensagem'),
    closeLabel: readLabel(options.closeLabel, 'Fechar mensagem'),
  };
}

interface MessageDialogRequest {
  readonly owner: WebMessageDialog;
  readonly present: () => void;
  readonly resolve: (result: WebMessageDialogResult) => void;
}

interface MessageDialogQueue {
  active?: MessageDialogRequest;
  waiting: MessageDialogRequest[];
}

const queues = new WeakMap<Document, MessageDialogQueue>();
const instances = new WeakMap<HTMLElement, WebMessageDialog>();
const hostOnlyClasses = new Set(['wr-component', 'wr-webmessagedialog', 'wr-message-dialog-host']);
const overlayPaintProperties = new Set([
  'background-color',
  'background-image',
  'color',
  'border-color',
  'border-style',
  'border-width',
]);
let nextDialogId = 0;

function messageDialogQueue(document: Document): MessageDialogQueue {
  let queue = queues.get(document);
  if (queue === undefined) {
    queue = { waiting: [] };
    queues.set(document, queue);
  }
  return queue;
}

function presentNextMessageDialog(queue: MessageDialogQueue): void {
  if (queue.active !== undefined) return;
  const request = queue.waiting.shift();
  if (request === undefined) return;
  queue.active = request;
  request.present();
}

function elementWithClass<K extends keyof HTMLElementTagNameMap>(
  document: Document,
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

function createMessageDialog(
  host: HTMLElement,
  options: MessageDialogPresentation,
  onResult: (result: WebMessageDialogResult) => void,
): {
  dialog: HTMLDialogElement;
  body: HTMLElement;
  initialFocus: HTMLElement;
} {
  const doc = host.ownerDocument;
  const dialog = elementWithClass(doc, 'dialog', 'wr-message-dialog-shell');
  const id = `wr-message-dialog-${String(++nextDialogId)}`;
  for (const className of host.classList) {
    if (!hostOnlyClasses.has(className)) dialog.classList.add(className);
  }
  for (let index = 0; index < host.style.length; index += 1) {
    const property = host.style.item(index);
    if (property.startsWith('--') || overlayPaintProperties.has(property)) {
      dialog.style.setProperty(
        property,
        host.style.getPropertyValue(property),
        host.style.getPropertyPriority(property),
      );
    }
  }
  dialog.style.setProperty('--wr-message-dialog-width', `${String(options.dialogWidth)}px`);
  dialog.dataset.variant = options.variant;
  if (options.variant === 'warning' || options.variant === 'danger') {
    dialog.setAttribute('role', 'alertdialog');
  }
  dialog.setAttribute('aria-modal', 'true');
  const body = elementWithClass(doc, 'div', 'wr-message-dialog-body');
  if (options.icon) {
    const graphic = createLucideIconElement(doc, options.icon);
    graphic.dataset.lucideIcon = options.icon;
    const icon = elementWithClass(doc, 'span', 'wr-message-dialog-icon');
    icon.append(graphic);
    body.append(icon);
  }
  const copy = elementWithClass(doc, 'div', 'wr-message-dialog-copy');
  if (options.title) {
    const heading = elementWithClass(doc, 'h2', 'wr-message-dialog-title');
    heading.id = `${id}-title`;
    heading.textContent = options.title;
    dialog.setAttribute('aria-labelledby', heading.id);
    copy.append(heading);
  } else {
    dialog.setAttribute('aria-label', options.ariaLabel);
  }
  const message = elementWithClass(doc, 'div', 'wr-message-dialog-message');
  message.id = `${id}-message`;
  message.textContent = options.message;
  dialog.setAttribute('aria-describedby', message.id);
  copy.append(message);
  body.append(copy);
  dialog.append(body);

  let closeButton: HTMLButtonElement | undefined;
  if (options.showCloseButton) {
    closeButton = elementWithClass(doc, 'button', 'wr-message-dialog-close');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', options.closeLabel);
    closeButton.append(createLucideIconElement(doc, 'x'));
    closeButton.addEventListener('click', () => onResult('dismissed'));
    dialog.append(closeButton);
  }

  let focusButton: HTMLButtonElement | undefined;
  if (options.buttons.length > 0) {
    const actions = elementWithClass(doc, 'div', 'wr-message-dialog-actions');
    for (const result of options.buttons) {
      const button = elementWithClass(doc, 'button', 'wr-message-dialog-button');
      button.type = 'button';
      button.dataset.result = result;
      button.dataset.primary = String(options.primaryButton === result);
      button.textContent = options.labels[result];
      button.addEventListener('click', () => onResult(result));
      if (result === options.focusButton) focusButton = button;
      actions.append(button);
    }
    dialog.append(actions);
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (options.closeOnEscape) onResult('dismissed');
  });
  dialog.addEventListener('close', () => onResult('dismissed'));
  if (options.closeOnBackdrop) {
    const clickedBackdrop = (event: MouseEvent): boolean => {
      if (event.target !== dialog) return false;
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX >= rect.right ||
        event.clientY < rect.top ||
        event.clientY >= rect.bottom
      );
    };
    let startedOnBackdrop = false;
    dialog.addEventListener('pointerdown', (event) => {
      startedOnBackdrop = clickedBackdrop(event);
    });
    dialog.addEventListener('click', (event) => {
      if (startedOnBackdrop && clickedBackdrop(event)) onResult('dismissed');
      startedOnBackdrop = false;
    });
  }

  const initialFocus = focusButton ?? closeButton ?? body;
  if (initialFocus === body) body.tabIndex = -1;
  initialFocus.autofocus = true;
  return { dialog, body, initialFocus };
}

/** A tray component that presents native modal messages and returns the selected action. */
export class WebMessageDialog extends WebComponent implements WebMessageDialogSettings {
  public title: string = WEB_MESSAGE_DIALOG_DEFAULTS.title;
  public message: string = WEB_MESSAGE_DIALOG_DEFAULTS.message;
  public variant: WebMessageDialogVariant = WEB_MESSAGE_DIALOG_DEFAULTS.variant;
  public buttonSet: WebMessageDialogButtonSet = WEB_MESSAGE_DIALOG_DEFAULTS.buttonSet;
  public showIcon: boolean = WEB_MESSAGE_DIALOG_DEFAULTS.showIcon;
  public infoIcon: LucideIconName | '' = WEB_MESSAGE_DIALOG_DEFAULTS.infoIcon;
  public successIcon: LucideIconName | '' = WEB_MESSAGE_DIALOG_DEFAULTS.successIcon;
  public warningIcon: LucideIconName | '' = WEB_MESSAGE_DIALOG_DEFAULTS.warningIcon;
  public dangerIcon: LucideIconName | '' = WEB_MESSAGE_DIALOG_DEFAULTS.dangerIcon;
  public yesText: string = WEB_MESSAGE_DIALOG_DEFAULTS.yesText;
  public okText: string = WEB_MESSAGE_DIALOG_DEFAULTS.okText;
  public noText: string = WEB_MESSAGE_DIALOG_DEFAULTS.noText;
  public cancelText: string = WEB_MESSAGE_DIALOG_DEFAULTS.cancelText;
  public dialogWidth: number = WEB_MESSAGE_DIALOG_DEFAULTS.dialogWidth;
  public showCloseButton: boolean = WEB_MESSAGE_DIALOG_DEFAULTS.showCloseButton;
  public closeOnEscape: boolean = WEB_MESSAGE_DIALOG_DEFAULTS.closeOnEscape;
  public closeOnBackdrop: boolean = WEB_MESSAGE_DIALOG_DEFAULTS.closeOnBackdrop;

  #disposed = false;
  #dismiss: (() => void) | undefined;
  #dialog: HTMLDialogElement | undefined;

  public constructor(element: HTMLElement) {
    super(element);
    const existing = instances.get(element);
    if (existing !== undefined) return existing;
    instances.set(element, this);
    element.hidden = true;
    element.classList.add('wr-message-dialog-host');
  }

  /** True while this instance owns the visible modal. */
  public get isOpen(): boolean {
    return this.#dialog?.open === true;
  }

  public override get visible(): boolean {
    return this.isOpen;
  }

  public override set visible(value: boolean) {
    if (!value) this.close();
  }

  /** Shows a plain-text message. Calls wait in order when a message dialog is already open. */
  public override show(
    message = this.message,
    options: WebMessageDialogOptions = {},
  ): Promise<WebMessageDialogResult> {
    if (this.#disposed) return Promise.resolve('dismissed');
    const presentation = projectMessageDialogPresentation(
      projectMessageDialogSettings(this),
      message,
      options,
    );
    const queue = messageDialogQueue(this.element.ownerDocument);
    return new Promise((resolve) => {
      const request: MessageDialogRequest = {
        owner: this,
        present: () => this.#present(queue, request, presentation),
        resolve,
      };
      queue.waiting.push(request);
      presentNextMessageDialog(queue);
    });
  }

  /** Dismisses the open message owned by this instance. */
  public close(): void {
    this.#dismiss?.();
  }

  public override hide(): void {
    this.close();
  }

  public set onResult(
    handler:
      | ((
          sender: this,
          event: CustomEvent<WebMessageDialogResultEventDetail>,
        ) => void | Promise<void>)
      | null,
  ) {
    this.bindEvent(
      'OnResult',
      handler === null
        ? null
        : (sender, event) =>
            handler(sender, event as CustomEvent<WebMessageDialogResultEventDetail>),
    );
  }

  public override dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    instances.delete(this.element);
    const queue = queues.get(this.element.ownerDocument);
    if (queue !== undefined) {
      const remaining: MessageDialogRequest[] = [];
      for (const request of queue.waiting) {
        if (request.owner === this) request.resolve('dismissed');
        else remaining.push(request);
      }
      queue.waiting = remaining;
    }
    this.close();
    super.dispose();
  }

  #present(
    queue: MessageDialogQueue,
    request: MessageDialogRequest,
    presentation: MessageDialogPresentation,
  ): void {
    const doc = this.element.ownerDocument;
    const HtmlElement = doc.defaultView?.HTMLElement;
    const previousFocus = doc.activeElement;
    let settled = false;
    const finish = (result: WebMessageDialogResult): void => {
      if (settled) return;
      settled = true;
      this.#dismiss = undefined;
      this.#dialog = undefined;
      if (dialog.open) dialog.close();
      dialog.remove();
      if (
        (doc.activeElement === doc.body || doc.activeElement === null) &&
        HtmlElement !== undefined &&
        previousFocus instanceof HtmlElement &&
        previousFocus.isConnected
      ) {
        previousFocus.focus({ preventScroll: true });
      }
      queue.active = undefined;
      request.resolve(result);
      if (!this.#disposed) {
        this.emit('OnResult', { result } satisfies WebMessageDialogResultEventDetail);
      }
      presentNextMessageDialog(queue);
    };
    const { dialog, body, initialFocus } = createMessageDialog(this.element, presentation, finish);
    this.#dismiss = () => finish('dismissed');
    this.#dialog = dialog;
    try {
      doc.body.append(dialog);
      dialog.showModal();
      if (doc.activeElement !== initialFocus) initialFocus.focus({ preventScroll: true });
      if (body.scrollHeight > body.clientHeight) body.tabIndex = 0;
    } catch {
      finish('dismissed');
    }
  }
}
