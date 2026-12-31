import { useId, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import {
  defaultFonts,
  fontFamilySchema,
  type FontPreferences,
} from '../../../shared/font-preferences';
import { editorFontOptions, generalFontFamily } from '../font-preferences';
import { Icon } from './Icon';
import './fonts-dialog.css';

type Section = keyof FontPreferences;
type Face = FontPreferences['general'];
const weights = [
  [300, 'Light'],
  [400, 'Regular'],
  [500, 'Medium'],
  [600, 'Semi Bold'],
  [700, 'Bold'],
] as const;
const bundled = {
  general: ['Default', 'System', 'Roboto', 'Inter', 'Open Sans', 'JetBrains Mono'],
  editor: ['JetBrains Mono', 'Monospace'],
};
const commonFaces = {
  general: ['Segoe UI', 'Arial', 'Tahoma', 'Verdana', 'Helvetica Neue', 'Ubuntu', 'Noto Sans'],
  editor: [
    'Cascadia Code',
    'Cascadia Mono',
    'Consolas',
    'Fira Code',
    'Menlo',
    'Monaco',
    'Source Code Pro',
    'Ubuntu Mono',
    'DejaVu Sans Mono',
    'Liberation Mono',
    'Courier New',
  ],
};

// Compare two fallback families without enumerating the user's font library.
function available(name: string): boolean {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return false;
  const width = (family: string): number => {
    context.font = `32px ${family}`;
    return context.measureText('WebRAD iIl1MWm0{}=>').width;
  };
  return ['serif', 'monospace'].some(
    (fallback) => width(`'${name}', ${fallback}`) !== width(fallback),
  );
}

function fontError(section: Section, name: string): string | undefined {
  if (bundled[section].includes(name)) return undefined;
  if (!fontFamilySchema.safeParse(name).success) return 'Enter a valid font family name.';
  if (!available(name.trim())) return 'This font was not found on this device.';
  return undefined;
}

interface FontFieldsProps {
  section: Section;
  face: Face;
  onChange(patch: Partial<Face>): void;
  onReset(): void;
}

function FontFields({ section, face, onChange, onReset }: FontFieldsProps): ReactElement {
  const editor = section === 'editor';
  const label = editor ? 'Script Editor' : 'General';
  const [families] = useState(() => [
    ...bundled[section],
    ...commonFaces[section].filter(available),
  ]);
  const [typingName, setTypingName] = useState(false);
  const custom = typingName || !families.includes(face.family);
  const max = editor ? 32 : 16;
  return (
    <>
      <div className="wr-font-section-title">
        <h3>{label}</h3>
        <button type="button" aria-label={`Reset ${label} fonts`} onClick={onReset}>
          <Icon name="rotate-ccw" /> Reset
        </button>
      </div>
      <div className="wr-font-fields">
        <label>
          Font family
          <select
            aria-label={`${label} font family`}
            value={custom ? '' : face.family}
            onChange={(event) => onChange({ family: event.target.value })}
          >
            {families.map((family) => (
              <option key={family}>{family}</option>
            ))}
            <option value="">Other installed font…</option>
          </select>
        </label>
        <label>
          Size
          <select
            aria-label={`${label} font size`}
            value={face.size ?? ''}
            onChange={(event) => onChange({ size: Number(event.target.value) || null })}
          >
            <option value="">Default</option>
            {Array.from({ length: max - 9 }, (_, index) => (
              <option key={index} value={10 + index}>
                {10 + index} px
              </option>
            ))}
          </select>
        </label>
        <label>
          Weight
          <select
            aria-label={`${label} font weight`}
            value={face.weight}
            onChange={(event) => onChange({ weight: Number(event.target.value) as Face['weight'] })}
          >
            {weights.map(([value, name]) => (
              <option value={value} key={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {custom && (
        <input
          className="wr-font-custom"
          aria-label={`${label} installed font name`}
          placeholder="Installed font family name"
          maxLength={96}
          value={face.family}
          onFocus={() => setTypingName(true)}
          onBlur={() => setTypingName(false)}
          onChange={(event) => onChange({ family: event.target.value })}
        />
      )}
    </>
  );
}

interface Props {
  fonts: FontPreferences;
  theme: 'light' | 'dark';
  onClose(): void;
  onSaved(fonts: FontPreferences): void;
}

export function FontsDialog({ fonts, theme, onClose, onSaved }: Props): ReactElement {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(fonts);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { general, editor } = draft;
  const script = editorFontOptions({ ...editor, family: editor.family.trim() });
  const update = (patch: {
    general?: Partial<Face>;
    editor?: Partial<FontPreferences['editor']>;
  }): void => {
    setError('');
    setDraft((current) => ({
      general: { ...current.general, ...patch.general },
      editor: { ...current.editor, ...patch.editor },
    }));
  };

  useLayoutEffect(() => {
    const element = dialog.current!;
    if (typeof element.showModal === 'function') element.showModal();
    else element.open = true;
    element.querySelector('select')?.focus();
    return () => element.close?.();
  }, []);

  const save = async (): Promise<void> => {
    for (const section of ['general', 'editor'] as const) {
      const reason = fontError(section, draft[section].family);
      if (reason) {
        setError(`${section === 'general' ? 'General' : 'Script Editor'} — ${reason}`);
        dialog.current
          ?.querySelector<HTMLInputElement>(`[data-font-section="${section}"] .wr-font-custom`)
          ?.focus();
        return;
      }
    }
    const next = {
      general: { ...general, family: general.family.trim() },
      editor: { ...editor, family: editor.family.trim() },
    };
    setSaving(true);
    try {
      await window.webrad.commands.saveFonts(next);
      onSaved(next);
    } catch {
      setSaving(false);
      setError('Could not save fonts. Please try again.');
    }
  };

  return (
    <dialog
      ref={dialog}
      className="wr-modal wr-fonts-dialog"
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <header className="wr-modal-header">
        <div>
          <span className="wr-modal-eyebrow">Preferences</span>
          <h2 id={title}>Fonts</h2>
        </div>
        <button
          className="wr-modal-close"
          aria-label="Close fonts"
          disabled={saving}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="wr-font-sections">
          <fieldset data-font-section="general" aria-label="General" disabled={saving}>
            <FontFields
              section="general"
              face={general}
              onChange={(patch) => update({ general: patch })}
              onReset={() => update({ general: defaultFonts.general })}
            />
            <div
              className="wr-font-sample"
              style={{
                fontFamily: generalFontFamily(general.family.trim()),
                fontSize: general.size ?? (theme === 'dark' ? 12 : 13),
                fontWeight: general.weight,
              }}
            >
              Project Explorer · Properties · Events · Page 01
            </div>
          </fieldset>
          <fieldset data-font-section="editor" aria-label="Script Editor" disabled={saving}>
            <FontFields
              section="editor"
              face={editor}
              onChange={(patch) => update({ editor: patch })}
              onReset={() => update({ editor: defaultFonts.editor })}
            />
            <label className="wr-font-ligatures">
              <input
                type="checkbox"
                checked={editor.ligatures}
                onChange={(event) => update({ editor: { ligatures: event.target.checked } })}
              />
              Enable font ligatures
            </label>
            <pre
              className="wr-font-sample"
              style={{
                fontFamily: script.fontFamily,
                fontSize: script.fontSize,
                fontWeight: script.fontWeight,
                lineHeight: `${script.lineHeight}px`,
                fontVariantLigatures: editor.ligatures ? 'normal' : 'none',
              }}
            >
              <span>const</span>
              {' visible = items.filter(item =>\n  item.id !== 0 && item.active);'}
            </pre>
          </fieldset>
        </div>
        {error && (
          <p role="alert" className="wr-modal-error">
            {error}
          </p>
        )}
        <footer className="wr-modal-actions">
          <button type="button" disabled={saving} onClick={() => update(defaultFonts)}>
            Restore defaults
          </button>
          <button type="button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
