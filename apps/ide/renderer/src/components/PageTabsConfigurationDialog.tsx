import {
  DEFAULT_PAGE_TABS_LAYOUT,
  PageTabsAlignmentSchema,
  PageTabsConfigurationSchema,
  PageTabsDensitySchema,
  PageTabsPositionSchema,
  normalizePageTabsConfiguration,
  suggestPageTabKey,
  type ComponentNode,
  type PageTabItem,
  type PageTabsConfiguration,
} from '@webrad/project-model';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import { createPortal } from 'react-dom';
import { useChangedDraft, useDraftClose } from './useDraftClose';
import { Icon } from './Icon';
import { useRowConfigurationDialog } from './useRowConfigurationDialog';
import './PageTabsConfigurationDialog.css';

interface PageTabsConfigurationDialogProps {
  readonly component: ComponentNode;
  /** Pages that can be shown in a tab; the page that holds the control is excluded. */
  readonly pages: readonly { readonly id: string; readonly name: string }[];
  readonly onSave: (configuration: PageTabsConfiguration) => void;
  readonly onClose: () => void;
}

export function PageTabsConfigurationDialog({
  component,
  pages,
  onSave,
  onClose,
}: PageTabsConfigurationDialogProps): ReactElement {
  const titleId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const focusSelectionRef = useRef(false);
  const initial = useMemo(
    () => normalizePageTabsConfiguration(component.props.tabsConfig),
    [component.props.tabsConfig],
  );
  const [tabs, setTabs] = useState(initial.tabs);
  const [activeKey, setActiveKey] = useState(initial.activeKey);
  const [layout, setLayout] = useState(initial.layout ?? DEFAULT_PAGE_TABS_LAYOUT);
  const { requestClose, confirmation } = useDraftClose(
    useChangedDraft({ tabs, activeKey, layout }),
    onClose,
  );
  const { dialogRef, handleKeyDown } = useRowConfigurationDialog(requestClose, '.wr-modal-close');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedTab = tabs[selectedIndex];
  const pageNames = new Map(pages.map(({ id, name }) => [id, name]));
  const tabCaption = (tab: PageTabItem, index: number): string =>
    tab.caption.trim() || `Tab ${String(index + 1)}`;

  useEffect(() => {
    if (!focusSelectionRef.current) return;
    focusSelectionRef.current = false;
    const target =
      listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      dialogRef.current?.querySelector<HTMLElement>(
        '.wr-page-tabs-add:not(:disabled), .wr-page-tabs-cancel',
      );
    target?.focus();
  }, [dialogRef, selectedIndex, tabs.length]);

  const handleListKeys = (event: KeyboardEvent<HTMLUListElement>): void => {
    const destinations: Partial<Record<string, number>> = {
      ArrowUp: Math.max(0, selectedIndex - 1),
      ArrowDown: Math.min(tabs.length - 1, selectedIndex + 1),
      Home: 0,
      End: tabs.length - 1,
    };
    const target = destinations[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if (target === selectedIndex) return;
    focusSelectionRef.current = true;
    setSelectedIndex(target);
  };

  const configuration: PageTabsConfiguration = {
    schemaVersion: 1,
    tabs,
    layout,
    activeKey: tabs.some((tab) => tab.key === activeKey) ? activeKey : (tabs[0]?.key ?? null),
  };
  const validation = PageTabsConfigurationSchema.safeParse(configuration);
  const missingPage = tabs.some((tab) => !pageNames.has(tab.pageId));
  const error = !validation.success
    ? (validation.error.issues[0]?.message ?? 'Invalid configuration.')
    : missingPage
      ? 'Every tab needs a page that exists in the project.'
      : null;
  const fieldInvalid = (name: keyof PageTabItem): boolean =>
    validation.error?.issues.some(
      ({ path }) => path[0] === 'tabs' && path[1] === selectedIndex && path[2] === name,
    ) ?? false;

  const update = (patch: Partial<PageTabItem>): void => {
    setTabs(tabs.map((tab, index) => (index === selectedIndex ? { ...tab, ...patch } : tab)));
    if (patch.key !== undefined && selectedTab?.key === activeKey) setActiveKey(patch.key);
  };
  const add = (): void => {
    const page = pages[0];
    if (page === undefined) return;
    focusSelectionRef.current = true;
    setSelectedIndex(tabs.length);
    setTabs([
      ...tabs,
      {
        key: suggestPageTabKey(
          page.name,
          tabs.map((tab) => tab.key),
        ),
        pageId: page.id,
        caption: page.name,
        closable: false,
        visible: true,
      },
    ]);
  };
  const move = (offset: -1 | 1): void => {
    const target = selectedIndex + offset;
    if (selectedTab === undefined || target < 0 || target >= tabs.length) return;
    const next = [...tabs];
    next.splice(selectedIndex, 1);
    next.splice(target, 0, selectedTab);
    focusSelectionRef.current = target + offset < 0 || target + offset >= next.length;
    setSelectedIndex(target);
    setTabs(next);
  };
  const remove = (): void => {
    focusSelectionRef.current = true;
    setSelectedIndex(Math.min(selectedIndex, Math.max(0, tabs.length - 2)));
    setTabs(tabs.filter((_, index) => index !== selectedIndex));
  };

  return createPortal(
    <div className="wr-modal-backdrop" role="presentation" onKeyDown={handleKeyDown}>
      <section
        ref={dialogRef}
        className="wr-modal wr-data-grid-configuration-dialog wr-page-tabs-configuration-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="wr-modal-header">
          <div className="wr-data-grid-configuration-title">
            <span className="wr-data-grid-configuration-title-icon">
              <Icon name="group" />
            </span>
            <div>
              <span className="wr-modal-eyebrow">Page Tabs / {component.name}</span>
              <h2 id={titleId}>Configure tabs</h2>
            </div>
          </div>
          <button
            type="button"
            className="wr-modal-close"
            aria-label="Close Page Tabs configuration"
            onClick={requestClose}
          >
            <Icon name="close" />
          </button>
        </header>
        <form
          className="wr-data-grid-configuration-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (error === null) onSave(configuration);
          }}
        >
          <div className="wr-data-grid-configuration-content">
            <fieldset className="wr-row-editor-section">
              <legend>Tab layout</legend>
              <div className="wr-data-grid-configuration-fields three-columns">
                <label>
                  <span>Position</span>
                  <select
                    name="position"
                    value={layout.position}
                    onChange={(event) => {
                      const position = PageTabsPositionSchema.parse(event.currentTarget.value);
                      setLayout((current) => ({ ...current, position }));
                    }}
                  >
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <label>
                  <span>Alignment</span>
                  <select
                    name="alignment"
                    value={layout.alignment}
                    onChange={(event) => {
                      const alignment = PageTabsAlignmentSchema.parse(event.currentTarget.value);
                      setLayout((current) => ({ ...current, alignment }));
                    }}
                  >
                    <option value="start">Start</option>
                    <option value="center">Center</option>
                    <option value="end">End</option>
                    <option value="stretch">Fill available space</option>
                  </select>
                </label>
                <label>
                  <span>Density</span>
                  <select
                    name="density"
                    value={layout.density}
                    onChange={(event) => {
                      const density = PageTabsDensitySchema.parse(event.currentTarget.value);
                      setLayout((current) => ({ ...current, density }));
                    }}
                  >
                    <option value="comfortable">Comfortable</option>
                    <option value="compact">Compact</option>
                  </select>
                </label>
              </div>
            </fieldset>
            <div className="wr-data-grid-columns-layout">
              <aside className="wr-data-grid-column-sidebar" aria-label="Static tabs">
                <button
                  className="wr-data-grid-add-column wr-page-tabs-add"
                  type="button"
                  onClick={add}
                  disabled={pages.length === 0}
                >
                  <Icon name="add" />
                  Add tab
                </button>
                {tabs.length > 0 && (
                  <ul
                    ref={listRef}
                    className="wr-data-grid-column-list"
                    role="listbox"
                    aria-label="Configured tabs"
                    onKeyDown={handleListKeys}
                  >
                    {tabs.map((tab, index) => {
                      const caption = tabCaption(tab, index);
                      const pageName = pageNames.get(tab.pageId) ?? 'Missing page';
                      const subtitle = pageName === caption ? tab.key : pageName;
                      return (
                        <li key={index} role="presentation">
                          <button
                            className="wr-data-grid-column-option"
                            type="button"
                            role="option"
                            aria-selected={index === selectedIndex}
                            tabIndex={index === selectedIndex ? 0 : -1}
                            onClick={() => setSelectedIndex(index)}
                            title={caption}
                          >
                            <span>{caption}</span>
                            {subtitle && subtitle !== caption && <small>{subtitle}</small>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>
              {selectedTab === undefined ? (
                <div className="wr-data-grid-column-card wr-page-tabs-empty">
                  <Icon name="group" />
                  <p className="wr-modal-description">
                    {pages.length === 0
                      ? 'Add another page to the project first.'
                      : 'Add a tab to open a project page at startup.'}
                  </p>
                </div>
              ) : (
                <section
                  className="wr-data-grid-column-card"
                  aria-labelledby={`${titleId}-selected-tab`}
                >
                  <header>
                    <h3 id={`${titleId}-selected-tab`}>{tabCaption(selectedTab, selectedIndex)}</h3>
                    <div className="wr-data-grid-column-actions">
                      <button
                        type="button"
                        aria-label="Move tab up"
                        disabled={selectedIndex === 0}
                        onClick={() => move(-1)}
                      >
                        <Icon name="chevron-up" />
                        Up
                      </button>
                      <button
                        type="button"
                        aria-label="Move tab down"
                        disabled={selectedIndex === tabs.length - 1}
                        onClick={() => move(1)}
                      >
                        <Icon name="chevron-down" />
                        Down
                      </button>
                      <button type="button" aria-label="Remove tab" onClick={remove}>
                        <Icon name="delete" />
                        Remove
                      </button>
                    </div>
                  </header>
                  <div className="wr-data-grid-configuration-fields">
                    <label>
                      <span>Page</span>
                      <select
                        name="page"
                        value={selectedTab.pageId}
                        aria-invalid={!pageNames.has(selectedTab.pageId)}
                        onChange={(event) => update({ pageId: event.currentTarget.value })}
                      >
                        {!pageNames.has(selectedTab.pageId) && (
                          <option value={selectedTab.pageId} disabled>
                            (missing page)
                          </option>
                        )}
                        {pages.map((page) => (
                          <option key={page.id} value={page.id}>
                            {page.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Caption</span>
                      <input
                        name="caption"
                        value={selectedTab.caption}
                        aria-invalid={fieldInvalid('caption')}
                        onChange={(event) => update({ caption: event.currentTarget.value })}
                      />
                    </label>
                    <label>
                      <span>Key</span>
                      <input
                        name="key"
                        spellCheck={false}
                        value={selectedTab.key}
                        aria-invalid={fieldInvalid('key')}
                        aria-describedby={`${titleId}-key-hint`}
                        onChange={(event) => update({ key: event.currentTarget.value })}
                      />
                    </label>
                  </div>
                  <p
                    className="wr-row-editor-hint wr-page-tabs-key-hint"
                    id={`${titleId}-key-hint`}
                  >
                    The key is used by <code>activate(key)</code>, <code>close(key)</code> and the
                    address bar.
                  </p>
                  <fieldset className="wr-data-grid-toggle-group wr-data-grid-configuration-toggles wr-page-tabs-options">
                    <legend>Options</legend>
                    <label>
                      <input
                        type="checkbox"
                        name="closable"
                        checked={selectedTab.closable}
                        onChange={(event) => update({ closable: event.currentTarget.checked })}
                      />
                      <span>Closable</span>
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        name="visible"
                        checked={selectedTab.visible !== false}
                        onChange={(event) => update({ visible: event.currentTarget.checked })}
                      />
                      <span>Visible</span>
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="active-tab"
                        checked={configuration.activeKey === selectedTab.key}
                        onChange={() => setActiveKey(selectedTab.key)}
                      />
                      <span>Starts active</span>
                    </label>
                  </fieldset>
                </section>
              )}
            </div>
            {error !== null && (
              <p className="wr-modal-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <footer className="wr-modal-actions wr-data-grid-configuration-actions">
            <button type="button" className="wr-page-tabs-cancel" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={error !== null}>
              Save
            </button>
          </footer>
        </form>
        {confirmation}
      </section>
    </div>,
    document.body,
  );
}
