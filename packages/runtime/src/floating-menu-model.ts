import {
  createDefaultWebMenuConfiguration,
  parseWebMenuConfiguration,
  type WebMenuConfiguration,
} from './menu-model.js';

export interface WebFloatingMenuConfiguration extends Omit<
  WebMenuConfiguration,
  | 'user'
  | 'collapsible'
  | 'collapsed'
  | 'reserveSpace'
  | 'mobileBreakpoint'
  | 'mobileIconPosition'
  | 'drawerWidth'
  | 'drawerSide'
> {
  readonly anchorComponentId: string;
  readonly anchorColumnId: string;
}

export function floatingMenuConfigurationFromMenu(
  menu: WebMenuConfiguration,
  anchorComponentId = '',
  anchorColumnId = '',
): WebFloatingMenuConfiguration {
  return {
    schemaVersion: menu.schemaVersion,
    orientation: menu.orientation,
    accessibleLabel: menu.accessibleLabel,
    accordion: menu.accordion,
    searchable: menu.searchable,
    themeToggle: menu.themeToggle,
    searchMode: menu.searchMode,
    searchPlaceholder: menu.searchPlaceholder,
    emptyText: menu.emptyText,
    footerText: menu.footerText,
    selectedItemId: menu.selectedItemId,
    closeOnSelect: menu.closeOnSelect,
    brand: menu.brand,
    appearance: menu.appearance,
    items: menu.items,
    anchorComponentId,
    anchorColumnId,
  };
}

export function createDefaultWebFloatingMenuConfiguration(): WebFloatingMenuConfiguration {
  const menu = createDefaultWebMenuConfiguration();
  return floatingMenuConfigurationFromMenu({
    ...menu,
    accessibleLabel: 'Floating menu',
    brand: { ...menu.brand, visible: false },
    themeToggle: false,
    items: [{ id: 'action', label: 'Action' }],
  });
}

export function floatingMenuContentConfiguration(
  configuration: WebFloatingMenuConfiguration,
): WebMenuConfiguration {
  const menu = Object.fromEntries(
    Object.entries(configuration).filter(
      ([key]) => key !== 'anchorComponentId' && key !== 'anchorColumnId',
    ),
  );
  return {
    ...createDefaultWebMenuConfiguration(),
    ...menu,
    collapsible: false,
    collapsed: false,
    reserveSpace: false,
    mobileBreakpoint: 0,
  };
}

export function parseWebFloatingMenuConfiguration(value: unknown): WebFloatingMenuConfiguration {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new TypeError('Invalid Floating Menu configuration: expected an object.');
  const input = value as Record<string, unknown>;
  const defaults = createDefaultWebFloatingMenuConfiguration();
  const unknownKey = Object.keys(input).find((key) => !Object.hasOwn(defaults, key));
  if (unknownKey !== undefined)
    throw new TypeError(`Invalid Floating Menu configuration: ${unknownKey} is unknown.`);
  const { anchorComponentId, anchorColumnId, ...content } = input;
  if (
    typeof anchorComponentId !== 'string' ||
    typeof anchorColumnId !== 'string' ||
    (anchorColumnId !== '' && anchorComponentId === '')
  )
    throw new TypeError('Invalid Floating Menu anchor.');
  const menu = parseWebMenuConfiguration({
    ...floatingMenuContentConfiguration(defaults),
    ...content,
  });
  return floatingMenuConfigurationFromMenu(menu, anchorComponentId, anchorColumnId);
}
