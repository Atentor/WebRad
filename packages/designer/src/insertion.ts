import type { Bounds } from '@webrad/project-model';
import { snapPoint, type Point } from './geometry.js';

/** Shared by the insertion preview and the command that creates the component. */
export function projectInsertionBounds(
  point: Point,
  size: Pick<Bounds, 'width' | 'height'>,
  parentSize: Pick<Bounds, 'width' | 'height'>,
  gridSize?: number,
): Bounds {
  const snapped = gridSize === undefined ? point : snapPoint(point, gridSize);
  return {
    x: Math.max(0, Math.min(snapped.x, parentSize.width - size.width)),
    y: Math.max(0, Math.min(snapped.y, parentSize.height - size.height)),
    width: size.width,
    height: size.height,
  };
}

export interface PalettePlacement {
  bounds: Bounds;
  issue?: 'oversize' | 'overlap';
}

/** Auto-placement only. A pointer drop always keeps its requested position. */
export function planPaletteInsertion(
  size: Pick<Bounds, 'width' | 'height'>,
  parent: Pick<Bounds, 'width' | 'height'>,
  siblings: readonly Bounds[],
  gridSize?: number,
): PalettePlacement {
  const center = projectInsertionBounds(
    {
      x: Math.round((parent.width - size.width) / 2),
      y: Math.round((parent.height - size.height) / 2),
    },
    size,
    parent,
    gridSize,
  );
  const maxX = parent.width - size.width;
  const maxY = parent.height - size.height;
  const step = gridSize ?? 1;
  const align = (value: number): number => Math.ceil(value / step) * step;
  const nextSlot = (value: number, limit: number): number =>
    value > limit ? value : Math.min(align(value), limit);
  const blocks = siblings.filter((box) => box.width > 0 && box.height > 0);
  if (maxX >= 0 && maxY >= 0) {
    const sorted = blocks.slice().sort((a, b) => a.x - b.x);
    // A free row can begin at the top or just below an existing box. Skip
    // occupied intervals instead of visiting every grid cell on large pages.
    for (const gap of [8, 0]) {
      const rows = new Set([center.y, 0]);
      for (const box of sorted) rows.add(nextSlot(box.y + box.height + gap, maxY));
      let nearest: Bounds | undefined;
      let distance = Infinity;
      for (const y of rows) {
        if (y < 0 || y > maxY || Math.abs(y - center.y) >= distance) continue;
        let x = 0;
        const consider = (right: number): void => {
          if (x > right) return;
          const limit = right === maxX ? right : Math.floor(right / step) * step;
          const left = Math.max(x, Math.min(center.x, limit));
          const delta = Math.abs(left - center.x) + Math.abs(y - center.y);
          if (delta < distance) {
            distance = delta;
            nearest = { ...center, x: left, y };
          }
        };
        for (const box of sorted) {
          if (box.y >= y + size.height + gap || box.y + box.height + gap <= y) continue;
          consider(Math.min(maxX, box.x - size.width - gap));
          x = Math.max(x, nextSlot(box.x + box.width + gap, maxX));
          if (x > maxX) break;
        }
        consider(maxX);
        if (distance === 0) break;
      }
      if (nearest) return { bounds: nearest };
    }
  }

  // Keep the default dimensions. In a crowded host expose a different edge
  // whenever some movement is possible, including one-axis overflow.
  const issue = maxX < 0 || maxY < 0 ? 'oversize' : 'overlap';
  const occupied = new Set(blocks.map(({ x, y }) => `${Math.round(x)}:${Math.round(y)}`));
  const stride = align(12);
  for (let i = 0; i <= blocks.length; i += 1) {
    const offset = i * stride;
    for (const direction of [1, -1]) {
      const bounds = projectInsertionBounds(
        { x: center.x + direction * offset, y: center.y + direction * offset },
        size,
        parent,
        gridSize,
      );
      if (!occupied.has(`${Math.round(bounds.x)}:${Math.round(bounds.y)}`)) {
        return { bounds, issue };
      }
    }
  }
  return { bounds: center, issue };
}
