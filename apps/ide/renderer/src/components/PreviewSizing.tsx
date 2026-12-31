import { DESIGNER_VIEWPORTS, type DesignerViewportName } from '@webrad/designer';
import { useEffect, useRef, useState, type PointerEvent, type ReactElement } from 'react';

type Axis = 'width' | 'height';
type Dimensions = Record<Axis, number | null>;
export type PreviewViewport = DesignerViewportName | Dimensions;

export function previewDimensions(viewport: PreviewViewport): Dimensions {
  return typeof viewport === 'string'
    ? { width: DESIGNER_VIEWPORTS[viewport].width, height: null }
    : viewport;
}

const MAX_SIZE = 9999;

export function PreviewDimension({
  axis,
  value,
  onChange,
}: {
  axis: Axis;
  value: number;
  onChange: (value: number) => void;
}): ReactElement {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      aria-label={`Preview ${axis} in pixels`}
      type="text"
      inputMode="numeric"
      maxLength={4}
      value={draft ?? (value || '')}
      placeholder="Auto"
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        if (/^\d*$/.test(event.currentTarget.value)) setDraft(event.currentTarget.value);
      }}
      onBlur={() => {
        const next = Number(draft);
        if (next > 0 && next <= MAX_SIZE && next !== value) onChange(next);
        setDraft(null);
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          const step = (event.shiftKey ? 10 : 1) * (event.key === 'ArrowUp' ? 1 : -1);
          setDraft(null);
          onChange(Math.max(1, Math.min(MAX_SIZE, Number(event.currentTarget.value) + step)));
        }
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          event.preventDefault();
          setDraft(null);
          event.currentTarget.select();
        }
      }}
    />
  );
}

const handles = ['left', 'right', 'bottom', 'bottom-left', 'bottom-right'] as const;
type Edge = (typeof handles)[number];
interface Drag {
  pointerId: number;
  x: number;
  y: number;
  width: number;
  height: number;
  maxWidth: number;
  maxHeight: number;
  initial: PreviewViewport;
  edge: Edge;
}

function dragSize(initial: number, delta: number, minimum: number, available: number): number {
  // Keep an explicitly entered size outside the drag range from jumping on the first move.
  const lower = Math.min(minimum, initial);
  const upper = Math.max(initial, available);
  return Math.max(lower, Math.min(upper, Math.round(initial + delta)));
}

export function PreviewResizeHandles({
  viewport,
  onChange,
}: {
  viewport: PreviewViewport;
  onChange: (value: PreviewViewport) => void;
}): ReactElement {
  const drag = useRef<Drag | null>(null);
  const [edge, setEdge] = useState<Edge | null>(null);
  function finish(): void {
    drag.current = null;
    setEdge(null);
  }
  useEffect(() => {
    if (!edge) return;
    const cancel = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !drag.current) return;
      event.preventDefault();
      onChange(drag.current.initial);
      finish();
    };
    window.addEventListener('keydown', cancel, true);
    window.addEventListener('blur', finish);
    return () => {
      window.removeEventListener('keydown', cancel, true);
      window.removeEventListener('blur', finish);
    };
  }, [edge, onChange]);

  function begin(event: PointerEvent<HTMLDivElement>, handle: Edge): void {
    if (event.button !== 0 || !event.isPrimary || drag.current) return;
    const frame = event.currentTarget.parentElement;
    const host = frame?.parentElement;
    const surface = frame?.querySelector<HTMLElement>('.wr-preview-viewport');
    if (!frame || !host || !surface) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: surface.clientWidth,
      height: surface.clientHeight,
      maxWidth: host.clientWidth - (frame.clientWidth - surface.clientWidth),
      maxHeight: host.clientHeight - (frame.clientHeight - surface.clientHeight),
      initial: viewport,
      edge: handle,
    };
    setEdge(handle);
  }

  function move(event: PointerEvent<HTMLDivElement>): void {
    const start = drag.current;
    if (!start || start.pointerId !== event.pointerId) return;
    // The two sides move symmetrically around the center. The top stays anchored.
    const dx = (event.clientX - start.x) * (start.edge.endsWith('left') ? -1 : 1);
    const dy = event.clientY - start.y;
    const width = start.edge === 'bottom'
      ? start.width
      : dragSize(start.width, dx * 2, 160, start.maxWidth);
    const height = start.edge.startsWith('bottom')
      ? dragSize(start.height, dy, 100, start.maxHeight)
      : start.height;
    if (width === start.width && height === start.height) {
      onChange(start.initial);
      return;
    }
    const initial = previewDimensions(start.initial);
    onChange({
      width: width === start.width ? initial.width : width,
      height: height === start.height ? initial.height : height,
    });
  }

  return (
    <>
      {handles.map((handle) => (
        <div
          key={handle}
          aria-hidden="true"
          className="wr-preview-handle"
          data-edge={handle}
          data-dragging={edge === handle || undefined}
          title="Drag to resize. Double-click to fit the available space."
          onPointerDown={(event) => begin(event, handle)}
          onPointerMove={move}
          onLostPointerCapture={finish}
          onDoubleClick={() => onChange('desktop')}
        />
      ))}
    </>
  );
}
