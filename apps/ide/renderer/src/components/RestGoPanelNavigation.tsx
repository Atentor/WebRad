import type { ReactElement, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface RestGoPanelHeaderProps {
  readonly icon: IconName;
  readonly title: string;
  readonly detail?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}

export function RestGoPanelHeader({
  icon,
  title,
  detail,
  className = '',
  children,
}: RestGoPanelHeaderProps): ReactElement {
  return (
    <header className={`wr-restgo-panel-header ${className}`}>
      <div className="wr-restgo-panel-title">
        <span className="wr-restgo-panel-icon">
          <Icon name={icon} />
        </span>
        <div>
          <h2>{title}</h2>
          {detail && <p>{detail}</p>}
        </div>
      </div>
      {children}
    </header>
  );
}

interface RestGoPanelTab<T extends string> {
  readonly id: T;
  readonly label: string;
  readonly suffix?: ReactNode;
}

interface RestGoPanelTabsProps<T extends string> {
  readonly id: string;
  readonly label: string;
  readonly tabs: readonly RestGoPanelTab<T>[];
  readonly active: T;
  readonly onSelect: (tab: T) => void;
  readonly disabled?: boolean;
  readonly className?: string;
}

export function RestGoPanelTabs<T extends string>({
  id,
  label,
  tabs,
  active,
  onSelect,
  disabled,
  className = '',
}: RestGoPanelTabsProps<T>): ReactElement {
  return (
    <div className={`wr-restgo-panel-tabs ${className}`} role="tablist" aria-label={label}>
      {tabs.map((tab, index) => (
        <button
          key={tab.id}
          id={`${id}-tab-${tab.id}`}
          type="button"
          role="tab"
          disabled={disabled}
          aria-selected={tab.id === active}
          aria-controls={`${id}-panel`}
          tabIndex={tab.id === active ? 0 : -1}
          onClick={() => onSelect(tab.id)}
          onKeyDown={(event) => {
            let next: number | undefined;
            if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
            if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = tabs.length - 1;
            const target = next === undefined ? undefined : tabs[next];
            if (!target) return;
            event.preventDefault();
            onSelect(target.id);
            document.getElementById(`${id}-tab-${target.id}`)?.focus();
          }}
        >
          {tab.label}
          {tab.suffix}
        </button>
      ))}
    </div>
  );
}
