import { projectLine } from '@webrad/runtime/line';
import { projectProgressBar } from '@webrad/runtime/progress-bar';
import { projectIcon } from '@webrad/runtime/icon';
import {
  crudToolbarButtons,
  normalizeCrudToolbarConfiguration,
} from '@webrad/runtime/crud-toolbar-model';
import { defaultComponentRegistry } from '@webrad/component-registry';
import { LucideGraphic } from './lucide-graphic.js';
import { MenuView } from './menu-view.js';
import { LoginView } from './login-view.js';
import { MessageDialogPreview } from './message-dialog-preview.js';
import { ProgressBarGraphic } from './progress-bar-graphic.js';
import { PanelProgressGraphic } from './panel-progress-graphic.js';
import { ChartsPreview } from './charts-preview.js';
import { ProjectAssetsContext, resolveProjectImageSource } from './project-assets.js';
import {
  DEFAULT_PAGE_TABS_LAYOUT,
  normalizeDataGridConfiguration,
  normalizePageTabsConfiguration,
  ChartsConfigurationSchema,
  createDefaultChartsConfiguration,
  normalizeRepeatingGroupConfiguration,
  type Bounds,
  type ComponentNode,
  type DataGridColumn,
  type DataGridConfiguration,
} from '@webrad/project-model';
import {
  projectComponentVisual,
  projectPanelBackground,
  readBooleanProperty,
  readIntegerProperty,
  readStringListProperty,
  readStringProperty,
  resolveDataGridColumnTrackWidths,
  tokenizeTailwindClasses,
} from '@webrad/runtime/visual';
import { getWebRadIconShapes, isWebRadIconName, type WebRadIconShape } from '@webrad/runtime/icons';
import { bindImageResampling, imagePlaceholderSource } from '@webrad/runtime/image-display';
import {
  WebHtml,
  WebDate,
  WebEdit,
  configureWebDate,
  configureWebEdit,
  projectRepeatingGroupRowStyle,
} from '@webrad/runtime';
import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';

export type ComponentEventName =
  | 'OnClick'
  | 'OnIconClick'
  | 'OnChange'
  | 'OnInput'
  | 'OnFocus'
  | 'OnBlur'
  | 'OnMouseEnter'
  | 'OnMouseLeave';

export interface ComponentViewProps {
  node: ComponentNode;
  designTime?: boolean;
  /** Tailwind classes resolved from the node's selected project style. */
  styleClassName?: string;
  /** Visual descendants for containers such as WebPage, WebPanel, and WebPopup. */
  children?: ReactNode;
  /** Row geometry comes from the saved child template, never sampled API data. */
  templateChildrenBounds?: readonly Bounds[];
  /**
   * Lets a design-only host inspect an otherwise hidden visual component
   * without mutating the versioned project model.
   */
  forceVisible?: boolean;
  onEvent?: (eventName: ComponentEventName, node: ComponentNode) => void;
}

type ComponentRenderer = (props: ComponentViewProps) => ReactElement;

function PanelView({
  node,
  designTime,
  styleClassName,
  children,
}: ComponentViewProps): ReactElement {
  const assets = useContext(ProjectAssetsContext);
  const attributes = sharedAttributes(node, designTime, styleClassName);
  const backgroundImage = resolveProjectImageSource(
    readStringProperty(node, 'backgroundImage'),
    assets,
  );
  return (
    <section
      {...attributes}
      style={{
        ...attributes.style,
        ...projectPanelBackground({ ...node.props, backgroundImage }, styleClassName !== undefined),
        ...(Array.isArray(node.props.webradPaintOverrides) &&
        node.props.webradPaintOverrides.includes('backgroundColor') &&
        styleClassName !== undefined &&
        backgroundImage.trim() === ''
          ? { backgroundImage: 'none' }
          : {}),
      }}
      aria-label={readStringProperty(node, 'caption', node.name)}
    >
      {children}
      <PanelProgressGraphic node={node} />
    </section>
  );
}
function ImageView({ node, designTime, styleClassName }: ComponentViewProps): ReactElement {
  const assets = useContext(ProjectAssetsContext);
  const authoredSource = readStringProperty(node, 'src');
  const source =
    authoredSource.trim() === ''
      ? imagePlaceholderSource(
          readStringProperty(node, 'placeholder') === 'user' ? 'user' : 'image',
        )
      : resolveProjectImageSource(authoredSource, assets);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (ref.current !== null) return bindImageResampling(ref.current);
  }, [source]);
  const attributes = sharedAttributes(node, designTime, styleClassName);
  const objectFit = readStringProperty(node, 'objectFit', styleClassName ? 'style' : 'contain');
  return (
    <img
      {...attributes}
      ref={ref}
      alt={readStringProperty(node, 'alt', node.name)}
      draggable={false}
      src={source}
      style={{
        ...attributes.style,
        ...(objectFit === 'style' ? {} : { objectFit: objectFit as CSSProperties['objectFit'] }),
      }}
    />
  );
}

function HtmlView({ node, designTime, styleClassName }: ComponentViewProps): ReactElement {
  const ref = useRef<HTMLIFrameElement>(null);
  const html = readStringProperty(node, 'html');
  const title = readStringProperty(node, 'title', 'HTML content');
  useEffect(() => {
    if (ref.current === null) return;
    const component = new WebHtml(ref.current);
    component.title = title;
    component.html = html;
    return () => component.dispose();
  }, [html, title]);
  return (
    <iframe
      // A new source owns a fresh browsing context; an earlier in-flight srcdoc
      // navigation must not commit over the current model projection.
      key={html}
      sandbox=""
      {...sharedAttributes(node, designTime, styleClassName)}
      ref={ref}
      title={title}
      inert={designTime || !readBooleanProperty(node, 'enabled', true)}
      tabIndex={designTime ? -1 : undefined}
    />
  );
}

function EditView({ node, designTime, styleClassName, onEvent }: ComponentViewProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current === null) return;
    const component = new WebEdit(ref.current);
    configureWebEdit(component, node.props);
    component.enabled = readBooleanProperty(node, 'enabled', true);
    component.tabIndex = designTime ? -1 : readIntegerProperty(node, 'tabIndex', 0);
    if (typeof node.events.OnIconClick === 'string' && node.events.OnIconClick.trim() !== '') {
      component.bindEvent('OnIconClick', () => {
        if (!designTime) onEvent?.('OnIconClick', node);
      });
    }
    if (!designTime) {
      for (const name of ['OnChange', 'OnInput', 'OnFocus', 'OnBlur'] as const) {
        component.bindEvent(name, () => onEvent?.(name, node));
      }
    }
    return () => component.dispose();
  }, [node, designTime, onEvent]);
  return (
    <div
      {...sharedAttributes(node, designTime, styleClassName)}
      data-webrad-name={node.name}
      ref={ref}
    />
  );
}

function DateView({ node, designTime, styleClassName, onEvent }: ComponentViewProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current === null) return;
    const component = new WebDate(ref.current);
    configureWebDate(component, node.props, node.name);
    component.enabled = readBooleanProperty(node, 'enabled', true);
    component.tabIndex = designTime ? -1 : readIntegerProperty(node, 'tabIndex', 0);
    if (!designTime) {
      for (const name of ['OnChange', 'OnInput', 'OnFocus', 'OnBlur'] as const) {
        component.bindEvent(name, () => onEvent?.(name, node));
      }
    }
    return () => component.dispose();
  }, [node, designTime, onEvent]);
  return (
    <div {...sharedAttributes(node, designTime, styleClassName)} ref={ref} inert={designTime} />
  );
}

function sharedAttributes(
  node: ComponentNode,
  designTime = false,
  styleClassName?: string,
  forceVisible = false,
): {
  className: string;
  style: CSSProperties;
  hidden: boolean;
  'aria-hidden': boolean;
  'aria-disabled': boolean;
  'data-component-id': string;
  'data-component-type': string;
  'data-webrad-clickable'?: string;
  title?: string;
  tabIndex?: number;
} {
  const visual = projectComponentVisual(node, 'fill');
  const visible = forceVisible || visual.visible;
  const paintOverrides = Array.isArray(node.props.webradPaintOverrides)
    ? node.props.webradPaintOverrides
    : [];
  const paintStyle =
    styleClassName === undefined
      ? Object.fromEntries(Object.entries(visual.style).filter(([name]) => name !== 'margin'))
      : {
          width: visual.style.width,
          height: visual.style.height,
          ...(paintOverrides.includes('backgroundColor') &&
          visual.style.backgroundColor !== undefined
            ? { backgroundColor: visual.style.backgroundColor, backgroundImage: 'none' }
            : {}),
          ...(paintOverrides.includes('color') ? { color: visual.style.color } : {}),
          ...(paintOverrides.includes('borderColor')
            ? { borderColor: visual.style.borderColor }
            : {}),
        };
  // In the Designer, the structural host owns child margins so flex layout
  // measures spacing without moving the fill-sized visual inside that host.
  const margins = Object.fromEntries(
    (['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const)
      .filter((name) => (visual.style[name] ?? visual.style.margin) !== undefined)
      .map((name) => [name, visual.style[name] ?? visual.style.margin]),
  );
  const style = {
    ...paintStyle,
    ...(visual.style.whiteSpace === undefined
      ? {}
      : {
          whiteSpace: visual.style.whiteSpace,
          overflowWrap: visual.style.overflowWrap,
          wordBreak: visual.style.wordBreak,
        }),
    ...(designTime && node.parentId !== null && Object.keys(margins).length > 0
      ? { marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0 }
      : margins),
  };
  return {
    className: [...visual.classNames, ...tokenizeTailwindClasses(styleClassName ?? '')].join(' '),
    style: !visible && !visual.collapseWhenHidden ? { ...style, visibility: 'hidden' } : style,
    hidden: !visible && visual.collapseWhenHidden,
    'aria-hidden': !visible,
    'aria-disabled': !visual.enabled,
    'data-component-id': node.id,
    'data-component-type': node.type,
    ...(typeof node.events.OnClick === 'string' && node.events.OnClick.trim().length > 0
      ? { 'data-webrad-clickable': '' }
      : {}),
    ...(visual.title === undefined ? {} : { title: visual.title }),
    ...(designTime
      ? { tabIndex: -1 }
      : visual.tabIndex === undefined
        ? {}
        : { tabIndex: visual.tabIndex }),
  };
}

function renderWebRadIconShape(shape: WebRadIconShape, index: number): ReactElement {
  if (shape.kind === 'path') {
    return (
      <path
        d={shape.d}
        fill={shape.fill}
        key={`${shape.kind}-${String(index)}`}
        stroke={shape.stroke}
        strokeWidth={shape.strokeWidth}
      />
    );
  }
  return (
    <circle
      cx={shape.cx}
      cy={shape.cy}
      fill={shape.fill}
      key={`${shape.kind}-${String(index)}`}
      r={shape.r}
      stroke={shape.stroke}
      strokeWidth={shape.strokeWidth}
    />
  );
}

function WebRadPreviewIcon({
  name,
  className,
}: {
  readonly name: string;
  readonly className?: string;
}): ReactElement {
  const iconName = isWebRadIconName(name) ? name : 'info';
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {getWebRadIconShapes(iconName).map((shape, index) => renderWebRadIconShape(shape, index))}
    </svg>
  );
}

function ButtonIcon({
  name,
  className = '',
}: {
  readonly name: string;
  readonly className?: string;
}): ReactElement {
  const iconName = isWebRadIconName(name) ? name : 'add';
  return (
    <svg
      aria-hidden="true"
      className={`wr-button-icon${className.length > 0 ? ` ${className}` : ''}`}
      data-webrad-button-icon=""
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {getWebRadIconShapes(iconName).map((shape, index) => renderWebRadIconShape(shape, index))}
    </svg>
  );
}

function DataGridButtonPreview({ column }: { readonly column: DataGridColumn }): ReactElement {
  const caption =
    column.fixedCaption.length > 0
      ? column.fixedCaption
      : column.fieldPath.length > 0
        ? column.header || 'Value'
        : '';
  return (
    <button
      aria-label={caption.length > 0 ? undefined : column.header || 'Button'}
      className="wr-data-grid-button"
      type="button"
    >
      {column.buttonIcon !== null && (
        <span aria-hidden="true" className="wr-data-grid-button-icon-slot">
          <ButtonIcon className="wr-data-grid-button-icon" name={column.buttonIcon} />
        </span>
      )}
      {caption.length > 0 && <span className="wr-data-grid-button-caption">{caption}</span>}
    </button>
  );
}

function dataGridLayoutStyle(
  configuration: DataGridConfiguration,
  availableWidth: number,
): CSSProperties {
  const minWidth = configuration.columns.reduce(
    (total, column) => total + (column.widthMode === 'fixed' ? column.width : column.minWidth),
    0,
  );
  return {
    '--wr-data-grid-columns': resolveDataGridColumnTrackWidths(
      configuration.columns,
      Math.max(availableWidth, minWidth),
    )
      .map((width) => `${String(width)}px`)
      .join(' '),
    '--wr-data-grid-min-width': `${String(minWidth)}px`,
    '--wr-data-grid-fixed-row-height': `${String(configuration.fixedRowHeight)}px`,
    '--wr-data-grid-min-row-height': `${String(configuration.minRowHeight)}px`,
    '--wr-data-grid-max-row-height':
      configuration.maxRowHeight === null ? 'none' : `${String(configuration.maxRowHeight)}px`,
    '--wr-data-grid-cell-padding-x': `${String(configuration.cellPaddingHorizontal)}px`,
    '--wr-data-grid-cell-padding-y': `${String(configuration.cellPaddingVertical)}px`,
    '--wr-data-grid-config-horizontal-line-width': configuration.showHorizontalLines
      ? '1px'
      : '0px',
    '--wr-data-grid-config-vertical-line-width': configuration.showVerticalLines ? '1px' : '0px',
  } as CSSProperties;
}

function DataGridScroll({
  configuration,
  fallbackWidth,
  contentClassName,
  children,
}: {
  readonly configuration: DataGridConfiguration;
  readonly fallbackWidth: number;
  readonly contentClassName: string;
  readonly children: ReactNode;
}): ReactElement {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState<number>();
  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;
    const updateWidth = (): void => {
      const width = scroll.clientWidth;
      if (width > 0) setAvailableWidth(width);
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(scroll);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="wr-data-grid-scroll" ref={scrollRef}>
      <div
        className={contentClassName}
        data-webrad-row-height-mode={configuration.rowHeightMode}
        data-webrad-wrap-text={String(configuration.wrapText)}
        style={dataGridLayoutStyle(configuration, availableWidth ?? fallbackWidth)}
      >
        {children}
      </div>
    </div>
  );
}

function RepeatingGroupView({
  node,
  designTime,
  styleClassName,
  children,
  templateChildrenBounds = [],
}: ComponentViewProps): ReactElement {
  const configuration = normalizeRepeatingGroupConfiguration(node.props.repeatingGroupConfig);
  const rowStyle = Object.fromEntries(
    Object.entries(
      projectRepeatingGroupRowStyle(configuration, node.layout, templateChildrenBounds),
    ).map(([property, value]) => [
      property.replace(/-([a-z])/gu, (_match: string, letter: string) => letter.toUpperCase()),
      value,
    ]),
  ) as CSSProperties;
  const child = Children.toArray(children)[0];
  const placeholder =
    node.children.length === 0 ? (
      <span
        className="wr-repeating-group-template-placeholder"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          padding: 12,
          opacity: 0.65,
          pointerEvents: 'none',
        }}
      >
        Drop components to design one repeated row
      </span>
    ) : null;
  const row =
    isValidElement<{
      className?: string;
      style?: CSSProperties;
      children?: ReactNode;
    }>(child) && child.props.className?.split(/\s+/u).includes('wr-runtime-children') === true ? (
      cloneElement(
        child,
        {
          className: `${child.props.className ?? ''} wr-repeating-group-row`,
          style: { ...child.props.style, ...rowStyle },
          ...{
            'data-webrad-repeating-row': 'template',
            'data-webrad-child-host': '',
            role: 'listitem',
          },
        },
        child.props.children,
        placeholder,
      )
    ) : (
      <div
        className="wr-repeating-group-row"
        data-webrad-repeating-row="template"
        data-webrad-child-host=""
        role="listitem"
        style={{ position: 'relative', ...rowStyle }}
      >
        {children}
        {placeholder}
      </div>
    );
  return (
    <div
      {...sharedAttributes(node, designTime, styleClassName)}
      role="list"
      aria-label={node.name}
      style={{
        ...sharedAttributes(node, designTime, styleClassName).style,
        display: 'flex',
        flexDirection: 'column',
        gap: configuration.gap,
        overflow: 'auto',
      }}
    >
      {row}
    </div>
  );
}

function ProgressBarView({
  node,
  designTime,
  styleClassName,
  onEvent,
}: ComponentViewProps): ReactElement {
  const state = projectProgressBar(node.props);
  return (
    <div
      {...sharedAttributes(node, designTime, styleClassName)}
      role="progressbar"
      aria-label={node.name}
      aria-valuemin={state.min}
      aria-valuemax={state.max}
      aria-valuenow={state.value}
      aria-valuetext={state.label}
      data-webrad-progress-format={state.format}
      onClick={() => onEvent?.('OnClick', node)}
    >
      <ProgressBarGraphic state={state} />
    </div>
  );
}
const renderers: Readonly<Record<string, ComponentRenderer>> = Object.freeze({
  WebToast: ({ node, designTime, styleClassName }) => (
    <div
      {...sharedAttributes(node, designTime)}
      className="wr-toast-preview"
      style={{ width: 'min(100%, 444px)', height: 'auto' }}
      aria-label="Toast style preview"
    >
      {(
        [
          { state: 'sucess', label: 'Success', property: 'sucessIcon', icon: 'check-circle' },
          { state: 'alert', label: 'Alert', property: 'alertIcon', icon: 'warning' },
          { state: 'danger', label: 'Danger', property: 'dangerIcon', icon: 'alert-circle' },
          { state: 'notifier', label: 'Notifier', property: 'notifierIcon', icon: 'info' },
        ] as const
      ).map(({ state, label, property, icon }) => {
        const value = node.props[property];
        const name = value === '' ? '' : isWebRadIconName(value) ? value : icon;
        return (
          <div
            key={state}
            className={['wr-toast-item', styleClassName ?? ''].join(' ')}
            data-toast-state={state}
            style={{ animation: 'none' }}
          >
            {name !== '' && <WebRadPreviewIcon name={name} className="wr-toast-icon" />}
            <span className="wr-toast-message">{label} message</span>
            <button
              type="button"
              className="wr-toast-close"
              aria-label="Dismiss notification"
              tabIndex={-1}
            >
              <WebRadPreviewIcon name="close" />
            </button>
          </div>
        );
      })}
    </div>
  ),
  WebMessageDialog: MessageDialogPreview,
  WebCrudToolbar: ({ node, designTime, styleClassName }) => {
    const configuration = normalizeCrudToolbarConfiguration(node.props);
    return (
      <div {...sharedAttributes(node, designTime, styleClassName ?? undefined)}>
        <div
          className="wr-crud-toolbar-buttons"
          data-wrap={configuration.wrap}
          data-orientation={configuration.orientation}
          style={
            { '--wr-crud-toolbar-button-size': `${configuration.buttonSize}px` } as CSSProperties
          }
        >
          {crudToolbarButtons
            .filter(({ action }) => configuration.visibleButtons.includes(action))
            .map(({ action, label, icon }) => (
              <span
                className="wr-crud-toolbar-button"
                data-action={action}
                title={label}
                key={action}
              >
                <LucideGraphic icon={configuration.icons[action] ?? icon} />
              </span>
            ))}
        </div>
      </div>
    );
  },
  WebLogin: ({ node, designTime, styleClassName }) => (
    <LoginView node={node} attributes={sharedAttributes(node, designTime, styleClassName)} />
  ),
  WebMenu: ({ node, designTime, styleClassName }) => (
    <MenuView
      node={node}
      designTime={designTime}
      attributes={sharedAttributes(node, designTime, styleClassName)}
    />
  ),
  WebFloatingMenu: ({ node, styleClassName }) => (
    <MenuView node={node} designTime attributes={sharedAttributes(node, true, styleClassName)} />
  ),
  WebIcon: ({ node, designTime, styleClassName, onEvent }) => {
    const state = projectIcon(node.props);
    return (
      <button
        {...sharedAttributes(node, designTime, styleClassName)}
        type="button"
        role={state.mode === 'button' ? 'button' : 'img'}
        aria-label={state.accessibleLabel || node.name}
        tabIndex={
          designTime || state.mode === 'icon' ? -1 : readIntegerProperty(node, 'tabIndex', 0)
        }
        disabled={!readBooleanProperty(node, 'enabled', true)}
        data-webrad-icon={state.icon}
        data-webrad-icon-mode={state.mode}
        onClick={() => {
          if (state.mode === 'button') onEvent?.('OnClick', node);
        }}
        onFocus={() => onEvent?.('OnFocus', node)}
        onBlur={() => onEvent?.('OnBlur', node)}
        onMouseEnter={() => onEvent?.('OnMouseEnter', node)}
        onMouseLeave={() => onEvent?.('OnMouseLeave', node)}
      >
        <LucideGraphic icon={state.icon} strokeWidth={state.strokeWidth} />
      </button>
    );
  },
  WebLine: ({ node, designTime, styleClassName, onEvent }) => {
    const state = projectLine(node.props);
    const hasContent = state.caption.length > 0 || state.icon !== '';
    return (
      <div
        {...sharedAttributes(node, designTime, styleClassName)}
        role="separator"
        aria-orientation={state.orientation}
        aria-label={state.accessibleLabel.trim() || state.caption.trim() || undefined}
        data-webrad-line-orientation={state.orientation}
        onClick={() => onEvent?.('OnClick', node)}
      >
        <span className="wr-line-layout" data-webrad-line-content={String(hasContent)}>
          <span className="wr-line-segment" />
          {hasContent && (
            <span className="wr-line-center" aria-hidden="true">
              {state.icon !== '' && (
                <WebRadPreviewIcon name={state.icon} className="wr-line-icon" />
              )}
              {state.caption.length > 0 && <span className="wr-line-caption">{state.caption}</span>}
            </span>
          )}
          <span className="wr-line-segment" />
        </span>
      </div>
    );
  },
  WebPageTabs: ({ node, designTime, styleClassName }) => {
    const configuration = normalizePageTabsConfiguration(node.props.tabsConfig);
    const visibleTabs = configuration.tabs.filter((tab) => tab.visible !== false);
    const { position, alignment, density } = configuration.layout ?? DEFAULT_PAGE_TABS_LAYOUT;
    const active =
      visibleTabs.find((tab) => tab.key === configuration.activeKey)?.key ??
      visibleTabs[0]?.key ??
      '';
    return (
      <div
        {...sharedAttributes(node, designTime, styleClassName)}
        data-webrad-page-tabs=""
        data-tab-position={position}
        data-tab-alignment={alignment}
        data-tab-density={density}
      >
        <div
          className="wr-page-tabs-strip"
          role="tablist"
          aria-orientation={position === 'left' || position === 'right' ? 'vertical' : 'horizontal'}
        >
          {configuration.tabs.every((tab) => tab.visible === false) ? (
            <div className="wr-page-tabs-tab" data-webrad-active="true">
              <span className="wr-page-tabs-label">{node.name}</span>
            </div>
          ) : (
            configuration.tabs
              .filter((tab) => tab.visible !== false)
              .map((tab) => (
                <div
                  key={tab.key}
                  className="wr-page-tabs-tab"
                  data-webrad-active={String(tab.key === active)}
                >
                  <span
                    className="wr-page-tabs-label"
                    role="tab"
                    aria-selected={tab.key === active}
                  >
                    {tab.caption}
                  </span>
                  {tab.closable && (
                    <span className="wr-page-tabs-close" aria-hidden="true">
                      ×
                    </span>
                  )}
                </div>
              ))
          )}
        </div>
        <div className="wr-page-tabs-body" />
      </div>
    );
  },
  WebProgressBar: ProgressBarView,
  WebRepeatingGroup: RepeatingGroupView,
  WebPage: ({ node, designTime, styleClassName, children }) => (
    <section
      {...sharedAttributes(node, designTime, styleClassName)}
      aria-label={readStringProperty(node, 'caption', node.name)}
    >
      {children}
    </section>
  ),
  WebPanel: (props) => <PanelView {...props} />,
  WebGroup: ({ node, designTime, children }) => (
    <section {...sharedAttributes(node, designTime)} aria-label={node.name}>
      {children}
    </section>
  ),
  // A popup is authored from the nonvisual tray, but it is still a visual
  // runtime component. The Styles workspace needs a stable, accessible
  // surface instead of an active browser dialog, so styles can be previewed
  // without entering the modal top layer. Its one inner host owns child layout
  // while the Popup root receives the same style-class pipeline as every other
  // visual component.
  WebPopup: ({ node, designTime, styleClassName, children, forceVisible }) => (
    <section
      {...sharedAttributes(node, designTime, styleClassName, forceVisible)}
      aria-label={node.name}
      role="dialog"
    >
      <div className="wr-popup-children" data-webrad-popup-children="">
        {children}
      </div>
    </section>
  ),
  WebReusableElement: ({ node, designTime, styleClassName, children }) => (
    <section
      {...sharedAttributes(node, designTime, styleClassName)}
      aria-label={readStringProperty(node, 'caption', node.name)}
      data-webrad-reusable-instance="true"
    >
      {children}
    </section>
  ),
  WebLabel: ({ node, designTime, styleClassName }) => (
    <span
      {...sharedAttributes(node, designTime, styleClassName)}
      data-webrad-label-fit-height={
        node.layout.item.height === 'fit-content' || node.props.autoSize === true
          ? 'true'
          : undefined
      }
    >
      <span data-webrad-text-content="">{readStringProperty(node, 'caption', 'Label')}</span>
    </span>
  ),
  WebHtml: HtmlView,
  WebDate: DateView,
  WebCharts: ({ node, designTime, styleClassName }) => {
    const parsed = ChartsConfigurationSchema.safeParse(node.props.chartsConfig);
    return (
      <div {...sharedAttributes(node, designTime, styleClassName)}>
        <ChartsPreview
          configuration={parsed.success ? parsed.data : createDefaultChartsConfiguration()}
          sample={designTime === true}
        />
      </div>
    );
  },
  WebEdit: EditView,
  WebTextArea: ({ node, designTime, styleClassName, onEvent }) => {
    const attributes = sharedAttributes(node, designTime, styleClassName);
    const fitHeight = node.layout.item.height === 'fit-content';
    return (
      <textarea
        {...attributes}
        data-webrad-textarea-fit-height={fitHeight ? '' : undefined}
        style={fitHeight ? { ...attributes.style, height: 'auto' } : attributes.style}
        aria-label={readStringProperty(node, 'placeholder', node.name)}
        value={readStringProperty(node, 'value')}
        disabled={!readBooleanProperty(node, 'enabled', true)}
        placeholder={readStringProperty(node, 'placeholder')}
        readOnly={readBooleanProperty(node, 'readOnly')}
        rows={Math.max(1, readIntegerProperty(node, 'rows', 4))}
        spellCheck={readBooleanProperty(node, 'spellCheck', true)}
        onChange={() => onEvent?.('OnChange', node)}
      />
    );
  },
  WebButton: ({ node, designTime, styleClassName, onEvent }) => {
    const caption = readStringProperty(node, 'caption', 'Button');
    return (
      <button
        {...sharedAttributes(node, designTime, styleClassName)}
        aria-label={caption}
        type="button"
        disabled={!readBooleanProperty(node, 'enabled', true)}
        onClick={() => onEvent?.('OnClick', node)}
      >
        <ButtonIcon name={readStringProperty(node, 'icon', 'add')} />
        <span className="wr-button-text" data-webrad-text-content="">
          {caption}
        </span>
      </button>
    );
  },
  WebToggle: ({ node, designTime, styleClassName, onEvent }) => (
    <button
      {...sharedAttributes(node, designTime, styleClassName)}
      type="button"
      role="switch"
      aria-label={node.name}
      aria-checked={readBooleanProperty(node, 'checked')}
      disabled={!readBooleanProperty(node, 'enabled', true)}
      onClick={() => {
        onEvent?.('OnChange', node);
        onEvent?.('OnClick', node);
      }}
      onFocus={() => onEvent?.('OnFocus', node)}
      onBlur={() => onEvent?.('OnBlur', node)}
    >
      <span className="wr-toggle-track" aria-hidden="true" />
      <span className="wr-toggle-thumb" aria-hidden="true" />
    </button>
  ),
  WebCheckBox: ({ node, designTime, styleClassName, onEvent }) => (
    <label {...sharedAttributes(node, designTime, styleClassName)}>
      <input
        type="checkbox"
        checked={readBooleanProperty(node, 'checked')}
        disabled={!readBooleanProperty(node, 'enabled', true)}
        tabIndex={designTime ? -1 : undefined}
        onChange={() => onEvent?.('OnChange', node)}
      />
      <span data-webrad-checkbox-caption="" data-webrad-text-content="">
        {readStringProperty(node, 'caption', 'CheckBox')}
      </span>
    </label>
  ),
  WebComboBox: ({ node, designTime, styleClassName, onEvent }) => {
    const items = node.props.comboBoxConfig == null ? readStringListProperty(node, 'items') : [];
    const values = readStringListProperty(node, 'values');
    const selectedIndex = readIntegerProperty(node, 'selectedIndex', -1);
    return (
      <select
        {...sharedAttributes(node, designTime, styleClassName)}
        aria-label={node.name}
        value={
          selectedIndex >= 0
            ? (values[selectedIndex] ?? items[selectedIndex] ?? '')
            : readStringProperty(node, 'value')
        }
        disabled={!readBooleanProperty(node, 'enabled', true)}
        onChange={() => onEvent?.('OnChange', node)}
      >
        {items.map((item, index) => (
          <option key={index} value={values[index] ?? item}>
            {item}
          </option>
        ))}
      </select>
    );
  },
  WebImage: (props) => <ImageView {...props} />,
  WebVideoPlayer: ({ node, designTime, styleClassName }) => (
    <div
      {...sharedAttributes(node, designTime, styleClassName)}
      role="img"
      aria-label={`${node.name}: video player`}
    >
      <video
        preload="none"
        muted
        playsInline
        poster={readStringProperty(node, 'poster') || undefined}
        style={{
          width: '100%',
          height: '100%',
          position: 'absolute',
          inset: 0,
          objectFit: styleClassName
            ? 'inherit'
            : (readStringProperty(node, 'objectFit', 'contain') as CSSProperties['objectFit']),
          objectPosition: 'inherit',
          pointerEvents: 'none',
        }}
      />
      <span className="wr-video-designer-preview" aria-hidden="true">
        <span>▶</span>
        <span>{node.name}</span>
      </span>
    </div>
  ),
  WebListBox: ({ node, designTime, styleClassName, onEvent }) => {
    const items = readStringListProperty(node, 'items');
    const selectedIndex = readIntegerProperty(node, 'selectedIndex', -1);
    const multiple = readBooleanProperty(node, 'multiple');
    const selectedValue = items[selectedIndex] ?? readStringProperty(node, 'value');
    return (
      <select
        {...sharedAttributes(node, designTime, styleClassName)}
        aria-label={node.name}
        value={multiple ? (selectedValue.length > 0 ? [selectedValue] : []) : selectedValue}
        multiple={multiple}
        size={4}
        disabled={!readBooleanProperty(node, 'enabled', true)}
        onChange={() => onEvent?.('OnChange', node)}
      >
        {items.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    );
  },
  WebDataGrid: ({ node, designTime, styleClassName }) => {
    const configuration = normalizeDataGridConfiguration(node.props.dataGridConfig);
    const contentClassName = [
      'wr-data-grid-content',
      configuration.stripedRows ? 'wr-data-grid-striped' : '',
      configuration.showHorizontalLines
        ? 'wr-data-grid-horizontal-lines'
        : 'wr-data-grid-no-horizontal-lines',
      configuration.showVerticalLines ? 'wr-data-grid-vertical-lines' : '',
      configuration.showFooter ? 'wr-data-grid-has-footer' : '',
    ]
      .filter((className) => className.length > 0)
      .join(' ');
    return (
      <div
        {...sharedAttributes(node, designTime, styleClassName)}
        role="grid"
        aria-label={node.name}
      >
        <DataGridScroll
          configuration={configuration}
          fallbackWidth={node.bounds.width}
          contentClassName={contentClassName}
        >
          {configuration.showHeader && (
            <div
              className={`wr-data-grid-row wr-data-grid-header-row${configuration.stickyHeader ? ' wr-data-grid-sticky-header' : ''}`}
              role="row"
            >
              {configuration.columns.map((column) => (
                <div
                  className="wr-data-grid-cell wr-data-grid-header-cell"
                  data-webrad-data-grid-column={column.id}
                  key={column.id}
                  role="columnheader"
                  style={{ textAlign: column.headerAlign }}
                >
                  {column.header}
                </div>
              ))}
            </div>
          )}
          <div className="wr-data-grid-body" role="rowgroup">
            {[0, 1, 2].map((rowIndex) => (
              <div className="wr-data-grid-row wr-data-grid-body-row" key={rowIndex} role="row">
                {configuration.columns.map((column) => (
                  <div
                    className="wr-data-grid-cell"
                    data-webrad-data-grid-column={column.id}
                    key={column.id}
                    role="gridcell"
                    style={{ textAlign: column.cellAlign }}
                  >
                    {column.cellKind === 'image' ? (
                      <span aria-label={column.header} role="img">
                        Image
                      </span>
                    ) : column.cellKind === 'button' ? (
                      <DataGridButtonPreview column={column} />
                    ) : column.cellKind === 'toggle' ? (
                      <button
                        type="button"
                        role="switch"
                        aria-label={column.header || 'Toggle'}
                        aria-checked={column.fieldPath.length > 0 && rowIndex % 2 === 0}
                        aria-readonly="true"
                        aria-disabled="true"
                        className="wr-component wr-webtoggle wr-data-grid-toggle"
                        tabIndex={-1}
                        disabled
                      >
                        <span className="wr-toggle-track" aria-hidden="true" />
                        <span className="wr-toggle-thumb" aria-hidden="true" />
                      </button>
                    ) : column.cellKind === 'checkbox' ? (
                      <label className="wr-data-grid-checkbox-control">
                        <input
                          aria-label={column.fixedCaption || column.header}
                          checked={rowIndex % 2 === 0}
                          className="wr-data-grid-checkbox"
                          readOnly
                          type="checkbox"
                        />
                        {column.fixedCaption.length > 0 && (
                          <span className="wr-data-grid-checkbox-caption">
                            {column.fixedCaption}
                          </span>
                        )}
                      </label>
                    ) : (
                      column.fieldPath || 'Value'
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {configuration.showFooter && (
            <div
              className={`wr-data-grid-row wr-data-grid-footer-row${configuration.stickyFooter ? ' wr-data-grid-sticky-footer' : ''}`}
              role="row"
            >
              {configuration.columns.map((column) => (
                <div
                  className="wr-data-grid-cell wr-data-grid-footer-cell"
                  data-webrad-data-grid-column={column.id}
                  key={column.id}
                  role="gridcell"
                  style={{ textAlign: column.cellAlign }}
                >
                  {column.footer}
                </div>
              ))}
            </div>
          )}
        </DataGridScroll>
      </div>
    );
  },
});

export function ComponentView(props: ComponentViewProps): ReactElement {
  const renderer = Object.hasOwn(renderers, props.node.type)
    ? renderers[props.node.type]
    : undefined;
  if (!renderer) {
    const definition = defaultComponentRegistry.get(props.node.type);
    if (props.designTime && definition?.packageRuntime !== undefined) {
      const attributes = sharedAttributes(props.node, true, props.styleClassName);
      return (
        <div {...attributes} className={`${attributes.className} wr-designer-packaged-component`}>
          {definition.displayName}
        </div>
      );
    }
    return (
      <div {...sharedAttributes(props.node, props.designTime, props.styleClassName)} role="alert">
        Unknown component: {props.node.type}
      </div>
    );
  }
  return renderer(props);
}

// Utility export is intentionally colocated with the renderer registry.
// eslint-disable-next-line react-refresh/only-export-components
export function hasComponentRenderer(type: string): boolean {
  return Object.hasOwn(renderers, type);
}
