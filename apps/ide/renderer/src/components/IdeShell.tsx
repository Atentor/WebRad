import {
  useCallback,
  useId,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
} from 'react';
import { WORKBENCH_RESIZE_END } from './workbench-resize';

interface IdeShellProps {
  activity: ReactNode;
  explorer: ReactNode;
  palette: ReactNode;
  editor: ReactNode;
  inspector: ReactNode;
  bottom: ReactNode;
  bottomMinimumHeight?: number;
}

const RAIL_DIVIDER_HEIGHT = 7;

type ResizeTarget = 'left' | 'right' | 'bottom' | 'rail';

interface ResizeRange {
  value: number;
  minimum: number;
  maximum: number;
  apply: (value: number) => void;
}

interface ResizeSession extends ResizeRange {
  target: ResizeTarget;
  pointerId: number;
  startX: number;
  startY: number;
  pendingValue: number;
  capture: HTMLDivElement;
}

function movesHorizontally(target: ResizeTarget): boolean {
  return target === 'left' || target === 'right';
}

function resizeDirection(target: ResizeTarget): number {
  return target === 'right' || target === 'bottom' ? -1 : 1;
}

function pointerResizeValue(
  session: ResizeSession,
  event: { clientX: number; clientY: number },
): number {
  const delta = movesHorizontally(session.target)
    ? event.clientX - session.startX
    : event.clientY - session.startY;
  const value = session.value + delta * resizeDirection(session.target);
  return Math.min(session.maximum, Math.max(session.minimum, value));
}

export function IdeShell({
  activity,
  explorer,
  palette,
  editor,
  inspector,
  bottom,
  bottomMinimumHeight = 96,
}: IdeShellProps): ReactElement {
  const [leftWidth, setLeftWidth] = useState(250);
  const [rightWidth, setRightWidth] = useState(360);
  const [bottomHeight, setBottomHeight] = useState(188);
  const [treeRatio, setTreeRatio] = useState(0.5);
  const treeId = useId();
  const visibleBottomHeight = Math.max(bottomHeight, bottomMinimumHeight);
  const resize = useRef<ResizeSession | null>(null);
  const resizeFrame = useRef<number | undefined>(undefined);
  const workbenchRef = useRef<HTMLDivElement>(null);
  const [workbenchWidth, setWorkbenchWidth] = useState(() => window.innerWidth);
  const [workbenchHeight, setWorkbenchHeight] = useState(() => window.innerHeight);
  const availableSidebarWidth = Math.max(
    inspector ? 400 : 180,
    workbenchWidth - 40 - 240 - (inspector ? 2 : 1),
  );
  const visibleRightWidth = inspector ? Math.min(rightWidth, availableSidebarWidth - 180) : 0;
  const visibleLeftWidth = Math.min(leftWidth, availableSidebarWidth - visibleRightWidth);
  const leftResizeMaximum = Math.min(420, availableSidebarWidth - visibleRightWidth);
  const rightResizeMaximum = Math.min(440, availableSidebarWidth - visibleLeftWidth);
  const hasInspector = Boolean(inspector);
  const hasBottom = Boolean(bottom);
  const hasPalette = Boolean(palette);

  // The left rail spans every workbench row, including the Output dock.
  const railSpace = Math.max(1, Math.round(workbenchHeight) - RAIL_DIVIDER_HEIGHT);
  const railMinimum = Math.min(150, Math.floor(railSpace / 2));
  const railMaximum = railSpace - railMinimum;
  const treeHeight = Math.max(
    railMinimum,
    Math.min(railMaximum, Math.round(railSpace * treeRatio)),
  );
  const ranges: Record<ResizeTarget, ResizeRange> = {
    left: {
      value: visibleLeftWidth,
      minimum: 180,
      maximum: leftResizeMaximum,
      apply: setLeftWidth,
    },
    right: {
      value: visibleRightWidth,
      minimum: 220,
      maximum: rightResizeMaximum,
      apply: setRightWidth,
    },
    bottom: {
      value: visibleBottomHeight,
      minimum: bottomMinimumHeight,
      maximum: 360,
      apply: setBottomHeight,
    },
    rail: {
      value: treeHeight,
      minimum: railMinimum,
      maximum: railMaximum,
      apply: (value) => setTreeRatio(value === treeHeight ? treeRatio : value / railSpace),
    },
  };

  const endResize = useCallback((commit = true): void => {
    const session = resize.current;
    if (session === null) return;
    resize.current = null;
    if (resizeFrame.current !== undefined) {
      window.cancelAnimationFrame(resizeFrame.current);
      resizeFrame.current = undefined;
    }
    if (commit) session.apply(session.pendingValue);
    const workbench = workbenchRef.current;
    if (session.target === 'rail') {
      delete session.capture.dataset.dragging;
    } else if (workbench !== null) {
      delete workbench.dataset.resizing;
      // Consumers schedule their final measurements after React commits the grid.
      workbench.dispatchEvent(new Event(WORKBENCH_RESIZE_END));
    }
    if (session.capture.hasPointerCapture(session.pointerId)) {
      session.capture.releasePointerCapture(session.pointerId);
    }
    if (session.capture.ownerDocument.activeElement === session.capture) {
      session.capture.blur();
    }
  }, []);

  const finishResize = useCallback(
    (event: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY' | 'type'>): void => {
      const session = resize.current;
      if (session?.pointerId !== event.pointerId) return;
      // Pointer-up can arrive before the last queued animation frame.
      if (event.type === 'pointerup') session.pendingValue = pointerResizeValue(session, event);
      endResize();
    },
    [endResize],
  );

  useEffect(() => {
    const finish = (): void => endResize();
    const onVisibilityChange = (): void => {
      if (document.hidden) endResize();
    };
    window.addEventListener('blur', finish);
    window.addEventListener('pointerup', finishResize, true);
    window.addEventListener('pointercancel', finishResize, true);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('blur', finish);
      window.removeEventListener('pointerup', finishResize, true);
      window.removeEventListener('pointercancel', finishResize, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      endResize(false);
    };
  }, [endResize, finishResize, hasInspector, hasBottom, hasPalette]);

  useEffect(() => {
    const workbench = workbenchRef.current;
    if (workbench === null) return;
    const measure = (): void => {
      const { width, height } = workbench.getBoundingClientRect();
      setWorkbenchWidth(width > 0 ? width : window.innerWidth);
      setWorkbenchHeight(height > 0 ? height : window.innerHeight);
    };
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (rect && rect.width > 0) setWorkbenchWidth(rect.width);
            if (rect && rect.height > 0) setWorkbenchHeight(rect.height);
          });
    observer?.observe(workbench);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const beginResize = (target: ResizeTarget, event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0 || resize.current !== null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resize.current = {
      ...ranges[target],
      target,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pendingValue: ranges[target].value,
      capture: event.currentTarget,
    };
    if (target === 'rail') event.currentTarget.dataset.dragging = 'true';
    else if (workbenchRef.current !== null) workbenchRef.current.dataset.resizing = target;
  };

  const continueResize = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const session = resize.current;
      if (!session || session.pointerId !== event.pointerId) return;
      // Recover if the host missed a release outside the window.
      if (event.buttons === 0) {
        endResize();
        return;
      }
      const value = pointerResizeValue(session, event);
      if (value === session.pendingValue) return;
      session.pendingValue = value;
      if (resizeFrame.current !== undefined) return;
      resizeFrame.current = window.requestAnimationFrame(() => {
        resizeFrame.current = undefined;
        if (resize.current === session) session.apply(session.pendingValue);
      });
    },
    [endResize],
  );

  const resizeHandlers = {
    onPointerMove: continueResize,
    onPointerUp: finishResize,
    onPointerCancel: finishResize,
    onLostPointerCapture: finishResize,
  };

  const resizeWithKeyboard = (target: ResizeTarget, event: KeyboardEvent<HTMLDivElement>): void => {
    if (target === 'rail' && event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      setTreeRatio(0.5);
      return;
    }
    const horizontal = movesHorizontally(target);
    const decrease = horizontal ? 'ArrowLeft' : 'ArrowUp';
    const increase = horizontal ? 'ArrowRight' : 'ArrowDown';
    if (![decrease, increase, 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const { value, minimum, maximum, apply } = ranges[target];
    const direction = (event.key === increase ? 1 : -1) * resizeDirection(target);
    const next =
      event.key === 'Home'
        ? minimum
        : event.key === 'End'
          ? maximum
          : value + direction * (event.shiftKey ? 40 : 10);
    apply(Math.min(maximum, Math.max(minimum, next)));
  };

  const splitterProps = (target: ResizeTarget) => ({
    tabIndex: 0,
    'aria-valuemin': ranges[target].minimum,
    'aria-valuemax': ranges[target].maximum,
    'aria-valuenow': Math.round(ranges[target].value),
    'aria-valuetext': `${Math.round(ranges[target].value)} pixels`,
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => resizeWithKeyboard(target, event),
  });

  return (
    <div className="wr-ide-shell">
      <div
        className="wr-workbench"
        ref={workbenchRef}
        style={{
          gridTemplateColumns: [
            '40px',
            String(visibleLeftWidth) + 'px',
            '1px',
            'minmax(240px, 1fr)',
            inspector ? '1px ' + String(visibleRightWidth) + 'px' : '0px 0px',
          ].join(' '),
          gridTemplateRows: bottom
            ? 'minmax(0, 1fr) 1px ' + String(visibleBottomHeight) + 'px'
            : 'minmax(0, 1fr) 0px 0px',
        }}
      >
        {activity}
        <aside
          className={palette ? 'wr-left-rail' : 'wr-left-rail wr-left-rail-single'}
          style={{
            gridTemplateRows: palette
              ? `minmax(0, ${treeHeight}fr) ${RAIL_DIVIDER_HEIGHT}px minmax(0, ${railSpace - treeHeight}fr)`
              : undefined,
          }}
        >
          <div id={treeId} className="wr-left-section wr-explorer-slot">
            {explorer}
          </div>
          {palette && (
            <>
              <div
                className="wr-horizontal-divider"
                role="separator"
                aria-label="Resize tree and palette"
                aria-controls={treeId}
                aria-orientation="horizontal"
                aria-keyshortcuts="ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown Home End Enter"
                title="Drag to resize. Double-click or press Enter to split evenly."
                onDoubleClick={() => setTreeRatio(0.5)}
                {...splitterProps('rail')}
                onPointerDown={(event) => beginResize('rail', event)}
                {...resizeHandlers}
              />
              <div className="wr-left-section wr-palette-slot">{palette}</div>
            </>
          )}
        </aside>
        <div
          className="wr-splitter wr-splitter-vertical wr-splitter-left"
          role="separator"
          aria-label="Resize elements sidebar"
          aria-orientation="vertical"
          {...splitterProps('left')}
          onPointerDown={(event) => beginResize('left', event)}
          {...resizeHandlers}
        />
        <main className="wr-editor-slot">{editor}</main>
        {inspector && (
          <>
            <div
              className="wr-splitter wr-splitter-vertical wr-splitter-right"
              role="separator"
              aria-label="Resize inspector"
              aria-orientation="vertical"
              {...splitterProps('right')}
              onPointerDown={(event) => beginResize('right', event)}
              {...resizeHandlers}
            />
            <aside className="wr-inspector-slot">
              <div className="wr-right-section wr-object-inspector-slot">{inspector}</div>
            </aside>
          </>
        )}
        {bottom && (
          <>
            <div
              className="wr-splitter wr-splitter-horizontal"
              role="separator"
              aria-label="Resize output"
              aria-orientation="horizontal"
              {...splitterProps('bottom')}
              onPointerDown={(event) => beginResize('bottom', event)}
              {...resizeHandlers}
            />
            <section className="wr-bottom-slot">{bottom}</section>
          </>
        )}
      </div>
    </div>
  );
}
