import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';

interface Props {
  readonly label: string;
  readonly ariaLabel?: string;
  readonly value: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number | 'any';
  readonly onChange: (value: number) => void;
}

/** A typed measurement is one edit. Intermediate digits must never resize or merge cells. */
export function ReportNumberField({
  label,
  ariaLabel,
  value,
  min = 0,
  max,
  step = 'any',
  onChange,
}: Props): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const stepping = useRef(false);
  const [draft, setDraft] = useState<string | null>(null);
  const editing = draft !== null;
  const publish = (field: HTMLInputElement): void => {
    const next = field.valueAsNumber;
    setDraft(null);
    if (Number.isFinite(next) && next !== value) onChange(next);
  };

  useLayoutEffect(() => {
    const field = input.current;
    if (!editing || !field) return;
    // Canvas drags prevent the browser's usual blur. Submit shortcuts may also
    // run without moving focus. Both need the new geometry before they start.
    const form = field.form;
    const commit = (): void => flushSync(() => field.blur());
    const leave = (event: PointerEvent): void => {
      if (event.target !== field) commit();
    };
    form?.addEventListener('pointerdown', leave, true);
    form?.addEventListener('submit', commit, true);
    window.addEventListener('webrad:commit-editor-drafts', commit);
    return () => {
      form?.removeEventListener('pointerdown', leave, true);
      form?.removeEventListener('submit', commit, true);
      window.removeEventListener('webrad:commit-editor-drafts', commit);
    };
  }, [editing]);

  return (
    <label>
      <span>{label}</span>
      <input
        ref={input}
        aria-label={ariaLabel ?? `Report ${label.toLowerCase()}`}
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft ?? value}
        onPointerDown={() => {
          stepping.current = true;
        }}
        onPointerUp={() => {
          stepping.current = false;
        }}
        onPointerCancel={() => {
          stepping.current = false;
        }}
        onKeyDown={(event) => {
          stepping.current = event.key === 'ArrowUp' || event.key === 'ArrowDown';
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            if (editing) publish(event.currentTarget);
          } else if (event.key === 'Escape' && editing) {
            event.preventDefault();
            event.stopPropagation();
            setDraft(null);
          }
        }}
        onKeyUp={() => {
          stepping.current = false;
        }}
        onBlur={(event) => {
          stepping.current = false;
          if (editing) publish(event.currentTarget);
        }}
        onChange={(event) => {
          const field = event.currentTarget;
          if (stepping.current || field !== document.activeElement) publish(field);
          else setDraft(field.value);
        }}
      />
    </label>
  );
}
