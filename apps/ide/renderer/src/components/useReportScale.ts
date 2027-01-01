import { useLayoutEffect, useRef, useState } from 'react';
import { REPORT_CANVAS_PIXELS_PER_MM } from '@webrad/designer';

/** A zero zoom follows the viewport. The document always keeps its original millimetres. */
export function useReportScale(zoom: number, paperWidth: number) {
  const viewport = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node || zoom !== 0) return;
    const measure = (): void => {
      const css = getComputedStyle(node);
      setAvailable(
        Math.max(
          0,
          node.clientWidth -
            (parseFloat(css.paddingLeft) || 0) -
            (parseFloat(css.paddingRight) || 0) -
            2,
        ),
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [zoom]);
  const scale =
    zoom === 0 && available > 0
      ? available / paperWidth
      : REPORT_CANVAS_PIXELS_PER_MM * (zoom || 1);
  return { viewport, scale };
}
