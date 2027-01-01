import { componentRegistry } from '@webrad/component-registry';
import { DESIGNER_VIEWPORTS, type DesignerViewportName } from '@webrad/designer';
import type { PageModel, ResolvedThemeMode } from '@webrad/project-model';
import { useId, type ReactElement, type ReactNode } from 'react';
import { ComponentIcon } from './ComponentIcon';
import { DesignerOverflow } from './DesignerOverflow';
import type { DesignerMetrics } from './DesignerViewControls';
import { Icon, type IconName } from './Icon';

export const NONVISUAL_TAB_ID = 'wr-sidebar-tab-nonvisual';
export type DesignerSidebarMode = 'builder' | 'responsive' | 'nonvisual' | 'project';

interface DesignerSidebarProps {
  previewTheme?: ResolvedThemeMode;
  onPreviewThemeChange?: (mode: ResolvedThemeMode) => void;
  mode: DesignerSidebarMode;
  onModeChange: (mode: DesignerSidebarMode) => void;
  page: PageModel | null;
  viewport: DesignerViewportName;
  metrics?: DesignerMetrics;
  onInspectOverflow?: (id: string, member?: string) => void;
  onViewportChange: (viewport: DesignerViewportName) => void;
  onInspectPage: () => void;
  tree: ReactNode;
  nonvisual?: ReactNode;
  explorer: ReactNode;
}

const VIEWPORT_ICONS: Record<DesignerViewportName, IconName> = {
  desktop: 'monitor',
  tablet: 'tablet',
  mobile: 'smartphone',
};

const SIDEBAR_TABS = [
  { mode: 'builder', label: 'Builder', icon: 'layout-panel-left' },
  { mode: 'responsive', label: 'Responsive', icon: 'monitor-smartphone' },
  { mode: 'nonvisual', label: 'Nonvisual', icon: 'boxes' },
] as const;

function layoutLabel(mode: string): string {
  return mode.charAt(0).toUpperCase() + mode.slice(1).replaceAll('-', ' ');
}

function ResponsivePanel({
  page,
  viewport,
  onViewportChange,
  previewTheme = 'light',
  onPreviewThemeChange,
  onInspectPage,
  metrics,
  onInspectOverflow,
}: DesignerSidebarProps): ReactElement {
  const id = useId();
  const root = page?.components.find((node) => node.id === page.rootComponentId);
  const definition = root && componentRegistry.get(root.type);
  const surface = root && page ? definition?.designSurface?.(root, { document: page }) : undefined;
  const automatic = root && page && definition?.automaticLayout?.(root, { document: page });
  const item = root?.layout.item;
  const container = root?.layout.container;
  const fixedWidth = surface?.width ?? (item?.width === 'fixed' ? page?.width : undefined);
  const defaultWidth =
    page === null
      ? '—'
      : item?.width === 'fit-content'
        ? 'Fit content'
        : fixedWidth === undefined
          ? 'Available width'
          : `${fixedWidth} px`;

  return (
    <div className="wr-responsive-panel">
      <div className="wr-responsive-viewport">
        <h2>Preview width</h2>
        <div className="wr-viewport-presets" role="group" aria-label="Responsive viewport">
          {Object.entries(DESIGNER_VIEWPORTS).map(([name, preset]) => {
            const key = name as DesignerViewportName;
            const width = preset.width === null ? defaultWidth : `${preset.width} px`;
            const active = viewport === key;
            return (
              <button
                type="button"
                key={key}
                aria-label={preset.label}
                aria-describedby={`${id}-width-${key}`}
                aria-pressed={active}
                disabled={page === null}
                onClick={() => onViewportChange(key)}
              >
                <Icon name={VIEWPORT_ICONS[key]} />
                <strong>{preset.label}</strong>
                <span className="wr-viewport-width" id={`${id}-width-${key}`}>
                  {width}
                </span>
                {active && <Icon name="check" className="wr-viewport-check" />}
              </button>
            );
          })}
        </div>
        <p className="wr-responsive-hint">
          {page === null
            ? 'Open a design to preview different widths.'
            : 'Try a different width without changing the saved page size.'}
        </p>
      </div>
      {page && metrics && onInspectOverflow && (
        <DesignerOverflow page={page} metrics={metrics} onInspect={onInspectOverflow} />
      )}
      {onPreviewThemeChange !== undefined && (
        <label className="wr-designer-theme-select">
          <span>
            <Icon name={previewTheme === 'dark' ? 'moon' : 'sun'} />
            Preview theme
          </span>
          <select
            aria-label="Designer preview theme"
            value={previewTheme}
            onChange={(event) => onPreviewThemeChange(event.target.value as ResolvedThemeMode)}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      )}
      {page && root && container && item && (
        <div className="wr-responsive-page">
          <h2>Page layout</h2>
          <div className="wr-responsive-root" title={root.name}>
            <ComponentIcon icon={definition?.icon} />
            <strong>{root.name}</strong>
          </div>
          <dl>
            <div>
              <dt>Container</dt>
              <dd>{automatic ? 'Automatic' : layoutLabel(container.mode)}</dd>
            </div>
            <div>
              <dt>Width</dt>
              <dd>
                {item.width === 'fixed' ? `Fixed · ${page.width} px` : layoutLabel(item.width)}
              </dd>
            </div>
            <div>
              <dt>Height</dt>
              <dd>
                {item.height === 'fixed' ? `Fixed · ${page.height} px` : layoutLabel(item.height)}
              </dd>
            </div>
            {!automatic && (container.mode === 'row' || container.mode === 'column') && (
              <>
                <div>
                  <dt>Gap</dt>
                  <dd>{container.gap} px</dd>
                </div>
                <div>
                  <dt>Wrap</dt>
                  <dd>{container.wrap ? 'Yes' : 'No'}</dd>
                </div>
              </>
            )}
          </dl>
          <button type="button" onClick={onInspectPage}>
            {automatic ? 'Inspect settings' : 'Edit page layout'} <Icon name="chevron-right" />
          </button>
        </div>
      )}
    </div>
  );
}

export function DesignerSidebar(props: DesignerSidebarProps): ReactElement {
  const id = useId();
  const panelId = `${id}-panel`;
  const tabStop = props.mode === 'project' ? 'builder' : props.mode;
  const tabs = SIDEBAR_TABS.filter(({ mode }) => mode !== 'nonvisual' || props.nonvisual);
  const tabId = (mode: DesignerSidebarMode) =>
    mode === 'nonvisual' ? NONVISUAL_TAB_ID : `${id}-${mode}`;
  return (
    <section className="wr-designer-sidebar">
      <div className="wr-builder-tabs" role="tablist" aria-label="Designer tools">
        {tabs.map(({ mode, label, icon }, index) => (
          <button
            key={mode}
            id={tabId(mode)}
            type="button"
            role="tab"
            aria-label={mode === 'nonvisual' ? 'Nonvisual Components' : label}
            title={mode === 'nonvisual' ? 'Nonvisual Components' : label}
            aria-controls={panelId}
            aria-selected={props.mode === mode}
            tabIndex={tabStop === mode ? 0 : -1}
            onClick={() => props.onModeChange(mode)}
            onKeyDown={(event) => {
              const offset = event.key === 'ArrowRight' ? 1 : -1;
              const count = tabs.length;
              const next =
                event.key === 'Home'
                  ? tabs[0]
                  : event.key === 'End'
                    ? tabs.at(-1)
                    : event.key === 'ArrowLeft' || event.key === 'ArrowRight'
                      ? tabs[(index + offset + count) % count]
                      : undefined;
              if (!next) return;
              event.preventDefault();
              props.onModeChange(next.mode);
              document.getElementById(tabId(next.mode))?.focus();
            }}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div
        className="wr-sidebar-content"
        id={panelId}
        role={props.mode === 'project' ? 'region' : 'tabpanel'}
        aria-label={props.mode === 'project' ? 'Project Explorer' : undefined}
        aria-labelledby={props.mode === 'project' ? undefined : tabId(props.mode)}
      >
        {props.mode === 'builder' ? (
          props.tree
        ) : props.mode === 'project' ? (
          props.explorer
        ) : props.mode === 'nonvisual' ? (
          props.nonvisual
        ) : (
          <ResponsivePanel {...props} />
        )}
      </div>
    </section>
  );
}
