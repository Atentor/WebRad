import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import {
  APPLICATION_MENU_LABELS,
  type ApplicationMenuEntry,
  type ApplicationMenuLabel,
} from '../../../shared/window-chrome';
import { applicationIconUrl } from '../application-assets';

interface WindowTitleBarProps {
  preview: boolean;
  disabled: boolean;
  theme: 'dark' | 'light';
}

export function WindowTitleBar({ preview, disabled, theme }: WindowTitleBarProps): ReactElement {
  const menuRef = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [activeMenu, setActiveMenu] = useState<ApplicationMenuLabel | null>(null);
  const mac = window.webrad.platform === 'darwin';

  useEffect(() => {
    void window.webrad.chrome.setTheme(theme).catch((error: unknown) => {
      console.error('[IDE] Failed to update window title bar:', error);
    });
  }, [theme]);

  useEffect(
    () =>
      window.webrad.chrome.onFocusMenu(() => {
        if (disabled || preview) return;
        if (
          document.activeElement instanceof HTMLElement &&
          !menuRef.current?.contains(document.activeElement)
        )
          previousFocus.current = document.activeElement;
        menuRef.current?.querySelector('button')?.focus();
      }),
    [disabled, preview],
  );

  const popup = useRef<HTMLDivElement>(null);
  const [entries, setEntries] = useState<ApplicationMenuEntry[]>([]);
  const trigger = (label: ApplicationMenuLabel) =>
    menuRef.current?.querySelectorAll('button')[APPLICATION_MENU_LABELS.indexOf(label)];

  function openMenu(label: ApplicationMenuLabel | null) {
    setEntries([]);
    setActiveMenu(label);
  }

  if (activeMenu && (disabled || preview)) setActiveMenu(null);

  useEffect(() => {
    if (!activeMenu) return;

    let current = true;
    void window.webrad.chrome
      .menuItems(activeMenu)
      .then((items) => {
        if (!current) return;
        if (items.length) setEntries(items);
        else openMenu(null);
      })
      .catch((error: unknown) => {
        if (current) openMenu(null);
        console.error('[IDE] Failed to load menu:', error);
      });
    const close = () => openMenu(null);
    const outside = (event: Event) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target) &&
        !popup.current?.contains(event.target)
      )
        close();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      current = false;
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, [activeMenu, disabled, preview]);

  useLayoutEffect(() => {
    const panel = popup.current;
    const anchor = activeMenu && trigger(activeMenu);
    if (!panel || !anchor || !entries.length) return;
    const rect = anchor.getBoundingClientRect();
    panel.style.top = rect.bottom + 'px';
    panel.showPopover();
    panel.style.left = Math.max(0, Math.min(rect.left, innerWidth - panel.offsetWidth)) + 'px';
    panel.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
    return () => panel.hidePopover();
  }, [activeMenu, entries]);

  return (
    <header className="wr-window-titlebar" data-platform={window.webrad.platform}>
      <img className="wr-window-icon" src={applicationIconUrl} alt="" draggable={false} />
      {!mac && !preview && (
        <nav
          ref={menuRef}
          className="wr-window-menu"
          aria-label="Application menu"
          role="menubar"
          onKeyDown={(event) => {
            const buttons = [...event.currentTarget.querySelectorAll('button')];
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              buttons[
                (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length
              ]?.focus();
            } else if (event.key === 'Escape') {
              if (previousFocus.current?.isConnected) previousFocus.current.focus();
              else (document.activeElement as HTMLElement | null)?.blur();
            } else if (event.key === 'Home' || event.key === 'End') {
              event.preventDefault();
              buttons[event.key === 'Home' ? 0 : buttons.length - 1]?.focus();
            }
          }}
        >
          {APPLICATION_MENU_LABELS.map((label) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={activeMenu === label}
              disabled={disabled}
              onMouseEnter={() => {
                if (activeMenu && activeMenu !== label) openMenu(label);
              }}
              onMouseDown={() => {
                const focused = document.activeElement;
                if (
                  !activeMenu &&
                  focused instanceof HTMLElement &&
                  !menuRef.current?.contains(focused)
                )
                  previousFocus.current = focused;
              }}
              onClick={() => {
                openMenu(activeMenu === label ? null : label);
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  if (!activeMenu) openMenu(label);
                }
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {activeMenu && !disabled && !preview && entries.length > 0 && (
        <div
          ref={popup}
          popover="manual"
          className="wr-window-dropdown"
          role="menu"
          aria-label={activeMenu}
          onKeyDown={(event) => {
            const buttons = [
              ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'),
            ];
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const key = event.key;
            if (key === 'Escape' || key === 'Tab') {
              openMenu(null);
              trigger(activeMenu)?.focus();
            } else if (key === 'ArrowRight' || key === 'ArrowLeft') {
              const count = APPLICATION_MENU_LABELS.length;
              const next =
                (APPLICATION_MENU_LABELS.indexOf(activeMenu) +
                  (key === 'ArrowRight' ? 1 : -1) +
                  count) %
                count;
              openMenu(APPLICATION_MENU_LABELS[next] ?? null);
            } else if (key === 'Home' || key === 'End') {
              buttons[key === 'Home' ? 0 : buttons.length - 1]?.focus();
            } else if (key === 'ArrowDown' || key === 'ArrowUp') {
              buttons[
                (index + (key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
              ]?.focus();
            } else return;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          {entries.map((item) =>
            item.separator ? (
              <hr key={item.index} />
            ) : (
              <button
                key={item.index}
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={!item.enabled}
                onMouseMove={(event) => event.currentTarget.focus({ preventScroll: true })}
                onClick={() => {
                  openMenu(null);
                  if (previousFocus.current?.isConnected) previousFocus.current.focus();
                  void window.webrad.chrome
                    .activateMenuItem(activeMenu, item.index)
                    .catch((error: unknown) => {
                      console.error('[IDE] Failed to execute menu command:', error);
                    });
                }}
              >
                {item.label}
                {item.shortcut && <span>{item.shortcut}</span>}
              </button>
            ),
          )}
        </div>
      )}
    </header>
  );
}
