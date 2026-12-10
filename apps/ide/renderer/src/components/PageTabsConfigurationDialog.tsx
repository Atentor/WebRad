import { Icon } from './Icon';
import { useEffect, useId, useMemo, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import {
  PageTabsConfigurationSchema,
  normalizePageTabsConfiguration,
  suggestPageTabKey,
  type ComponentNode,
  type PageTabItem,
  type PageTabsConfiguration,
} from '@webrad/project-model';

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
  const dialogRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef(
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const initial = useMemo(
    () => normalizePageTabsConfiguration(component.props.tabsConfig),
    [component],
  );
  const [tabs, setTabs] = useState<readonly PageTabItem[]>(initial.tabs);
  const [activeKey, setActiveKey] = useState<string | null>(initial.activeKey);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('input, select, button')?.focus();
    const returnFocus = returnFocusRef.current;
    return () => {
      if (returnFocus?.isConnected) returnFocus.focus();
    };
  }, []);

  const configuration: PageTabsConfiguration = {
    schemaVersion: 1,
    tabs,
    activeKey: tabs.some((tab) => tab.key === activeKey) ? activeKey : (tabs[0]?.key ?? null),
  };
  const validation = PageTabsConfigurationSchema.safeParse(configuration);
  const missingPage = tabs.some((tab) => !pages.some((page) => page.id === tab.pageId));
  const error = !validation.success
    ? (validation.error.issues[0]?.message ?? 'Invalid configuration.')
    : missingPage
      ? 'Every tab needs a page that exists in the project.'
      : null;

  const update = (index: number, patch: Partial<PageTabItem>): void => {
    const previousKey = tabs[index]?.key;
    setTabs(tabs.map((tab, position) => (position === index ? { ...tab, ...patch } : tab)));
    if (patch.key !== undefined && previousKey === activeKey) setActiveKey(patch.key);
  };
  const add = (): void => {
    const page = pages[0];
    if (page === undefined) return;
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
  const move = (index: number, offset: -1 | 1): void => {
    const target = index + offset;
    if (target < 0 || target >= tabs.length) return;
    const next = [...tabs];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setTabs(next);
  };

  return createPortal(
    <div
      className="wr-modal-backdrop"
      role="presentation"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="wr-modal wr-data-grid-configuration-dialog wr-page-tabs-configuration-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="wr-modal-header">
          <div>
            <span className="wr-modal-eyebrow">Page Tabs / {component.name}</span>
            <h2 id={titleId}>Configure tabs</h2>
          </div>
          <button
            type="button"
            className="wr-modal-close"
            aria-label="Close Page Tabs configuration"
            onClick={onClose}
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
            <p className="wr-modal-description">
              Static tabs open when the page starts. The key is used by <code>activate(key)</code>,{' '}
              <code>close(key)</code> and the address bar.
            </p>
            {tabs.length === 0 && <p className="wr-modal-description">No static tabs yet.</p>}
            <ol className="wr-page-tabs-rows">
              {tabs.map((tab, index) => (
                <li key={index} className="wr-page-tabs-row">
                  <select
                    aria-label={`Page of tab ${String(index + 1)}`}
                    className="wr-inspector-input"
                    value={tab.pageId}
                    onChange={(event) => update(index, { pageId: event.currentTarget.value })}
                  >
                    {!pages.some((page) => page.id === tab.pageId) && (
                      <option value={tab.pageId}>(missing page)</option>
                    )}
                    {pages.map((page) => (
                      <option key={page.id} value={page.id}>
                        {page.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={`Caption of tab ${String(index + 1)}`}
                    className="wr-inspector-input"
                    placeholder="Caption"
                    value={tab.caption}
                    onChange={(event) => update(index, { caption: event.currentTarget.value })}
                  />
                  <input
                    aria-label={`Key of tab ${String(index + 1)}`}
                    className="wr-inspector-input"
                    placeholder="Key"
                    spellCheck={false}
                    value={tab.key}
                    onChange={(event) => update(index, { key: event.currentTarget.value })}
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={tab.closable}
                      onChange={(event) => update(index, { closable: event.currentTarget.checked })}
                    />
                    <span>Closable</span>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={tab.visible !== false}
                      onChange={(event) => update(index, { visible: event.currentTarget.checked })}
                    />
                    <span>Visible</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="active-tab"
                      checked={configuration.activeKey === tab.key}
                      onChange={() => setActiveKey(tab.key)}
                    />
                    <span>Starts active</span>
                  </label>
                  <button
                    type="button"
                    aria-label={`Move tab ${String(index + 1)} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move tab ${String(index + 1)} down`}
                    disabled={index === tabs.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove tab ${String(index + 1)}`}
                    onClick={() => setTabs(tabs.filter((_, position) => position !== index))}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" onClick={add} disabled={pages.length === 0}>
              Add tab
            </button>
            {pages.length === 0 && (
              <p className="wr-modal-description">Add another page to the project first.</p>
            )}
            {error !== null && <p role="alert">{error}</p>}
          </div>
          <footer className="wr-modal-actions wr-data-grid-configuration-actions">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={error !== null}>
              Save
            </button>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
}
