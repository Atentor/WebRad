import type { ReactElement } from 'react';

import type { ReportAlignment } from '@webrad/designer';
import { Icon } from './Icon';

const alignmentTools = [
  ['left', 'align-horizontal-justify-start', 'Align left'],
  ['center', 'align-horizontal-justify-center', 'Center horizontally'],
  ['right', 'align-horizontal-justify-end', 'Align right'],
  ['top', 'align-vertical-justify-start', 'Align top'],
  ['middle', 'align-vertical-justify-center', 'Center vertically'],
  ['bottom', 'align-vertical-justify-end', 'Align bottom'],
  ['fill', 'move-horizontal', 'Fit container width'],
  ['fillHeight', 'move-vertical', 'Fit container height'],
] as const;

export function ReportArrangeTools({
  active,
  snap,
  rulers,
  onSnap,
  onRulers,
  onAlign,
}: {
  readonly active: boolean;
  readonly snap: boolean;
  readonly rulers: boolean;
  readonly onSnap: () => void;
  readonly onRulers: () => void;
  readonly onAlign: (alignment: ReportAlignment) => void;
}): ReactElement {
  return (
    <div className="wr-report-arrange" role="group" aria-label="Position in container">
      {alignmentTools.map(([key, icon, title]) => (
        <button
          type="button"
          key={key}
          aria-label={title}
          title={key === 'fill' || key === 'fillHeight' ? title : title + ' within container'}
          disabled={!active}
          onClick={() => onAlign(key)}
        >
          <Icon name={icon} />
        </button>
      ))}
      <span />
      <button
        type="button"
        title="Show millimetre rulers"
        aria-label="Report rulers"
        aria-pressed={rulers}
        onClick={onRulers}
      >
        <Icon name="ruler" />
      </button>
      <button
        type="button"
        title="Snap to the 8 px grid"
        aria-label="Report snapping"
        aria-pressed={snap}
        onClick={onSnap}
      >
        <Icon name="magnet" />
      </button>
    </div>
  );
}

export function ReportRuler({
  size,
  scale,
  vertical = false,
}: {
  readonly size: number;
  readonly scale: number;
  readonly vertical?: boolean;
}): ReactElement {
  const step = scale >= 2.4 ? 10 : scale >= 1.4 ? 20 : 50;
  return (
    <div className={vertical ? 'wr-report-rule is-vertical' : 'wr-report-rule'} aria-hidden="true">
      {Array.from({ length: Math.ceil((size / step) * 5) }, (_, index) => {
        const value = (index * step) / 5;
        return (
          <span key={index} style={vertical ? { top: value * scale } : { left: value * scale }}>
            {index % 5 === 0 ? value : null}
          </span>
        );
      })}
    </div>
  );
}
