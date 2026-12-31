import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import {
  defaultShortcuts,
  displayShortcut,
  isValidShortcut,
  SHORTCUTS,
  shortcutFromKey,
  shortcutIds,
  type ShortcutId,
  type ShortcutMap,
} from '../../../shared/shortcuts';
import { useShortcuts } from '../shortcuts';
import { Icon } from './Icon';
import './shortcuts.css';

const groups = [...new Set(shortcutIds.map((id) => SHORTCUTS[id][0]))];

interface Props {
  onClose(): void;
  onSaved(map: ShortcutMap): void;
}

export function ShortcutsDialog({ onClose, onSaved }: Props): ReactElement {
  const { map } = useShortcuts();
  const [draft, setDraft] = useState<ShortcutMap>(map);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [recording, setRecording] = useState<ShortcutId | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const mac = window.webrad.platform === 'darwin';
  const changed = shortcutIds.some((id) => map[id] !== draft[id]);
  const modified = shortcutIds.filter((id) => draft[id] !== defaultShortcuts[id]);
  const needle = query.toLowerCase().replaceAll(' ', '');
  const matches = shortcutIds.filter((id) => {
    const [category, label] = SHORTCUTS[id];
    if (group === 'modified' ? !modified.includes(id) : group && group !== category) return false;
    return [label, category, draft[id], displayShortcut(draft[id], mac)].some((text) =>
      text.toLowerCase().replaceAll(' ', '').includes(needle),
    );
  });

  useLayoutEffect(() => {
    const element = dialog.current!;
    if (typeof element.showModal === 'function') element.showModal();
    else element.open = true;
    element.querySelector('input')?.focus();
    return () => element.close?.();
  }, []);

  const assign = (id: ShortcutId, key: string): void => {
    const conflict = key && shortcutIds.find((other) => other !== id && draft[other] === key);
    if (conflict) {
      const [category, name] = SHORTCUTS[conflict];
      setError(
        `${displayShortcut(key, mac)} is assigned to ${category} / ${name}. Clear it there first.`,
      );
      return;
    }
    setDraft({ ...draft, [id]: key });
    setError('');
    setRecording(null);
  };

  const record = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (!recording || event.key === 'Tab') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat || event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      setRecording(null);
      setError('');
      return;
    }
    if (['Control', 'Meta', 'Alt', 'Shift', 'AltGraph'].includes(event.key)) return;
    const key = shortcutFromKey(event);
    if (
      !key ||
      !isValidShortcut(recording, key) ||
      event.getModifierState('AltGraph') ||
      (mac ? event.ctrlKey : event.metaKey)
    ) {
      setError(`Unavailable shortcut. Try F1–F12 or a letter with ${mac ? 'Cmd' : 'Ctrl'} or Alt.`);
      return;
    }
    assign(recording, key);
  };

  const save = async (): Promise<void> => {
    setSaving(true);
    try {
      await window.webrad.commands.saveShortcuts(draft);
      onSaved(draft);
    } catch {
      setError('Could not save your keyboard shortcuts. Please try again.');
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="wr-modal wr-shortcuts"
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <header className="wr-modal-header">
        <div>
          <span className="wr-modal-eyebrow">Preferences</span>
          <h2 id={title}>Keyboard Shortcuts</h2>
        </div>
        <button
          className="wr-modal-close"
          aria-label="Close shortcuts"
          disabled={saving}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="wr-shortcut-filters">
        <input
          type="search"
          aria-label="Search shortcuts"
          placeholder="Search commands or keys"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          aria-label="Filter shortcuts"
          value={group}
          onChange={(event) => setGroup(event.target.value)}
        >
          <option value="">All categories ({shortcutIds.length})</option>
          <option value="modified">Modified ({modified.length})</option>
          {groups.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <div className="wr-shortcut-list" key={`${group}/${query}`}>
        <table>
          <thead>
            <tr>
              <th>Command</th>
              <th>Category</th>
              <th>Shortcut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((id) => {
              const [category, label] = SHORTCUTS[id];
              const active = recording === id;
              const key = displayShortcut(draft[id], mac);
              const original = displayShortcut(defaultShortcuts[id], mac) || 'Unassigned';
              return (
                <tr key={id} data-shortcut={id} data-recording={active || undefined}>
                  <th scope="row">{label}</th>
                  <td>{category}</td>
                  <td>
                    <button
                      className="wr-shortcut-key"
                      aria-label={`Change ${label} shortcut, ${key || 'unassigned'}`}
                      aria-pressed={active}
                      title={`Default: ${original}`}
                      disabled={saving}
                      onClick={(event) => {
                        event.currentTarget.focus();
                        setRecording(active ? null : id);
                        setError('');
                      }}
                      onBlur={() => {
                        setRecording(null);
                        setError('');
                      }}
                      onKeyDown={record}
                    >
                      {active ? 'Press keys…' : key ? <kbd>{key}</kbd> : 'Unassigned'}
                    </button>
                  </td>
                  <td>
                    <button
                      disabled={saving || !key}
                      aria-label={`Clear ${label} shortcut`}
                      title="Clear shortcut"
                      onClick={() => assign(id, '')}
                    >
                      <Icon name="close" />
                    </button>
                    <button
                      disabled={saving || !modified.includes(id)}
                      aria-label={`Reset ${label} shortcut`}
                      title={`Reset to ${original}`}
                      onClick={() => assign(id, defaultShortcuts[id])}
                    >
                      <Icon name="rotate-ccw" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!matches.length && <p>No matching commands.</p>}
      </div>
      <p role="status" className={error ? 'wr-modal-error' : undefined}>
        {error ||
          (recording
            ? 'Press a new combination, or Esc to cancel recording.'
            : 'Select a shortcut to change it. Changes apply to all projects on this device.')}
      </p>
      <footer className="wr-modal-actions">
        <button
          disabled={saving || !modified.length}
          onClick={() => {
            setDraft(defaultShortcuts);
            setError('');
          }}
        >
          Restore defaults
        </button>
        <button disabled={saving} onClick={onClose}>
          Cancel
        </button>
        <button className="primary" disabled={saving || !changed} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </footer>
    </dialog>
  );
}
