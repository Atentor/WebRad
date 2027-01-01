import { Icon } from './Icon';
import { createStylePropertyGroups, type StylePropertyGroup } from '@webrad/designer';
import {
  COMPONENT_STYLE_PROPERTY_EXCLUSIVE_PAIRS,
  COMPONENT_STYLE_PROPERTY_DEFINITIONS,
  LINEAR_GRADIENT_DIRECTIONS,
  type BackgroundGradientValue,
  type ComponentStyleProperties,
  type ComponentStylePropertyDefinition,
  type ComponentStylePropertyName,
  type ComponentStyleStateName,
  type LinearGradientDirection,
  type StyleLengthUnit,
  type StyleCornerRadii,
  type StyleCornerRadius,
  type StyleLengthValue,
  type StylePropertyValue,
  paletteColorId,
  themeColorId,
  customThemeColorId,
} from '@webrad/project-model';
import { useId, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { useProjectColorResolver } from '../project-theme';
import { ColorInput, ThemeColorButton } from './ColorInput';
import { DraftNumberInput } from './DraftNumberInput';
import type { StyleEditorInheritance } from './style-editor-inheritance';
import { stylePropertyFamilies } from './style-property-families';
import { STYLE_RADIUS_PRESETS } from '@webrad/runtime/visual';

interface VisualStyleEditorProps {
  readonly editLayer?: 'shared' | 'light' | 'dark';
  readonly componentType: string;
  readonly stateName: ComponentStyleStateName;
  readonly properties: ComponentStyleProperties;
  readonly inheritance?: StyleEditorInheritance;
  readonly onChange: (properties: ComponentStyleProperties) => void;
  readonly definitions?: readonly ComponentStylePropertyDefinition[];
}

interface PropertyControlProps {
  readonly definition: ComponentStylePropertyDefinition;
  readonly value: StylePropertyValue;
  readonly onChange: (value: StylePropertyValue) => void;
}

interface PropertyRowProps extends PropertyControlProps {
  readonly propertySelector?: ReactElement;
  readonly configured: boolean;
  readonly inheritedFrom: string;
  readonly inheritedValue: StylePropertyValue;
  readonly onClear: () => void;
  readonly onEnable: () => void;
}

type PropertyCategory = StylePropertyGroup;

interface CollapsiblePropertyCategoryProps {
  readonly category: PropertyCategory;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}

const HEX_COLOR = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;

function isLengthValue(value: StylePropertyValue): value is StyleLengthValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    'value' in value &&
    typeof value.value === 'number' &&
    Number.isFinite(value.value) &&
    'unit' in value &&
    (value.unit === 'px' ||
      value.unit === 'rem' ||
      value.unit === '%' ||
      value.unit === 'vw' ||
      value.unit === 'vh')
  );
}

function isLinearGradientValue(value: StylePropertyValue): value is BackgroundGradientValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    value.kind === 'linear' &&
    'direction' in value &&
    typeof value.direction === 'string' &&
    'from' in value &&
    typeof value.from === 'string' &&
    (HEX_COLOR.test(value.from) ||
      paletteColorId(value.from) !== undefined ||
      customThemeColorId(value.from) !== undefined ||
      themeColorId(value.from) !== undefined) &&
    'to' in value &&
    typeof value.to === 'string' &&
    (HEX_COLOR.test(value.to) ||
      paletteColorId(value.to) !== undefined ||
      customThemeColorId(value.to) !== undefined ||
      themeColorId(value.to) !== undefined)
  );
}

function clamp(value: number, minimum: number | undefined, maximum: number | undefined): number {
  return Math.min(
    maximum ?? Number.POSITIVE_INFINITY,
    Math.max(minimum ?? Number.NEGATIVE_INFINITY, value),
  );
}

function CollapsiblePropertyCategory({
  category,
  expanded,
  onToggle,
  children,
}: CollapsiblePropertyCategoryProps): ReactElement {
  const contentId = useId();
  return (
    <section className="wr-style-property-category">
      <button
        type="button"
        className="wr-style-category-summary"
        aria-label={
          category.name +
          ', ' +
          String(category.configuredCount) +
          ' configured, ' +
          String(category.definitions.length) +
          ' properties'
        }
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={onToggle}
      >
        <span>
          <Icon name={expanded ? 'chevron-down' : 'chevron-right'} />
          {category.name}
        </span>
        {category.configuredCount > 0 && (
          <span aria-hidden="true">{category.configuredCount} set</span>
        )}
      </button>
      {expanded && (
        <div id={contentId} className="wr-style-category-properties">
          {children}
        </div>
      )}
    </section>
  );
}

function EnumControl({ definition, value, onChange }: PropertyControlProps): ReactElement {
  if (definition.editor.kind !== 'enum') throw new Error('Expected an enum style editor.');
  return (
    <select
      aria-label={definition.label}
      value={String(value)}
      onChange={(event) => onChange(event.target.value)}
    >
      {definition.editor.options.map((option) => (
        <option value={option.value} key={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function ColorControl({ definition, value, onChange }: PropertyControlProps): ReactElement {
  const resolveColor = useProjectColorResolver();
  if (definition.editor.kind !== 'color') throw new Error('Expected a color style editor.');
  const linked =
    themeColorId(value) !== undefined ||
    customThemeColorId(value) !== undefined ||
    paletteColorId(value) !== undefined;
  const custom = typeof value === 'string' && (HEX_COLOR.test(value) || linked);
  return (
    <div className="wr-style-color-control">
      <select
        aria-label={`${definition.label} type`}
        value={linked ? 'theme' : custom ? 'custom' : String(value)}
        onChange={(event) =>
          onChange(
            event.target.value === 'custom'
              ? linked
                ? resolveColor(String(value))
                : '#000000'
              : event.target.value,
          )
        }
      >
        <option value="custom">Custom color</option>
        {linked && (
          <option value="theme" disabled>
            Theme color
          </option>
        )}
        {definition.editor.keywords.map((option) => (
          <option value={option.value} key={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {custom && (
        <div className="wr-style-color-picker">
          <ColorInput
            label={definition.label}
            value={value}
            showThemeColors={false}
            onChange={onChange}
          />
          <span>{resolveColor(String(value)).toUpperCase()}</span>
        </div>
      )}
      <ThemeColorButton label={definition.label} value={String(value)} onChange={onChange} />
    </div>
  );
}

function gradientDirection(
  value: string,
  fallback: LinearGradientDirection,
): LinearGradientDirection {
  return LINEAR_GRADIENT_DIRECTIONS.find((direction) => direction === value) ?? fallback;
}

function exclusivePropertyName(
  name: ComponentStylePropertyName,
): ComponentStylePropertyName | undefined {
  const pair = COMPONENT_STYLE_PROPERTY_EXCLUSIVE_PAIRS.find(
    ([first, second]) => first === name || second === name,
  );
  if (pair === undefined) return undefined;
  return pair[0] === name ? pair[1] : pair[0];
}

function GradientControl({ definition, value, onChange }: PropertyControlProps): ReactElement {
  const resolveColor = useProjectColorResolver();
  if (definition.editor.kind !== 'gradient') throw new Error('Expected a gradient style editor.');
  const editor = definition.editor;
  const fallbackDirection = gradientDirection(editor.directions[0]?.value ?? '', 'to-right');
  const defaultGradient: BackgroundGradientValue = isLinearGradientValue(definition.defaultValue)
    ? definition.defaultValue
    : {
        kind: 'linear',
        direction: fallbackDirection,
        from: '#2563eb',
        to: '#7c3aed',
      };
  const gradient: BackgroundGradientValue = isLinearGradientValue(value) ? value : defaultGradient;
  const changeGradient = (
    patch: Partial<Pick<BackgroundGradientValue, 'direction' | 'from' | 'to'>>,
  ): void => {
    onChange({ ...gradient, ...patch });
  };

  return (
    <div className="wr-style-gradient-control">
      <select
        aria-label={`${definition.label} direction`}
        value={gradient.direction}
        onChange={(event) =>
          changeGradient({ direction: gradientDirection(event.target.value, gradient.direction) })
        }
      >
        {editor.directions.map((direction) => (
          <option value={direction.value} key={direction.value}>
            {direction.label}
          </option>
        ))}
      </select>
      <div className="wr-style-gradient-colors">
        <div className="wr-style-gradient-color-field">
          <div className="wr-style-gradient-color-picker">
            <span>From</span>
            <ColorInput
              label={`${definition.label} from color`}
              value={gradient.from}
              showThemeColors={false}
              onChange={(from) => changeGradient({ from })}
            />
            <code>{resolveColor(gradient.from).toUpperCase()}</code>
          </div>
          <ThemeColorButton
            label={`${definition.label} from color`}
            value={gradient.from}
            onChange={(from) => changeGradient({ from })}
          />
        </div>
        <div className="wr-style-gradient-color-field">
          <div className="wr-style-gradient-color-picker">
            <span>To</span>
            <ColorInput
              label={`${definition.label} to color`}
              value={gradient.to}
              showThemeColors={false}
              onChange={(to) => changeGradient({ to })}
            />
            <code>{resolveColor(gradient.to).toUpperCase()}</code>
          </div>
          <ThemeColorButton
            label={`${definition.label} to color`}
            value={gradient.to}
            onChange={(to) => changeGradient({ to })}
          />
        </div>
      </div>
    </div>
  );
}

function LengthControl({
  definition,
  value,
  onChange,
  onUseCorners,
}: PropertyControlProps & { readonly onUseCorners?: () => void }): ReactElement {
  if (definition.editor.kind !== 'length') throw new Error('Expected a length style editor.');
  const editor = definition.editor;
  const custom = isLengthValue(value);
  const fallbackUnit = editor.units[0] ?? 'px';
  const customValue = custom ? value : { value: 0, unit: fallbackUnit };
  const minimum = editor.min ?? (editor.allowNegative === true ? undefined : 0);

  return (
    <div className="wr-style-length-control">
      {((editor.keywords !== undefined && editor.keywords.length > 0) || !custom) && (
        <select
          aria-label={`${definition.label} mode`}
          value={custom ? 'custom' : String(value)}
          onChange={(event) => {
            if (event.target.value === 'corners' && onUseCorners) {
              onUseCorners();
              return;
            }
            if (event.target.value === 'custom') {
              onChange({ value: customValue.value, unit: customValue.unit });
              return;
            }
            onChange(event.target.value);
          }}
        >
          <option value="custom">Custom size</option>
          {onUseCorners && <option value="corners">Individual corners</option>}
          {editor.keywords?.map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      {custom && (
        <div className="wr-style-value-with-unit">
          <DraftNumberInput
            aria-label={`${definition.label} value`}
            value={customValue.value}
            min={minimum}
            max={editor.max}
            step={editor.step ?? 0.25}
            onChange={(next) => {
              if (next === null) return;
              onChange({
                value: clamp(next, minimum, editor.max),
                unit: customValue.unit,
              });
            }}
          />
          <select
            aria-label={`${definition.label} unit`}
            value={customValue.unit}
            onChange={(event) =>
              onChange({
                value: customValue.value,
                unit: event.target.value as StyleLengthUnit,
              })
            }
          >
            {editor.units.map((unit) => (
              <option value={unit} key={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

const CORNER_LABELS = {
  topLeft: 'Top left',
  topRight: 'Top right',
  bottomLeft: 'Bottom left',
  bottomRight: 'Bottom right',
} as const;
const CORNER_GRID_ORDER = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const;

function isCornerRadii(value: StylePropertyValue): value is StyleCornerRadii {
  return typeof value === 'object' && 'kind' in value && value.kind === 'corners';
}

function isCornerRadius(value: StylePropertyValue): value is StyleCornerRadius {
  return isLengthValue(value) || STYLE_RADIUS_PRESETS.some((preset) => preset === value);
}

function BorderRadiusControl(props: PropertyControlProps): ReactElement {
  const { definition, value, onChange } = props;
  if (!isCornerRadii(value)) {
    return (
      <LengthControl
        {...props}
        onUseCorners={() => {
          const radius: StyleCornerRadius = isCornerRadius(value) ? value : 'none';
          onChange({
            kind: 'corners',
            topLeft: radius,
            topRight: radius,
            bottomRight: radius,
            bottomLeft: radius,
          });
        }}
      />
    );
  }

  return (
    <div className="wr-style-corner-editor">
      <select
        aria-label={`${definition.label} mode`}
        value="corners"
        onChange={() => onChange(value.topLeft)}
      >
        <option value="corners">Individual corners</option>
        <option value="linked">Link corners using top left</option>
      </select>
      <div className="wr-style-corner-grid">
        {CORNER_GRID_ORDER.map((corner) => (
          <div className="wr-style-corner-field" key={corner}>
            <span>{CORNER_LABELS[corner]}</span>
            <LengthControl
              definition={{ ...definition, label: `${CORNER_LABELS[corner]} radius` }}
              value={value[corner]}
              onChange={(radius) => {
                if (isCornerRadius(radius)) onChange({ ...value, [corner]: radius });
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function NumberControl({ definition, value, onChange }: PropertyControlProps): ReactElement {
  if (definition.editor.kind !== 'number') throw new Error('Expected a number style editor.');
  const editor = definition.editor;
  const numericValue = typeof value === 'number' ? value : editor.min;
  const update = (next: number): void => {
    if (!Number.isFinite(next)) return;
    const bounded = clamp(next, editor.min, editor.max);
    onChange(editor.integer === true ? Math.round(bounded) : bounded);
  };

  return (
    <div className="wr-style-number-control">
      <input
        type="range"
        aria-label={`${definition.label} slider`}
        value={numericValue}
        min={editor.min}
        max={editor.max}
        step={editor.step}
        onChange={(event) => update(event.target.valueAsNumber)}
      />
      <div className="wr-style-number-field">
        <DraftNumberInput
          aria-label={definition.label}
          value={numericValue}
          min={editor.min}
          max={editor.max}
          step={editor.step}
          integer={editor.integer}
          onChange={(next) => {
            if (next !== null) update(next);
          }}
        />
        {editor.suffix !== undefined && <span>{editor.suffix}</span>}
      </div>
    </div>
  );
}

function PropertyControl(props: PropertyControlProps): ReactElement {
  if (props.definition.name === 'borderRadius') return <BorderRadiusControl {...props} />;
  switch (props.definition.editor.kind) {
    case 'enum':
      return <EnumControl {...props} />;
    case 'length':
      return <LengthControl {...props} />;
    case 'color':
      return <ColorControl {...props} />;
    case 'gradient':
      return <GradientControl {...props} />;
    case 'number':
      return <NumberControl {...props} />;
  }
}

function PropertyRow({
  definition,
  value,
  configured,
  inheritedFrom,
  inheritedValue,
  onChange,
  onClear,
  onEnable,
  propertySelector,
}: PropertyRowProps): ReactElement {
  const controlId = useId();
  const resolveColor = useProjectColorResolver();
  const inheritedText = styleValueLabel(inheritedValue, definition, resolveColor);
  return (
    <div className={configured ? 'wr-style-property-row configured' : 'wr-style-property-row'}>
      <div className="wr-style-property-label">
        <input
          id={controlId}
          type="checkbox"
          aria-label={'Configure ' + definition.label}
          checked={configured}
          onChange={(event) => (event.target.checked ? onEnable() : onClear())}
        />
        {propertySelector ?? (
          <label htmlFor={controlId} title={definition.description}>
            <strong>{definition.label}</strong>
          </label>
        )}
      </div>
      {configured ? (
        <div className="wr-style-property-editor">
          <PropertyControl
            key={definition.name}
            definition={definition}
            value={value}
            onChange={onChange}
          />
          <button
            type="button"
            onClick={onClear}
            aria-label={'Clear ' + definition.label}
            title={`Inherit ${inheritedFrom}: ${inheritedText}`}
          >
            <Icon name="rotate-ccw" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="wr-style-property-default wr-style-property-inheritance"
          onClick={onEnable}
          aria-label={'Set ' + definition.label}
          data-style-inherited-from={inheritedFrom}
          title={`Inherited from ${inheritedFrom}: ${inheritedText}. Click to customize.`}
        >
          {inheritedFrom !== 'Component default' && <small>{inheritedFrom}</small>}
          <span>{inheritedText}</span>
        </button>
      )}
    </div>
  );
}

function styleValueLabel(
  value: StylePropertyValue,
  definition: ComponentStylePropertyDefinition,
  resolveColor: (value: string) => string,
): string {
  if (isLengthValue(value)) return `${String(value.value)} ${value.unit}`;
  if (isCornerRadii(value)) return 'Individual corners';
  if (isLinearGradientValue(value)) {
    return `${value.from} → ${value.to}`;
  }
  if (definition.editor.kind === 'enum') {
    return (
      definition.editor.options.find((option) => option.value === value)?.label ?? String(value)
    );
  }
  if (definition.editor.kind === 'color' && typeof value === 'string') {
    const themeRole = themeColorId(value);
    const customColor = customThemeColorId(value) ?? paletteColorId(value);
    if (themeRole !== undefined) return `Theme ${themeRole} (${resolveColor(value)})`;
    if (customColor !== undefined) return `${customColor} (${resolveColor(value)})`;
  }
  if (definition.editor.kind === 'number')
    return `${String(value)}${definition.editor.suffix ?? ''}`;
  return String(value);
}

/** Metadata-driven editor for one interaction state of a reusable component style. */
export function VisualStyleEditor({ editLayer, ...props }: VisualStyleEditorProps): ReactElement {
  // Keep the search across themes, while each layer owns its own editor drafts.
  const [search, setSearch] = useState('');
  return <LayerEditor key={editLayer} {...props} search={search} setSearch={setSearch} />;
}

function LayerEditor({
  search,
  setSearch,
  componentType,
  stateName,
  properties,
  inheritance,
  onChange,
  definitions = COMPONENT_STYLE_PROPERTY_DEFINITIONS,
}: VisualStyleEditorProps & {
  readonly search: string;
  readonly setSearch: (query: string) => void;
}): ReactElement {
  const searchInput = useRef<HTMLInputElement>(null);
  const [familySelections, setFamilySelections] = useState<
    Readonly<Record<string, ComponentStylePropertyName>>
  >({});
  const alternateValues = useRef<Partial<Record<ComponentStylePropertyName, StylePropertyValue>>>(
    {},
  );
  const [openCategoryName, setOpenCategoryName] = useState<string | null | undefined>(undefined);
  const [collapsedCategories, setCollapsedCategories] = useState<readonly string[]>([]);
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const autoExpand = normalizedSearch.length > 0;
  const categories = useMemo(
    () =>
      createStylePropertyGroups({
        definitions,
        componentType,
        stateName,
        properties,
        view: 'all',
        search,
      }),
    [definitions, componentType, stateName, properties, search],
  );
  const resultCount = categories.reduce(
    (total, category) => total + category.definitions.length,
    0,
  );

  const changeProperty = (
    name: ComponentStylePropertyName,
    value: StylePropertyValue | undefined,
  ): void => {
    const next: Partial<Record<ComponentStylePropertyName, StylePropertyValue>> = { ...properties };
    if (value === undefined) delete next[name];
    else {
      next[name] = value;
      const exclusiveProperty = exclusivePropertyName(name);
      if (exclusiveProperty !== undefined) delete next[exclusiveProperty];
    }
    onChange(next);
  };
  return (
    <section className="wr-style-visual-editor" aria-label="Visual style properties">
      <div className="wr-style-property-toolbar">
        <div className="wr-style-property-search">
          <Icon name="search" />
          <input
            ref={searchInput}
            aria-label="Search properties"
            type="search"
            value={search}
            placeholder="Search properties…"
            spellCheck={false}
            onChange={(event) => {
              setSearch(event.target.value);
              setCollapsedCategories([]);
            }}
          />
          {search.length > 0 && (
            <button
              type="button"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                searchInput.current?.focus();
                setSearch('');
              }}
            >
              <Icon name="close" />
            </button>
          )}
        </div>
        <output className="wr-style-property-search-status" aria-live="polite">
          {normalizedSearch.length > 0 ? `${resultCount} matching properties` : ''}
        </output>
      </div>
      <div className="wr-style-property-categories">
        {categories.map((category) => (
          <CollapsiblePropertyCategory
            category={category}
            key={category.name}
            expanded={
              autoExpand
                ? !collapsedCategories.includes(category.name)
                : openCategoryName === undefined
                  ? categories[0]?.name === category.name
                  : openCategoryName === category.name
            }
            onToggle={() => {
              if (autoExpand) {
                setCollapsedCategories((current) =>
                  current.includes(category.name)
                    ? current.filter((name) => name !== category.name)
                    : [...current, category.name],
                );
              } else {
                setOpenCategoryName((current) =>
                  (current === undefined ? categories[0]?.name : current) === category.name
                    ? null
                    : category.name,
                );
              }
            }}
          >
            {stylePropertyFamilies(category.definitions).map((family) => {
              const familyLabel = family.label;
              const familyKey = `${category.name}/${familyLabel ?? family.definitions[0]?.name}`;
              const definition =
                family.definitions.find(({ name }) => name === familySelections[familyKey]) ??
                family.definitions.find(({ name }) => properties[name] !== undefined) ??
                family.definitions.find(
                  ({ name }) => inheritance?.properties[name] !== undefined,
                ) ??
                family.definitions[0];
              if (definition === undefined) return null;
              const value = properties[definition.name];
              const inheritedValue =
                inheritance?.properties[definition.name] ?? definition.defaultValue;
              const selectProperty = (name: ComponentStylePropertyName): void => {
                if (familyLabel !== undefined) {
                  setFamilySelections((current) => ({ ...current, [familyKey]: name }));
                }
              };
              return (
                <PropertyRow
                  key={familyKey}
                  definition={definition}
                  configured={value !== undefined}
                  value={value ?? inheritedValue}
                  inheritedValue={inheritedValue}
                  inheritedFrom={inheritance?.sources[definition.name] ?? 'Component default'}
                  onEnable={() => {
                    selectProperty(definition.name);
                    changeProperty(definition.name, inheritedValue);
                  }}
                  onClear={() => {
                    selectProperty(definition.name);
                    delete alternateValues.current[definition.name];
                    changeProperty(definition.name, undefined);
                  }}
                  onChange={(nextValue) => changeProperty(definition.name, nextValue)}
                  propertySelector={
                    familyLabel !== undefined && family.definitions.length > 1 ? (
                      <select
                        className="wr-style-property-selector"
                        aria-label={familyLabel}
                        title={definition.description}
                        value={definition.name}
                        onChange={(event) => {
                          const next = family.definitions.find(
                            ({ name }) => name === event.target.value,
                          );
                          if (!next || next.name === definition.name) return;
                          selectProperty(next.name);
                          if (value !== undefined) alternateValues.current[definition.name] = value;
                          if (properties[next.name] !== undefined) return;
                          changeProperty(
                            next.name,
                            alternateValues.current[next.name] ??
                              inheritance?.properties[next.name] ??
                              next.defaultValue,
                          );
                        }}
                      >
                        {family.definitions.map(({ name, label }) => (
                          <option key={name} value={name}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : undefined
                  }
                />
              );
            })}
          </CollapsiblePropertyCategory>
        ))}
        {categories.length === 0 && (
          <div className="wr-style-property-no-results">
            <strong>{autoExpand ? 'No matching properties' : 'No applicable properties'}</strong>
            {autoExpand && <span>Try another name or category.</span>}
          </div>
        )}
      </div>
    </section>
  );
}
