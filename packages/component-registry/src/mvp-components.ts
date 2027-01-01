import { createDefaultPageTabsConfiguration } from '@webrad/project-model';
import {
  crudToolbarButtons,
  crudToolbarDefaultMethods,
  crudToolbarMethods,
  crudToolbarOrientations,
  crudToolbarRequestKinds,
} from '@webrad/runtime/crud-toolbar-model';
import { webToast } from './toast.js';
import {
  crudInspectorProperties,
  crudRequestDrafts,
  switchCrudSource,
} from './crud-toolbar-inspector.js';
import { webMessageDialog } from './message-dialog.js';
import {
  automaticMenuLayout,
  menuInspectorProperties,
  menuDesignSurface,
  menuInspectorTarget,
} from './menu-properties.js';
import { projectReusableMenuLayout } from '@webrad/runtime/menu-layout';
import { webReportBuilder } from './report-builder.js';
import { createWebChartsDefinition } from './charts.js';
import { createWebFloatingMenuDefinition, createWebMenuDefinition, MENU_EVENTS } from './menu.js';
import { createWebLoginDefinition } from './login.js';
import { componentRegistry, ComponentRegistry } from './registry.js';
import { organizeInspectorProperty } from './inspector-properties.js';
import { CURRENT_ROW_BINDINGS_PROPERTY } from './current-row-bindings.js';
import { webVideoUpload } from './video-upload.js';
import { webPayments } from './payments.js';
import {
  ApiClientConfigurationSchema,
  createDefaultApiClientConfiguration,
  parseApiClientConfiguration,
  createDefaultDataGridConfiguration,
  createDefaultRepeatingGroupConfiguration,
  REUSABLE_ELEMENT_HORIZONTAL_ANCHORS,
  REUSABLE_ELEMENT_PLACEMENTS,
  REUSABLE_ELEMENT_VERTICAL_ANCHORS,
} from '@webrad/project-model';
import { WEBRAD_ICON_NAMES } from '@webrad/runtime/icons';
import { LUCIDE_ICON_NAMES } from '@webrad/runtime/icon';
import {
  WEB_ASPECT_RATIOS,
  normalizeWebAspectRatio,
  isWebDateValue,
  isWebEditMaskPattern,
  isWebEditMaskTokens,
} from '@webrad/runtime';
import {
  PANEL_BACKGROUND_SIZES,
  PANEL_BACKGROUND_POSITIONS,
  PANEL_BACKGROUND_REPEATS,
} from '@webrad/runtime/visual';
import type {
  ComponentDefinition,
  ComponentEventDefinition,
  ComponentPropertyDefinition,
  DefaultComponentBounds,
  ComponentStyleEditorMetadata,
  ComponentRowCalculationValue,
} from './types.js';

const standardCategory = 'Standard';
const containersCategory = 'Containers';
const nonvisualCategory = 'Nonvisual';

const dimensionValidation = {
  validateValue: (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0,
  description: 'Enter a dimension greater than zero.',
};

const marginProperty: ComponentPropertyDefinition = {
  name: 'margin',
  label: 'Margin',
  description:
    'Outer spacing on all four sides, in pixels. Row and column layouts include this spacing between components.',
  type: 'number',
  category: 'Layout',
  source: 'props',
  defaultValue: 0,
};

const marginSideProperties: readonly ComponentPropertyDefinition[] = [
  'Top',
  'Right',
  'Bottom',
  'Left',
].map((side) => ({
  name: `margin${side}`,
  label: `Margin ${side.toLowerCase()}`,
  description: 'Outer spacing on this side, in pixels. Overrides the shared Margin value.',
  type: 'number',
  category: 'Layout',
  source: 'props',
  defaultValue: 0,
  defaultValueWhen: (props) => props.margin ?? 0,
}));

export function geometryProperties(
  bounds: DefaultComponentBounds,
): readonly ComponentPropertyDefinition[] {
  return [
    { name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' },
    {
      name: 'x',
      label: 'Left',
      type: 'number',
      category: 'Layout',
      source: 'bounds',
      defaultValue: 0,
    },
    {
      name: 'y',
      label: 'Top',
      type: 'number',
      category: 'Layout',
      source: 'bounds',
      defaultValue: 0,
    },
    {
      name: 'width',
      label: 'Width',
      type: 'number',
      category: 'Layout',
      source: 'bounds',
      defaultValue: bounds.width,
      ...dimensionValidation,
    },
    {
      name: 'height',
      label: 'Height',
      type: 'number',
      category: 'Layout',
      source: 'bounds',
      defaultValue: bounds.height,
      ...dimensionValidation,
    },
    ...layoutItemProperties(),
    marginProperty,
    ...marginSideProperties,
    {
      name: 'visible',
      label: 'Visible',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'collapseWhenHidden',
      label: 'Collapse when hidden',
      description: 'Removes the component from the layout while it is not visible.',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'enabled',
      label: 'Enabled',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
  ];
}

function aspectRatioGeometryProperties(
  bounds: DefaultComponentBounds,
): readonly ComponentPropertyDefinition[] {
  return [
    ...geometryProperties(bounds).map((property) =>
      ['height', 'itemHeight', 'itemMinHeight', 'itemMaxHeight'].includes(property.name)
        ? {
            ...property,
            readOnlyWhen: (props: Readonly<Record<string, unknown>>) =>
              normalizeWebAspectRatio(props.aspectRatio) !== 'none',
            description:
              'A fixed aspect ratio derives height from width. Choose none to edit the saved height rules.',
          }
        : property,
    ),
    {
      name: 'aspectRatio',
      label: 'Aspect ratio',
      type: 'enum',
      category: 'Layout',
      source: 'props',
      defaultValue: 'none',
      options: WEB_ASPECT_RATIOS,
      description:
        'none allows free dimensions. A fixed ratio derives height from the responsive width.',
    },
  ];
}

/**
 * Properties for a browser visual that is authored from the Designer tray.
 * Its dimensions still control its runtime surface, but it has no page
 * position or responsive-layout participation to configure.
 */
function trayVisualProperties(
  bounds: DefaultComponentBounds,
): readonly ComponentPropertyDefinition[] {
  return [
    { name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' },
    marginProperty,
    ...marginSideProperties,
    {
      name: 'width',
      label: 'Width',
      type: 'number',
      category: 'Size',
      source: 'bounds',
      defaultValue: bounds.width,
      ...dimensionValidation,
    },
    {
      name: 'height',
      label: 'Height',
      type: 'number',
      category: 'Size',
      source: 'bounds',
      defaultValue: bounds.height,
      ...dimensionValidation,
    },
    {
      name: 'visible',
      label: 'Visible',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'collapseWhenHidden',
      label: 'Collapse when hidden',
      description:
        'Preserves the shared visibility contract; popup dialogs never participate in page layout.',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'enabled',
      label: 'Enabled',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
  ];
}

function containerLayoutProperties(): readonly ComponentPropertyDefinition[] {
  return [
    {
      name: 'containerMode',
      label: 'Container layout',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 'fixed',
      options: ['fixed', 'align-to-parent', 'row', 'column'],
    },
    {
      name: 'containerPaddingTop',
      label: 'Padding top',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 0,
    },
    {
      name: 'containerPaddingRight',
      label: 'Padding right',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 0,
    },
    {
      name: 'containerPaddingBottom',
      label: 'Padding bottom',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 0,
    },
    {
      name: 'containerPaddingLeft',
      label: 'Padding left',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 0,
    },
    {
      name: 'containerGap',
      label: 'Gap',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 0,
    },
    {
      name: 'containerWrap',
      label: 'Wrap',
      type: 'boolean',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: false,
    },
    {
      name: 'containerJustifyContent',
      label: 'Justify content',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 'start',
      options: ['start', 'center', 'end', 'space-between', 'space-around'],
    },
    {
      name: 'containerAlignItems',
      label: 'Default alignment',
      description:
        'Default cross-axis alignment for children. Each child can override it with Item alignment.',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-container',
      defaultValue: 'start',
      options: ['start', 'center', 'end', 'stretch'],
    },
  ];
}

function layoutItemProperties(): readonly ComponentPropertyDefinition[] {
  return [
    {
      name: 'itemWidth',
      label: 'Responsive width',
      description:
        'Fit content grows the item to its widest rendered child and preserves child intrinsic widths; minimum and maximum width remain limits.',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 'fixed',
      options: ['fixed', 'stretch', 'fit-content'],
    },
    {
      name: 'itemHeight',
      label: 'Responsive height',
      description:
        'Fit content grows the item to its lowest rendered child and preserves child intrinsic heights; minimum and maximum height remain limits.',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 'fixed',
      options: ['fixed', 'stretch', 'fit-content'],
    },
    {
      name: 'itemMinWidth',
      label: 'Minimum width',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 0,
    },
    {
      name: 'itemMaxWidth',
      label: 'Maximum width',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: null,
      nullable: true,
    },
    {
      name: 'itemMinHeight',
      label: 'Minimum height',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 0,
    },
    {
      name: 'itemMaxHeight',
      label: 'Maximum height',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: null,
      nullable: true,
    },
    {
      name: 'itemGrow',
      label: 'Grow',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 0,
    },
    {
      name: 'itemShrink',
      label: 'Shrink',
      description:
        'Allows fixed and stretch flow items to yield space. Fit-content keeps its intrinsic size so its children are not compressed.',
      type: 'boolean',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: true,
    },
    {
      name: 'itemAlignSelf',
      label: 'Item alignment',
      description:
        'Cross-axis alignment for this item in a row or column. Auto inherits the parent alignment; responsive cross-axis stretch retains its sizing behavior.',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 'auto',
      options: ['auto', 'start', 'center', 'end', 'stretch'],
    },
    {
      name: 'itemHorizontalAnchor',
      label: 'Horizontal anchor',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 'start',
      options: ['start', 'center', 'end', 'stretch'],
    },
    {
      name: 'itemVerticalAnchor',
      label: 'Vertical anchor',
      type: 'enum',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 'start',
      options: ['start', 'center', 'end', 'stretch'],
    },
    {
      name: 'itemLeft',
      label: 'Left inset',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 0,
    },
    {
      name: 'itemRight',
      label: 'Right inset',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 0,
    },
    {
      name: 'itemTop',
      label: 'Top inset',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 0,
    },
    {
      name: 'itemBottom',
      label: 'Bottom inset',
      type: 'number',
      category: 'Responsive layout',
      source: 'layout-item',
      defaultValue: 0,
    },
  ];
}

function tabIndexProperty(): ComponentPropertyDefinition {
  return {
    name: 'tabIndex',
    label: 'TabIndex',
    type: 'number',
    category: 'Behavior',
    source: 'props',
    defaultValue: 0,
  };
}

function captionProperty(defaultValue: string): ComponentPropertyDefinition {
  return {
    name: 'caption',
    label: 'Caption',
    type: 'string',
    category: 'Appearance',
    source: 'props',
    defaultValue,
  };
}

function event(
  name: string,
  category = 'Behavior',
  codeGeneration: Pick<
    ComponentEventDefinition,
    | 'eventDetailType'
    | 'eventDetailProperties'
    | 'eventDetailTypeArgumentSuffix'
    | 'async'
    | 'description'
  > = {},
): ComponentEventDefinition {
  const nativeTypes: Readonly<Record<string, ComponentEventDefinition['eventType']>> = {
    OnKeyDown: 'KeyboardEvent',
    OnKeyUp: 'KeyboardEvent',
    OnClick: 'MouseEvent',
    OnIconClick: 'MouseEvent',
    OnDblClick: 'MouseEvent',
    OnMouseEnter: 'MouseEvent',
    OnMouseLeave: 'MouseEvent',
    OnFocus: 'FocusEvent',
    OnBlur: 'FocusEvent',
    OnInput: 'InputEvent',
  };
  return {
    name,
    label: name,
    category,
    eventType: nativeTypes[name] ?? 'Event',
    ...codeGeneration,
  };
}

const pageBounds = { width: 800, height: 600 } as const;
const panelBounds = { width: 240, height: 160 } as const;
const labelBounds = { width: 80, height: 24 } as const;
const editBounds = { width: 160, height: 36 } as const;
const textAreaBounds = { width: 240, height: 96 } as const;
const buttonBounds = { width: 100, height: 36 } as const;
const fileUploadBounds = { width: 112, height: 52 } as const;
const checkBoxBounds = { width: 120, height: 24 } as const;
const comboBoxBounds = { width: 160, height: 36 } as const;
const imageBounds = { width: 160, height: 120 } as const;
const listBoxBounds = { width: 180, height: 120 } as const;
const apiClientBounds = { width: 112, height: 52 } as const;
const popupBounds = { width: 360, height: 200 } as const;
const dataGridBounds = { width: 640, height: 320 } as const;
const reusableElementBounds = { width: 360, height: 240 } as const;

const typographyStyleProperties = [
  'textColor',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'textAlign',
] as const;

const containerStyleEditor: ComponentStyleEditorMetadata = {
  essentialProperties: [
    ...typographyStyleProperties,
    'backgroundColor',
    'borderWidth',
    'borderStyle',
    'borderColor',
    'borderRadius',
    'boxShadow',
  ],
};

const inputStyleEditor: ComponentStyleEditorMetadata = {
  essentialProperties: [
    ...containerStyleEditor.essentialProperties,
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'ringWidth',
    'ringColor',
  ],
};

const labelStyleEditor: ComponentStyleEditorMetadata = {
  essentialProperties: [
    ...typographyStyleProperties,
    'fontStyle',
    'letterSpacing',
    'textTransform',
    'textDecoration',
    'whiteSpace',
    'textGradient',
    'backgroundColor',
    'opacity',
  ],
};

const buttonStyleEditor: ComponentStyleEditorMetadata = {
  essentialProperties: [
    ...containerStyleEditor.essentialProperties,
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'buttonContentMode',
    'buttonIconPosition',
    'buttonIconSize',
    'buttonIconColor',
    'cursor',
  ],
};

const checkBoxStyleEditor: ComponentStyleEditorMetadata = {
  essentialProperties: [
    ...typographyStyleProperties,
    'backgroundColor',
    'borderWidth',
    'borderStyle',
    'borderColor',
    'borderRadius',
    'cursor',
    'ringWidth',
    'ringColor',
  ],
};

const imageStyleEditor: ComponentStyleEditorMetadata = {
  essentialProperties: [
    'objectFit',
    'objectPosition',
    'backgroundColor',
    'borderWidth',
    'borderStyle',
    'borderColor',
    'borderRadius',
    'boxShadow',
    'opacity',
    'cursor',
  ],
};

const dataGridStyleEditor: ComponentStyleEditorMetadata = {
  essentialProperties: [
    'textColor',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'backgroundColor',
    'borderWidth',
    'borderColor',
    'borderRadius',
    'boxShadow',
    'dataGridHorizontalLineVisibility',
    'dataGridHorizontalLineColor',
    'dataGridVerticalLineVisibility',
    'dataGridHeaderBackgroundColor',
    'dataGridHeaderTextColor',
    'dataGridHeaderFontWeight',
    'dataGridFooterBackgroundColor',
    'dataGridFooterTextColor',
    'dataGridButtonContentMode',
    'dataGridButtonBackgroundColor',
    'dataGridButtonTextColor',
    'dataGridCheckboxAccentColor',
    'dataGridCheckboxSize',
  ],
};

const webPage: ComponentDefinition = {
  type: 'WebPage',
  inspectorProperties: (properties, node) =>
    node.name === 'index' || node.name === '404'
      ? properties.map((property) =>
          property.name === 'name' ? { ...property, readOnly: true } : property,
        )
      : properties,
  displayName: 'Page',
  namePrefix: 'Page',
  palette: { category: containersCategory, caption: 'Page' },
  icon: 'component-page',
  visual: true,
  styleEditor: containerStyleEditor,
  canHaveChildren: true,
  defaultEvent: 'OnCreate',
  defaultBounds: pageBounds,
  defaults: {
    caption: 'Page',
    browserTitle: '',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    backgroundColor: '#ffffff',
  },
  properties: [
    ...geometryProperties(pageBounds),
    ...containerLayoutProperties(),
    captionProperty('Page'),
    {
      name: 'browserTitle',
      label: 'Browser title',
      description: 'Title shown in the browser tab. Leave blank to use the application name.',
      type: 'string',
      category: 'Identity',
      source: 'props',
      defaultValue: '',
    },
    {
      name: 'parameters',
      label: 'Parameters',
      description: 'Declare typed inputs received when navigating to this page.',
      type: 'page-parameters',
      category: 'Navigation',
      source: 'page',
      designerAction: 'page-parameters',
      defaultValue: [],
    },
    {
      name: 'backgroundColor',
      label: 'Background Color',
      type: 'color',
      category: 'Appearance',
      source: 'props',
      defaultValue: '#ffffff',
    },
  ],
  events: [
    event('OnCreate'),
    event('OnShow'),
    event('OnParametersChanged', 'Navigation', {
      eventDetailType: 'PageParametersChangedEventDetail',
      eventDetailProperties: ['previous'],
    }),
    event('OnHide'),
    event('OnResize'),
    event('OnLogin', 'RestGO', {
      eventDetailType: 'WebPageLoginEventDetail',
      eventDetailProperties: ['user'],
    }),
    event('OnLogout', 'RestGO', {
      eventDetailType: 'WebPageLogoutEventDetail',
      eventDetailProperties: ['user'],
    }),
    event('OnUnauthenticated', 'RestGO'),
  ],
};

function floatingPlacementProperties(pageOwned = false): ComponentPropertyDefinition[] {
  return [
    {
      name: 'placement',
      label: 'Placement',
      type: 'enum',
      category: pageOwned ? 'Floating placement' : 'Reusable component',
      source: 'props',
      defaultValue: 'in-flow',
      options: REUSABLE_ELEMENT_PLACEMENTS,
      description: pageOwned
        ? 'Floating Panels overlay page content and move with page scrolling without consuming layout space.'
        : 'Floating instances are fixed to the viewport and do not consume page flow.',
    },
    {
      name: 'floatingHorizontalAnchor',
      label: 'Floating horizontal anchor',
      type: 'enum',
      category: 'Floating placement',
      source: 'props',
      defaultValue: 'left',
      options: REUSABLE_ELEMENT_HORIZONTAL_ANCHORS,
      readOnlyWhen: (props) =>
        props.placement === 'floating' &&
        ['left', 'right', 'client'].includes(String(props.floatingAlignment)),
    },
    {
      name: 'floatingVerticalAnchor',
      label: 'Floating vertical anchor',
      type: 'enum',
      category: 'Floating placement',
      source: 'props',
      defaultValue: 'top',
      options: REUSABLE_ELEMENT_VERTICAL_ANCHORS,
      readOnlyWhen: (props) =>
        props.placement === 'floating' &&
        ['top', 'bottom', 'client'].includes(String(props.floatingAlignment)),
    },
    {
      name: 'floatingZIndex',
      label: 'Floating layer',
      type: 'number',
      category: 'Floating placement',
      source: 'props',
      defaultValue: 100,
    },
  ];
}

const webPanel: ComponentDefinition = {
  supportsFloatingPlacement: true,
  automaticLayout: automaticMenuLayout,
  inspectorProperties: (properties, node, context) =>
    menuInspectorProperties(properties, node, context).map((property) =>
      property.name === 'aspectRatio' && node.parentId === null
        ? {
            ...property,
            readOnly: true,
            description:
              'The root fills its owning surface. Configure proportions on child components.',
          }
        : property,
    ),
  designSurface: menuDesignSurface,
  floatingSizing: 'responsive',
  type: 'WebPanel',
  displayName: 'Panel',
  namePrefix: 'Panel',
  palette: { category: containersCategory, caption: 'Panel' },
  icon: 'panel-top',
  visual: true,
  styleEditor: {
    previewProps: { progressEnabled: true, progressValue: 50 },
    essentialProperties: [
      ...containerStyleEditor.essentialProperties,
      'panelProgressColor',
      'panelProgressTrackColor',
      'panelProgressThickness',
    ],
  },
  canHaveChildren: true,
  defaultEvent: 'OnClick',
  defaultBounds: panelBounds,
  defaults: {
    caption: '',
    aspectRatio: 'none',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    backgroundColor: 'transparent',
    borderColor: '#808080',
    backgroundImage: '',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    progressEnabled: false,
    progressValue: 0,
    floatingAlignment: 'none',
    placement: 'in-flow',
    floatingHorizontalAnchor: 'left',
    floatingVerticalAnchor: 'top',
    floatingZIndex: 100,
  },
  properties: [
    ...aspectRatioGeometryProperties(panelBounds),
    ...containerLayoutProperties(),
    captionProperty(''),
    ...floatingPlacementProperties(true),
    {
      name: 'floatingAlignment',
      label: 'Floating alignment',
      type: 'enum',
      category: 'Floating placement',
      source: 'props',
      defaultValue: 'none',
      options: ['none', 'top', 'bottom', 'left', 'right', 'client'],
      readOnlyWhen: (props) => props.placement !== 'floating',
      description:
        'Choose the page edge or client origin. Responsive width/height, content sizing, limits, margins and offsets remain active. Use Stretch on both axes to fill the client area.',
    },
    {
      name: 'progressEnabled',
      label: 'Enable border progress',
      type: 'boolean',
      category: 'Progress',
      source: 'props',
      defaultValue: false,
      description:
        'Show progress along the Panel border automatically when the value is greater than 0 and less than 100.',
    },
    {
      name: 'progressValue',
      label: 'Progress (%)',
      type: 'number',
      category: 'Progress',
      source: 'props',
      defaultValue: 0,
      description: 'Progress percentage from 0 to 100. At 0 or 100 the indicator is hidden.',
      validateValue: (value) =>
        typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100,
    },
    {
      name: 'backgroundImage',
      label: 'Background image',
      type: 'string',
      assetKind: 'image',
      category: 'Appearance',
      source: 'props',
      defaultValue: '',
      description:
        'Image URL, data URL, or project asset path (assets/imported/...). Leave empty to use only the selected style.',
    },
    {
      name: 'backgroundSize',
      label: 'Background size',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'cover',
      options: PANEL_BACKGROUND_SIZES,
      description:
        'Cover fills with cropping; contain keeps the full image; auto uses its original size; stretch fills both dimensions.',
    },
    {
      name: 'backgroundPosition',
      label: 'Background position',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'center',
      options: PANEL_BACKGROUND_POSITIONS,
    },
    {
      name: 'backgroundRepeat',
      label: 'Background repeat',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'no-repeat',
      options: PANEL_BACKGROUND_REPEATS,
    },
    {
      name: 'backgroundColor',
      label: 'Background Color',
      type: 'color',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'transparent',
    },
    {
      name: 'borderColor',
      label: 'Border Color',
      type: 'color',
      category: 'Appearance',
      source: 'props',
      defaultValue: '#808080',
    },
  ],
  events: [
    event('OnClick'),
    event('OnDblClick'),
    event('OnMouseEnter', 'Mouse'),
    event('OnMouseLeave', 'Mouse'),
  ],
};

const webGroup: ComponentDefinition = {
  supportsStyles: false,
  type: 'WebGroup',
  displayName: 'Group',
  namePrefix: 'Group',
  palette: { category: containersCategory, caption: 'Group' },
  icon: 'group',
  visual: true,
  canHaveChildren: true,
  defaultEvent: 'OnClick',
  defaultBounds: panelBounds,
  defaults: { visible: true, collapseWhenHidden: true, enabled: true, aspectRatio: 'none' },
  properties: [...aspectRatioGeometryProperties(panelBounds), ...containerLayoutProperties()],
  events: webPanel.events,
};

/**
 * A placement-owned instance of a project reusable definition. The referenced
 * definition remains in the Project Model, so this node intentionally cannot
 * own ordinary component children.
 */
const webReusableElement: ComponentDefinition = {
  supportsFloatingPlacement: true,
  automaticLayout: automaticMenuLayout,
  inspectorProperties: menuInspectorProperties,
  floatingSizing: 'responsive',
  projectLayout: (node, viewport, context) =>
    projectReusableMenuLayout(
      node,
      context?.reusableElements?.find(
        (definition) => definition.id === node.props.reusableElementId,
      ),
      viewport.responsiveWidth ?? viewport.width,
      undefined,
      viewport.height,
    ),
  type: 'WebReusableElement',
  eventsForNode: (node, context) =>
    menuInspectorTarget(node, context) === undefined ? [] : MENU_EVENTS,
  displayName: 'Reusable Component',
  namePrefix: 'Reusable',
  palette: { category: containersCategory, caption: 'Reusable Component' },
  icon: 'component-panel',
  visual: true,
  styleEditor: containerStyleEditor,
  canHaveChildren: false,
  defaultEvent: null,
  defaultBounds: reusableElementBounds,
  defaults: {
    reusableElementId: '',
    placement: 'in-flow',
    floatingHorizontalAnchor: 'left',
    floatingVerticalAnchor: 'top',
    floatingZIndex: 100,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
  },
  properties: [
    ...geometryProperties(reusableElementBounds),
    {
      name: 'reusableElementId',
      label: 'Reusable component',
      type: 'reusable-element',
      category: 'Reusable component',
      source: 'props',
      defaultValue: '',
      description: 'The shared component definition rendered by this instance.',
    },
    ...floatingPlacementProperties(),
  ],
  events: [],
};

const webLabel: ComponentDefinition = {
  type: 'WebLabel',
  inspectorProperties: (properties) => properties.filter((property) => property.name !== 'color'),
  displayName: 'Label',
  namePrefix: 'Label',
  palette: { category: standardCategory, caption: 'Label' },
  icon: 'component-label',
  visual: true,
  styleEditor: labelStyleEditor,
  canHaveChildren: false,
  defaultEvent: 'OnClick',
  defaultBounds: labelBounds,
  defaults: {
    caption: 'Label',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    color: '#000000',
    autoSize: true,
    textWrap: 'none',
  },
  properties: [
    ...geometryProperties(labelBounds),
    captionProperty('Label'),
    {
      name: 'textWrap',
      label: 'Text wrap',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'none',
      options: ['none', 'word', 'break-word', 'character'],
      description:
        'None: single line. Word: between words. Break-word: also split words wider than the Label. Character: at any character. Auto Size keeps the width and fits the height when wrapping.',
    },
    {
      name: 'color',
      label: 'Color',
      type: 'color',
      category: 'Appearance',
      source: 'props',
      defaultValue: '#000000',
    },
    {
      name: 'autoSize',
      label: 'Auto Size',
      type: 'boolean',
      category: 'Layout',
      source: 'props',
      defaultValue: true,
    },
  ],
  events: [
    event('OnClick'),
    event('OnDblClick'),
    event('OnMouseEnter', 'Mouse'),
    event('OnMouseLeave', 'Mouse'),
  ],
};

const webHtml: ComponentDefinition = {
  type: 'WebHtml',
  displayName: 'HTML',
  namePrefix: 'Html',
  palette: { category: standardCategory, caption: 'HTML' },
  icon: 'code',
  visual: true,
  styleEditor: {
    essentialProperties: [
      'backgroundColor',
      'borderWidth',
      'borderStyle',
      'borderColor',
      'borderRadius',
      'boxShadow',
      'opacity',
      'paddingTop',
      'paddingRight',
      'paddingBottom',
      'paddingLeft',
    ],
  },
  canHaveChildren: false,
  defaultEvent: 'OnLoad',
  defaultBounds: { width: 320, height: 180 },
  defaults: {
    html: '<p>HTML content</p>',
    aspectRatio: 'none',
    title: 'HTML content',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
  },
  properties: [
    ...aspectRatioGeometryProperties({ width: 320, height: 180 }),
    {
      name: 'html',
      label: 'HTML',
      type: 'string',
      multiline: true,
      category: 'Content',
      source: 'props',
      defaultValue: '<p>HTML content</p>',
      description:
        'HTML and CSS, or a standalone HTTPS iframe embed. Inline markup scripts do not execute.',
    },
    {
      name: 'title',
      label: 'Title',
      type: 'string',
      category: 'Accessibility',
      source: 'props',
      defaultValue: 'HTML content',
      description: 'Accessible name of the embedded HTML document.',
    },
  ],
  events: [event('OnLoad')],
};

const webEdit: ComponentDefinition = {
  type: 'WebEdit',
  displayName: 'Edit',
  namePrefix: 'Edit',
  palette: { category: standardCategory, caption: 'Edit' },
  icon: 'component-edit',
  visual: true,
  styleEditor: {
    ...inputStyleEditor,
    essentialProperties: [
      ...inputStyleEditor.essentialProperties,
      'editLabelPosition',
      'editLabelColor',
      'editIconPosition',
      'editIconColor',
    ],
    previewProps: { value: 'Sample text', label: 'Label', icon: 'search' },
  },
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  defaultBounds: editBounds,
  defaults: {
    value: '',
    label: '',
    icon: '',
    iconAccessibleLabel: '',
    placeholder: '',
    readOnly: false,
    maxLength: 0,
    maskEnabled: false,
    mask: '',
    maskCase: 'none',
    maskTokens: {},
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  properties: [
    ...geometryProperties(editBounds),
    tabIndexProperty(),
    {
      name: 'label',
      label: 'Label',
      type: 'string',
      category: 'Appearance',
      source: 'props',
      defaultValue: '',
      description: 'Optional accessible label for this field.',
    },
    {
      name: 'icon',
      label: 'Icon',
      type: 'icon',
      category: 'Appearance',
      source: 'props',
      defaultValue: '',
      options: ['', ...WEBRAD_ICON_NAMES],
      description: 'Optional icon displayed inside the field.',
    },
    {
      name: 'iconAccessibleLabel',
      label: 'Icon accessible label',
      type: 'string',
      category: 'Accessibility',
      source: 'props',
      defaultValue: '',
      description: 'Accessible name for the icon action. Empty uses the icon and field names.',
    },
    {
      name: 'value',
      label: 'Value',
      type: 'string',
      category: 'Data',
      source: 'props',
      defaultValue: '',
    },
    {
      name: 'placeholder',
      label: 'Placeholder',
      type: 'string',
      category: 'Appearance',
      source: 'props',
      defaultValue: '',
    },
    {
      name: 'readOnly',
      label: 'Read Only',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: false,
    },
    {
      name: 'inputType',
      label: 'Input Type',
      type: 'enum',
      category: 'Behavior',
      source: 'props',
      defaultValue: 'text',
      options: ['text', 'password', 'email', 'number', 'search', 'tel', 'url'],
    },
    {
      name: 'maxLength',
      label: 'Max Length',
      type: 'number',
      category: 'Behavior',
      source: 'props',
      defaultValue: 0,
      numberEditor: { min: 0, integer: true },
      description: 'Maximum characters excluding mask literals. Use 0 for unlimited input.',
    },
    {
      name: 'maskEnabled',
      label: 'Enable mask',
      type: 'boolean',
      category: 'Input mask',
      source: 'props',
      defaultValue: false,
      description: 'Apply the pattern to typing, paste and values assigned by code.',
    },
    {
      name: 'mask',
      label: 'Mask pattern',
      type: 'string',
      category: 'Input mask',
      source: 'props',
      defaultValue: '',
      readOnlyWhen: (props) => props.maskEnabled !== true,
      validateValue: isWebEditMaskPattern,
      description:
        '0: digit; a: letter; *: alphanumeric; #: any character. Use [optional], {min,max}, | alternatives and backslash escapes. Example: (00) 0000[0]-0000.',
    },
    {
      name: 'maskCase',
      label: 'Letter case',
      type: 'enum',
      category: 'Input mask',
      source: 'props',
      defaultValue: 'none',
      options: ['none', 'upper', 'lower'],
      readOnlyWhen: (props) => props.maskEnabled !== true,
    },
    {
      name: 'maskTokens',
      label: 'Custom tokens',
      type: 'json',
      category: 'Input mask',
      source: 'props',
      defaultValue: {},
      readOnlyWhen: (props) => props.maskEnabled !== true,
      validateValue: isWebEditMaskTokens,
      description:
        'JSON character rules, merged with the built-ins. Example: {"H":{"pattern":"[0-9A-Fa-f]","transform":"upper"}}. Each key is one character; patterns match one complete character.',
    },
  ],
  events: [
    event('OnChange'),
    event('OnInput'),
    event('OnFocus'),
    event('OnBlur'),
    event('OnIconClick', 'Mouse'),
    event('OnKeyDown', 'Keyboard'),
    event('OnKeyUp', 'Keyboard'),
  ],
};

const webDate: ComponentDefinition = {
  type: 'WebDate',
  displayName: 'Date',
  namePrefix: 'Date',
  palette: { category: standardCategory, caption: 'Date' },
  icon: 'calendar',
  visual: true,
  styleEditor: {
    ...inputStyleEditor,
    previewProps: { value: '2026-11-03T14:30', mode: 'datetime' },
  },
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  defaultBounds: { width: 240, height: 36 },
  defaults: {
    mode: 'date',
    dateFormat: 'dd/MM/yyyy',
    value: '',
    min: '',
    max: '',
    showSeconds: false,
    showCalendar: true,
    placeholder: '',
    accessibleLabel: '',
    required: false,
    readOnly: false,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  properties: [
    ...geometryProperties({ width: 240, height: 36 }),
    tabIndexProperty(),
    {
      name: 'mode',
      label: 'Mode',
      type: 'enum',
      category: 'Date & time',
      source: 'props',
      defaultValue: 'date',
      options: ['date', 'datetime'],
      description: 'Date only, or a local date and time without automatic UTC conversion.',
    },
    {
      name: 'dateFormat',
      label: 'Date format',
      type: 'enum',
      category: 'Date & time',
      source: 'props',
      defaultValue: 'dd/MM/yyyy',
      options: ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'],
      description: 'Display and typing mask. The canonical value always uses ISO calendar fields.',
    },
    {
      name: 'showSeconds',
      label: 'Show seconds',
      type: 'boolean',
      category: 'Date & time',
      source: 'props',
      defaultValue: false,
      readOnlyWhen: (props) => props.mode !== 'datetime',
    },
    {
      name: 'value',
      label: 'Value',
      type: 'string',
      category: 'Data',
      source: 'props',
      defaultValue: '',
      validateValue: isWebDateValue,
      description:
        'Empty, YYYY-MM-DD, or local YYYY-MM-DDTHH:mm[:ss]. The display uses the selected mask.',
    },
    {
      name: 'min',
      label: 'Minimum',
      type: 'string',
      category: 'Validation',
      source: 'props',
      defaultValue: '',
      validateValue: isWebDateValue,
      description: 'Inclusive lower limit in local ISO format; empty removes the limit.',
    },
    {
      name: 'max',
      label: 'Maximum',
      type: 'string',
      category: 'Validation',
      source: 'props',
      defaultValue: '',
      validateValue: isWebDateValue,
      description: 'Inclusive upper limit in local ISO format; empty removes the limit.',
    },
    {
      name: 'required',
      label: 'Required',
      type: 'boolean',
      category: 'Validation',
      source: 'props',
      defaultValue: false,
    },
    {
      name: 'readOnly',
      label: 'Read Only',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: false,
    },
    {
      name: 'showCalendar',
      label: 'Show calendar',
      type: 'boolean',
      category: 'Appearance',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'placeholder',
      label: 'Placeholder',
      type: 'string',
      category: 'Appearance',
      source: 'props',
      defaultValue: '',
      description: 'Empty displays the selected mask.',
    },
    {
      name: 'accessibleLabel',
      label: 'Accessible label',
      type: 'string',
      category: 'Accessibility',
      source: 'props',
      defaultValue: '',
      description: 'Empty uses the component name.',
    },
  ],
  events: [
    event('OnChange'),
    event('OnInput'),
    event('OnFocus'),
    event('OnBlur'),
    event('OnKeyDown', 'Keyboard'),
    event('OnKeyUp', 'Keyboard'),
  ],
};

const webTextArea: ComponentDefinition = {
  type: 'WebTextArea',
  displayName: 'Text Area',
  namePrefix: 'TextArea',
  palette: { category: standardCategory, caption: 'Text Area' },
  icon: 'component-text-area',
  visual: true,
  styleEditor: {
    ...inputStyleEditor,
    previewProps: {
      value: 'Sample text\nSee how your text style looks across multiple lines.',
    },
  },
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  defaultBounds: textAreaBounds,
  defaults: {
    value: '',
    placeholder: '',
    readOnly: false,
    rows: 4,
    spellCheck: true,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  properties: [
    ...geometryProperties(textAreaBounds),
    tabIndexProperty(),
    {
      name: 'value',
      label: 'Value',
      type: 'string',
      category: 'Data',
      source: 'props',
      defaultValue: '',
    },
    {
      name: 'placeholder',
      label: 'Placeholder',
      type: 'string',
      category: 'Appearance',
      source: 'props',
      defaultValue: '',
    },
    {
      name: 'readOnly',
      label: 'Read Only',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: false,
    },
    {
      name: 'rows',
      label: 'Rows',
      type: 'number',
      category: 'Layout',
      source: 'props',
      defaultValue: 4,
    },
    {
      name: 'spellCheck',
      label: 'Spell Check',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
  ],
  events: [
    event('OnChange'),
    event('OnInput'),
    event('OnFocus'),
    event('OnBlur'),
    event('OnKeyDown', 'Keyboard'),
    event('OnKeyUp', 'Keyboard'),
  ],
};

const webButton: ComponentDefinition = {
  type: 'WebButton',
  displayName: 'Button',
  namePrefix: 'Button',
  palette: { category: standardCategory, caption: 'Button' },
  icon: 'square-mouse-pointer',
  visual: true,
  styleEditor: buttonStyleEditor,
  canHaveChildren: false,
  defaultEvent: 'OnClick',
  defaultBounds: buttonBounds,
  defaults: {
    caption: 'Button',
    icon: 'add',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  properties: [
    ...geometryProperties(buttonBounds),
    tabIndexProperty(),
    captionProperty('Button'),
    {
      name: 'icon',
      label: 'Icon',
      type: 'icon',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'add',
      options: WEBRAD_ICON_NAMES,
      description: 'Choose the icon used by this button when its style shows an icon.',
    },
  ],
  events: [
    event('OnClick'),
    event('OnFocus'),
    event('OnBlur'),
    event('OnMouseEnter', 'Mouse'),
    event('OnMouseLeave', 'Mouse'),
  ],
};

const webTimer: ComponentDefinition = {
  type: 'WebTimer',
  displayName: 'Timer',
  namePrefix: 'Timer',
  palette: { category: nonvisualCategory, caption: 'Timer' },
  icon: 'timer',
  visual: false,
  canHaveChildren: false,
  defaultEvent: 'OnTimer',
  defaultBounds: fileUploadBounds,
  defaults: { time: 1000, loop: true, enabled: false },
  properties: [
    { name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' },
    {
      name: 'time',
      label: 'Time (ms)',
      type: 'number',
      category: 'Behavior',
      source: 'props',
      defaultValue: 1000,
      description:
        'Interval in milliseconds (1 to 2147483647). Changing it restarts the current interval.',
      validateValue: (value) =>
        typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 2147483647,
    },
    {
      name: 'loop',
      label: 'Loop',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'enabled',
      label: 'Enabled',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: false,
    },
  ],
  events: [
    event('OnTimer', 'Timer', {
      eventDetailType: 'WebTimerEventDetail',
      eventDetailProperties: ['tick'],
    }),
    event('OnStart', 'Timer'),
    event('OnStop', 'Timer'),
  ],
};

const webFileUpload: ComponentDefinition = {
  type: 'WebFileUpload',
  displayName: 'File Upload',
  namePrefix: 'FileUpload',
  palette: { category: nonvisualCategory, caption: 'File Upload' },
  icon: 'component-file-upload',
  visual: false,
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  defaultBounds: fileUploadBounds,
  defaults: {
    accept: '',
    isPublic: false,
    description: '',
    tag: '',
    filter: '',
    enabled: true,
  },
  properties: [
    { name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' },
    {
      name: 'accept',
      label: 'Accepted file types',
      type: 'string',
      category: 'Behavior',
      source: 'props',
      defaultValue: '',
      description:
        'Native file chooser filter, such as image/* or .pdf,.txt. Empty accepts all file types.',
    },
    {
      name: 'enabled',
      label: 'Enabled',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'isPublic',
      label: 'Public file',
      type: 'boolean',
      category: 'Storage',
      source: 'props',
      defaultValue: false,
      description:
        'Default visibility when uploading. Private files require authorized access; upload options can override this value.',
    },
    {
      name: 'description',
      label: 'Description',
      type: 'string',
      category: 'Storage',
      source: 'props',
      defaultValue: '',
      description: 'Optional RestGo file description, up to 120 characters.',
    },
    {
      name: 'tag',
      label: 'Tag',
      type: 'string',
      category: 'Storage',
      source: 'props',
      defaultValue: '',
      description: 'Optional RestGo metadata, up to 30 characters.',
    },
    {
      name: 'filter',
      label: 'Filter',
      type: 'string',
      category: 'Storage',
      source: 'props',
      defaultValue: '',
      description: 'Optional RestGo metadata, up to 30 characters.',
    },
  ],
  events: [
    event('OnChange', 'Selection', { eventDetailType: 'WebFileUploadChangeEventDetail' }),
    event('OnSuccess', 'Upload', {
      eventDetailType: 'WebFileUploadResult',
      eventDetailProperties: [
        'id',
        'downloadUrl',
        'url',
        'isPublic',
        'description',
        'tag',
        'filter',
      ],
    }),
    event('OnProgress', 'Upload', {
      eventDetailType: 'WebFileUploadProgressEventDetail',
      eventDetailProperties: ['percentage', 'loaded', 'total', 'lengthComputable'],
    }),
    event('OnError', 'Upload', { eventDetailType: 'Error' }),
    event('OnComplete', 'Upload', {
      eventDetailType: 'WebFileUploadCompleteEventDetail',
      eventDetailProperties: ['result', 'error'],
    }),
  ],
};

const webFileDownload: ComponentDefinition = {
  type: 'WebFileDownload',
  displayName: 'File Download',
  namePrefix: 'FileDownload',
  palette: { category: nonvisualCategory, caption: 'File Download' },
  icon: 'file-down',
  visual: false,
  instanceScopedRuntimeId: true,
  canHaveChildren: false,
  defaultEvent: 'OnPercentChange',
  defaultBounds: { width: 32, height: 32 },
  defaults: {},
  properties: [
    { name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' },
  ],
  events: [
    event('OnStart', 'Download', { eventDetailType: 'WebFileDownloadStartEventDetail' }),
    event('OnFinished', 'Download', {
      eventDetailType: 'WebFileDownloadResult',
      eventDetailProperties: ['fileName', 'bytes'],
    }),
    event('OnPercentChange', 'Download', {
      eventDetailType: 'WebFileDownloadPercentChangeEventDetail',
    }),
  ],
};

const webCheckBox: ComponentDefinition = {
  type: 'WebCheckBox',
  displayName: 'Check Box',
  namePrefix: 'CheckBox',
  palette: { category: standardCategory, caption: 'Check Box' },
  icon: 'component-check-box',
  visual: true,
  styleEditor: checkBoxStyleEditor,
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  defaultBounds: checkBoxBounds,
  defaults: {
    caption: 'Check Box',
    checked: false,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  properties: [
    ...geometryProperties(checkBoxBounds),
    tabIndexProperty(),
    captionProperty('Check Box'),
    {
      name: 'checked',
      label: 'Checked',
      type: 'boolean',
      category: 'Data',
      source: 'props',
      defaultValue: false,
    },
  ],
  events: [event('OnChange'), event('OnClick'), event('OnFocus'), event('OnBlur')],
};

const webToggle: ComponentDefinition = {
  type: 'WebToggle',
  displayName: 'Toggle',
  namePrefix: 'Toggle',
  palette: { category: standardCategory, caption: 'Toggle' },
  icon: 'component-toggle',
  visual: true,
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  styleEditor: {
    essentialProperties: [
      'backgroundColor',
      'backgroundGradient',
      'toggleCheckedColor',
      'toggleThumbColor',
      'borderWidth',
      'borderStyle',
      'borderColor',
      'borderRadius',
      'boxShadow',
      'cursor',
      'ringWidth',
      'ringColor',
      'opacity',
    ],
  },
  defaultBounds: { width: 48, height: 26 },
  defaults: { checked: false, visible: true, collapseWhenHidden: true, enabled: true, tabIndex: 0 },
  properties: [
    ...geometryProperties({ width: 48, height: 26 }),
    tabIndexProperty(),
    {
      name: 'checked',
      label: 'Checked',
      type: 'boolean',
      category: 'Data',
      source: 'props',
      defaultValue: false,
    },
  ],
  events: [event('OnChange'), event('OnClick'), event('OnFocus'), event('OnBlur')],
};

const webIcon: ComponentDefinition = {
  type: 'WebIcon',
  displayName: 'Icons',
  namePrefix: 'Icon',
  palette: { category: standardCategory, caption: 'Icons' },
  icon: 'star',
  visual: true,
  canHaveChildren: false,
  defaultEvent: 'OnClick',
  defaultBounds: { width: 32, height: 32 },
  defaults: {
    icon: 'star',
    mode: 'icon',
    accessibleLabel: '',
    strokeWidth: 2,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  styleEditor: {
    essentialProperties: [
      'textColor',
      'backgroundColor',
      'borderWidth',
      'borderStyle',
      'borderColor',
      'borderRadius',
      'boxShadow',
      'ringWidth',
      'ringColor',
      'opacity',
    ],
  },
  properties: [
    ...geometryProperties({ width: 32, height: 32 }),
    tabIndexProperty(),
    {
      name: 'icon',
      label: 'Icon',
      type: 'icon',
      iconLibrary: 'lucide',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'star',
      options: LUCIDE_ICON_NAMES,
    },
    {
      name: 'mode',
      label: 'Mode',
      type: 'enum',
      category: 'Behavior',
      source: 'props',
      defaultValue: 'icon',
      options: ['icon', 'button'],
      description:
        'Icon displays a Lucide graphic. Button enables click and keyboard activation without a caption.',
    },
    {
      name: 'accessibleLabel',
      label: 'Accessible label',
      type: 'string',
      category: 'Accessibility',
      source: 'props',
      defaultValue: '',
      description:
        'Name announced by assistive technology. Never displayed as a caption; falls back to the component name.',
    },
    {
      name: 'strokeWidth',
      label: 'Stroke width',
      type: 'number',
      category: 'Appearance',
      source: 'props',
      defaultValue: 2,
      validateValue: (value) =>
        typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 24,
    },
  ],
  events: [
    event('OnClick'),
    event('OnDblClick'),
    event('OnFocus'),
    event('OnBlur'),
    event('OnKeyDown'),
    event('OnKeyUp'),
    event('OnMouseEnter'),
    event('OnMouseLeave'),
  ],
};

const webLine: ComponentDefinition = {
  type: 'WebLine',
  displayName: 'Line',
  namePrefix: 'Line',
  palette: { category: standardCategory, caption: 'Line' },
  icon: 'minus',
  visual: true,
  canHaveChildren: false,
  defaultEvent: 'OnClick',
  defaultBounds: { width: 240, height: 32 },
  defaults: {
    orientation: 'horizontal',
    caption: '',
    icon: '',
    accessibleLabel: '',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
  },
  styleEditor: {
    previewProps: { caption: 'Section', icon: 'info' },
    essentialProperties: [
      'lineColor',
      'lineThickness',
      'lineStyle',
      'lineGap',
      'lineIconSize',
      'lineIconColor',
      'lineContentGap',
      'textColor',
      'fontFamily',
      'fontSize',
      'fontWeight',
      'lineHeight',
      'letterSpacing',
      'backgroundColor',
      'opacity',
    ],
  },
  properties: [
    ...geometryProperties({ width: 240, height: 32 }),
    {
      name: 'orientation',
      label: 'Orientation',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'horizontal',
      options: ['horizontal', 'vertical'],
      description:
        'Choose the direction of the separator. Resize the component for the desired length.',
    },
    {
      name: 'caption',
      label: 'Label',
      type: 'string',
      category: 'Content',
      source: 'props',
      defaultValue: '',
      description: 'Optional text centered between the two line segments.',
    },
    {
      name: 'icon',
      label: 'Icon',
      type: 'icon',
      category: 'Content',
      source: 'props',
      defaultValue: '',
      options: ['', ...WEBRAD_ICON_NAMES],
      description: 'Optional icon centered on the line, alone or with the label.',
    },
    {
      name: 'accessibleLabel',
      label: 'Accessible label',
      type: 'string',
      category: 'Accessibility',
      source: 'props',
      defaultValue: '',
      description: 'Optional screen-reader name. When empty, the visible label is used.',
    },
  ],
  events: [event('OnClick')],
};

const webProgressBar: ComponentDefinition = {
  type: 'WebProgressBar',
  displayName: 'ProgressBar',
  namePrefix: 'ProgressBar',
  palette: { category: standardCategory, caption: 'ProgressBar' },
  icon: 'chart-bar',
  visual: true,
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  defaultBounds: { width: 240, height: 28 },
  defaults: {
    format: 'bars',
    min: 0,
    max: 100,
    value: 50,
    showValue: true,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
  },
  styleEditor: {
    essentialProperties: [
      'progressColor',
      'progressTrackColor',
      'progressThickness',
      ...typographyStyleProperties,
      'borderRadius',
      'backgroundColor',
      'borderWidth',
      'borderColor',
      'borderStyle',
      'borderGradient',
      'opacity',
    ],
  },
  properties: [
    ...geometryProperties({ width: 240, height: 28 }),
    {
      name: 'format',
      label: 'Format',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'bars',
      options: ['bars', 'dunnet', 'circus'],
      optionLabels: { bars: 'Bar', dunnet: 'Ring', circus: 'Filled circle' },
      optionSamples: { bars: 'bar', dunnet: 'ring', circus: 'disc' },
      description: 'Display progress as a horizontal bar, a ring or a filled circle.',
    },
    ...(['min', 'max', 'value'] as const).map((name) => ({
      name,
      label: name === 'min' ? 'Minimum' : name === 'max' ? 'Maximum' : 'Value',
      type: 'number' as const,
      category: 'Progress',
      source: 'props' as const,
      defaultValue: name === 'min' ? 0 : name === 'max' ? 100 : 50,
      description:
        'Finite progress value. Maximum must exceed minimum; the displayed value is clamped to the range.',
      validateValue: (value: unknown) => typeof value === 'number' && Number.isFinite(value),
    })),
    {
      name: 'showValue',
      label: 'Show percentage',
      type: 'boolean',
      category: 'Appearance',
      source: 'props',
      defaultValue: true,
    },
  ],
  events: [event('OnChange'), event('OnClick')],
};

const webPageTabs: ComponentDefinition = {
  type: 'WebPageTabs',
  displayName: 'Page Tabs',
  namePrefix: 'PageTabs',
  palette: { category: containersCategory, caption: 'Page Tabs' },
  icon: 'app-window',
  visual: true,
  canHaveChildren: false,
  defaultEvent: 'OnTabChange',
  designerAction: 'page-tabs-configurator',
  // Projects saved before the Tabs dialog stored a single page name here.
  legacyProperties: ['initialPage'],
  defaultBounds: { width: 640, height: 400 },
  defaults: {
    tabsConfig: createDefaultPageTabsConfiguration(),
    closable: true,
    openMenuInTabs: true,
    openHostMenuInTabs: true,
    navigateInTabs: true,
    persistTabs: true,
    syncUrl: true,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
  },
  styleEditor: {
    previewProps: {
      tabsConfig: {
        schemaVersion: 1,
        tabs: [
          { key: 'first', pageId: 'preview', caption: 'Home', closable: false },
          { key: 'second', pageId: 'preview', caption: 'Details', closable: true },
        ],
        activeKey: 'first',
      },
    },
    essentialProperties: [
      'tabsActiveColor',
      'tabsInactiveColor',
      'tabsLineColor',
      'tabsIndicatorThickness',
      ...typographyStyleProperties,
      'backgroundColor',
      'borderRadius',
      'borderWidth',
      'borderColor',
      'borderStyle',
      'opacity',
    ],
  },
  properties: [
    ...geometryProperties({ width: 640, height: 400 }),
    {
      name: 'tabsConfig',
      label: 'Tabs',
      type: 'page-tabs-config',
      category: 'Tabs',
      source: 'props',
      defaultValue: createDefaultPageTabsConfiguration(),
      designerAction: 'page-tabs-configurator',
      description: 'Static tabs: the page, caption and close button of each tab.',
    },
    {
      name: 'closable',
      label: 'Closable tabs',
      type: 'boolean',
      category: 'Tabs',
      source: 'props',
      defaultValue: true,
      description: 'Default close button for tabs opened by code, the menu or Navigate().',
    },
    {
      name: 'openMenuInTabs',
      label: 'Open menu pages in tabs',
      type: 'boolean',
      category: 'Tabs',
      source: 'props',
      defaultValue: true,
    },
    {
      name: 'openHostMenuInTabs',
      label: 'Open host menu pages in tabs',
      type: 'boolean',
      category: 'Tabs',
      source: 'props',
      defaultValue: true,
      description:
        'When Open menu pages in tabs is enabled, include menus on the page that contains this control.',
    },
    {
      name: 'navigateInTabs',
      label: 'Navigate() inside tabs',
      type: 'boolean',
      category: 'Tabs',
      source: 'props',
      defaultValue: true,
      description:
        'Navigate() called by a page shown in these tabs opens the destination as a tab.',
    },
    {
      name: 'persistTabs',
      label: 'Keep tabs after reload',
      type: 'boolean',
      category: 'State',
      source: 'props',
      defaultValue: true,
      description: 'Restores the open tabs after a browser reload, for the current browser tab.',
    },
    {
      name: 'syncUrl',
      label: 'Show active tab in URL',
      type: 'boolean',
      category: 'State',
      source: 'props',
      defaultValue: true,
      description: 'Adds a "tab_<name>" query parameter that selects the tab on load.',
    },
  ],
  events: [
    ...(['OnTabChange', 'OnBeforeTabClose', 'OnTabClose'] as const).map((name) =>
      event(name, 'Behavior', {
        eventDetailType: 'WebPageTabsEventDetail',
        eventDetailProperties: ['key', 'pageName'],
        // preventDefault() only cancels a close when it runs synchronously.
        ...(name === 'OnBeforeTabClose' ? { async: false } : {}),
      }),
    ),
  ],
};

const webComboBox: ComponentDefinition = {
  type: 'WebComboBox',
  displayName: 'Combo Box',
  namePrefix: 'ComboBox',
  palette: { category: standardCategory, caption: 'Combo Box' },
  icon: 'component-combo-box',
  visual: true,
  styleEditor: {
    ...inputStyleEditor,
    previewProps: {
      items: ['Sample text', 'Another option'],
      selectedIndex: 0,
      value: 'Sample text',
    },
  },
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  designerAction: 'combo-box-configurator',
  defaultBounds: comboBoxBounds,
  defaults: {
    items: [],
    values: [],
    comboBoxConfig: null,
    selectedIndex: -1,
    value: '',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  properties: [
    ...geometryProperties(comboBoxBounds),
    tabIndexProperty(),
    {
      name: 'items',
      label: 'Items',
      type: 'string-list',
      category: 'Data',
      source: 'props',
      defaultValue: [],
      readOnlyWhen: (props) => props.comboBoxConfig != null,
      designerAction: 'combo-box-items',
    },
    {
      name: 'values',
      label: 'Values',
      type: 'string-list',
      category: 'Data',
      source: 'props',
      defaultValue: [],
      readOnlyWhen: (props) => props.comboBoxConfig != null,
      designerAction: 'combo-box-values',
    },
    {
      name: 'comboBoxConfig',
      label: 'Data source',
      type: 'combo-box-config',
      category: 'Data',
      source: 'props',
      defaultValue: null,
      description:
        'Select an API Client or GraphQL Client, then choose the display and key fields.',
      designerAction: 'combo-box-configurator',
    },
    {
      name: 'selectedIndex',
      label: 'Selected Index',
      type: 'number',
      category: 'Data',
      source: 'props',
      defaultValue: -1,
      readOnlyWhen: (props) => props.comboBoxConfig != null,
      description: 'For data-bound options, use Value to select the key after the list loads.',
    },
    {
      name: 'value',
      label: 'Value',
      type: 'string',
      category: 'Data',
      source: 'props',
      defaultValue: '',
    },
  ],
  events: [event('OnChange'), event('OnFocus'), event('OnBlur')],
};

const webImage: ComponentDefinition = {
  type: 'WebImage',
  displayName: 'Image',
  namePrefix: 'Image',
  palette: { category: standardCategory, caption: 'Image' },
  icon: 'component-image',
  visual: true,
  styleEditor: imageStyleEditor,
  canHaveChildren: false,
  defaultEvent: 'OnClick',
  defaultBounds: imageBounds,
  defaults: {
    src: '',
    placeholder: 'image',
    alt: '',
    objectFit: 'contain',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
  },
  properties: [
    ...geometryProperties(imageBounds),
    {
      name: 'src',
      label: 'Source',
      type: 'string',
      assetKind: 'image',
      category: 'Data',
      source: 'props',
      defaultValue: '',
      validateValue: (value) => value === null || typeof value === 'string',
    },
    {
      name: 'placeholder',
      label: 'Empty Image',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'image',
      options: ['image', 'user'],
    },
    {
      name: 'alt',
      label: 'Alternative Text',
      type: 'string',
      category: 'Accessibility',
      source: 'props',
      defaultValue: '',
    },
    {
      name: 'objectFit',
      label: 'Object Fit',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'contain',
      options: ['style', 'contain', 'cover', 'fill', 'none', 'scale-down'],
    },
  ],
  events: [event('OnClick'), event('OnLoad'), event('OnError')],
};

const webVideoPlayer: ComponentDefinition = {
  type: 'WebVideoPlayer',
  displayName: 'Video Player',
  namePrefix: 'VideoPlayer',
  palette: { category: standardCategory, caption: 'Video Player' },
  icon: 'video',
  visual: true,
  canHaveChildren: false,
  defaultEvent: 'OnLoaded',
  styleEditor: imageStyleEditor,
  defaultBounds: { width: 480, height: 270 },
  defaults: {
    source: null,
    controls: true,
    autoplay: false,
    muted: false,
    loop: false,
    playsInline: true,
    volume: 1,
    playbackRate: 1,
    objectFit: 'contain',
    aspectRatio: 'none',
    quality: 'auto',
    poster: '',
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
  },
  properties: [
    ...geometryProperties({ width: 480, height: 270 }),
    tabIndexProperty(),
    {
      name: 'aspectRatio',
      label: 'Aspect ratio',
      type: 'enum',
      category: 'Video',
      source: 'props',
      defaultValue: 'none',
      options: ['none', '16:9', '9:16'],
      description:
        'Keep a fixed ratio by calculating height from the responsive width. none uses the saved height rules.',
    },
    {
      name: 'source',
      label: 'Video source',
      type: 'video-source',
      category: 'Video',
      source: 'props',
      defaultValue: null,
    },
    ...['controls', 'autoplay', 'muted', 'loop', 'playsInline'].map(
      (name): ComponentPropertyDefinition => ({
        name,
        label: {
          controls: 'Show controls',
          autoplay: 'Autoplay',
          muted: 'Muted',
          loop: 'Loop',
          playsInline: 'Play inline',
        }[name],
        type: 'boolean',
        category: 'Video',
        source: 'props',
        defaultValue: name === 'controls' || name === 'playsInline',
      }),
    ),
    {
      name: 'volume',
      label: 'Volume (0–1)',
      type: 'number',
      category: 'Video',
      source: 'props',
      defaultValue: 1,
    },
    {
      name: 'playbackRate',
      label: 'Playback rate',
      type: 'number',
      category: 'Video',
      source: 'props',
      defaultValue: 1,
    },
    {
      name: 'objectFit',
      label: 'Object fit',
      type: 'enum',
      category: 'Appearance',
      source: 'props',
      defaultValue: 'contain',
      options: ['contain', 'cover', 'fill', 'none', 'scale-down'],
    },
    {
      name: 'quality',
      label: 'Initial quality',
      type: 'enum',
      category: 'Video',
      source: 'props',
      defaultValue: 'auto',
      options: ['auto'],
      validateValue: (value) =>
        value === 'auto' || (typeof value === 'number' && Number.isFinite(value) && value > 0),
      description:
        'Manual qualities are discovered from the loaded video. Use the playback quality menu or SetQuality().',
    },
    {
      name: 'poster',
      label: 'Poster',
      type: 'string',
      assetKind: 'image',
      category: 'Appearance',
      source: 'props',
      defaultValue: '',
      description:
        'Optional poster URL. RestGo thumbnails are fetched with the current access policy.',
    },
  ],
  events: [
    event('OnLoaded', 'Video', {
      eventDetailType: 'WebVideoPlayerLoadedEventDetail',
      eventDetailProperties: ['source', 'duration', 'availableQualities'],
    }),
    ...['OnPlay', 'OnPause', 'OnEnded', 'OnTimeUpdate'].map((name) =>
      event(name, 'Video', {
        eventDetailType: 'WebVideoPlayerTimeEventDetail',
        eventDetailProperties: ['currentTime', 'duration'],
      }),
    ),
    event('OnBuffering', 'Video', {
      eventDetailType: 'WebVideoPlayerBufferingEventDetail',
      eventDetailProperties: ['buffering'],
    }),
    event('OnQualityChange', 'Video', {
      eventDetailType: 'WebVideoPlayerQualityEventDetail',
      eventDetailProperties: ['requested', 'current'],
    }),
    event('OnError', 'Video', { eventDetailType: 'Error' }),
  ],
};

const webListBox: ComponentDefinition = {
  type: 'WebListBox',
  displayName: 'List Box',
  namePrefix: 'ListBox',
  palette: { category: standardCategory, caption: 'List Box' },
  icon: 'component-list-box',
  visual: true,
  styleEditor: {
    ...inputStyleEditor,
    previewProps: { items: ['Sample text', 'Another item'], selectedIndex: 0 },
  },
  canHaveChildren: false,
  defaultEvent: 'OnChange',
  defaultBounds: listBoxBounds,
  defaults: {
    items: [],
    selectedIndex: -1,
    multiple: false,
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    tabIndex: 0,
  },
  properties: [
    ...geometryProperties(listBoxBounds),
    tabIndexProperty(),
    {
      name: 'items',
      label: 'Items',
      type: 'string-list',
      category: 'Data',
      source: 'props',
      defaultValue: [],
    },
    {
      name: 'selectedIndex',
      label: 'Selected Index',
      type: 'number',
      category: 'Data',
      source: 'props',
      defaultValue: -1,
    },
    {
      name: 'multiple',
      label: 'Multiple',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: false,
    },
  ],
  events: [event('OnChange'), event('OnDblClick'), event('OnFocus'), event('OnBlur')],
};

/**
 * A browser-rendered floating container that is deliberately authored from
 * the nonvisual tray. Its own editor surface is opened on demand, while its
 * children retain the same responsive layout contract as other containers.
 */
const webPopup: ComponentDefinition = {
  type: 'WebPopup',
  displayName: 'Popup',
  namePrefix: 'Popup',
  palette: { category: nonvisualCategory, caption: 'Popup' },
  icon: 'component-popup',
  visual: true,
  styleEditor: containerStyleEditor,
  designerPresentation: 'tray',
  canHaveChildren: true,
  defaultEvent: 'OnShow',
  defaultBounds: popupBounds,
  defaults: {
    modal: true,
    visible: false,
    collapseWhenHidden: true,
    enabled: true,
  },
  properties: [
    ...trayVisualProperties(popupBounds),
    ...containerLayoutProperties(),
    {
      name: 'modal',
      label: 'Modal',
      description: 'When opened, prevents interaction with the page while the popup is visible.',
      type: 'boolean',
      category: 'Behavior',
      source: 'props',
      defaultValue: true,
    },
  ],
  events: [event('OnShow'), event('OnHide'), event('OnClose'), event('OnCancel')],
};

const webApiClient: ComponentDefinition = {
  type: 'WebApiClient',
  displayName: 'API Client',
  namePrefix: 'ApiClient',
  palette: { category: nonvisualCategory, caption: 'API Client' },
  icon: 'component-api-client',
  visual: false,
  canHaveChildren: false,
  defaultEvent: null,
  designerAction: 'api-client-tester',
  // Nonvisual nodes still carry model bounds for model consistency. The Designer
  // projects them into its tray instead of interpreting these as canvas geometry.
  defaultBounds: apiClientBounds,
  defaults: {
    baseUrl: '',
    apiClientConfig: createDefaultApiClientConfiguration(),
  },
  properties: [
    { name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' },
    {
      name: 'baseUrl',
      label: 'Base URL',
      type: 'string',
      category: 'Connection',
      source: 'props',
      defaultValue: '',
      description:
        'Custom API URL. RestGo-bound clients use the fixed URL from RestGo integration > Connection.',
      readOnlyWhen: (props) => {
        const configuration = props.apiClientConfig;
        return (
          typeof configuration === 'object' &&
          configuration !== null &&
          ['restgo-session', 'restgo-api-token', 'restgo-public'].includes(
            String(Reflect.get(configuration, 'connection')),
          )
        );
      },
    },
    {
      name: 'apiClientConfig',
      label: 'Requests',
      type: 'api-client-config',
      runtimeValue: (value) => {
        const configuration = parseApiClientConfiguration(value);
        return {
          ...configuration,
          operations: configuration.operations.map((operation) => {
            const runtimeOperation = { ...operation };
            delete runtimeOperation.restGoSource;
            return runtimeOperation;
          }),
        };
      },
      category: 'API Client',
      source: 'props',
      defaultValue: createDefaultApiClientConfiguration(),
      description: 'Configure named HTTP requests in the Designer.',
      designerAction: 'api-client-tester',
    },
  ],
  events: [
    event('OnRequest', 'Request', { eventDetailType: 'WebApiOperationEventDetail' }),
    event('OnSuccess', 'Request', { eventDetailType: 'WebApiOperationEventDetail' }),
    event('OnError', 'Request', { eventDetailType: 'WebApiOperationEventDetail' }),
    event('OnComplete', 'Request', { eventDetailType: 'WebApiOperationEventDetail' }),
  ],
};

const webGraphQLClient: ComponentDefinition = {
  type: 'WebGraphQLClient',
  displayName: 'GraphQL Client',
  namePrefix: 'GraphQLClient',
  palette: { category: nonvisualCategory, caption: 'GraphQL Client' },
  icon: 'network',
  visual: false,
  inspectorIntegrationRequirements: [
    {
      integration: 'restgo',
      message: 'Enable the RestGo integration to run GraphQL operations.',
    },
  ],
  canHaveChildren: false,
  defaultEvent: null,
  designerAction: 'graphql-client-configurator',
  defaultBounds: apiClientBounds,
  defaults: { graphQLOperationIds: { endpoints: [] } },
  properties: [
    { name: 'name', label: 'Name', type: 'string', category: 'Identity', source: 'node' },
    {
      name: 'graphQLOperationIds',
      label: 'Endpoints',
      type: 'graphql-client-config',
      category: 'GraphQL Client',
      source: 'props',
      defaultValue: { endpoint: null },
      designerAction: 'graphql-client-configurator',
    },
  ],
  events: ['OnRequest', 'OnSuccess', 'OnError', 'OnComplete'].map((name) =>
    event(name, 'GraphQL', { eventDetailType: 'WebGraphQLEventDetail' }),
  ),
};

const webDataGrid: ComponentDefinition = {
  type: 'WebDataGrid',
  styleDependencies: ['WebToggle'],
  displayName: 'Data Grid',
  namePrefix: 'DataGrid',
  palette: { category: standardCategory, caption: 'Data Grid' },
  icon: 'table',
  visual: true,
  disposeWithDocument: true,
  styleEditor: dataGridStyleEditor,
  canHaveChildren: false,
  defaultEvent: null,
  designerAction: 'data-grid-configurator',
  defaultBounds: dataGridBounds,
  defaults: {
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    dataGridConfig: createDefaultDataGridConfiguration(),
    autoLoad: true,
  },
  properties: [
    ...geometryProperties(dataGridBounds),
    {
      name: 'dataGridConfig',
      label: 'Data source and columns',
      type: 'data-grid-config',
      category: 'Data Grid',
      source: 'props',
      defaultValue: createDefaultDataGridConfiguration(),
      description:
        'Configure data bindings, columns, cursor pagination, and optional GraphQL editing.',
      designerAction: 'data-grid-configurator',
    },
    {
      name: 'autoLoad',
      label: 'Auto load',
      type: 'boolean',
      category: 'Data Grid',
      source: 'props',
      defaultValue: true,
      description:
        'Load the API request on page open or refresh a GraphQL query when the source, session or parameters change. Requests that can change data also need approval in Data source.',
    },
  ],
  events: [
    event('OnCalcCell', 'Data', {
      description: 'Calculate the displayed cell value synchronously, including unbound columns.',
      eventDetailType: 'WebDataGridCalcCellEventDetail',
      eventDetailTypeArgumentSuffix: 'RowValue',
      eventDetailProperties: ['rowIndex', 'columnIndex', 'value', 'getValue', 'setValue'],
      async: false,
    }),
    event('OnCellClick', 'Data', {
      eventDetailType: 'WebDataGridCellEventDetail',
      eventDetailTypeArgumentSuffix: 'RowValue',
      eventDetailProperties: ['column', 'rowIndex', 'columnIndex', 'value', 'getValue'],
    }),
    event('OnChangesChanged', 'GraphQL', {
      description:
        'A local edit is ready. Call SaveChanges here to save automatically, or from a separate action.',
      eventDetailType: 'WebDataGridChangesEventDetail',
    }),
    event('OnSaveChanges', 'GraphQL', {
      description: 'The queued changes were saved.',
      eventDetailType: 'WebDataGridSaveChangesEventDetail',
    }),
    event('OnSaveError', 'GraphQL', {
      description: 'A queued write could not be confirmed.',
      eventDetailType: 'WebDataGridSaveErrorEventDetail',
    }),
  ],
};

const crudToolbarBounds = { width: 350, height: 44 };
const verticalCrudToolbarBounds = {
  width: crudToolbarBounds.height,
  height: crudToolbarBounds.width,
};
const crudToolbarEventNames = [
  'BeforeAction',
  'AfterAction',
  'BeforeInsert',
  'AfterInsert',
  'BeforeEdit',
  'AfterEdit',
  'BeforeDelete',
  'AfterDelete',
  'BeforeCancel',
  'AfterCancel',
  'BeforeScroll',
  'AfterScroll',
  'OnError',
];

const webCrudToolbar: ComponentDefinition = {
  type: 'WebCrudToolbar',
  displayName: 'CRUD Toolbar',
  namePrefix: 'CrudToolbar',
  palette: { category: standardCategory, caption: 'CRUD Toolbar' },
  icon: 'record-navigator',
  visual: true,
  canHaveChildren: false,
  supportsFloatingPlacement: true,
  floatingSizing: 'responsive',
  disposeWithDocument: true,
  reuseMountedInstance: true,
  defaultEvent: null,
  defaultBounds: crudToolbarBounds,
  styleEditor: containerStyleEditor,
  defaults: { placement: 'in-flow', dataSource: 'event', loadMode: 'memory' },
  designerProperties: [crudRequestDrafts],
  inspectorProperties: crudInspectorProperties,
  properties: [
    ...geometryProperties(crudToolbarBounds),
    {
      name: 'orientation',
      label: 'Orientation',
      type: 'enum',
      options: crudToolbarOrientations,
      defaultValue: 'horizontal',
      category: 'Toolbar',
      source: 'props',
      boundsOnChange: (bounds, value) => {
        const from = value === 'vertical' ? crudToolbarBounds : verticalCrudToolbarBounds;
        const to = value === 'vertical' ? verticalCrudToolbarBounds : crudToolbarBounds;
        return bounds.width === from.width && bounds.height === from.height ? to : undefined;
      },
    },
    {
      name: 'placement',
      label: 'Placement',
      type: 'enum',
      options: ['in-flow', 'floating'],
      defaultValue: 'in-flow',
      category: 'Toolbar',
      source: 'props',
      description:
        'Floating fixes the toolbar at the top of the page. In-flow uses the component layout.',
    },
    {
      name: 'buttonSize',
      label: 'Button size',
      type: 'number',
      category: 'Toolbar',
      source: 'props',
      defaultValue: 32,
      numberEditor: { min: 24, max: 96, integer: true },
    },
    {
      name: 'wrap',
      label: 'Wrap buttons',
      type: 'boolean',
      category: 'Toolbar',
      source: 'props',
      defaultValue: true,
    },
    ...crudToolbarButtons.flatMap(({ action, label, icon }) => {
      const property = {
        source: 'props',
        category: 'Buttons',
        inspectorGroup: label,
        inspectorGroupPicker: 'Button',
      } as const;
      return [
        {
          ...property,
          name: action + 'Visible',
          label: 'Visible',
          type: 'boolean',
          defaultValue: true,
        },
        {
          ...property,
          name: action + 'Icon',
          label: 'Icon',
          type: 'icon',
          iconLibrary: 'lucide',
          defaultValue: icon,
          options: LUCIDE_ICON_NAMES,
        },
        {
          ...property,
          name: action + 'Shortcut',
          label: 'Shortcut',
          type: 'string',
          defaultValue: '',
          description: 'Keyboard shortcut, such as Ctrl+Enter or Alt+ArrowRight.',
        },
      ] as const;
    }),
    {
      name: 'dataSource',
      label: 'Data source',
      type: 'enum',
      options: ['event', 'http', 'graphql'],
      optionLabels: { event: 'Event handlers', http: 'HTTP', graphql: 'GraphQL' },
      propsOnChange: switchCrudSource,
      category: 'Data',
      source: 'props',
      defaultValue: 'event',
    },
    {
      name: 'apiClientId',
      label: 'API Client',
      type: 'component',
      componentTypes: ['WebApiClient'],
      category: 'Data',
      source: 'props',
      defaultValue: null,
    },
    {
      name: 'graphqlClientId',
      label: 'GraphQL Client',
      type: 'component',
      componentTypes: ['WebGraphQLClient'],
      category: 'Data',
      source: 'props',
      defaultValue: null,
    },
    {
      name: 'loadMode',
      label: 'Load mode',
      type: 'enum',
      options: ['memory', 'server'],
      category: 'Data',
      source: 'props',
      defaultValue: 'memory',
    },
    {
      name: 'autoLoad',
      label: 'Auto load',
      type: 'boolean',
      category: 'Data',
      source: 'props',
      defaultValue: false,
    },
    {
      name: 'keyField',
      label: 'Key field',
      type: 'string',
      category: 'Data',
      source: 'props',
      defaultValue: 'id',
    },
    {
      name: 'paginationMode',
      label: 'Pagination',
      type: 'enum',
      options: ['auto', 'none', 'page', 'offset', 'cursor'],
      category: 'Pagination',
      source: 'props',
      defaultValue: 'auto',
    },
    {
      name: 'pageSize',
      label: 'Page size',
      type: 'number',
      category: 'Pagination',
      source: 'props',
      defaultValue: 25,
      numberEditor: { min: 1, max: 1000, integer: true },
    },
    {
      name: 'paginationMapping',
      label: 'Pagination mapping',
      type: 'json',
      category: 'Pagination',
      source: 'props',
      defaultValue: {},
      description:
        'Configure Records path, parameter names, continuation fields and HTTP headers. See the CRUD Toolbar guide.',
    },
    ...crudToolbarRequestKinds.flatMap((kind) => {
      const group = { query: 'Query', insert: 'Insert', update: 'Update', delete: 'Delete' }[kind];
      const property = {
        source: 'props',
        category: 'Requests',
        inspectorGroup: group,
        inspectorGroupPicker: 'Request',
      } as const;
      return [
        {
          ...property,
          name: kind + 'Operation',
          label: 'Saved operation',
          type: 'string',
          defaultValue: '',
          operationPicker: {
            apiClientProperty: 'apiClientId',
            graphQLClientProperty: 'graphqlClientId',
            kind,
          },
          description: 'Select the saved operation configured on the selected client.',
        },
        {
          ...property,
          name: kind + 'Url',
          label: 'Endpoint URL',
          type: 'string',
          defaultValue: '',
        },
        {
          ...property,
          name: kind + 'Method',
          label: 'HTTP method',
          type: 'enum',
          options: crudToolbarMethods,
          defaultValue: crudToolbarDefaultMethods[kind],
        },
        {
          ...property,
          name: kind + 'Published',
          label: 'RestGo endpoint',
          type: 'json',
          defaultValue: null,
          restGoOperationPicker: true,
          validateValue: (value: unknown) =>
            value === null || ApiClientConfigurationSchema.safeParse(value).success,
          description:
            'Import a published RestGo contract, including its authentication mode and parameters.',
        },
        {
          ...property,
          name: kind + 'Mappings',
          label: 'Parameter mappings',
          type: 'json',
          defaultValue: {},
          description:
            'Use route, query and body objects to map each parameter name to a record field path.',
        },
      ] as const;
    }),
  ],
  events: crudToolbarEventNames.map((name) =>
    event(name, 'Data', {
      eventDetailType: name === 'OnError' ? 'CrudToolbarErrorEventArgs' : 'CrudToolbarEventArgs',
    }),
  ),
};

const webRepeatingGroup: ComponentDefinition = {
  type: 'WebRepeatingGroup',
  displayName: 'Repeating Group',
  namePrefix: 'RepeatingGroup',
  palette: { category: containersCategory, caption: 'Repeating Group' },
  icon: 'component-list-box',
  visual: true,
  styleEditor: containerStyleEditor,
  canHaveChildren: true,
  designerChildHost: 'repeating-row',
  defaultEvent: null,
  designerAction: 'repeating-group-configurator',
  defaultBounds: { width: 420, height: 320 },
  defaults: {
    visible: true,
    collapseWhenHidden: true,
    enabled: true,
    repeatingGroupConfig: createDefaultRepeatingGroupConfiguration(),
  },
  properties: [
    ...geometryProperties({ width: 420, height: 320 }),
    ...containerLayoutProperties(),
    {
      name: 'repeatingGroupConfig',
      label: 'Data source and rows',
      type: 'repeating-group-config',
      category: 'Repeating Group',
      source: 'props',
      defaultValue: createDefaultRepeatingGroupConfiguration(),
      designerAction: 'repeating-group-configurator',
      description:
        'Choose the API response list and row sizing. Children form one responsive row template.',
    },
  ],
  events: [event('OnClick'), event('OnDblClick')],
};

export const MVP_COMPONENT_TYPES = [
  'WebPage',
  'WebPanel',
  'WebGroup',
  'WebReusableElement',
  'WebLabel',
  'WebHtml',
  'WebEdit',
  'WebDate',
  'WebTextArea',
  'WebButton',
  'WebCheckBox',
  'WebToggle',
  'WebLine',
  'WebProgressBar',
  'WebPageTabs',
  'WebIcon',
  'WebMenu',
  'WebFloatingMenu',
  'WebLogin',
  'WebComboBox',
  'WebImage',
  'WebListBox',
  'WebDataGrid',
  'WebCrudToolbar',
  'WebCharts',
  'WebRepeatingGroup',
  'WebPopup',
  'WebApiClient',
  'WebGraphQLClient',
  'WebTimer',
  'WebPayments',
  'WebFileUpload',
  'WebFileDownload',
  'WebVideoUpload',
  'WebVideoPlayer',
  'WebReportBuilder',
  'WebToast',
  'WebMessageDialog',
] as const;

export type MvpComponentType = (typeof MVP_COMPONENT_TYPES)[number];

const mvpComponentDefinitions: readonly ComponentDefinition[] = [
  webPage,
  webPanel,
  webGroup,
  webReusableElement,
  webLabel,
  webHtml,
  webEdit,
  webDate,
  webTextArea,
  webButton,
  webCheckBox,
  webToggle,
  webLine,
  webProgressBar,
  webPageTabs,
  webIcon,
  createWebMenuDefinition(geometryProperties({ width: 288, height: 640 })),
  createWebFloatingMenuDefinition(geometryProperties({ width: 240, height: 420 })),
  createWebLoginDefinition(geometryProperties({ width: 420, height: 400 })),
  webComboBox,
  webImage,
  webListBox,
  webDataGrid,
  webCrudToolbar,
  createWebChartsDefinition(geometryProperties({ width: 480, height: 320 })),
  webRepeatingGroup,
  webPopup,
  webApiClient,
  webGraphQLClient,
  webTimer,
  webPayments,
  webFileUpload,
  webFileDownload,
  webVideoUpload,
  webVideoPlayer,
  webReportBuilder,
  webToast,
  webMessageDialog,
];

/** The primary runtime property offered by setValue in a repeated-row event. */
const rowCalculationValues: Readonly<Record<string, ComponentRowCalculationValue>> = {
  WebLabel: { property: 'caption', kind: 'string' },
  WebHtml: { property: 'html', kind: 'string' },
  WebEdit: { property: 'value', kind: 'string' },
  WebDate: { property: 'value', kind: 'string' },
  WebTextArea: { property: 'value', kind: 'string' },
  WebButton: { property: 'caption', kind: 'string' },
  WebCheckBox: { property: 'checked', kind: 'boolean' },
  WebToggle: { property: 'checked', kind: 'boolean' },
  WebIcon: { property: 'icon', kind: 'icon' },
  WebLine: { property: 'caption', kind: 'string' },
  WebProgressBar: { property: 'value', kind: 'number' },
  WebComboBox: { property: 'value', kind: 'string' },
  WebImage: { property: 'src', kind: 'string' },
  WebListBox: { property: 'value', kind: 'string' },
};

componentRegistry.registerMany(
  mvpComponentDefinitions.map((definition) => ({
    ...definition,
    ...(rowCalculationValues[definition.type] === undefined
      ? {}
      : { rowCalculationValue: rowCalculationValues[definition.type] }),
    properties: [
      ...definition.properties,
      ...(definition.visual && definition.supportsCurrentRowBindings !== false
        ? [CURRENT_ROW_BINDINGS_PROPERTY]
        : []),
    ].map(organizeInspectorProperty),
  })),
);

/** Frozen canonical metadata as registered, safe to share across IDE consumers. */
export const MVP_COMPONENT_DEFINITIONS: readonly ComponentDefinition[] = componentRegistry.list();

export const defaultComponentRegistry = componentRegistry;

export function createMvpComponentRegistry(): ComponentRegistry {
  return new ComponentRegistry(MVP_COMPONENT_DEFINITIONS);
}

export function getComponentDefinition(type: string): ComponentDefinition | undefined {
  return componentRegistry.get(type);
}

export function requireComponentDefinition(type: string): ComponentDefinition {
  return componentRegistry.require(type);
}

export function getNextComponentName(
  type: string,
  existing?: Iterable<string | { readonly name: string }>,
): string {
  return componentRegistry.suggestName(type, existing);
}
