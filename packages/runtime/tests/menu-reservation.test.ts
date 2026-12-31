// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import { applyRuntimeLayout, type RuntimeLayoutNode } from '../src/layout.js';
import { createDefaultWebMenuConfiguration, parseWebMenuConfiguration } from '../src/menu-model.js';
import {
  bindMenuSpaceReservation,
  combineReservedSpace,
  menuReservedSpace,
} from '../src/menu-reservation.js';
import { WebMenu } from '../src/menu.js';

const box = {
  orientation: 'vertical',
  mobile: false,
  horizontalAnchor: 'left',
  verticalAnchor: 'top',
  width: 288,
  height: 640,
  marginTop: 1,
  marginRight: 2,
  marginBottom: 3,
  marginLeft: 4,
} as const;
const none = { top: 0, right: 0, bottom: 0, left: 0 };

const pageRoot: RuntimeLayoutNode = {
  type: 'WebPage',
  bounds: { x: 0, y: 0, width: 1200, height: 700 },
  layout: {
    container: {
      mode: 'column',
      gap: 0,
      paddingTop: 0,
      paddingRight: 0,
      paddingBottom: 0,
      paddingLeft: 0,
      justifyContent: 'start',
      alignItems: 'stretch',
      wrap: false,
    },
    item: {
      width: 'stretch',
      height: 'stretch',
      minWidth: 0,
      maxWidth: null,
      minHeight: 0,
      maxHeight: null,
      grow: 0,
      shrink: true,
      alignSelf: 'auto',
      horizontalAnchor: 'start',
      verticalAnchor: 'start',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    },
  },
};

describe('menu reserved page space', () => {
  it('reserves the docked edge, including margins', () => {
    expect(menuReservedSpace(box)).toEqual({ ...none, left: 294 });
    expect(menuReservedSpace({ ...box, horizontalAnchor: 'right' })).toEqual({
      ...none,
      right: 294,
    });
    expect(menuReservedSpace({ ...box, orientation: 'horizontal', height: 80 })).toEqual({
      ...none,
      top: 84,
    });
    expect(
      menuReservedSpace({ ...box, mobile: true, verticalAnchor: 'bottom', height: 48 }),
    ).toEqual({ ...none, bottom: 52 });
  });

  it('reserves nothing for centered or unrendered menus', () => {
    expect(menuReservedSpace({ ...box, horizontalAnchor: 'center' })).toEqual(none);
    expect(menuReservedSpace({ ...box, width: 0 })).toEqual(none);
  });

  it('keeps the largest reservation per edge', () => {
    expect(
      combineReservedSpace([
        { ...none, left: 288 },
        { ...none, left: 72, top: 80 },
      ]),
    ).toEqual({ ...none, left: 288, top: 80 });
  });

  it('is off by default and accepts saved configurations without the key', () => {
    const saved: Record<string, unknown> = { ...createDefaultWebMenuConfiguration() };
    expect(saved.reserveSpace).toBe(false);
    delete saved.reserveSpace;
    expect(parseWebMenuConfiguration(saved).reserveSpace).toBe(false);
    expect(() => parseWebMenuConfiguration({ ...saved, reserveSpace: 'yes' })).toThrow(
      'reserveSpace',
    );
  });

  it('insets content inside the page root only while the menu reserves space', () => {
    const root = document.createElement('div');
    const element = document.createElement('div');
    document.body.append(root, element);
    Object.defineProperties(element, {
      offsetWidth: { value: 288 },
      offsetHeight: { value: 640 },
    });
    applyRuntimeLayout(root, pageRoot, undefined, { isPageRoot: true });
    const menu = new WebMenu(element, {
      viewportWidth: 1200,
    });
    menu.reserveSpace = true;

    const dispose = bindMenuSpaceReservation(root, [{ owner: element, menu }]);
    expect(root.style.paddingLeft).toBe('288px');
    expect(root.style.width).toBe('100%');

    // A later layout pass must keep the reservation.
    applyRuntimeLayout(root, pageRoot, undefined, { isPageRoot: true });
    expect(root.style.paddingLeft).toBe('288px');

    menu.reserveSpace = false;
    window.dispatchEvent(new Event('resize'));
    expect(root.style.paddingLeft).toBe('0px');
    expect(root.style.width).toBe('100%');

    dispose();
    menu.dispose();
    document.body.replaceChildren();
  });
});
