import { useRef, type ReactElement, type ReactNode } from 'react';
import { Icon } from './Icon';

interface SidebarSearchProps {
  readonly label: string;
  readonly clearLabel: string;
  readonly placeholder?: string;
  readonly value: string;
  readonly onChange: (query: string) => void;
  readonly count: number;
  readonly total?: number;
  readonly onEnter?: () => void;
  readonly children?: ReactNode;
}

export function SidebarSearch({
  label,
  clearLabel,
  placeholder = label,
  value,
  onChange,
  count,
  total,
  onEnter,
  children,
}: SidebarSearchProps): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const filtering = value.trim().length > 0;
  return (
    <div className="wr-sidebar-tools">
      <div className="wr-sidebar-search">
        <Icon name="search" />
        <input
          ref={input}
          type="search"
          aria-label={label}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              onChange('');
            } else if (onEnter && event.key === 'Enter') {
              event.preventDefault();
              event.stopPropagation();
              if (!event.repeat) onEnter();
            }
          }}
        />
        <span className="wr-sidebar-match-count" aria-live="polite" aria-atomic="true">
          {filtering ? (total === undefined ? count : `${count}/${total}`) : total}
        </span>
        {value.length > 0 && (
          <button
            type="button"
            className="wr-sidebar-tool"
            aria-label={clearLabel}
            title="Clear search (Esc)"
            onClick={() => {
              input.current?.focus();
              onChange('');
            }}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

export function SidebarFoldButton({
  expand,
  target,
  onClick,
}: {
  readonly expand: boolean;
  readonly target: string;
  readonly onClick: () => void;
}): ReactElement {
  const action = `${expand ? 'Expand' : 'Collapse'} ${target}`;
  return (
    <button
      type="button"
      className="wr-sidebar-tool"
      aria-label={action}
      title={action}
      onClick={onClick}
    >
      <Icon name={expand ? 'list-chevrons-up-down' : 'list-chevrons-down-up'} />
    </button>
  );
}
