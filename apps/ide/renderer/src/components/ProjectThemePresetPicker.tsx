import { PROJECT_THEME_PRESETS, type ProjectThemePresetId } from '@webrad/project-model';
import type { ReactElement } from 'react';

interface ProjectThemePresetPickerProps {
  readonly value: ProjectThemePresetId;
  readonly disabled: boolean;
  readonly onChange: (value: ProjectThemePresetId) => void;
}

export function ProjectThemePresetPicker({
  value,
  disabled,
  onChange,
}: ProjectThemePresetPickerProps): ReactElement {
  const preset = PROJECT_THEME_PRESETS.find((entry) => entry.id === value);
  const flat = value === 'flat' || value === 'webrad' || value === 'youtube';

  return (
    <div className="wr-project-theme-picker">
      <label className="wr-modal-field">
        <span>Application theme</span>
        <select
          name="project-theme"
          value={value}
          title={preset?.description}
          disabled={disabled}
          onChange={(event) => {
            const selectedId = event.currentTarget.value;
            const selected = PROJECT_THEME_PRESETS.find((entry) => entry.id === selectedId);
            if (selected !== undefined) onChange(selected.id);
          }}
        >
          {PROJECT_THEME_PRESETS.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>
      {preset !== undefined && (
        <div className="wr-project-theme-preview" aria-hidden="true" data-theme={value}>
          {(['light', 'dark'] as const).map((mode) => {
            const colors = preset.themes.colors;
            return (
              <span
                key={mode}
                className="wr-project-theme-sample"
                style={{
                  color: colors.text[mode],
                  background: flat
                    ? colors.background[mode]
                    : `linear-gradient(135deg, ${colors.background[mode]}, ${colors['background-end'][mode]})`,
                }}
              >
                <small>{mode === 'light' ? 'Light' : 'Dark'}</small>
                <span
                  className="wr-project-theme-surface"
                  style={{
                    background: colors.surface[mode],
                    borderColor: colors.border[mode],
                    boxShadow: flat ? 'none' : '0 3px 8px #00000012',
                  }}
                >
                  <i style={{ background: colors.primary[mode] }} />
                  <i style={{ background: colors.accent[mode] }} />
                  <i style={{ background: colors.success[mode] }} />
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
