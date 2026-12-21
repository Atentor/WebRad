import {
  useLayoutEffect,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactElement,
} from 'react';
import { useEditorDraftPending } from './useEditorDraftPending';

interface DraftNumberInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'onChange'
  | 'onFocus'
  | 'onBlur'
  | 'onKeyDown'
  | 'min'
  | 'max'
  | 'step'
> {
  readonly value: number | null | undefined;
  readonly onChange: (value: number | null) => boolean | void;
  readonly validate?: (value: unknown) => boolean;
  readonly description?: string;
  readonly nullable?: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly integer?: boolean;
  /** Delay publishing edits until the user pauses; other consumers remain immediate. */
  readonly commitDelay?: number;
}

function numberText(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

function parsedNumber(text: string): number | undefined {
  const normalized = text.trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u.test(normalized)) return undefined;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : undefined;
}

/** Keeps incomplete numeric text local while publishing complete, valid values. */
export function DraftNumberInput({
  value,
  onChange,
  validate,
  description,
  nullable = false,
  min,
  max,
  step = 1,
  integer = false,
  commitDelay,
  readOnly,
  disabled,
  'aria-describedby': describedBy,
  ...inputProps
}: DraftNumberInputProps): ReactElement {
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState(() => numberText(value));
  const [error, setError] = useState<string | null>(null);
  const [sourceValue, setSourceValue] = useState(value);
  const [lastPublished, setLastPublished] = useState(value);
  const [focusStartValue, setFocusStartValue] = useState(value);
  const [edited, setEdited] = useState(false);
  const [composing, setComposing] = useState(false);
  const draftRef = useRef(draft);
  const editedRef = useRef(false);
  const skipBlurCommit = useRef(false);
  useLayoutEffect(() => {
    draftRef.current = draft;
    editedRef.current = edited;
  }, [draft, edited]);

  if (!Object.is(value, sourceValue)) {
    setSourceValue(value);
    if (!Object.is(value, lastPublished)) {
      setLastPublished(value);
      setFocusStartValue(value);
      setDraft(numberText(value));
      setError(null);
      setEdited(false);
    }
  }
  const parsedDraft = parsedNumber(draft);
  const pending =
    !readOnly &&
    !disabled &&
    edited &&
    (value === undefined ||
      (draft.trim().length === 0
        ? !(nullable && value === null)
        : parsedDraft === undefined || !Object.is(parsedDraft, value)));
  useEditorDraftPending(pending);

  const bounded = (next: number): number => {
    const result = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
    return integer ? Math.round(result) : result;
  };
  const publish = (next: number | null, confirmed = false): boolean => {
    // A mixed selection has no single starting value to restore on Escape.
    if (focusStartValue === undefined && !confirmed) return true;
    if (Object.is(next, lastPublished)) return true;
    if (validate && !validate(next)) {
      setError(description ?? 'Enter a valid value for this property.');
      return false;
    }
    if (onChange(next) === false) {
      setError('This value could not be applied. See Problems for details.');
      return false;
    }
    setLastPublished(next);
    return true;
  };
  const commit = (): boolean => {
    if (readOnly || disabled || !editedRef.current) return true;
    const currentDraft = draftRef.current;
    if (currentDraft.trim().length === 0 && nullable) {
      if (!publish(null, true)) return false;
      setDraft('');
      draftRef.current = '';
      setError(null);
      setEdited(false);
      editedRef.current = false;
      setFocusStartValue(null);
      return true;
    }
    const next = parsedNumber(currentDraft);
    if (next === undefined) {
      setError(currentDraft.trim().length === 0 ? 'Enter a number.' : 'Enter a valid number.');
      return false;
    }
    const normalized = bounded(next);
    if (!publish(normalized, true)) return false;
    setDraft(String(normalized));
    draftRef.current = String(normalized);
    setError(null);
    setEdited(false);
    editedRef.current = false;
    setFocusStartValue(normalized);
    return true;
  };
  const commitActiveDraft = useEffectEvent((event: Event) => {
    const input = inputRef.current;
    if (input !== null && document.activeElement === input && !commit()) event.preventDefault();
  });
  useEffect(() => {
    const onCommitDrafts = (event: Event): void => commitActiveDraft(event);
    window.addEventListener('webrad:commit-editor-drafts', onCommitDrafts);
    return () => window.removeEventListener('webrad:commit-editor-drafts', onCommitDrafts);
  }, []);
  const commitPausedDraft = useEffectEvent(() => {
    if (draft.trim().length === 0 ? nullable : parsedNumber(draft) !== undefined) commit();
  });
  useEffect(() => {
    if (commitDelay === undefined || !edited || composing || readOnly || disabled) return;
    const timer = window.setTimeout(() => commitPausedDraft(), commitDelay);
    return () => window.clearTimeout(timer);
  }, [commitDelay, draft, edited, composing, readOnly, disabled]);

  return (
    <div className="wr-draft-number">
      <input
        {...inputProps}
        ref={inputRef}
        type="text"
        role="spinbutton"
        inputMode="decimal"
        value={draft}
        data-editor-draft-pending={pending ? 'true' : undefined}
        readOnly={readOnly}
        disabled={disabled}
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-invalid={error !== null || undefined}
        aria-describedby={
          [describedBy, error === null ? undefined : errorId].filter(Boolean).join(' ') || undefined
        }
        onFocus={() => {
          setFocusStartValue(value);
          skipBlurCommit.current = false;
        }}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          draftRef.current = text;
          setError(null);
          if (readOnly || disabled) return;
          setEdited(true);
          editedRef.current = true;
          if (commitDelay === undefined) {
            if (text.trim().length === 0 && nullable) publish(null);
            const next = parsedNumber(text);
            if (next !== undefined && Object.is(bounded(next), next)) publish(next);
          }
        }}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onBlur={() => {
          if (skipBlurCommit.current) skipBlurCommit.current = false;
          else if (!commit() && commitDelay !== undefined) {
            const saved = numberText(value);
            setDraft(saved);
            draftRef.current = saved;
            setEdited(false);
            editedRef.current = false;
            setError(null);
          }
        }}
        onKeyDown={(event) => {
          if (readOnly || disabled) return;
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            const original = focusStartValue;
            if (original !== undefined) publish(original, true);
            setDraft(numberText(original));
            draftRef.current = numberText(original);
            setError(null);
            setEdited(false);
            editedRef.current = false;
            skipBlurCommit.current = true;
            event.currentTarget.blur();
          } else if (event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            if (!commit()) return;
            skipBlurCommit.current = true;
            event.currentTarget.blur();
          } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            event.stopPropagation();
            const current = parsedNumber(draft) ?? value ?? min ?? 0;
            const direction = event.key === 'ArrowUp' ? 1 : -1;
            const next = bounded(
              Number((current + direction * step * (event.shiftKey ? 10 : 1)).toPrecision(12)),
            );
            setEdited(true);
            editedRef.current = true;
            if (commitDelay === undefined) publish(next);
            setDraft(String(next));
            draftRef.current = String(next);
            setError(null);
          }
        }}
      />
      {error !== null && (
        <small id={errorId} className="wr-draft-number-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
