import { DESIGNER_VIEWPORTS, type DesignerViewportName } from '@webrad/designer';
import type { ReactElement } from 'react';
import { Icon } from './Icon';

import { DESIGNER_ZOOM_LEVELS } from './designer-zoom';

export interface DesignerMetrics {
  pageId: string;
  viewport: DesignerViewportName;
  width: number;
  scale: number;
  fitScale: number;
  overflow: readonly { id: string; left: number; right: number }[];
}

interface DesignerViewControlsProps {
  metrics: DesignerMetrics;
  zoom: number | 'fit';
  onZoomChange: (zoom: number | 'fit') => void;
  onOpenResponsive: () => void;
}

export function DesignerViewControls({
  metrics,
  zoom,
  onZoomChange,
  onOpenResponsive,
}: DesignerViewControlsProps): ReactElement {
  const { viewport, width, scale, fitScale, overflow } = metrics;
  const label = DESIGNER_VIEWPORTS[viewport].label;
  const preview = `${label} · ${Math.round(width)} px`;
  const fitting = zoom === 'fit';
  const alreadyFits = !fitting && scale === fitScale;
  const percent =
    scale < 1 && scale >= 0.995
      ? `${Math.floor(scale * 1000) / 10}%`
      : `${Math.round(scale * 100)}%`;
  const fitHint = fitting
    ? `Automatically fitting the page to the canvas at ${percent}. Choose a zoom level to stop fitting.`
    : alreadyFits
      ? `The page already fits at ${percent}. Choose a zoom level to change its size.`
      : 'Fit the page to the available width, up to 100%';
  const warning = overflow.length ? ` · Outside preview width (${overflow.length})` : '';
  return (
    <div className="wr-designer-view-controls">
      <button
        type="button"
        className="wr-designer-view-width"
        title={`Open Responsive · ${preview}${warning}`}
        aria-label={`Open Responsive · ${preview}${warning}`}
        onClick={onOpenResponsive}
      >
        <span>{label}</span>
        <strong>{Math.round(width)} px</strong>
        {overflow.length > 0 && <Icon name="warning" />}
      </button>
      <div role="group" aria-label="Canvas view">
        <button
          type="button"
          aria-label="Fit to width"
          aria-description={fitHint}
          aria-pressed={fitting}
          title={fitHint}
          disabled={alreadyFits || fitting}
          onClick={() => onZoomChange('fit')}
        >
          <Icon name={alreadyFits ? 'check' : 'move-horizontal'} />
          <span>{alreadyFits ? 'Page fits' : 'Fit to width'}</span>
        </button>
        <select
          aria-label="Canvas zoom"
          title="Canvas zoom · 100% restores actual size"
          value={zoom}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (value !== 'fit') onZoomChange(Number(value));
          }}
        >
          {fitting && (
            <option value="fit" disabled>
              Fit {percent}
            </option>
          )}
          {DESIGNER_ZOOM_LEVELS.map((value) => (
            <option key={value} value={value}>
              {value}%
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
