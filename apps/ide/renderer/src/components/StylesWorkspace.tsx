import {
  defaultComponentRegistry,
  type ComponentDefinition,
  type ComponentRegistry,
} from '@webrad/component-registry';
import { ComponentView, SharedComponentStyles } from '@webrad/components';
import {
  createDefaultDataGridConfiguration,
  portableFileNameKey,
  type ComponentStyleModel,
  type ComponentStyleStateName,
  DEFAULT_PROJECT_THEMES,
  projectThemeCss,
  type ProjectThemePresetId,
  type ProjectThemeSettings,
  type ResolvedThemeMode,
} from '@webrad/project-model';
import { resolveComponentStylePreviewClassName } from '@webrad/runtime/visual';
import { useId, useMemo, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { ComponentIcon } from './ComponentIcon';
import { Icon } from './Icon';
import { VisualStyleEditor } from './VisualStyleEditor';
import { StylesThemesPanel } from './StylesThemesPanel';
import { ProjectThemeContext } from '../project-theme';
import { styleEditorInheritance } from './style-editor-inheritance';
import './style-preview-scope.css';

interface StyleStateDefinition {
  readonly key: ComponentStyleStateName;
  readonly label: string;
}

const STYLE_STATES: readonly StyleStateDefinition[] = [
  {
    key: 'base',
    label: 'Base',
  },
  {
    key: 'hover',
    label: 'Hover',
  },
  {
    key: 'focus',
    label: 'Focus',
  },
  {
    key: 'active',
    label: 'Active',
  },
  {
    key: 'disabled',
    label: 'Disabled',
  },
] as const;

function createPreviewProps(
  componentType: string,
  activeState: ComponentStyleStateName,
): Record<string, unknown> {
  const props: Record<string, unknown> = { enabled: activeState !== 'disabled' };
  if (componentType === 'WebPopup') return { ...props, visible: true };
  if (componentType !== 'WebDataGrid') return props;

  const dataGridConfig = createDefaultDataGridConfiguration();
  const middleColumnIndex = Math.floor(dataGridConfig.columns.length / 2);
  const lastColumnIndex = dataGridConfig.columns.length - 1;
  return {
    ...props,
    dataGridConfig: {
      ...dataGridConfig,
      showFooter: true,
      columns: dataGridConfig.columns.map((column, index) => ({
        ...column,
        cellKind:
          index === middleColumnIndex
            ? 'checkbox'
            : index === lastColumnIndex
              ? 'button'
              : column.cellKind,
        fixedCaption:
          index === middleColumnIndex
            ? 'Enabled'
            : index === lastColumnIndex
              ? 'View'
              : column.fixedCaption,
        buttonIcon: index === lastColumnIndex ? 'eye' : column.buttonIcon,
        footer: `Footer ${String(index + 1)}`,
      })),
    },
  };
}

interface StylesWorkspaceProps {
  readonly themes?: ProjectThemeSettings;
  readonly previewTheme?: ResolvedThemeMode;
  readonly onPreviewThemeChange?: (mode: ResolvedThemeMode) => void;
  readonly onUpdateThemes?: (themes: ProjectThemeSettings, linkDefaults: boolean) => void;
  readonly onApplyThemePreset?: (presetId: ProjectThemePresetId, replaceDefaults: boolean) => void;
  readonly styles: readonly ComponentStyleModel[];
  readonly selectedComponentType?: string;
  readonly onSelectComponentType?: (type: string) => void;
  readonly compiledCss?: string;
  readonly onCreateStyle: (name: string, componentType: string) => string | null;
  readonly onUpdateStyle: (style: ComponentStyleModel) => void;
  readonly onDuplicateStyle?: (styleId: string) => string | null;
  readonly onDeleteStyle: (styleId: string) => void;
  readonly registry?: ComponentRegistry;
}

interface StyleNameEditorProps {
  readonly style: ComponentStyleModel;
  readonly styles: readonly ComponentStyleModel[];
  readonly onCommit: (name: string) => void;
}

function suggestedStyleName(
  definition: ComponentDefinition | undefined,
  styles: readonly ComponentStyleModel[],
): string {
  const base = `${definition?.displayName ?? 'Component'} Style`;
  const occupied = new Set(styles.map((style) => portableFileNameKey(style.name)));
  if (!occupied.has(portableFileNameKey(base))) return base;
  let sequence = 2;
  while (occupied.has(portableFileNameKey(`${base} ${String(sequence)}`))) sequence += 1;
  return `${base} ${String(sequence)}`;
}

function componentGlyph(definition: ComponentDefinition | undefined): ReactElement {
  return (
    <span
      className="wr-style-component-glyph"
      data-icon={definition?.icon ?? 'component-unknown'}
      aria-hidden="true"
    >
      <ComponentIcon icon={definition?.icon} />
    </span>
  );
}

function StyleNameEditor({ style, styles, onCommit }: StyleNameEditorProps): ReactElement {
  const [draft, setDraft] = useState(style.name);
  const [error, setError] = useState<string | null>(null);
  const skipBlurCommit = useRef(false);

  const commit = (): void => {
    const name = draft.trim();
    if (name.length === 0) {
      setDraft(style.name);
      setError('Style name cannot be empty.');
      return;
    }
    const duplicate = styles.some(
      (candidate) =>
        candidate.id !== style.id &&
        portableFileNameKey(candidate.name) === portableFileNameKey(name),
    );
    if (duplicate) {
      setDraft(style.name);
      setError('A style with this name already exists.');
      return;
    }
    setError(null);
    if (name !== style.name) onCommit(name);
  };

  return (
    <div className="wr-style-name-field">
      <Icon name="edit" />
      <input
        aria-label="Style name"
        title="Rename style"
        aria-invalid={error !== null || undefined}
        aria-describedby={error !== null ? `style-name-error-${style.id}` : undefined}
        value={draft}
        spellCheck={false}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        onFocus={() => {
          skipBlurCommit.current = false;
        }}
        onBlur={() => {
          if (skipBlurCommit.current) skipBlurCommit.current = false;
          else commit();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.blur();
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            skipBlurCommit.current = true;
            setDraft(style.name);
            setError(null);
            event.currentTarget.blur();
          }
        }}
      />
      {error !== null && (
        <small id={`style-name-error-${style.id}`} role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

export function StylesWorkspace({
  themes = DEFAULT_PROJECT_THEMES,
  previewTheme: controlledPreviewTheme,
  onPreviewThemeChange,
  onUpdateThemes,
  onApplyThemePreset,
  styles,
  selectedComponentType,
  onSelectComponentType,
  compiledCss = '',
  onCreateStyle,
  onUpdateStyle,
  onDeleteStyle,
  onDuplicateStyle,
  registry = defaultComponentRegistry,
}: StylesWorkspaceProps): ReactElement {
  const createNameId = useId();
  const createTypeId = useId();
  const visualDefinitions = useMemo(
    () =>
      registry
        .list()
        .filter((definition) => definition.visual && definition.supportsStyles !== false),
    [registry],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editingThemes, setEditingThemes] = useState(false);
  const [editLayer, setEditLayer] = useState<'shared' | ResolvedThemeMode>('shared');
  const [localPreviewTheme, setLocalPreviewTheme] = useState<ResolvedThemeMode>('light');
  const [followEdits, setFollowEdits] = useState(false);
  const previewTheme =
    followEdits && editLayer !== 'shared'
      ? editLayer
      : (controlledPreviewTheme ?? localPreviewTheme);
  const comparingThemes = editLayer !== 'shared' && previewTheme !== editLayer;
  const editThemeLabel = editLayer === 'light' ? 'Light' : 'Dark';
  const changePreviewTheme = (mode: ResolvedThemeMode): void => {
    setLocalPreviewTheme(mode);
    onPreviewThemeChange?.(mode);
  };
  const [draftType, setDraftType] = useState(visualDefinitions[0]?.type ?? '');
  const [draftName, setDraftName] = useState(() =>
    suggestedStyleName(visualDefinitions[0], styles),
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [activeState, setActiveState] = useState<ComponentStyleStateName>('base');
  const visibleStyles = useMemo(
    () =>
      styles.filter(
        (style) =>
          selectedComponentType === undefined || style.componentType === selectedComponentType,
      ),
    [styles, selectedComponentType],
  );
  const selectedStyle = visibleStyles.find((style) => style.id === selectedId) ?? visibleStyles[0];
  const selectedDefinition =
    selectedStyle === undefined ? undefined : registry.get(selectedStyle.componentType);
  const [previewChoiceValue, setPreviewChoiceValue] = useState('');
  const previewChoice = selectedDefinition?.styleEditor?.previewChoice;
  const previewOption =
    previewChoice?.options.find((option) => option.value === previewChoiceValue) ??
    previewChoice?.options[0];
  const previewNode = useMemo(
    () =>
      selectedStyle === undefined || selectedDefinition?.visual !== true
        ? undefined
        : registry.createComponent(selectedStyle.componentType, {
            id: `style-preview-${selectedStyle.id}`,
            name: 'StylePreview',
            width: 180,
            height: 72,
            props: {
              ...registry.require(selectedStyle.componentType).styleEditor?.previewProps,
              ...createPreviewProps(selectedStyle.componentType, activeState),
              ...(previewChoice === undefined || previewOption === undefined
                ? {}
                : { [previewChoice.property]: previewOption.value }),
            },
          }),
    [activeState, previewChoice, previewOption, registry, selectedDefinition, selectedStyle],
  );

  const beginCreate = (): void => {
    setEditLayer('shared');
    setEditingThemes(false);
    const definition =
      visualDefinitions.find(({ type }) => type === (selectedComponentType ?? draftType)) ??
      visualDefinitions[0];
    const componentType = definition?.type ?? '';
    setDraftType(componentType);
    setDraftName(suggestedStyleName(definition, styles));
    setCreateError(null);
    setCreating(true);
  };

  const submitCreate = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const name = draftName.trim();
    if (name.length === 0) {
      setCreateError('Enter a style name.');
      return;
    }
    if (styles.some((style) => portableFileNameKey(style.name) === portableFileNameKey(name))) {
      setCreateError('A style with this name already exists.');
      return;
    }
    if (!visualDefinitions.some((definition) => definition.type === draftType)) {
      setCreateError('Choose a visual component type.');
      return;
    }
    const id = onCreateStyle(name, draftType);
    if (id === null) return;
    onSelectComponentType?.(draftType);
    setSelectedId(id);
    setActiveState('base');
    setCreating(false);
    setCreateError(null);
  };

  const deleteSelectedStyle = (): void => {
    if (selectedStyle === undefined) return;
    if (selectedStyle.preset === 'default') return;
    if (
      !window.confirm(
        `Delete style "${selectedStyle.name}"? Components using it will be set to None.`,
      )
    ) {
      return;
    }
    const index = visibleStyles.findIndex((style) => style.id === selectedStyle.id);
    const nextSelection = visibleStyles[index + 1] ?? visibleStyles[index - 1];
    setSelectedId(nextSelection?.id ?? null);
    onDeleteStyle(selectedStyle.id);
  };

  return (
    <ProjectThemeContext.Provider value={{ themes, mode: previewTheme }}>
      <section className="wr-styles-workspace" aria-label="Styles editor">
        <style data-webrad-project-styles>{compiledCss}</style>
        <style data-webrad-project-themes>{projectThemeCss(themes, { layered: true })}</style>
        <SharedComponentStyles />
        <div className="wr-styles-body">
          <aside className="wr-style-library" aria-label="Style library">
            <div className="wr-style-section-heading">
              <h2>Style library</h2>
              <button type="button" onClick={beginCreate} disabled={visualDefinitions.length === 0}>
                <Icon name="add" />
                New style
              </button>
            </div>

            <div className="wr-style-library-content">
              {onUpdateThemes !== undefined && (
                <button
                  type="button"
                  className="wr-style-theme-entry"
                  aria-label="Themes"
                  aria-pressed={editingThemes}
                  onClick={() => {
                    setCreating(false);
                    setEditingThemes(true);
                  }}
                >
                  <Icon name="palette" />
                  <span>Themes</span>
                </button>
              )}
              {creating && (
                <form className="wr-style-create-form" onSubmit={submitCreate}>
                  <label htmlFor={createTypeId}>Component type</label>
                  <select
                    id={createTypeId}
                    value={draftType}
                    onChange={(event) => {
                      const nextType = event.target.value;
                      setDraftType(nextType);
                      setDraftName(suggestedStyleName(registry.get(nextType), styles));
                      setCreateError(null);
                    }}
                  >
                    {visualDefinitions.map((definition) => (
                      <option value={definition.type} key={definition.type}>
                        {definition.displayName}
                      </option>
                    ))}
                  </select>
                  <label htmlFor={createNameId}>New style name</label>
                  <input
                    id={createNameId}
                    value={draftName}
                    spellCheck={false}
                    autoFocus
                    onChange={(event) => {
                      setDraftName(event.target.value);
                      setCreateError(null);
                    }}
                  />
                  {createError !== null && <small role="alert">{createError}</small>}
                  <div className="wr-style-create-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setCreating(false);
                        setCreateError(null);
                      }}
                    >
                      Cancel
                    </button>
                    <button type="submit">Create</button>
                  </div>
                </form>
              )}

              {visibleStyles.length === 0 && !creating ? (
                <p className="wr-style-library-empty">No styles yet</p>
              ) : (
                <div className="wr-style-list" role="listbox" aria-label="Project styles">
                  {visibleStyles.map((style) => {
                    const definition = registry.get(style.componentType);
                    const selected = !editingThemes && selectedStyle?.id === style.id;
                    return (
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={selected ? 'selected' : ''}
                        key={style.id}
                        onClick={() => {
                          setEditingThemes(false);
                          setEditLayer('shared');
                          setSelectedId(style.id);
                          setActiveState('base');
                        }}
                      >
                        {componentGlyph(definition)}
                        <span>
                          <strong>{style.name}</strong>
                          {selectedComponentType === undefined && (
                            <small>{definition?.displayName ?? style.componentType}</small>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          <div className="wr-style-configurator">
            {editingThemes && onUpdateThemes !== undefined ? (
              <StylesThemesPanel
                themes={themes}
                onSave={onUpdateThemes}
                onApplyPreset={onApplyThemePreset}
                onClose={() => setEditingThemes(false)}
              />
            ) : selectedStyle === undefined ? (
              <div className="wr-style-configurator-empty">
                <p>Select a style or create one in the library.</p>
              </div>
            ) : (
              <>
                <div className="wr-style-configurator-heading">
                  <StyleNameEditor
                    key={`${selectedStyle.id}:${selectedStyle.name}`}
                    style={selectedStyle}
                    styles={styles}
                    onCommit={(name) => onUpdateStyle({ ...selectedStyle, name })}
                  />
                  <div className="wr-style-configurator-actions">
                    <span className="wr-style-component-type">
                      {componentGlyph(selectedDefinition)}
                      {selectedDefinition?.displayName ?? selectedStyle.componentType}
                    </span>
                    {onDuplicateStyle !== undefined && (
                      <button
                        type="button"
                        className="wr-style-duplicate-button"
                        title="Duplicate style"
                        aria-label={`Duplicate ${selectedStyle.name}`}
                        onClick={() => {
                          const id = onDuplicateStyle(selectedStyle.id);
                          if (id === null) return;
                          setSelectedId(id);
                          setCreating(false);
                        }}
                      >
                        <Icon name="copy" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="wr-style-delete-button"
                      onClick={deleteSelectedStyle}
                      disabled={selectedStyle.preset === 'default'}
                      title={
                        selectedStyle.preset === 'default'
                          ? 'Default styles cannot be deleted.'
                          : 'Delete style'
                      }
                      aria-label={
                        selectedStyle.preset === 'default'
                          ? `${selectedStyle.name} is a protected default style`
                          : `Delete ${selectedStyle.name}`
                      }
                    >
                      <Icon name="delete" />
                    </button>
                  </div>
                </div>

                <div className="wr-style-context-bar">
                  <div className="wr-style-state-strip" role="tablist" aria-label="Style states">
                    {STYLE_STATES.map((state) => (
                      <button
                        type="button"
                        role="tab"
                        aria-label={state.label}
                        aria-selected={activeState === state.key}
                        className={activeState === state.key ? 'active' : ''}
                        key={state.key}
                        onClick={() => setActiveState(state.key)}
                      >
                        {state.label}
                        {Object.keys(
                          editLayer === 'shared'
                            ? selectedStyle.states[state.key]
                            : (selectedStyle.themeOverrides?.[editLayer]?.[state.key] ?? {}),
                        ).length > 0 && (
                          <span title={`${state.label} configured`} aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="wr-style-theme-layer">
                    <label>
                      Edit values
                      <select
                        aria-label="Style theme layer"
                        title={
                          editLayer === 'shared'
                            ? 'Shared values apply to both themes.'
                            : 'Clear a value to inherit it from Shared.'
                        }
                        value={editLayer}
                        onChange={(event) => {
                          const value = event.target.value as typeof editLayer;
                          setEditLayer(value);
                          if (value !== 'shared') changePreviewTheme(value);
                        }}
                      >
                        <option value="shared">Shared</option>
                        <option value="light">Light overrides</option>
                        <option value="dark">Dark overrides</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="wr-style-editor-layout">
                  <VisualStyleEditor
                    key={`${selectedStyle.id}-${activeState}`}
                    editLayer={editLayer}
                    componentType={selectedStyle.componentType}
                    stateName={activeState}
                    inheritance={styleEditorInheritance(
                      selectedStyle,
                      activeState,
                      editLayer,
                      previewTheme,
                    )}
                    properties={
                      editLayer === 'shared'
                        ? selectedStyle.states[activeState]
                        : (selectedStyle.themeOverrides?.[editLayer]?.[activeState] ?? {})
                    }
                    onChange={(properties) =>
                      onUpdateStyle({
                        ...selectedStyle,
                        ...(editLayer === 'shared'
                          ? {
                              states: {
                                ...selectedStyle.states,
                                [activeState]: properties,
                              },
                            }
                          : {
                              themeOverrides: {
                                ...selectedStyle.themeOverrides,
                                [editLayer]: {
                                  ...selectedStyle.themeOverrides?.[editLayer],
                                  [activeState]: properties,
                                },
                              },
                            }),
                      })
                    }
                  />

                  <section
                    className="wr-style-component-preview"
                    aria-label="Component style preview"
                  >
                    <div className="wr-style-preview-heading">
                      <h3>Preview</h3>
                      <select
                        className="wr-style-preview-theme"
                        aria-label="Styles preview theme"
                        title={
                          followEdits && editLayer !== 'shared'
                            ? 'Turn off Follow edits to compare themes.'
                            : 'Preview theme'
                        }
                        disabled={followEdits && editLayer !== 'shared'}
                        value={previewTheme}
                        onChange={(event) =>
                          changePreviewTheme(event.target.value as ResolvedThemeMode)
                        }
                      >
                        <option value="light">Light</option>
                        <option value="dark">Dark</option>
                      </select>
                      {previewChoice !== undefined && previewOption !== undefined && (
                        <select
                          className="wr-style-preview-choice"
                          aria-label={previewChoice.label}
                          value={previewOption.value}
                          onChange={(event) => setPreviewChoiceValue(event.target.value)}
                        >
                          {previewChoice.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div
                      className="wr-style-preview-scope"
                      data-comparing={comparingThemes || undefined}
                    >
                      <span role="status">
                        {editLayer === 'shared'
                          ? 'Shared values apply to both themes unless overridden.'
                          : comparingThemes
                            ? `Editing ${editThemeLabel} · Previewing ${previewTheme === 'light' ? 'Light' : 'Dark'}`
                            : `Editing ${editThemeLabel} only. Clear a value to inherit Shared.`}
                      </span>
                      {editLayer !== 'shared' && (
                        <>
                          {comparingThemes && (
                            <button type="button" onClick={() => changePreviewTheme(editLayer)}>
                              View {editThemeLabel}
                            </button>
                          )}
                          <label>
                            <input
                              type="checkbox"
                              checked={followEdits}
                              onChange={(event) => {
                                setFollowEdits(event.target.checked);
                                if (event.target.checked) changePreviewTheme(editLayer);
                              }}
                            />
                            Follow edits
                          </label>
                        </>
                      )}
                    </div>
                    <div className="wr-style-preview-canvas">
                      <div
                        className="wr-style-preview-frame wr-project-surface"
                        data-style-preview={selectedStyle.id}
                        data-webrad-theme={previewTheme}
                      >
                        {previewNode === undefined ? (
                          <span className="wr-style-preview-unavailable">
                            Preview unavailable for unregistered or nonvisual component type{' '}
                            <code>{selectedStyle.componentType}</code>.
                          </span>
                        ) : (
                          <ComponentView
                            node={previewNode}
                            designTime
                            styleClassName={resolveComponentStylePreviewClassName(
                              selectedStyle,
                              activeState,
                            )}
                          />
                        )}
                      </div>
                    </div>
                  </section>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </ProjectThemeContext.Provider>
  );
}
