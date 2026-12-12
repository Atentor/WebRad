import { isWebRadIconName, type WebRadIconName } from '@webrad/runtime/icons';
import { isLucideIconName } from '@webrad/runtime/icon';
import type { ReactElement } from 'react';
import { Icon } from './Icon';

/** Registry metadata aliases keep component glyphs consistent throughout the IDE. */
const COMPONENT_ICON_ALIASES: Readonly<Record<string, WebRadIconName>> = {
  'component-page': 'page',
  'component-panel': 'layout',
  'component-label': 'text',
  'component-edit': 'edit',
  'component-text-area': 'align-left',
  'component-button': 'square',
  'component-check-box': 'check-square',
  'component-combo-box': 'chevron-down',
  'component-image': 'image',
  'component-file-upload': 'upload',
  'component-list-box': 'list',
  'component-popup': 'panel-top',
  'component-api-client': 'globe',
  'component-report-builder': 'page',
  'component-toggle': 'toggle-right',
};

interface ComponentIconProps {
  readonly icon?: string;
}

export function ComponentIcon({ icon }: ComponentIconProps): ReactElement {
  if (icon === 'record-navigator') {
    return (
      <svg
        className="wr-icon"
        data-component-icon={icon}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
        aria-hidden="true"
      >
        <rect x="1.5" y="6" width="21" height="12" rx="2" />
        <path d="M5 9v6 M10 9l-3 3 3 3 M14 9l3 3-3 3 M19 9v6" />
      </svg>
    );
  }
  const name =
    icon !== undefined && (isLucideIconName(icon) || isWebRadIconName(icon))
      ? icon
      : (COMPONENT_ICON_ALIASES[icon ?? ''] ?? 'layers');
  return <Icon name={name} />;
}
