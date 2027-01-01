import { AssetPicker } from './AssetPicker';
import { resolveThemedStyle, type TailwindStyleProperties } from '@webrad/runtime/visual';
import { resolveInspectorLayoutProperty } from '@webrad/component-registry';
import {
  inspectorStylePropertyValue,
  defaultComponentRegistry,
  CURRENT_ROW_BINDINGS_PROPERTY,
  getCurrentRowBindableProperties,
  resolveComponentDesignerPresentation,
  type ComponentDefinition,
  type ComponentDesignerAction,
  type ComponentEventDefinition,
  type ComponentPropertyDefinition,
  type ComponentRegistry,
} from '@webrad/component-registry';
import type {
  ComponentNode,
  ComponentStyleModel,
  PageModel,
  ProjectGraphQLOperation,
  ReusableElementModel,
} from '@webrad/project-model';
import {
  ApiClientConfigurationSchema,
  normalizeDataGridConfiguration,
  selectComponentGraphQLOperations,
} from '@webrad/project-model';
import {
  createDefaultWebFloatingMenuConfiguration,
  parseWebFloatingMenuConfiguration,
  type WebFloatingMenuConfiguration,
} from '@webrad/runtime/floating-menu-model';
import { WEBRAD_ICON_NAMES, isWebRadIconName, webRadIconLabel } from '@webrad/runtime/icons';
import {
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { ProjectThemeContext, useProjectColorResolver } from '../project-theme';
import { Icon } from './Icon';
import { ColorInput, ThemeColorButton } from './ColorInput';
import { DraftNumberInput } from './DraftNumberInput';
import { InspectorJsonInput } from './InspectorJsonInput';
import { INSPECTOR_COMMIT_DELAY, InspectorTextInput } from './InspectorTextInput';
import { useEditorDraftPending } from './useEditorDraftPending';
import { ComponentIcon } from './ComponentIcon';
import { IconPickerDialog } from './IconPickerDialog';
import { Panel } from './Panel';
import { responsiveLayoutPropertyReference } from '../layout-property';
import { buildInspectorSections } from './inspector-sections';
import { sidebarMatches } from './sidebar-filter';
import { InspectorSectionList } from './InspectorSectionList';
import { InspectorPropertyGroups } from './InspectorPropertyGroups';
import { useInspectorView } from './useInspectorView';
import { currentRowGroup } from './repeating-group-editor';
import { RestGoOperationProperty } from './RestGoOperationProperty';
import './inspector-context.css';

const MULTIPLE_VALUES = Symbol('multiple-values');
const MULTIPLE_VALUES_LABEL = '(multiple values)';
const MULTIPLE_OPTION_VALUE = '\u0000webrad-multiple-values';
const STYLE_PROPERTY: ComponentPropertyDefinition = {
  name: 'style',
  label: 'Style',
  type: 'enum',
  category: 'Identity',
};

type InspectorTab = 'properties' | 'events';

interface InspectorTabItem {
  readonly view: InspectorTab;
  readonly id: string;
  readonly panel: string;
  readonly label: string;
  readonly caption: string;
}

interface CategorizedItem {
  readonly category?: string;
}

interface InspectorCategory<T> {
  readonly name: string;
  readonly items: readonly T[];
}

export interface InspectorTarget {
  readonly id: string;
  readonly member?: string;
  readonly event?: boolean;
}

export interface ObjectInspectorProps {
  pageLayoutTarget?: string | null;
  onPageLayoutOpened?: () => void;
  selection: readonly ComponentNode[];
  primaryId?: string | null;
  page?: PageModel | null;
  /** Optional metadata override, primarily useful when inspecting a page root. */
  definition?: ComponentDefinition;
  availableComponents?: readonly ComponentNode[];
  availableReusableElements?: readonly ReusableElementModel[];
  availableMenus?: readonly PageModel[];
  graphQLOperations?: readonly ProjectGraphQLOperation[];
  /** Current project integration state; omitted when the host has no project context. */
  restGoEnabled?: boolean;
  restGoBaseUrl?: string;
  onPropertyChange: (
    propertyName: string,
    value: unknown,
    definition: ComponentPropertyDefinition,
  ) => boolean | void;
  onEventChange: (
    eventName: string,
    handlerName: string | null,
    definition: ComponentEventDefinition,
  ) => void;
  onEventDoubleClick: (eventName: string, definition: ComponentEventDefinition) => void;
  /** Allows hosts that intentionally have no authored-code surface to hide events. */
  eventsEnabled?: boolean;
  inspectTarget?: InspectorTarget | null;
  onTargetInspected?: () => void;
  /** Runs a Registry-declared design-time workflow for the selected component. */
  onDesignerAction?: (
    action: ComponentDesignerAction,
    component: ComponentNode,
    property: ComponentPropertyDefinition,
  ) => void;
  /** Keeps the application shell inert while an Inspector icon picker is open. */
  onIconPickerOpenChange?: (open: boolean) => void;
  /** Reusable styles from the open project. Only type-compatible styles are displayed. */
  styles?: readonly ComponentStyleModel[];
  onStyleChange?: (styleId: string | null) => void;
  registry?: ComponentRegistry;
}

function groupByCategory<T extends CategorizedItem>(
  items: readonly T[],
): readonly InspectorCategory<T>[] {
  const categories = new Map<string, T[]>();
  for (const item of items) {
    const categoryName = item.category?.trim() || 'General';
    const category = categories.get(categoryName) ?? [];
    category.push(item);
    categories.set(categoryName, category);
  }
  return [...categories].map(([name, categoryItems]) => ({ name, items: categoryItems }));
}

function sameOptions(
  left: readonly string[] | undefined,
  right: readonly string[] | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function compatibleProperty(
  left: ComponentPropertyDefinition,
  right: ComponentPropertyDefinition,
): boolean {
  return (
    left.name === right.name &&
    left.type === right.type &&
    (left.source ?? 'props') === (right.source ?? 'props') &&
    left.boundsOnChange === right.boundsOnChange &&
    left.propsOnChange === right.propsOnChange &&
    sameOptions(left.options, right.options)
  );
}

function definitionsForSelection(
  selection: readonly ComponentNode[],
  explicitDefinition: ComponentDefinition | undefined,
  registry: ComponentRegistry,
  page?: PageModel | null,
  reusableElements?: readonly ReusableElementModel[],
  menus?: readonly PageModel[],
): readonly ComponentDefinition[] | null {
  const definitions: ComponentDefinition[] = [];
  selection.forEach((component, index) => {
    const definition =
      index === 0 && explicitDefinition?.type === component.type
        ? explicitDefinition
        : registry.get(component.type);
    if (definition !== undefined)
      definitions.push({
        ...definition,
        events:
          definition.eventsForNode?.(component, {
            document: page ?? undefined,
            reusableElements,
            menus,
          }) ?? definition.events,
        properties:
          definition.inspectorProperties?.(definition.properties, component, {
            document: page ?? undefined,
            reusableElements,
            menus,
          }) ?? definition.properties,
      });
  });
  return definitions.length === selection.length ? definitions : null;
}

function commonProperties(
  definitions: readonly ComponentDefinition[],
  selection: readonly ComponentNode[],
  page?: PageModel | null,
): readonly ComponentPropertyDefinition[] {
  const first = definitions[0];
  if (first === undefined) return [];
  return first.properties.flatMap((property) => {
    const resolved: ComponentPropertyDefinition[] = [];
    for (const [index, definition] of definitions.entries()) {
      const component = selection[index];
      const candidate =
        index === 0
          ? property
          : definition.properties.find((item) => compatibleProperty(property, item));
      if (!component || !candidate) return [];
      resolved.push(
        resolveInspectorLayoutProperty(
          candidate,
          component,
          page?.components.find((node) => node.id === component.parentId)?.layout.container.mode,
        ),
      );
    }
    const validators = resolved.flatMap((item) => (item.validateValue ? [item.validateValue] : []));
    return [
      {
        ...(resolved[0] ?? property),
        inspectorEventHelp: resolved.every((item) => item.inspectorEventHelp)
          ? property.inspectorEventHelp
          : undefined,
        validateValue:
          validators.length > 1
            ? (value: unknown) => validators.every((validate) => validate(value))
            : validators[0],
        readOnly: resolved.some((item, index) => {
          const component = selection[index];
          return (
            item.readOnly === true ||
            (component !== undefined && item.readOnlyWhen?.(component.props) === true)
          );
        }),
      },
    ];
  });
}

function commonEvents(
  definitions: readonly ComponentDefinition[],
  selection: readonly ComponentNode[],
  components: readonly ComponentNode[],
  registry: ComponentRegistry,
): readonly ComponentEventDefinition[] {
  const first = definitions[0];
  if (first === undefined) return [];
  return first.events.filter((event) => {
    if (event.requiredContext === 'repeating-row' && selection.length > 1) {
      const owner = currentRowGroup(selection[0]!, components, registry);
      if (
        owner === undefined ||
        selection.some(
          (component) => currentRowGroup(component, components, registry)?.id !== owner.id,
        )
      )
        return false;
    }
    return definitions
      .slice(1)
      .every((definition) =>
        definition.events.some(
          (candidate) =>
            candidate.name === event.name &&
            (event.requiredContext === undefined ||
              (definition.type === first.type &&
                candidate.requiredContext === event.requiredContext &&
                candidate.eventDetailType === event.eventDetailType)),
        ),
      );
  });
}

function resolveInspectedSelection(
  selection: readonly ComponentNode[],
  page: PageModel | null | undefined,
  definition: ComponentDefinition | undefined,
): readonly ComponentNode[] {
  if (selection.length > 0 || page === null || page === undefined || definition === undefined) {
    return selection;
  }

  const root = page.components.find((component) => component.id === page.rootComponentId);
  return root?.type === definition.type ? [root] : selection;
}

function reflectValue(target: object, propertyName: string): unknown {
  return Reflect.get(target, propertyName) as unknown;
}

function readPropertyValue(
  component: ComponentNode,
  property: ComponentPropertyDefinition,
  page: PageModel | null | undefined,
  styleBase?: TailwindStyleProperties,
): unknown {
  let value: unknown;
  switch (property.source ?? 'props') {
    case 'node':
      value = reflectValue(component, property.name);
      break;
    case 'bounds':
      value = reflectValue(component.bounds, property.name);
      break;
    case 'layout-container':
    case 'layout-item': {
      const reference = responsiveLayoutPropertyReference(
        resolveInspectorLayoutProperty(
          property,
          component,
          page?.components.find((node) => node.id === component.parentId)?.layout.container.mode,
        ),
      );
      value =
        reference === undefined
          ? undefined
          : reflectValue(
              reference.target === 'bounds' ? component.bounds : component.layout[reference.target],
              reference.field,
            );
      break;
    }
    case 'page':
      value = page === null || page === undefined ? undefined : reflectValue(page, property.name);
      break;
    case 'props':
      value = component.props[property.name];
      break;
  }
  if (value === undefined && styleBase !== undefined) {
    value = inspectorStylePropertyValue(property, styleBase);
  }
  return value === undefined
    ? (property.defaultValueWhen?.(component.props) ?? property.defaultValue)
    : value;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function valuesEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length && left.every((value, index) => valuesEqual(value, right[index]))
    );
  }
  if (isRecord(left) && isRecord(right)) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every(
        (key) =>
          Object.prototype.hasOwnProperty.call(right, key) && valuesEqual(left[key], right[key]),
      )
    );
  }
  return false;
}

function sharedValue(values: readonly unknown[]): unknown | typeof MULTIPLE_VALUES {
  const first = values[0];
  return values.slice(1).every((value) => valuesEqual(first, value)) ? first : MULTIPLE_VALUES;
}

function editorText(value: unknown, multiple: boolean): string {
  if (multiple || value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

interface StringListPropertyEditorProps {
  readonly id: string;
  readonly value: unknown;
  readonly multiple: boolean;
  readonly readOnly: boolean;
  readonly onChange: (value: unknown) => void;
}

function StringListPropertyEditor({
  id,
  value,
  multiple,
  readOnly,
  onChange,
}: StringListPropertyEditorProps): ReactElement {
  const source = multiple ? '' : Array.isArray(value) ? value.join('\n') : '';
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [draft, setDraft] = useState(source);
  const [previousSource, setPreviousSource] = useState(source);
  const [edited, setEdited] = useState(false);
  const skipBlurCommit = useRef(false);
  if (source !== previousSource) {
    setPreviousSource(source);
    setDraft(source);
    setEdited(false);
  }
  const pending = !readOnly && edited && (multiple || draft !== source);
  useEditorDraftPending(pending);
  const commit = (): void => {
    if (readOnly || !edited) return;
    const items = draft
      .split('\n')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    if (!valuesEqual(items, value)) onChange(items);
    setDraft(items.join('\n'));
    setEdited(false);
  };
  const commitActiveDraft = useEffectEvent(() => {
    const input = inputRef.current;
    if (input !== null && document.activeElement === input) commit();
  });
  useEffect(() => {
    const onCommitDrafts = (): void => commitActiveDraft();
    window.addEventListener('webrad:commit-editor-drafts', onCommitDrafts);
    return () => window.removeEventListener('webrad:commit-editor-drafts', onCommitDrafts);
  }, []);
  return (
    <textarea
      id={id}
      ref={inputRef}
      className="wr-inspector-input"
      value={draft}
      data-editor-draft-pending={pending ? 'true' : undefined}
      placeholder={multiple ? MULTIPLE_VALUES_LABEL : 'One item per line'}
      readOnly={readOnly}
      spellCheck={false}
      rows={4}
      onFocus={() => {
        skipBlurCommit.current = false;
      }}
      onChange={(event) => {
        setDraft(event.target.value);
        setEdited(true);
      }}
      onBlur={() => {
        if (skipBlurCommit.current) skipBlurCommit.current = false;
        else commit();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setDraft(source);
          setEdited(false);
          skipBlurCommit.current = true;
          event.currentTarget.blur();
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          event.stopPropagation();
          commit();
          skipBlurCommit.current = true;
          event.currentTarget.blur();
        }
      }}
    />
  );
}

interface PropertyEditorProps {
  readonly id: string;
  readonly scopeId?: string;
  readonly property: ComponentPropertyDefinition;
  readonly value: unknown;
  readonly multiple: boolean;
  readonly availableComponents: readonly ComponentNode[];
  readonly availableReusableElements: readonly ReusableElementModel[];
  readonly availableMenus: readonly PageModel[];
  readonly onChange: (value: unknown) => boolean | void;
  readonly onDesignerAction?: (action: ComponentDesignerAction) => void;
  readonly onIconPickerOpenChange?: (open: boolean) => void;
}

interface IconPropertyEditorProps {
  readonly id: string;
  readonly property: ComponentPropertyDefinition;
  readonly value: unknown;
  readonly multiple: boolean;
  readonly disabled: boolean;
  readonly onChange: (value: unknown) => void;
  readonly onPickerOpenChange?: (open: boolean) => void;
}

function availableIconNames(property: ComponentPropertyDefinition): readonly string[] {
  if (property.iconLibrary === 'lucide')
    return (property.options ?? LUCIDE_ICON_NAMES).filter(isLucideIconName);
  const configured = (property.options ?? WEBRAD_ICON_NAMES).filter(isWebRadIconName);
  return configured.length > 0 ? configured : WEBRAD_ICON_NAMES;
}

function IconPropertyEditor({
  id,
  property,
  value,
  multiple,
  disabled,
  onChange,
  onPickerOpenChange,
}: IconPropertyEditorProps): ReactElement {
  const [open, setOpen] = useState(false);
  const icons = useMemo(() => availableIconNames(property), [property]);
  const iconName =
    !multiple && typeof value === 'string' && icons.includes(value) ? value : undefined;
  const renderIcon = (icon: string): ReactElement =>
    property.iconLibrary === 'lucide' ? (
      <LucideGraphic icon={icon} className="wr-icon" />
    ) : (
      <ProjectIconGraphic name={isWebRadIconName(icon) ? icon : 'star'} />
    );
  const label = multiple
    ? MULTIPLE_VALUES_LABEL
    : iconName === undefined
      ? 'Choose icon'
      : isWebRadIconName(iconName)
        ? webRadIconLabel(iconName)
        : iconName.replaceAll('-', ' ');

  useEffect(
    () => () => {
      onPickerOpenChange?.(false);
    },
    [onPickerOpenChange],
  );

  const openPicker = (): void => {
    onPickerOpenChange?.(true);
    setOpen(true);
  };
  const closePicker = (): void => {
    onPickerOpenChange?.(false);
    setOpen(false);
  };

  return (
    <>
      <button
        id={id}
        type="button"
        className="wr-inspector-icon-picker"
        aria-label={property.label ?? property.name}
        aria-expanded={open}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={openPicker}
      >
        <span className="wr-inspector-icon-picker-preview" aria-hidden="true">
          {iconName === undefined ? <span>—</span> : renderIcon(iconName)}
        </span>
        <span>{label}</span>
      </button>
      {open && (
        <IconPickerDialog
          icons={icons}
          renderIcon={renderIcon}
          libraryLabel={property.iconLibrary === 'lucide' ? 'Lucide / Icons' : undefined}
          selected={iconName}
          onClear={
            property.options?.includes('')
              ? () => {
                  onChange('');
                  closePicker();
                }
              : undefined
          }
          onClose={closePicker}
          onSelect={(icon) => {
            onChange(icon);
            closePicker();
          }}
        />
      )}
    </>
  );
}

function PropertyEditor({
  id,
  scopeId,
  property,
  value,
  multiple,
  availableComponents,
  availableReusableElements,
  availableMenus,
  onChange,
  onDesignerAction,
  onIconPickerOpenChange,
}: PropertyEditorProps): ReactElement {
  const resolveColor = useProjectColorResolver();
  const rawText = editorText(value, multiple);
  const text = property.type === 'color' ? resolveColor(rawText) : rawText;
  const placeholder = multiple ? MULTIPLE_VALUES_LABEL : undefined;
  const disabled = property.readOnly === true;

  switch (property.type) {
    case 'json':
      return (
        <InspectorJsonInput
          key={`${scopeId ?? id}:${JSON.stringify(value)}`}
          id={id}
          value={value}
          disabled={disabled || multiple}
          validate={property.validateValue}
          description={property.description}
          onChange={onChange}
        />
      );
    case 'menu-definition':
      return (
        <select
          id={id}
          className="wr-inspector-select"
          value={multiple ? MULTIPLE_OPTION_VALUE : text}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {multiple && (
            <option value={MULTIPLE_OPTION_VALUE} disabled>
              {MULTIPLE_VALUES_LABEL}
            </option>
          )}
          {!multiple && !text && (
            <option value="" disabled>
              Local menu
            </option>
          )}
          {availableMenus.map((menu) => (
            <option key={menu.id} value={menu.id}>
              {menu.name}
            </option>
          ))}
          <option value="webrad:new-menu">New menu…</option>
          {!!text && !multiple && <option value="webrad:duplicate-menu">Duplicate menu</option>}
        </select>
      );
    case 'designer-action':
      return (
        <button
          id={id}
          type="button"
          className="wr-inspector-action"
          aria-label={property.label ?? property.name}
          disabled={disabled || multiple || property.designerAction === undefined}
          onClick={() => {
            if (property.designerAction) onDesignerAction?.(property.designerAction);
          }}
        >
          {property.label ?? property.name}
        </button>
      );
    case 'video-source':
      return (
        <VideoPlayerSourceEditor
          key={`${scopeId ?? id}:${JSON.stringify(value)}`}
          id={id}
          value={value}
          disabled={disabled || multiple}
          onChange={onChange}
        />
      );
    case 'string': {
      const editor = (
        <InspectorTextInput
          key={scopeId ?? id}
          id={id}
          value={text}
          multiple={multiple}
          placeholder={placeholder}
          readOnly={disabled}
          multiline={property.multiline}
          validate={property.validateValue}
          description={property.description}
          onChange={onChange}
        />
      );
      return property.assetKind ? (
        <AssetPicker key={scopeId ?? id} disabled={disabled} value={text} onChange={onChange}>
          {editor}
        </AssetPicker>
      ) : (
        editor
      );
    }
    case 'string-list':
      if (property.designerAction !== undefined) {
        const action = property.designerAction;
        return (
          <button
            id={id}
            type="button"
            className="wr-inspector-action"
            aria-label={`Edit ${property.label ?? property.name}…`}
            aria-haspopup="dialog"
            disabled={disabled || multiple}
            onClick={() => onDesignerAction?.(action)}
          >
            Edit {property.label ?? property.name}…
          </button>
        );
      }
      return (
        <StringListPropertyEditor
          key={scopeId ?? id}
          id={id}
          value={value}
          multiple={multiple}
          readOnly={disabled}
          onChange={onChange}
        />
      );
    case 'number':
      return (
        <DraftNumberInput
          key={scopeId ?? id}
          id={id}
          className="wr-inspector-input wr-inspector-number"
          value={
            multiple ? undefined : typeof value === 'number' || value === null ? value : undefined
          }
          nullable={property.nullable}
          {...property.numberEditor}
          validate={property.validateValue}
          description={property.description}
          commitDelay={INSPECTOR_COMMIT_DELAY}
          placeholder={placeholder}
          readOnly={disabled}
          onChange={onChange}
        />
      );
    case 'boolean':
      return (
        <label className={`wr-inspector-boolean${multiple ? ' mixed' : ''}`}>
          <input
            id={id}
            type="checkbox"
            checked={!multiple && value === true}
            disabled={disabled}
            aria-checked={multiple ? 'mixed' : value === true}
            ref={(input) => {
              if (input !== null) input.indeterminate = multiple;
            }}
            onChange={(event) => onChange(event.target.checked)}
          />
          <span>{multiple ? MULTIPLE_VALUES_LABEL : value === true ? 'True' : 'False'}</span>
        </label>
      );
    case 'enum':
      if (property.optionSamples) {
        return (
          <div className="wr-inspector-options" role="radiogroup" aria-labelledby={id + '-label'}>
            {multiple && <span>{MULTIPLE_VALUES_LABEL}</span>}
            {property.options?.map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name={id}
                  value={option}
                  checked={!multiple && option === text}
                  disabled={disabled}
                  onChange={() => onChange(option)}
                />
                <span aria-hidden="true" data-sample={property.optionSamples?.[option]} />
                {property.optionLabels?.[option] ?? option}
              </label>
            ))}
          </div>
        );
      }
      return (
        <select
          id={id}
          className="wr-inspector-select"
          value={multiple ? MULTIPLE_OPTION_VALUE : text}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {multiple && (
            <option value={MULTIPLE_OPTION_VALUE} disabled>
              {MULTIPLE_VALUES_LABEL}
            </option>
          )}
          {property.options?.map((option) => (
            <option value={option} key={option}>
              {property.optionLabels?.[option] ?? option}
            </option>
          ))}
          {!multiple && property.validateValue?.(value) && !property.options?.includes(text) && (
            <option value={text}>{text}</option>
          )}
        </select>
      );
    case 'icon':
      return (
        <IconPropertyEditor
          id={id}
          property={property}
          value={value}
          multiple={multiple}
          disabled={disabled}
          onChange={onChange}
          onPickerOpenChange={onIconPickerOpenChange}
        />
      );
    case 'color':
      return (
        <div className="wr-inspector-color-control">
          <div className="wr-inspector-color-editor">
            <ColorInput
              key={scopeId ?? id}
              className="wr-inspector-color-picker"
              value={text}
              disabled={disabled}
              label={`${property.label ?? property.name} color picker`}
              showThemeColors={false}
              onChange={onChange}
            />
            <input
              id={id}
              className="wr-inspector-input"
              type="text"
              value={text}
              placeholder={placeholder}
              readOnly={disabled}
              spellCheck={false}
              onChange={(event) => onChange(event.target.value)}
            />
          </div>
          <ThemeColorButton
            label={`${property.label ?? property.name} color picker`}
            value={rawText}
            disabled={disabled}
            onChange={onChange}
          />
        </div>
      );
    case 'component': {
      const types = property.componentTypes;
      const choices =
        types === undefined
          ? availableComponents
          : availableComponents.filter((component) => types.includes(component.type));
      const selectedValue = multiple ? MULTIPLE_OPTION_VALUE : text;
      const currentIsAvailable = choices.some((component) => component.id === selectedValue);
      return (
        <select
          id={id}
          className="wr-inspector-select"
          value={selectedValue}
          disabled={disabled}
          onChange={(event) =>
            onChange(event.target.value.length === 0 ? null : event.target.value)
          }
        >
          {multiple && (
            <option value={MULTIPLE_OPTION_VALUE} disabled>
              {MULTIPLE_VALUES_LABEL}
            </option>
          )}
          <option value="">(none)</option>
          {!multiple && text.length > 0 && !currentIsAvailable && (
            <option value={text}>{text}</option>
          )}
          {choices.map((component) => (
            <option value={component.id} key={component.id}>
              {component.name}
            </option>
          ))}
        </select>
      );
    }
    case 'reusable-element': {
      const selectedValue = multiple ? MULTIPLE_OPTION_VALUE : text;
      const currentIsAvailable = availableReusableElements.some(
        (reusableElement) => reusableElement.id === selectedValue,
      );
      return (
        <select
          id={id}
          className="wr-inspector-select"
          value={selectedValue}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {multiple && (
            <option value={MULTIPLE_OPTION_VALUE} disabled>
              {MULTIPLE_VALUES_LABEL}
            </option>
          )}
          {!multiple && text.length > 0 && !currentIsAvailable && (
            <option value={text}>{text}</option>
          )}
          {availableReusableElements.map((reusableElement) => (
            <option value={reusableElement.id} key={reusableElement.id}>
              {reusableElement.name}
            </option>
          ))}
        </select>
      );
    }
    case 'api-client-config': {
      const action = property.designerAction;
      return (
        <button
          id={id}
          type="button"
          className="wr-inspector-action"
          disabled={disabled || multiple || action === undefined}
          title={property.description}
          onClick={() => {
            if (action !== undefined) onDesignerAction?.(action);
          }}
        >
          Open API Client…
        </button>
      );
    }
    case 'page-parameters':
    case 'graphql-client-config':
    case 'combo-box-config':
    case 'page-tabs-config':
    case 'charts-config':
    case 'menu-config':
    case 'floating-menu-config':
    case 'login-config':
    case 'report-template':
    case 'repeating-group-config':
    case 'current-row-bindings':
    case 'data-grid-config': {
      const action = property.designerAction;
      const label = {
        'page-parameters': 'Configure Parameters',
        'graphql-client-config': 'Configure GraphQL Client',
        'combo-box-config': 'Configure Combo Box',
        'page-tabs-config': 'Configure Tabs',
        'charts-config': 'Configure Charts',
        'menu-config': 'Configure Menu',
        'floating-menu-config': 'Configure Floating Menu',
        'login-config': 'Configure Login',
        'report-template': 'Open Report Builder',
        'data-grid-config': 'Configure Data Grid',
        'repeating-group-config': 'Configure Repeating Group',
        'current-row-bindings': 'Bind Current Row',
      }[property.type];
      const configuration =
        property.type === 'data-grid-config' && !multiple
          ? normalizeDataGridConfiguration(value)
          : undefined;
      const graphql = configuration?.graphql;
      const open = (): void => {
        if (action !== undefined) onDesignerAction?.(action);
      };
      const button = (
        <button
          id={id}
          type="button"
          className="wr-inspector-action"
          aria-label={label}
          aria-haspopup="dialog"
          disabled={disabled || multiple || action === undefined}
          title={property.description}
          onClick={open}
        >
          {label}…
        </button>
      );
      if (configuration === undefined || graphql === undefined) return button;
      return (
        <div className="wr-inspector-grid-config">
          {button}
          <label>
            <input
              type="checkbox"
              checked={graphql.crudEnabled}
              disabled={disabled}
              onChange={(event) => {
                const crudEnabled = event.currentTarget.checked;
                if (
                  crudEnabled &&
                  [
                    graphql.insertOperationId,
                    graphql.updateOperationId,
                    graphql.deleteOperationId,
                  ].every((id) => id === null)
                ) {
                  open();
                  return;
                }
                onChange({ ...configuration, graphql: { ...graphql, crudEnabled } });
              }}
            />
            <span>Enable CRUD</span>
          </label>
          {graphql.crudEnabled && (
            <label>
              <input
                type="checkbox"
                aria-label="Auto save"
                checked={graphql.autoSave === true}
                disabled={disabled}
                onChange={(event) =>
                  onChange({
                    ...configuration,
                    graphql: { ...graphql, autoSave: event.currentTarget.checked },
                  })
                }
              />
              <span>Auto save</span>
            </label>
          )}
        </div>
      );
    }
  }
}

interface PropertyRowProps {
  readonly property: ComponentPropertyDefinition;
  readonly selection: readonly ComponentNode[];
  readonly page: PageModel | null | undefined;
  readonly availableComponents: readonly ComponentNode[];
  readonly availableReusableElements: readonly ReusableElementModel[];
  readonly availableMenus: readonly PageModel[];
  readonly graphQLOperations: readonly ProjectGraphQLOperation[];
  readonly restGoBaseUrl: string;
  readonly onChange: ObjectInspectorProps['onPropertyChange'];
  readonly onDesignerAction?: ObjectInspectorProps['onDesignerAction'];
  readonly onIconPickerOpenChange?: (open: boolean) => void;
  readonly styles: readonly ComponentStyleModel[];
}

function savedOperationChoices(
  picker: NonNullable<ComponentPropertyDefinition['operationPicker']>,
  selection: readonly ComponentNode[],
  components: readonly ComponentNode[],
  graphQLOperations: readonly ProjectGraphQLOperation[],
): readonly { id: string; name: string; label: string }[] {
  const owner = selection.length === 1 ? selection[0] : undefined;
  if (!owner) return [];
  const graphQL = owner.props.dataSource === 'graphql';
  const id = owner.props[graphQL ? picker.graphQLClientProperty : picker.apiClientProperty];
  const client = components.find((item) => item.id === id);
  if (client?.type === 'WebGraphQLClient' && graphQL) {
    return selectComponentGraphQLOperations(client, graphQLOperations)
      .filter(({ runtime }) => runtime.kind === picker.kind)
      .map(({ id, name, runtime }) => ({ id, name, label: `${name} · ${runtime.table}` }));
  }
  if (client?.type === 'WebApiClient' && !graphQL) {
    return (
      ApiClientConfigurationSchema.safeParse(client.props.apiClientConfig).data?.operations ?? []
    ).map(({ id, name, method, path }) => ({ id, name, label: `${name} · ${method} ${path}` }));
  }
  return [];
}

function FloatingMenuAnchorEditor({
  components,
  component,
  onChange,
}: {
  readonly components: readonly ComponentNode[];
  readonly component: ComponentNode;
  readonly onChange: (value: WebFloatingMenuConfiguration) => void;
}): ReactElement {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const configuration = parseWebFloatingMenuConfiguration(
    component.props.configuration ?? createDefaultWebFloatingMenuConfiguration(),
  );
  const options = components.filter((candidate) => {
    if (candidate.id === component.id || candidate.type === 'WebFloatingMenu') return false;
    const definition = defaultComponentRegistry.get(candidate.type);
    return (
      definition?.visual === true &&
      (resolveComponentDesignerPresentation(definition) === 'canvas' ||
        candidate.type === 'WebPopup')
    );
  });
  const anchor = options.find(({ id }) => id === configuration.anchorComponentId);
  const columns =
    anchor?.type === 'WebDataGrid'
      ? normalizeDataGridConfiguration(anchor.props.dataGridConfig).columns
      : [];
  const commit = (value: string, acceptUniqueResult = false): boolean => {
    const name = value.trim();
    const query = name.toLocaleLowerCase();
    const matches = query
      ? options.filter((candidate) => {
          const label = candidate.name.toLocaleLowerCase();
          return acceptUniqueResult ? label.includes(query) : label === query;
        })
      : [];
    const match =
      options.find((candidate) => candidate.name === name) ??
      (matches.length === 1 ? matches[0] : undefined);
    if (query !== '' && !match) return false;
    setDraft(null);
    const anchorComponentId = match?.id ?? '';
    if (configuration.anchorComponentId !== anchorComponentId)
      onChange({ ...configuration, anchorComponentId, anchorColumnId: '' });
    return true;
  };
  return (
    <>
      <div className="wr-inspector-row" title="Type or select a visual component by name.">
        <label className="wr-inspector-name" htmlFor={id}>
          Anchor component
        </label>
        <div className="wr-inspector-value">
          <input
            id={id}
            className="wr-inspector-input"
            list={`${id}-components`}
            placeholder={
              configuration.anchorComponentId && !anchor
                ? 'Unavailable component'
                : 'Open from code'
            }
            value={draft ?? anchor?.name ?? ''}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (
                event.nativeEvent instanceof InputEvent &&
                event.nativeEvent.inputType === 'insertReplacementText'
              )
                commit(value);
              else setDraft(value);
            }}
            onBlur={(event) => {
              if (draft !== null && !commit(event.currentTarget.value)) setDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setDraft(null);
              if (
                event.key === 'Enter' &&
                !event.nativeEvent.isComposing &&
                commit(event.currentTarget.value, true)
              ) {
                event.preventDefault();
              }
            }}
          />
          <datalist id={`${id}-components`}>
            {options.map((candidate) => (
              <option key={candidate.id} value={candidate.name} />
            ))}
          </datalist>
        </div>
      </div>
      {anchor?.type === 'WebDataGrid' && (
        <div className="wr-inspector-row">
          <label className="wr-inspector-name" htmlFor={`${id}-column`}>
            Data Grid column
          </label>
          <div className="wr-inspector-value">
            <select
              id={`${id}-column`}
              className="wr-inspector-select"
              value={configuration.anchorColumnId}
              onChange={(event) =>
                onChange({ ...configuration, anchorColumnId: event.currentTarget.value })
              }
            >
              <option value="">Any data cell</option>
              {configuration.anchorColumnId &&
                !columns.some(({ id }) => id === configuration.anchorColumnId) && (
                  <option value={configuration.anchorColumnId}>Unavailable column</option>
                )}
              {columns.map((column) => (
                <option key={column.id} value={column.id}>
                  {column.header || column.id}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </>
  );
}

function PropertyRow({
  property,
  selection,
  page,
  styles,
  availableComponents,
  availableReusableElements,
  availableMenus,
  graphQLOperations,
  restGoBaseUrl,
  onChange,
  onDesignerAction,
  onIconPickerOpenChange,
}: PropertyRowProps): ReactElement {
  const { mode } = useContext(ProjectThemeContext);
  const editorId = useId();
  const value = sharedValue(
    selection.map((component) => {
      const style = styles.find((candidate) => candidate.id === component.styleId);
      return readPropertyValue(
        component,
        property,
        page,
        style === undefined ? undefined : resolveThemedStyle(style, mode).states.base,
      );
    }),
  );
  const multiple = value === MULTIPLE_VALUES;
  const operations = property.operationPicker
    ? savedOperationChoices(
        property.operationPicker,
        selection,
        availableComponents,
        graphQLOperations,
      )
    : undefined;
  const operationValue = typeof value === 'string' ? value : '';
  const selectedOperation = operations?.find(
    ({ id, name }) => id === operationValue || name === operationValue,
  );
  const anchorOwner =
    property.type === 'floating-menu-config' && selection.length === 1 ? selection[0] : undefined;

  return (
    <>
      {anchorOwner && (
        <FloatingMenuAnchorEditor
          key={anchorOwner.id}
          component={anchorOwner}
          components={availableComponents}
          onChange={(value) => onChange(property.name, value, property)}
        />
      )}
      <div
        className={`wr-inspector-row${property.editorLayout === 'compact' ? ' wr-inspector-row-compact' : ''}`}
        data-property={property.name}
        data-compact-number={
          (property.editorLayout === 'compact' && property.type === 'number' && !multiple) ||
          undefined
        }
        data-readonly={property.readOnly || undefined}
        data-asset={property.assetKind}
        title={property.description}
      >
        {property.optionSamples ? (
          <span className="wr-inspector-name" id={editorId + '-label'}>
            {property.label ?? property.name}
          </span>
        ) : (
          <label className="wr-inspector-name" htmlFor={editorId}>
            {property.label ?? property.name}
            {property.readOnly && <Icon name="lock" />}
          </label>
        )}
        <div
          className="wr-inspector-value"
          title={property.assetKind && typeof value === 'string' && value ? value : undefined}
        >
          {property.restGoOperationPicker ? (
            <RestGoOperationProperty
              key={selection.at(-1)?.id}
              id={editorId}
              value={value}
              baseUrl={restGoBaseUrl}
              disabled={
                multiple || property.readOnly === true || selection[0]?.props.dataSource !== 'http'
              }
              onChange={(nextValue) => onChange(property.name, nextValue, property)}
            />
          ) : operations ? (
            <select
              id={editorId}
              className="wr-inspector-select"
              disabled={multiple || property.readOnly === true}
              value={selectedOperation?.id ?? operationValue}
              onChange={(event) => onChange(property.name, event.currentTarget.value, property)}
            >
              <option value="">
                {operations.length === 0
                  ? 'No saved operations available'
                  : selection[0]?.props.dataSource === 'graphql'
                    ? '(automatic)'
                    : '(automatic or direct endpoint)'}
              </option>
              {operationValue && !selectedOperation && (
                <option value={operationValue}>{operationValue} (unavailable)</option>
              )}
              {operations.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          ) : (
            <PropertyEditor
              id={editorId}
              scopeId={selection
                .map((component) => `${component.id}:${component.styleId ?? ''}`)
                .join(':')}
              property={property}
              value={multiple ? undefined : value}
              multiple={multiple}
              availableComponents={availableComponents}
              availableReusableElements={availableReusableElements}
              availableMenus={availableMenus}
              onChange={(nextValue) => {
                if (property.readOnly !== true) return onChange(property.name, nextValue, property);
              }}
              onDesignerAction={(action) => {
                const component = selection.at(-1);
                if (component !== undefined) onDesignerAction?.(action, component, property);
              }}
              onIconPickerOpenChange={onIconPickerOpenChange}
            />
          )}
          {property.assetKind && !property.readOnly && <Icon name="folder-open" />}
        </div>
        {property.description && (
          <small className="wr-inspector-description">{property.description}</small>
        )}
      </div>
    </>
  );
}

function StyleRow({
  componentName,
  styles,
  value,
  onChange,
}: {
  readonly componentName: string;
  readonly styles: readonly ComponentStyleModel[];
  readonly value: string;
  readonly onChange: ObjectInspectorProps['onStyleChange'];
}): ReactElement {
  const id = useId();
  const description = `Reusable styles compatible with ${componentName}`;
  return (
    <div className="wr-inspector-row" title={description} data-property="style">
      <label className="wr-inspector-name" htmlFor={id}>
        Style
      </label>
      <div className="wr-inspector-value">
        <select
          id={id}
          className="wr-inspector-select"
          value={value}
          onChange={(event) => onChange?.(event.currentTarget.value || null)}
        >
          {value === MULTIPLE_OPTION_VALUE && (
            <option value={MULTIPLE_OPTION_VALUE} disabled>
              {MULTIPLE_VALUES_LABEL}
            </option>
          )}
          <option value="">None</option>
          {styles.map((style) => (
            <option value={style.id} key={style.id}>
              {style.name}
            </option>
          ))}
        </select>
      </div>
      <small className="wr-inspector-description">{description}</small>
    </div>
  );
}

interface EventRowProps {
  readonly eventDefinition: ComponentEventDefinition;
  readonly selection: readonly ComponentNode[];
  readonly primary: ComponentNode;
  readonly onEdit: (eventName: string | null) => void;
  readonly onChange: ObjectInspectorProps['onEventChange'];
  readonly onDoubleClick: ObjectInspectorProps['onEventDoubleClick'];
}

function EventRow({
  eventDefinition,
  selection,
  primary,
  onEdit,
  onChange,
  onDoubleClick,
}: EventRowProps): ReactElement {
  const editorId = useId();
  const value = sharedValue(
    selection.map((component) => component.events[eventDefinition.name] ?? null),
  );
  const multiple = value === MULTIPLE_VALUES;
  const text = editorText(multiple ? undefined : value, multiple);
  const assigned = Boolean(primary.events[eventDefinition.name]);
  const verb = assigned ? 'Open' : 'Create';
  const action = `${verb} ${eventDefinition.name} handler for ${primary.name}`;
  const activate = (): void => onDoubleClick(eventDefinition.name, eventDefinition);

  return (
    <div
      className="wr-inspector-row wr-inspector-event-row"
      data-event={eventDefinition.name}
      data-bound={assigned || undefined}
      title={eventDefinition.description}
      onDoubleClick={activate}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onEdit(null);
      }}
    >
      <label className="wr-inspector-name" htmlFor={editorId}>
        {eventDefinition.label ?? eventDefinition.name}
      </label>
      <div className="wr-inspector-value">
        <input
          id={editorId}
          className="wr-inspector-input wr-inspector-event-input"
          type="text"
          value={text}
          placeholder={multiple ? MULTIPLE_VALUES_LABEL : 'Handler'}
          title={text || 'Type a handler name or double-click to create one'}
          spellCheck={false}
          onFocus={() => onEdit(eventDefinition.name)}
          onChange={(domEvent) =>
            onChange(
              eventDefinition.name,
              domEvent.target.value.length === 0 ? null : domEvent.target.value,
              eventDefinition,
            )
          }
        />
        <button
          type="button"
          className="wr-sidebar-tool wr-inspector-event-action"
          aria-label={action}
          title={action}
          onClick={(event) => {
            if (event.detail < 2) activate();
          }}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <Icon name={assigned ? 'code' : 'plus'} />
        </button>
      </div>
      {eventDefinition.description && (
        <small className="wr-inspector-description">{eventDefinition.description}</small>
      )}
    </div>
  );
}

export function ObjectInspector({
  pageLayoutTarget,
  onPageLayoutOpened,
  selection,
  primaryId,
  page,
  definition,
  availableComponents,
  availableReusableElements = [],
  availableMenus = [],
  graphQLOperations = [],
  restGoEnabled,
  restGoBaseUrl = '',
  onPropertyChange,
  onEventChange,
  onEventDoubleClick,
  eventsEnabled = true,
  inspectTarget,
  onTargetInspected,
  onDesignerAction,
  onIconPickerOpenChange,
  styles = [],
  onStyleChange,
  registry = defaultComponentRegistry,
}: ObjectInspectorProps): ReactElement {
  const [activeTab, setActiveTab] = useState<InspectorTab>('properties');
  const [editingEvent, setEditingEvent] = useState<string | null>(null);
  const tabId = useId();
  const inspectedSelection = useMemo(
    () => resolveInspectedSelection(selection, page, definition),
    [definition, page, selection],
  );
  const definitions = useMemo(
    () =>
      definitionsForSelection(
        inspectedSelection,
        definition,
        registry,
        page,
        availableReusableElements,
        availableMenus,
      ),
    [definition, inspectedSelection, registry, page, availableReusableElements, availableMenus],
  );
  const componentChoices = availableComponents ?? page?.components ?? inspectedSelection;
  const selectionKey = JSON.stringify([page?.id, ...inspectedSelection.map(({ id }) => id)]);
  const propertiesView = useInspectorView(selectionKey);
  const eventsView = useInspectorView(selectionKey);
  const inspectorProperties = useMemo(() => {
    const properties =
      definitions === null
        ? []
        : commonProperties(definitions, inspectedSelection, page).filter(
            (property) => property.name !== CURRENT_ROW_BINDINGS_PROPERTY.name,
          );
    const component = inspectedSelection.length === 1 ? inspectedSelection[0] : undefined;
    const definition = definitions?.[0];
    const rowBindingsAvailable =
      component !== undefined &&
      definition !== undefined &&
      getCurrentRowBindableProperties(definition).length > 0 &&
      currentRowGroup(component, componentChoices, registry) !== undefined;
    return rowBindingsAvailable ? [...properties, CURRENT_ROW_BINDINGS_PROPERTY] : properties;
  }, [definitions, inspectedSelection, componentChoices, registry, page]);
  const events = useMemo(
    () =>
      definitions === null
        ? []
        : commonEvents(definitions, inspectedSelection, componentChoices, registry),
    [definitions, inspectedSelection, componentChoices, registry],
  );
  const boundEvents = new Set(
    events.filter((event) => inspectedSelection.some((component) => component.events[event.name])),
  );
  const matchesEvent = (query: string, event: ComponentEventDefinition) =>
    sidebarMatches(
      query,
      event.name,
      event.label,
      event.category ?? 'General',
      ...inspectedSelection.map((component) => component.events[event.name] ?? undefined),
    );
  const eventCategories = groupByCategory(
    events.filter((event) => {
      // Renaming or clearing a matching handler must not remove the focused input.
      if (editingEvent === event.name) return true;
      if (eventsView.boundOnly && !boundEvents.has(event)) return false;
      return matchesEvent(eventsView.query, event);
    }),
  );
  const primaryComponent =
    inspectedSelection.find((component) => component.id === primaryId) ?? inspectedSelection.at(-1);
  const integrationWarnings = [
    ...new Set(
      (definitions ?? []).flatMap((item) =>
        (item.inspectorIntegrationRequirements ?? [])
          .filter((requirement) => requirement.integration === 'restgo' && restGoEnabled === false)
          .map((requirement) => requirement.message),
      ),
    ),
  ];
  const primaryDefinition =
    primaryComponent === undefined
      ? definition
      : definition?.type === primaryComponent.type
        ? definition
        : registry.get(primaryComponent.type);
  const styleComponentType =
    definitions !== null &&
    definitions.length > 0 &&
    definitions.every((candidate) => candidate.visual && candidate.type === definitions[0]?.type)
      ? definitions[0]?.type
      : undefined;
  const compatibleStyles = useMemo(
    () =>
      styleComponentType === undefined
        ? []
        : styles.filter((style) => style.componentType === styleComponentType),
    [styleComponentType, styles],
  );
  const selectedStyleValue = sharedValue(
    inspectedSelection.map((component) => component.styleId ?? null),
  );
  const selectedStyleIsMultiple = selectedStyleValue === MULTIPLE_VALUES;
  const selectedStyleId =
    !selectedStyleIsMultiple &&
    typeof selectedStyleValue === 'string' &&
    compatibleStyles.some((style) => style.id === selectedStyleValue)
      ? selectedStyleValue
      : '';
  const propertiesTabId = `${tabId}-properties-tab`;
  const eventsTabId = `${tabId}-events-tab`;
  const propertiesPanelId = `${tabId}-properties-panel`;
  const eventsPanelId = `${tabId}-events-panel`;
  const tabs: InspectorTabItem[] = [
    {
      view: 'properties',
      id: propertiesTabId,
      panel: propertiesPanelId,
      label: 'Properties',
      caption: 'Visual',
    },
  ];
  if (eventsEnabled) {
    tabs.push({
      view: 'events',
      id: eventsTabId,
      panel: eventsPanelId,
      label: 'Events',
      caption: 'Interaction',
    });
  }
  const activeInspectorTab = eventsEnabled ? activeTab : 'properties';
  const selectTab = setActiveTab;
  const focusRelated = useRef(false);
  const reveal = (tab: InspectorTab, query: string): void => {
    (tab === 'events' ? eventsView : propertiesView).reveal(query);
    focusRelated.current = true;
    selectTab(tab);
  };
  useLayoutEffect(() => {
    if (!focusRelated.current) return;
    focusRelated.current = false;
    const panel = document.getElementById(
      activeInspectorTab === 'events' ? eventsPanelId : propertiesPanelId,
    );
    const editor = panel?.querySelector<HTMLElement>(
      'details[open] .wr-inspector-value :is(input, select, textarea, button):enabled:not([readonly])',
    );
    (editor ?? panel?.querySelector('input'))?.focus();
    editor?.scrollIntoView?.({ block: 'nearest' });
  }, [activeInspectorTab, eventsPanelId, propertiesPanelId]);
  const inspecting = inspectTarget != null && inspectTarget.id === primaryComponent?.id;
  const targetTab = inspectTarget?.event && eventsEnabled ? 'events' : 'properties';
  if (inspecting && activeTab !== targetTab) setActiveTab(targetTab);
  useLayoutEffect(() => {
    if (!inspecting) return;
    const event = targetTab === 'events';
    const view = event ? eventsView : propertiesView;
    if (view.query || view.boundOnly || view.collapsed.size) {
      view.reset();
      return;
    }
    const panel = document.getElementById(event ? eventsPanelId : propertiesPanelId);
    const member = inspectTarget.member;
    const property = !event && inspectorProperties.find((item) => item.name === member);
    if (
      property &&
      property.inspectorGroupPicker &&
      property.category &&
      property.inspectorGroup &&
      view.groupFor(property.category) !== property.inspectorGroup
    ) {
      view.chooseGroup(property.category, property.inspectorGroup);
      return;
    }
    const row =
      member && panel
        ? Array.from(
            panel.querySelectorAll<HTMLElement>(event ? '[data-event]' : '[data-property]'),
          ).find((item) => (event ? item.dataset.event : item.dataset.property) === member)
        : undefined;
    const control = row?.querySelector<HTMLElement>(
      '.wr-inspector-value :is(input, select, textarea, button):enabled',
    );
    (control ?? document.getElementById(event ? eventsTabId : propertiesTabId))?.focus({
      preventScroll: true,
    });
    row?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
    onTargetInspected?.();
  }, [
    inspecting,
    inspectTarget,
    inspectorProperties,
    targetTab,
    propertiesPanelId,
    eventsPanelId,
    propertiesTabId,
    eventsTabId,
    propertiesView,
    eventsView,
    onTargetInspected,
  ]);
  const showStyle =
    primaryDefinition?.supportsStyles !== false &&
    styleComponentType !== undefined &&
    onStyleChange !== undefined;
  const searchableProperties = showStyle
    ? [...inspectorProperties, STYLE_PROPERTY]
    : inspectorProperties;
  const propertyCategories = buildInspectorSections(searchableProperties, propertiesView.query);
  const searchingEvents = activeInspectorTab === 'events';
  const query = searchingEvents ? eventsView.query : propertiesView.query;
  const matches =
    !eventsEnabled || !query.trim()
      ? []
      : searchingEvents
        ? buildInspectorSections(searchableProperties, query).flatMap(({ groups }) =>
            groups.flatMap(({ items }) => items),
          )
        : events.filter((event) => matchesEvent(query, event));
  const firstMatch = matches[0];
  const relatedType = searchingEvents
    ? matches.length === 1
      ? 'property in Visual'
      : 'properties in Visual'
    : matches.length === 1
      ? 'event in Interaction'
      : 'events in Interaction';
  const related = firstMatch && {
    label: `${matches.length} ${relatedType} · ${firstMatch.label ?? firstMatch.name}`,
    open: () => reveal(searchingEvents ? 'properties' : 'events', query),
  };
  const openingLayout = pageLayoutTarget != null && pageLayoutTarget === primaryComponent?.id;
  // Automatically laid out roots can expose configuration instead of a container mode.
  const layoutField = openingLayout
    ? ['containerMode', 'configuration', 'width', 'height'].find((field) =>
        inspectorProperties.some((property) => property.name === field && !property.readOnly),
      )
    : undefined;
  if (openingLayout) {
    if (activeTab !== 'properties') setActiveTab('properties');
    if (propertiesView.query) propertiesView.setQuery('');
    else if (layoutField) {
      const section = propertyCategories.find(({ groups }) =>
        groups.some(({ items }) => items.some(({ name }) => name === layoutField)),
      );
      if (section && propertiesView.collapsed.has(section.name)) {
        const expanded = new Set(propertiesView.collapsed);
        expanded.delete(section.name);
        propertiesView.setCollapsed(expanded);
      }
    }
  }
  useLayoutEffect(() => {
    if (!openingLayout) return;
    const panel = document.getElementById(propertiesPanelId);
    const target =
      panel?.querySelector<HTMLElement>(
        `[data-property="${layoutField}"] .wr-inspector-value :is(select, button, input):enabled`,
      ) ?? document.getElementById(propertiesTabId);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
    onPageLayoutOpened?.();
  }, [openingLayout, layoutField, propertiesPanelId, propertiesTabId, onPageLayoutOpened]);

  return (
    <Panel title="Object Inspector" className="wr-object-inspector">
      {primaryComponent === undefined ? (
        <div className="wr-inspector-empty">Select a component to inspect its properties.</div>
      ) : (
        <div
          className={`wr-inspector-layout${integrationWarnings.length > 0 ? ' has-integration-warning' : ''}`}
        >
          <div className="wr-inspector-selection" title={primaryComponent.id}>
            <span className="wr-inspector-selection-icon" data-icon={primaryDefinition?.icon}>
              <ComponentIcon icon={primaryDefinition?.icon ?? 'component'} />
            </span>
            <div className="wr-inspector-selection-info">
              {inspectedSelection.length === 1 ? (
                <>
                  <strong title={primaryComponent.name}>{primaryComponent.name}</strong>
                  <span>{primaryDefinition?.displayName ?? primaryComponent.type}</span>
                </>
              ) : (
                <>
                  <strong>{inspectedSelection.length} components</strong>
                  <span>Multiple selection</span>
                </>
              )}
            </div>
          </div>

          {integrationWarnings.length > 0 && (
            <div className="wr-inspector-integration-warning" role="status">
              {integrationWarnings.map((message) => (
                <div key={message}>{message}</div>
              ))}
            </div>
          )}

          <div className="wr-inspector-tabs" role="tablist" aria-label="Inspector view">
            {tabs.map(({ view, id, panel, label, caption }, index) => (
              <button
                key={id}
                id={id}
                aria-label={label}
                title={label}
                type="button"
                role="tab"
                aria-selected={activeInspectorTab === view}
                aria-controls={panel}
                className={activeInspectorTab === view ? 'active' : ''}
                tabIndex={activeInspectorTab === view ? 0 : -1}
                onClick={() => selectTab(view)}
                onKeyDown={(event) => {
                  const offset = event.key === 'ArrowRight' ? 1 : -1;
                  const next =
                    event.key === 'Home'
                      ? tabs[0]
                      : event.key === 'End'
                        ? tabs.at(-1)
                        : event.key === 'ArrowLeft' || event.key === 'ArrowRight'
                          ? tabs[(index + offset + tabs.length) % tabs.length]
                          : undefined;
                  if (!next) return;
                  event.preventDefault();
                  selectTab(next.view);
                  document.getElementById(next.id)?.focus();
                }}
              >
                <span>{caption}</span>
              </button>
            ))}
          </div>

          {activeInspectorTab === 'properties' ? (
            <InspectorSectionList
              key={`properties:${selectionKey}`}
              id={propertiesPanelId}
              tabId={propertiesTabId}
              view={propertiesView}
              related={related}
              hasDescriptions={showStyle || inspectorProperties.some((item) => item.description)}
              sections={propertyCategories.map((category) => ({
                name: category.name,
                count: category.groups.reduce((sum, group) => sum + group.items.length, 0),
                content: (
                  <InspectorPropertyGroups
                    category={category}
                    view={propertiesView}
                    openEvent={eventsEnabled ? (name) => reveal('events', name) : undefined}
                  >
                    {(property) =>
                      property === STYLE_PROPERTY ? (
                        <StyleRow
                          componentName={primaryDefinition?.displayName ?? primaryComponent.type}
                          styles={compatibleStyles}
                          value={selectedStyleIsMultiple ? MULTIPLE_OPTION_VALUE : selectedStyleId}
                          onChange={onStyleChange}
                        />
                      ) : (
                        <PropertyRow
                          property={property}
                          selection={inspectedSelection}
                          page={page}
                          styles={styles}
                          availableComponents={componentChoices}
                          availableReusableElements={availableReusableElements}
                          availableMenus={availableMenus}
                          graphQLOperations={graphQLOperations}
                          restGoBaseUrl={restGoEnabled ? restGoBaseUrl : ''}
                          onChange={onPropertyChange}
                          onDesignerAction={onDesignerAction}
                          onIconPickerOpenChange={onIconPickerOpenChange}
                        />
                      )
                    }
                  </InspectorPropertyGroups>
                ),
              }))}
            />
          ) : (
            <InspectorSectionList
              key={`events:${selectionKey}`}
              id={eventsPanelId}
              tabId={eventsTabId}
              view={eventsView}
              related={related}
              boundCount={boundEvents.size}
              hasDescriptions={events.some((event) => event.description)}
              sections={eventCategories.map((category) => ({
                name: category.name,
                count: category.items.length,
                content: (
                  <div className="wr-inspector-category-fields">
                    {category.items.map((eventDefinition) => (
                      <EventRow
                        key={eventDefinition.name}
                        eventDefinition={eventDefinition}
                        selection={inspectedSelection}
                        primary={primaryComponent}
                        onEdit={setEditingEvent}
                        onChange={onEventChange}
                        onDoubleClick={onEventDoubleClick}
                      />
                    ))}
                  </div>
                ),
              }))}
            />
          )}
        </div>
      )}
    </Panel>
  );
}
import { VideoPlayerSourceEditor } from './VideoPlayerSourceEditor';
import { LUCIDE_ICON_NAMES, isLucideIconName } from '@webrad/runtime/icon';
import { LucideGraphic } from '@webrad/components';
import { ProjectIconGraphic } from './ProjectIconGraphic';
