import {
  automaticMenuLayout,
  menuInspectorProperties,
  MENU_CONFIGURATION_PROPERTY,
} from './menu-properties.js';
import { projectWebMenuLayout, reusableMenuNode } from '@webrad/runtime/menu-layout';
import { createDefaultWebMenuConfiguration } from '@webrad/runtime/menu-model';
import {
  createDefaultWebFloatingMenuConfiguration,
  parseWebFloatingMenuConfiguration,
} from '@webrad/runtime/floating-menu-model';
import type {
  ComponentDefinition,
  ComponentEventDefinition,
  ComponentPropertyDefinition,
} from './types.js';

export const MENU_EVENTS: readonly ComponentEventDefinition[] = [
  {
    name: 'OnSearch',
    category: 'Menu',
    eventDetailType: 'WebMenuSearchEvent',
    eventDetailProperties: ['text'],
    description:
      'Emitted when the user presses Enter in event search mode. Typing and clearing do not emit; menu items remain unchanged.',
  },
  {
    name: 'OnItemClick',
    category: 'Menu',
    eventDetailType: 'WebMenuItemEvent',
    eventDetailProperties: ['item', 'itemId', 'path'],
    description:
      'Call event.preventDefault() synchronously to cancel automatic selection and navigation.',
  },
  {
    name: 'OnSelectionChange',
    category: 'Menu',
    eventDetailType: 'WebMenuItemEvent',
    eventDetailProperties: ['item', 'itemId'],
  },
  {
    name: 'OnItemToggle',
    category: 'Menu',
    eventDetailType: 'WebMenuItemToggleEvent',
    eventDetailProperties: ['itemId', 'expanded'],
  },
  {
    name: 'OnCollapseChange',
    category: 'Menu',
    eventDetailType: 'WebMenuStateEvent',
    eventDetailProperties: ['collapsed'],
  },
  { name: 'OnOpen', category: 'Menu', eventDetailType: 'WebMenuStateEvent' },
  { name: 'OnClose', category: 'Menu', eventDetailType: 'WebMenuStateEvent' },
  { name: 'OnBrandClick', category: 'Menu', eventDetailType: 'WebMenuBrand' },
  { name: 'OnUserClick', category: 'Menu', eventDetailType: 'WebMenuUser' },
];

const menuStyleEditor = {
  essentialProperties: [
    'fontFamily',
    'fontWeight',
    'letterSpacing',
    'lineHeight',
    'borderWidth',
    'borderStyle',
    'borderColor',
    'borderRadius',
    'boxShadow',
    'opacity',
  ],
} as const;

export function createWebMenuDefinition(
  geometry: readonly ComponentPropertyDefinition[],
): ComponentDefinition {
  return {
    type: 'WebMenu',
    displayName: 'Menu',
    namePrefix: 'Menu',
    palette: { category: 'Navigation', caption: 'Menu' },
    icon: 'menu',
    visual: true,
    canHaveChildren: false,
    defaultEvent: 'OnItemClick',
    designerAction: 'menu-configurator',
    projectLayout: (node, viewport, context) =>
      projectWebMenuLayout(
        node,
        viewport.responsiveWidth ?? viewport.width,
        undefined,
        context?.reusableElements?.some(
          (definition) => reusableMenuNode(definition)?.id === node.id,
        ) ?? false,
        viewport.height,
      ),
    supportsFloatingPlacement: true,
    floatingSizing: 'responsive',
    automaticLayout: automaticMenuLayout,
    inspectorProperties: menuInspectorProperties,
    defaultBounds: { width: 288, height: 640 },
    defaults: {
      configuration: createDefaultWebMenuConfiguration(),
      visible: true,
      collapseWhenHidden: true,
      enabled: true,
      placement: 'floating',
      floatingHorizontalAnchor: 'left',
      floatingVerticalAnchor: 'top',
    },
    styleEditor: menuStyleEditor,
    properties: [
      ...geometry,
      {
        name: 'menuDefinitionId',
        label: 'Menu definition',
        type: 'menu-definition',
        category: 'Menu',
        source: 'props',
        description:
          'Shared configuration and TypeScript; runtime state remains independent for each placement.',
      },
      {
        name: 'editMenuDefinition',
        label: 'Edit shared menu',
        type: 'designer-action',
        category: 'Menu',
        designerAction: 'menu-definition-edit',
      },
      MENU_CONFIGURATION_PROPERTY,
      {
        name: 'placement',
        label: 'Placement',
        type: 'enum',
        source: 'props',
        defaultValue: 'floating',
        options: ['in-flow', 'floating'],
        readOnly: true,
      },
      {
        name: 'floatingHorizontalAnchor',
        label: 'Horizontal side',
        type: 'enum',
        source: 'props',
        defaultValue: 'left',
        options: ['left', 'center', 'right'],
        category: 'Menu placement',
      },
      {
        name: 'floatingVerticalAnchor',
        label: 'Vertical side',
        type: 'enum',
        source: 'props',
        defaultValue: 'top',
        options: ['top', 'center', 'bottom'],
        category: 'Menu placement',
      },
      {
        name: 'floatingZIndex',
        label: 'Layer',
        type: 'number',
        source: 'props',
        defaultValue: 1000,
        readOnly: true,
      },
    ],
    events: MENU_EVENTS,
  };
}

export function createWebFloatingMenuDefinition(
  geometry: readonly ComponentPropertyDefinition[],
): ComponentDefinition {
  const configuration = createDefaultWebFloatingMenuConfiguration();
  const detailTypes: Readonly<Record<string, string | undefined>> = {
    OnItemClick: 'WebFloatingMenuItemEvent',
    OnSelectionChange: 'WebFloatingMenuItemEvent',
    OnItemToggle: 'WebFloatingMenuItemToggleEvent',
    OnSearch: 'WebFloatingMenuSearchEvent',
    OnBrandClick: 'WebFloatingMenuBrandEvent',
    OnOpen: 'WebFloatingMenuStateEvent',
    OnClose: 'WebFloatingMenuStateEvent',
  };
  const events = MENU_EVENTS.flatMap((event) => {
    const eventDetailType = detailTypes[event.name];
    if (!eventDetailType) return [];
    return [
      {
        ...event,
        eventDetailType,
        eventDetailProperties: [...(event.eventDetailProperties ?? []), 'context'],
        ...(event.name === 'OnItemClick'
          ? { eventDetailContextProperties: ['dataGridRow', 'repeatingRow'] }
          : {}),
      },
    ];
  });
  return {
    type: 'WebFloatingMenu',
    displayName: 'Floating Menu',
    namePrefix: 'FloatingMenu',
    palette: { category: 'Navigation', caption: 'Floating Menu' },
    icon: 'ellipsis-vertical',
    visual: true,
    designerPresentation: 'tray',
    supportsCurrentRowBindings: false,
    canHaveChildren: false,
    defaultEvent: 'OnItemClick',
    designerAction: 'menu-configurator',
    disposeWithDocument: true,
    defaultBounds: { width: 240, height: 420 },
    defaults: { configuration, visible: true, enabled: true, offsetX: 0, offsetY: 0 },
    styleDependencies: ['WebMenu'],
    styleEditor: menuStyleEditor,
    properties: [
      ...geometry
        .filter(({ name }) => ['name', 'width', 'height', 'visible', 'enabled'].includes(name))
        .map((property) =>
          property.name === 'height' ? { ...property, label: 'Maximum height' } : property,
        ),
      {
        name: 'offsetX',
        label: 'Offset X',
        type: 'number',
        category: 'Size & position',
        source: 'props',
        defaultValue: 0,
        description: 'Horizontal offset in pixels. Positive values move the menu right.',
      },
      {
        name: 'offsetY',
        label: 'Offset Y',
        type: 'number',
        category: 'Size & position',
        source: 'props',
        defaultValue: 0,
        description: 'Vertical offset in pixels. Positive values move the menu down.',
      },
      {
        name: 'configuration',
        label: 'Floating Menu configuration',
        type: 'floating-menu-config',
        category: 'Menu',
        source: 'props',
        designerAction: 'menu-configurator',
        defaultValue: configuration,
        description: 'Edit the anchor, items, submenus and appearance.',
        validateValue: (value) => {
          try {
            parseWebFloatingMenuConfiguration(value);
            return true;
          } catch {
            return false;
          }
        },
      },
    ],
    events,
  };
}
