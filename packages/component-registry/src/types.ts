import type { ComponentPackageComponent } from '@webrad/project-model';

export type ComponentPropertyType =
  | 'string'
  | 'string-list'
  | 'json'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'icon'
  | 'color'
  | 'component'
  | 'reusable-element'
  | 'menu-definition'
  | 'designer-action'
  | 'page-parameters'
  | 'api-client-config'
  | 'graphql-client-config'
  | 'combo-box-config'
  | 'page-tabs-config'
  | 'charts-config'
  | 'menu-config'
  | 'floating-menu-config'
  | 'login-config'
  | 'data-grid-config'
  | 'repeating-group-config'
  | 'current-row-bindings'
  | 'video-source'
  | 'report-template';

/** Named design-time actions kept in the Component Registry metadata. */
export type ComponentDesignerAction =
  | 'page-parameters'
  | 'api-client-tester'
  | 'graphql-client-configurator'
  | 'data-grid-configurator'
  | 'repeating-group-configurator'
  | 'current-row-bindings'
  | 'combo-box-configurator'
  | 'page-tabs-configurator'
  | 'charts-configurator'
  | 'menu-configurator'
  | 'login-configurator'
  | 'menu-definition-edit'
  | 'combo-box-items'
  | 'combo-box-values'
  | 'report-builder';

export type ComponentPropertySource =
  'node' | 'bounds' | 'props' | 'page' | 'layout-container' | 'layout-item';

export interface ComponentPropertyDefinition {
  readonly name: string;
  readonly label?: string;
  readonly type: ComponentPropertyType;
  readonly category?: string;
  /** Optional subgroup inside an Inspector section. */
  readonly inspectorGroup?: string;
  /** Show one subgroup at a time in this section, except during a search. */
  readonly inspectorGroupPicker?: string;
  /** Guide the user from a configuration choice to related event handlers. */
  readonly inspectorEventHelp?: { readonly text: string; readonly events: readonly string[] };
  /** Pairs related controls with their labels above the editors. */
  readonly editorLayout?: 'compact';
  /** Edit a string as multiple lines without splitting or trimming its contents. */
  readonly multiline?: boolean;
  readonly assetKind?: 'image';
  readonly source?: ComponentPropertySource;
  readonly defaultValue?: unknown;
  /** Fallback derived from saved properties without materializing it in the model. */
  readonly defaultValueWhen?: (props: Readonly<Record<string, unknown>>) => unknown;
  /** Optional size adjustment applied with an Inspector property change. */
  readonly boundsOnChange?: (
    bounds: DefaultComponentBounds,
    value: unknown,
  ) => DefaultComponentBounds | undefined;
  /** Related property edits committed by the Designer in the same undo step. */
  readonly propsOnChange?: (
    props: Readonly<Record<string, unknown>>,
    value: unknown,
  ) => Readonly<Record<string, unknown>>;
  readonly options?: readonly string[];
  /** Human-readable captions and previews keyed by the persisted enum value. */
  readonly optionLabels?: Readonly<Record<string, string>>;
  readonly optionSamples?: Readonly<Record<string, 'bar' | 'ring' | 'disc'>>;
  /** Restricts a component reference to compatible types in its document. */
  readonly componentTypes?: readonly string[];
  /** Chooses a saved data operation by stable ID from a configured client. */
  readonly operationPicker?: {
    readonly apiClientProperty: string;
    readonly graphQLClientProperty: string;
    readonly kind: 'query' | 'insert' | 'update' | 'delete';
  };
  /** Loads and imports one browser-safe contract from the project's RestGo catalog. */
  readonly restGoOperationPicker?: boolean;
  /** SVG catalogue used by the shared Inspector icon picker. */
  readonly iconLibrary?: 'lucide';
  readonly description?: string;
  readonly readOnly?: boolean;
  /** Optional runtime-independent validation for a specialized public property. */
  readonly validateValue?: (value: unknown) => boolean;
  /** Pure projection for generated runtime options, excluding design-time metadata. */
  readonly runtimeValue?: (value: unknown) => unknown;
  /** Pure design-time rule evaluated against the component's saved property bag. */
  readonly readOnlyWhen?: (props: Readonly<Record<string, unknown>>) => boolean;
  /** Enables an explicit null value for structural numeric controls. */
  readonly nullable?: boolean;
  /** Normalization applied by the numeric editor before saving a value. */
  readonly numberEditor?: {
    readonly min?: number;
    readonly max?: number;
    readonly integer?: boolean;
  };
  /** Optional specialized designer workflow associated with this property. */
  readonly designerAction?: ComponentDesignerAction;
  /** Contextual Inspector alias for the active stored position coordinate. */
  readonly layoutCoordinate?: 'x' | 'y';
}

export interface ComponentEventDefinition {
  readonly name: string;
  readonly label?: string;
  readonly category?: string;
  readonly description?: string;
  /** Native browser event supplied as the second handler argument. Defaults to Event. */
  readonly eventType?: 'Event' | 'KeyboardEvent' | 'MouseEvent' | 'FocusEvent' | 'InputEvent';
  /** Runtime detail type supplied through the generated CustomEvent parameter. */
  readonly eventDetailType?: string;
  /** Component-name suffix for a generated document type argument (for example RowValue). */
  readonly eventDetailTypeArgumentSuffix?: string;
  /** Detail fields introduced as local constants in a newly generated handler. */
  readonly eventDetailProperties?: readonly string[];
  /** Optional fields of event.detail.context offered as commented local constants. */
  readonly eventDetailContextProperties?: readonly string[];
  /** Whether a newly generated handler is declared async. Defaults to true. */
  readonly async?: boolean;
  /** A contextual interaction must have this owner to execute. */
  readonly requiredContext?: 'repeating-row';
}

/** The scalar property used by a repeated component's calculated-value shortcut. */
export interface ComponentRowCalculationValue {
  readonly property: string;
  readonly kind: 'string' | 'number' | 'boolean' | 'icon';
}

export interface PaletteMetadata {
  readonly category: string;
  readonly caption: string;
}

export interface DefaultComponentBounds {
  readonly width: number;
  readonly height: number;
}

/** Where the component is represented while editing a page. */
export type ComponentDesignerPresentation = 'canvas' | 'tray';

/** Structural counterpart of the project-model layout contract. */
export interface RegisteredContainerLayout {
  readonly mode: 'fixed' | 'align-to-parent' | 'row' | 'column';
  readonly paddingTop: number;
  readonly paddingRight: number;
  readonly paddingBottom: number;
  readonly paddingLeft: number;
  readonly gap: number;
  readonly wrap: boolean;
  readonly justifyContent: 'start' | 'center' | 'end' | 'space-between' | 'space-around';
  readonly alignItems: 'start' | 'center' | 'end' | 'stretch';
}

/** Structural counterpart of the project-model layout item contract. */
export interface RegisteredLayoutItem {
  readonly width: 'fixed' | 'stretch' | 'fit-content';
  readonly height: 'fixed' | 'stretch' | 'fit-content';
  readonly minWidth: number;
  readonly maxWidth: number | null;
  readonly minHeight: number;
  readonly maxHeight: number | null;
  readonly grow: number;
  readonly shrink: boolean;
  readonly alignSelf?: 'auto' | 'start' | 'center' | 'end' | 'stretch';
  readonly horizontalAnchor: 'start' | 'center' | 'end' | 'stretch';
  readonly verticalAnchor: 'start' | 'center' | 'end' | 'stretch';
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface RegisteredComponentLayout {
  readonly container: RegisteredContainerLayout;
  readonly item: RegisteredLayoutItem;
}

/** Design-time shortcuts for the component's visual style editor. */
export interface ComponentStyleEditorMetadata {
  /** Transient representative values for the Styles preview, separate from insertion defaults. */
  readonly previewProps?: Readonly<Record<string, unknown>>;
  /** Optional selector for a component property in the Styles preview. */
  readonly previewChoice?: {
    readonly property: string;
    readonly label: string;
    readonly options: readonly { readonly value: string; readonly label: string }[];
  };
  /** Frequently used property names, independent of the selected interaction state. */
  readonly essentialProperties: readonly string[];
}

export interface RegisteredVisualDocument {
  readonly id: string;
  readonly rootComponentId: string;
  readonly components: readonly RegisteredComponentNode[];
  readonly width?: number;
  readonly height?: number;
}
export interface ComponentLayoutContext {
  readonly menus?: readonly RegisteredVisualDocument[];
  readonly reusableElements?: readonly RegisteredVisualDocument[];
  readonly document?: RegisteredVisualDocument;
}
export interface ComponentDefinition {
  /**
   * Saved property names from earlier versions. The compiler accepts them and the
   * Inspector hides them; the runtime decides whether they still have an effect.
   */
  readonly legacyProperties?: readonly string[];
  /** Set for components that were installed from a package; built-in types omit it. */
  readonly origin?: { readonly package: string; readonly version: string };
  readonly packageRuntime?: ComponentPackageComponent['runtime'] & {
    readonly properties: readonly string[];
  };
  /** Project integrations required by this component, shown in the Inspector when inactive. */
  readonly inspectorIntegrationRequirements?: readonly {
    readonly integration: 'restgo';
    readonly message: string;
  }[];
  /** Styles used by the registered control's internal, typed visual elements. */
  readonly embeddedStyles?: {
    readonly propertyPath: readonly string[];
    readonly slots: readonly {
      readonly name: string;
      readonly label: string;
      readonly componentType: string;
      readonly defaultStyle?: 'none';
    }[];
  };
  /** Pure state-dependent footprint shared with the browser runtime. */
  readonly projectLayout?: <T extends RegisteredComponentNode>(
    node: T,
    viewport: {
      readonly width: number;
      readonly height: number;
      readonly responsiveWidth?: number;
    },
    context?: ComponentLayoutContext,
  ) => T;

  /** Supports viewport-owned placement outside the normal container flow. */
  readonly supportsFloatingPlacement?: boolean;
  /** Responsive item sizing remains active when projected into an overlay. */
  readonly floatingSizing?: 'responsive';
  /** Component styles reused by embedded controls, retained in browser builds. */
  readonly styleDependencies?: readonly string[];
  readonly type: string;
  readonly displayName: string;
  readonly namePrefix: string;
  readonly palette: PaletteMetadata;
  /** Symbolic identifier resolved by the IDE's own icon theme. */
  readonly icon: string;
  /** Whether the component owns a browser DOM projection at runtime. */
  readonly visual: boolean;
  /** Give a nonvisual component a persistent ID specific to each reusable placement. */
  readonly instanceScopedRuntimeId?: boolean;
  /** Structural containers may opt out of project visual styles. */
  readonly supportsStyles?: boolean;
  /** Controls whether row field bindings are offered for this visual. */
  readonly supportsCurrentRowBindings?: boolean;
  /** The generated page or reusable instance owns this visual runtime resource. */
  readonly disposeWithDocument?: boolean;
  /** Generated code uses the typed instance already created at mount time. */
  readonly reuseMountedInstance?: boolean;
  /** Visual style shortcuts; the complete property catalog remains available. */
  readonly styleEditor?: ComponentStyleEditorMetadata;
  /**
   * Optional Designer-only presentation. When omitted, DOM-owning components
   * appear on the canvas and DOM-less services appear in the nonvisual tray.
   */
  readonly designerPresentation?: ComponentDesignerPresentation;
  readonly canHaveChildren: boolean;
  /** Children author a repeated row template rather than the outer shell. */
  readonly designerChildHost?: 'repeating-row';
  readonly defaultEvent: string | null;
  /** Optional action activated by a double-click in the Designer. */
  readonly designerAction?: ComponentDesignerAction;
  readonly defaultBounds: DefaultComponentBounds;
  /** Default values materialized into ComponentNode.props. */
  readonly defaults: Readonly<Record<string, unknown>>;
  readonly properties: readonly ComponentPropertyDefinition[];
  /** Saved editor metadata excluded from the Inspector and the visual runtime model. */
  readonly designerProperties?: readonly ComponentPropertyDefinition[];
  readonly events: readonly ComponentEventDefinition[];
  /** Interactions that exist only in a particular component context. */
  readonly contextualEvents?: readonly ComponentEventDefinition[];
  /** Optional component property exposed by the repeated-row setValue shortcut. */
  readonly rowCalculationValue?: ComponentRowCalculationValue;
  /** Registered interactions exposed by a placement's referenced definition. */
  readonly eventsForNode?: (
    node: RegisteredComponentNode,
    context?: ComponentLayoutContext,
  ) => readonly ComponentEventDefinition[];
  readonly automaticLayout?: (
    node: RegisteredComponentNode,
    context?: ComponentLayoutContext,
  ) => boolean;
  readonly inspectorProperties?: (
    properties: readonly ComponentPropertyDefinition[],
    node: RegisteredComponentNode,
    context?: ComponentLayoutContext,
  ) => readonly ComponentPropertyDefinition[];
  readonly designSurface?: (
    node: RegisteredComponentNode,
    context: ComponentLayoutContext,
  ) => { readonly width?: number; readonly height?: number } | undefined;
}

/**
 * Resolves the Designer surface without conflating it with browser rendering.
 * A DOM-owning component may intentionally be authored from the tray, such as
 * a popup that is opened programmatically at runtime.
 */
export function resolveComponentDesignerPresentation(
  definition: Pick<ComponentDefinition, 'visual' | 'designerPresentation'>,
): ComponentDesignerPresentation {
  return definition.designerPresentation ?? (definition.visual ? 'canvas' : 'tray');
}

/** Structural ComponentNode result that is assignable to the project-model node type. */
export interface RegisteredComponentNode {
  readonly id: string;
  readonly type: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly layout: RegisteredComponentLayout;
  readonly bounds: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  readonly props: Readonly<Record<string, unknown>>;
  readonly events: Readonly<Record<string, string | null>>;
  readonly children: readonly string[];
}

export interface CreateRegisteredComponentOptions {
  readonly id?: string;
  readonly idFactory?: () => string;
  readonly name?: string;
  readonly existingNames?: Iterable<string | { readonly name: string }>;
  readonly parentId?: string | null;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly props?: Readonly<Record<string, unknown>>;
  readonly events?: Readonly<Record<string, string | null>>;
}
