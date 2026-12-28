import { setRuntimeLayoutProjection } from './layout.js';
import type { WebMenu } from './menu.js';
import { reservedSpaces, type RuntimeReservedSpace } from './reserved-space.js';

export interface MenuReservationInput {
  readonly orientation: 'vertical' | 'horizontal';
  /** The mobile navigation bar spans the page, like a horizontal menu. */
  readonly mobile: boolean;
  readonly horizontalAnchor: string;
  readonly verticalAnchor: string;
  /** Effective menu box in CSS pixels, after collapse and size constraints. */
  readonly width: number;
  readonly height: number;
  readonly marginTop: number;
  readonly marginRight: number;
  readonly marginBottom: number;
  readonly marginLeft: number;
}

const NO_SPACE: RuntimeReservedSpace = { top: 0, right: 0, bottom: 0, left: 0 };

/** Page edge occupied by one docked menu. Centered menus overlay the page and reserve nothing. */
export function menuReservedSpace(input: MenuReservationInput): RuntimeReservedSpace {
  if (input.width <= 0 || input.height <= 0) return NO_SPACE;
  if (input.mobile || input.orientation === 'horizontal') {
    const size = input.marginTop + input.height + input.marginBottom;
    if (input.verticalAnchor === 'top') return { ...NO_SPACE, top: size };
    if (input.verticalAnchor === 'bottom') return { ...NO_SPACE, bottom: size };
    return NO_SPACE;
  }
  const size = input.marginLeft + input.width + input.marginRight;
  if (input.horizontalAnchor === 'left') return { ...NO_SPACE, left: size };
  if (input.horizontalAnchor === 'right') return { ...NO_SPACE, right: size };
  return NO_SPACE;
}

/** Menus docked to the same edge overlap each other, so the largest one wins. */
export function combineReservedSpace(
  spaces: readonly RuntimeReservedSpace[],
): RuntimeReservedSpace {
  return spaces.reduce(
    (total, space) => ({
      top: Math.max(total.top, space.top),
      right: Math.max(total.right, space.right),
      bottom: Math.max(total.bottom, space.bottom),
      left: Math.max(total.left, space.left),
    }),
    NO_SPACE,
  );
}

export interface MenuReservationEntry {
  /** The positioned box: the Menu itself or its reusable placement. */
  readonly owner: HTMLElement;
  readonly menu: WebMenu;
}

/** Keep the page root clear of every mounted menu that reserves space. */
export function bindMenuSpaceReservation(
  root: HTMLElement,
  entries: readonly MenuReservationEntry[],
): () => void {
  if (entries.length === 0) return () => undefined;
  const view = root.ownerDocument.defaultView;
  let applied = NO_SPACE;
  const measure = ({ owner, menu }: MenuReservationEntry): RuntimeReservedSpace => {
    if (!menu.reserveSpace) return NO_SPACE;
    const margin = (name: 'marginTop' | 'marginRight' | 'marginBottom' | 'marginLeft'): number =>
      Number.parseFloat(owner.style[name]) || 0;
    return menuReservedSpace({
      orientation: menu.orientation,
      mobile: menu.isMobile,
      horizontalAnchor:
        owner.dataset.webradFloatingHorizontalAnchor ?? menu.floatingHorizontalAnchor,
      verticalAnchor: owner.dataset.webradFloatingVerticalAnchor ?? menu.floatingVerticalAnchor,
      width: owner.offsetWidth,
      height: owner.offsetHeight,
      marginTop: margin('marginTop'),
      marginRight: margin('marginRight'),
      marginBottom: margin('marginBottom'),
      marginLeft: margin('marginLeft'),
    });
  };
  const update = (): void => {
    const next = combineReservedSpace(entries.map(measure));
    if (
      next.top === applied.top &&
      next.right === applied.right &&
      next.bottom === applied.bottom &&
      next.left === applied.left
    )
      return;
    applied = next;
    reservedSpaces.set(root, next);
    // Reapply the page root layout with the new reservation.
    setRuntimeLayoutProjection(root, (node) => node);
  };
  const resizeObserver =
    view?.ResizeObserver === undefined ? undefined : new view.ResizeObserver(update);
  const mutationObserver =
    view?.MutationObserver === undefined ? undefined : new view.MutationObserver(update);
  for (const { owner, menu } of entries) {
    resizeObserver?.observe(owner);
    for (const target of new Set([owner, menu.element]))
      mutationObserver?.observe(target, { attributes: true });
  }
  view?.addEventListener('resize', update);
  update();
  return () => {
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();
    view?.removeEventListener('resize', update);
  };
}
