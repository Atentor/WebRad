/** Page edges, in CSS pixels, kept free for docked navigation. */
export interface RuntimeReservedSpace {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** Internal state shared by the page layout and docked menus; not part of the public API. */
export const reservedSpaces = new WeakMap<HTMLElement, RuntimeReservedSpace>();
