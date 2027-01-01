import { promises as fs } from 'node:fs';
import path from 'node:path';
import { BrowserWindow } from 'electron';
import { compileProjectToMemory } from './compiler-service';
import { popupLayoutEvidence, popupSmokeProject, popupSmokeSources } from './popup-smoke-fixture';
import { runMessageDialogRuntimeSmoke } from './message-dialog-runtime-smoke';
import {
  addPageTabsSmokePages,
  pageTabsSmokeSources,
  runPageTabsRuntimeSmoke,
} from './page-tabs-runtime-smoke';
import { publishPreviewHtml, revokePreview } from './preview-server';
import { trackSmokeRendererHealth } from './smoke-renderer-health';

export async function runPopupLayoutSmoke(
  log: (message: string) => void,
  screenshotPath?: string,
): Promise<void> {
  const started = Date.now();
  const logPhase = (phase: string): void => {
    log(`renderer Popup smoke ${phase}: ${String(Date.now() - started)}ms`);
  };
  logPhase('compile started');
  const project = addPageTabsSmokePages(popupSmokeProject());
  const result = await compileProjectToMemory(project, {
    userSources: { ...popupSmokeSources, ...pageTabsSmokeSources },
  });
  logPhase('compile finished');
  if (!result.success || result.previewHtml === undefined)
    throw new Error(`Popup compilation failed: ${JSON.stringify(result.diagnostics)}`);
  const ownerId = -8;
  const browser = new BrowserWindow({
    show: false,
    width: 363,
    height: 500,
    webPreferences: {
      // This hidden fixture needs the same live frames as the IDE smoke window.
      backgroundThrottling: false,
      offscreen: true,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  const assertHealthy = trackSmokeRendererHealth(browser.webContents);
  try {
    const previewUrl = await publishPreviewHtml(ownerId, result.previewHtml);
    await browser.loadURL(previewUrl);
    logPhase('loaded');
    await browser.webContents.executeJavaScript(
      `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
    );
    logPhase('first frame ready');
    let expectedOpens = 0;
    for (const width of [363, 768, 320]) {
      expectedOpens += 1;
      browser.setContentSize(width, 500);
      const evidence: unknown = await browser.webContents.executeJavaScript(
        `(async () => {
        const dialog = document.querySelector('dialog');
        if (dialog.open) await new Promise(resolve => {
          dialog.addEventListener('close', resolve, { once: true });
          dialog.close();
        });
        document.body.click();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return ${popupLayoutEvidence};
      })()`,
        true,
      );
      const buttons: unknown =
        evidence && typeof evidence === 'object' ? Reflect.get(evidence, 'buttons') : undefined;
      if (
        !Array.isArray(buttons) ||
        buttons.length !== 2 ||
        buttons.some(
          (button: unknown) =>
            typeof button !== 'object' || button === null || Reflect.get(button, 'width') !== 96,
        ) ||
        Reflect.get(evidence as object, 'overflow') !== false ||
        Reflect.get(evidence as object, 'barePageOpens') !== String(expectedOpens)
      ) {
        throw new Error(`Popup layout failed at ${String(width)}px: ${JSON.stringify(evidence)}`);
      }
    }
    logPhase('layouts measured');
    if (screenshotPath) {
      const target = path.join(path.dirname(screenshotPath), 'popup-layout.png');
      await fs.writeFile(target, (await browser.webContents.capturePage()).toPNG());
    }
    const themeEvidence: unknown = await browser.webContents.executeJavaScript(
      `(async () => {
      const root = document.querySelector('.wr-webpage');
      const popup = document.querySelector('dialog');
      const opens = root.dataset.barePageOpens;
      const light = getComputedStyle(popup).backgroundImage;
      if (root.dataset.themeAtCreate !== 'light') throw new Error('Theme was not initialized before OnCreate');
      const change = async key => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        await new Promise(resolve => requestAnimationFrame(resolve));
      };
      await change('F6');
      if (document.documentElement.dataset.webradTheme !== 'dark' || root.dataset.themeMode !== 'dark' || getComputedStyle(root).color !== 'rgb(241, 245, 249)') throw new Error('Dark runtime theme failed');
      const dark = getComputedStyle(popup).backgroundImage;
      if (dark === light || !dark.startsWith('linear-gradient(rgb(34, 35, 38), rgb(41, 42, 46))')) throw new Error('Open Popup did not switch to the graphite Dark gradient: ' + dark);
      if (document.querySelector('.wr-webpage') !== root || document.querySelector('dialog') !== popup || !popup.open || root.dataset.barePageOpens !== opens) throw new Error('Theme replaced mounted components or their state');
      await change('F7');
      if (document.documentElement.dataset.webradTheme !== 'light' || root.dataset.themeResolved !== 'light') throw new Error('Light runtime theme failed');
      if (getComputedStyle(popup).backgroundImage !== light) throw new Error('Open Popup did not restore its Light gradient');
      await change('F8');
      const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      if (document.documentElement.dataset.webradThemeMode !== 'system' || document.documentElement.dataset.webradTheme !== system) throw new Error('System runtime theme failed');
      await change('F6');
      if (localStorage.getItem(${JSON.stringify(`webrad:${project.id}:theme`)}) !== 'dark') throw new Error('Theme choice was not persisted');
      return { light, dark, system, retainedState: true };
    })()`,
      true,
    );
    logPhase('themes checked');
    if (screenshotPath)
      await fs.writeFile(
        path.join(path.dirname(screenshotPath), 'application-theme-dark.png'),
        (await browser.webContents.capturePage()).toPNG(),
      );
    await browser.loadURL(browser.webContents.getURL());
    logPhase('reloaded');
    const remembered: unknown = await browser.webContents.executeJavaScript(
      `(() => {
      const root = document.querySelector('.wr-webpage');
      if (root?.dataset.themeAtCreate !== 'dark') throw new Error('Remembered theme was not applied before OnCreate');
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F11', bubbles: true }));
      return document.documentElement.dataset.webradTheme === 'light' && localStorage.getItem(${JSON.stringify(`webrad:${project.id}:theme`)}) === null;
    })()`,
      true,
    );
    if (remembered !== true) throw new Error('Theme reset did not restore the project default.');
    const gridEvidence: unknown[] = [];
    for (const width of [768, 390]) {
      browser.setContentSize(width, 500);
      gridEvidence.push(
        await browser.webContents.executeJavaScript(
          `(async () => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const main = document.querySelector('[data-webrad-id="ResponsiveMain"]');
            const section = document.querySelector('[data-webrad-id="ResponsiveSection"]');
            const grid = document.querySelector('[data-webrad-id="ResponsiveGrid"]');
            const toast = document.querySelector('[data-webrad-id="ViewportToast"]');
            const root = main?.parentElement;
            if (!root || !section || !grid || !toast) throw new Error('Missing grid and Toast fixture');
            const send = key => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            const widths = () => ({
              page: root.clientWidth,
              main: main.offsetWidth,
              section: section.offsetWidth,
              grid: grid.offsetWidth,
            });
            if (!section.hidden || toast.getClientRects().length !== 0) {
              throw new Error('The hidden section or idle Toast occupies page space: ' + JSON.stringify(widths()));
            }
            send('F4');
            const revealed = widths();
            if (section.hidden || revealed.page <= 0 || revealed.page !== revealed.main ||
                revealed.main !== revealed.section || revealed.section !== revealed.grid ||
                grid.querySelectorAll('[role="columnheader"]').length !== 3) {
              throw new Error('The revealed grid does not fill the available width: ' + JSON.stringify(revealed));
            }
            send('F4');
            return revealed;
          })()`,
          true,
        ),
      );
    }
    const notificationLayout: unknown = await browser.webContents.executeJavaScript(
      `(async () => {
        const send = key => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        send('F4');
        await paint();
        const grid = document.querySelector('[data-webrad-id="ResponsiveGrid"]');
        const page = grid?.closest('.wr-webpage');
        if (!page) throw new Error('Missing page for viewport Toast check');
        const measures = () => ({
          pageWidth: page.offsetWidth,
          pageHeight: page.offsetHeight,
          gridWidth: grid.offsetWidth,
          gridHeight: grid.offsetHeight,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
        });
        const before = measures();
        send('F2');
        await paint();
        const region = document.querySelector('body > .wr-toast-region');
        const toast = region?.querySelector('[role="status"]');
        const after = measures();
        if (!toast?.offsetWidth || toast.querySelector('.wr-toast-message')?.textContent !== 'Grid is ready' ||
            getComputedStyle(region).position !== 'fixed' || JSON.stringify(after) !== JSON.stringify(before))
          throw new Error('The notification is missing, moved into page flow, or changed page geometry: ' +
            JSON.stringify({ before, after }));
        toast.querySelector('button[aria-label="Dismiss notification"]').click();
        await Promise.all(toast.getAnimations().map(animation => animation.finished));
        await paint();
        if (toast.isConnected || JSON.stringify(measures()) !== JSON.stringify(before))
          throw new Error('Dismissing the notification did not restore the idle layout.');
        return after;
      })()`,
      true,
    );
    log(
      `renderer Data Grid with viewport Toast passed: ${JSON.stringify(gridEvidence)}; layout with notification ${JSON.stringify(notificationLayout)}`,
    );
    const nestedLayout: unknown = await browser.webContents.executeJavaScript(
      `(async () => {
        const panel = document.querySelector('[data-webrad-id="FitPanel"]');
        const column = document.querySelector('[data-webrad-id="FitColumn"]');
        const field = document.querySelector('[data-webrad-id="FitField"]');
        if (!panel || !column || !field) throw new Error('Missing nested responsive fixture');
        const sizes = () => ({
          panel: panel.offsetWidth,
          column: column.offsetWidth,
          field: field.offsetWidth,
        });
        const toggleWideChild = async () => {
          document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F3', bubbles: true }));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          return sizes();
        };
        const initial = sizes();
        const reduced = await toggleWideChild();
        const restored = await toggleWideChild();
        const evidence = { initial, reduced, restored };
        if (initial.column !== 252 || initial.panel >= 360 || reduced.panel >= initial.panel ||
            Object.values(evidence).some(size => size.field !== size.column - 16) ||
            JSON.stringify(restored) !== JSON.stringify(initial)) {
          throw new Error('Nested stretch and fit-content layout failed: ' + JSON.stringify(evidence));
        }
        return evidence;
      })()`,
      true,
    );
    log(`renderer nested responsive layout passed: ${JSON.stringify(nestedLayout)}`);
    await runMessageDialogRuntimeSmoke(browser, log);
    await runFloatingMenuSmoke(browser, log);
    await runPageTabsRuntimeSmoke(browser, previewUrl, log);
    log(
      'renderer application themes runtime passed: Light / Dark / System / typed change event / open Popup and page state retained / remembered choice before OnCreate / reset; ' +
        JSON.stringify(themeEvidence),
    );
    assertHealthy();
    log('renderer Popup responsive layout passed: 363, 768, 320px; open/reopen; buttons 96px');
    log(
      'renderer bare page members passed: private field, getter, method and arrow; compiled Preview',
    );
  } finally {
    browser.destroy();
    revokePreview(ownerId);
  }
}

async function runFloatingMenuSmoke(
  browser: BrowserWindow,
  log: (message: string) => void,
): Promise<void> {
  const evaluate = (source: string): Promise<unknown> =>
    browser.webContents.executeJavaScript(source, true);
  const paint = (): Promise<unknown> =>
    evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const session = browser.webContents.debugger;
  const click = async (selector: string): Promise<void> => {
    const target = (await evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!(element instanceof HTMLElement)) return null;
      element.scrollIntoView({block: 'nearest', inline: 'nearest'});
      const rect = element.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      return element.contains(document.elementFromPoint(x, y)) ? {x, y} : null;
    })()`)) as { x: number; y: number } | null;
    if (!target) throw new Error(`Floating Menu target is not clickable: ${selector}`);
    for (const type of ['mousePressed', 'mouseReleased'])
      await session.sendCommand('Input.dispatchMouseEvent', {
        type,
        ...target,
        button: 'left',
        clickCount: 1,
      });
  };
  const pressEnter = async (selector: string): Promise<void> => {
    const focused = await evaluate(`(() => {
      const trigger = document.querySelector(${JSON.stringify(selector)});
      if (!(trigger instanceof HTMLElement) || trigger.tabIndex !== 0) return false;
      trigger.focus();
      return document.activeElement === trigger;
    })()`);
    if (focused !== true) throw new Error(`Not a Floating Menu keyboard anchor: ${selector}`);
    for (const type of ['keyDown', 'keyUp'])
      await session.sendCommand('Input.dispatchKeyEvent', {
        type,
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
      });
  };
  const grid = '[data-webrad-id="ResponsiveGrid"] .wr-data-grid-body-row';
  const firstGridRow = {
    width: 768,
    trigger: `${grid}:nth-child(1) .wr-data-grid-button`,
    menu: 'GridFloatingMenu',
    index: 0,
    id: 11,
    name: 'Ana',
  };
  const repeated =
    '[data-webrad-id="MenuRepeater"] [data-webrad-repeating-row="0"] [data-webrad-name="RepeatedMenuLabel"]';
  const cases = [
    {
      width: 768,
      trigger: `${grid}:nth-child(2) .wr-data-grid-button`,
      menu: 'GridFloatingMenu',
      index: 1,
      id: 0,
      name: 'Bruno',
      item: 'action',
    },
    // Switch rows, choose Details, then reopen on the same row.
    { ...firstGridRow, item: 'details' },
    { ...firstGridRow, item: 'action' },
    {
      width: 320,
      trigger: repeated,
      menu: 'RowFloatingMenu',
      index: 0,
      id: 11,
      name: 'Ana',
      item: 'action',
    },
  ];
  const evidence: unknown[] = [];
  session.attach('1.3');
  try {
    await session.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    browser.webContents.focus();
    await evaluate(
      `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1', bubbles: true }))`,
    );
    const deadline = Date.now() + 10_000;
    while (
      (await evaluate(`document.querySelector('.wr-webpage')?.dataset.floatingMenuReady`)) !==
      'true'
    ) {
      if (Date.now() >= deadline) throw new Error('Floating Menu fixture rows did not load.');
      await paint();
    }
    for (const { width, trigger, menu, index, id, name, item } of cases) {
      browser.setContentSize(width, 500);
      await paint();
      const firstGridOpen = menu === 'GridFloatingMenu' && index === 1;
      if (firstGridOpen) {
        await click(`${grid}:nth-child(2) [data-webrad-data-grid-column="column-2"]`);
        if (await evaluate(`document.querySelector('.wr-webfloatingmenu:popover-open') !== null`))
          throw new Error('A different Data Grid column opened the Floating Menu.');
      }
      if (menu === 'RowFloatingMenu') await pressEnter(trigger);
      else await click(trigger);
      const overlay = `[data-webrad-id="${menu}"]:popover-open`;
      const { offsetX, offsetY } =
        menu === 'GridFloatingMenu' ? { offsetX: 12, offsetY: -9 } : { offsetX: 0, offsetY: 0 };
      const open = await evaluate(`(() => {
        const anchor = document.querySelector(${JSON.stringify(trigger)});
        const menu = document.querySelector(${JSON.stringify(overlay)});
        if (!anchor || !menu || menu.querySelector('.wr-menu-user-row, .wr-menu-mobile-trigger'))
          return null;
        const a = anchor.getBoundingClientRect();
        const m = menu.getBoundingClientRect();
        const clamp = (value, max) => Math.max(8, Math.min(value, max - 8));
        const left = clamp(a.left + ${offsetX}, innerWidth - m.width);
        const below = innerHeight - 8 - a.bottom;
        const above = a.top - 8;
        const y = below < m.height + 6 && above > below ? a.top - m.height - 6 : a.bottom + 6;
        const top = clamp(y + ${offsetY}, innerHeight - m.height);
        return {
          viewport: innerWidth, fits: m.left >= 0 && m.right <= innerWidth && m.top >= 0 && m.bottom <= innerHeight,
          anchored: Math.abs(m.left - left) < 1 && Math.abs(m.top - top) < 1,
          focused: document.activeElement === menu.querySelector('.wr-menu-item[data-menu-item="action"]'),
          marked: [...menu.querySelectorAll('.wr-menu-item')]
            .filter(item => item.hasAttribute('aria-current') || getComputedStyle(item).boxShadow.includes('inset'))
            .map(item => item.dataset.menuItem),
          scrollTop: menu.querySelector('.wr-menu-navigation')?.scrollTop,
        };
      })()`);
      if (
        JSON.stringify(open) !==
        JSON.stringify({
          viewport: width,
          fits: true,
          anchored: true,
          focused: true,
          marked: [],
          scrollTop: 0,
        })
      )
        throw new Error(
          `Floating Menu opening failed for ${menu} on ${name}: ${JSON.stringify(open)}`,
        );
      if (firstGridOpen) {
        const visibility = await evaluate(`(() => {
          const menu = document.querySelector(${JSON.stringify(overlay)});
          const height = () => menu.getBoundingClientRect().height;
          const details = () => menu.querySelector('[data-menu-item="details"]');
          const toggle = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F9', bubbles: true }));
          if (!details()) throw new Error('Missing second Floating Menu item');
          const before = height();
          toggle();
          const hidden = height();
          if (!menu.matches(':popover-open') || details() || hidden >= before)
            throw new Error('Hiding a Floating Menu item did not collapse its open panel');
          toggle();
          const restored = height();
          if (!details() || Math.abs(before - restored) > 1)
            throw new Error('Showing a Floating Menu item did not restore its row');
          return { before, hidden, restored };
        })()`);
        evidence.push({ visibility });
      }
      await click(`${overlay} [data-menu-item="${item}"]`);
      const result = await evaluate(`(() => ({
        action: JSON.parse(document.querySelector('.wr-webpage').dataset.floatingMenuAction ?? 'null'),
        closed: !document.querySelector(${JSON.stringify(overlay)}),
        focusRestored: document.activeElement === document.querySelector(${JSON.stringify(trigger)})
      }))()`);
      const expected = {
        action: {
          menu,
          item,
          index,
          row: { id, name },
          ...(menu === 'GridFloatingMenu' ? { value: id } : {}),
          field: name,
        },
        closed: true,
        focusRestored: true,
      };
      if (JSON.stringify(result) !== JSON.stringify(expected))
        throw new Error(`Floating Menu row context failed: ${JSON.stringify(result)}`);
      evidence.push({ open, result });
    }
    const secondRow = '[data-webrad-id="MenuRepeater"] [data-webrad-repeating-row="1"]';
    const repeatedMenu = '[data-webrad-id="RowFloatingMenu"]:popover-open';
    await evaluate(
      `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F5', bubbles: true }))`,
    );
    await pressEnter(secondRow);
    const anchoredToRow = await evaluate(`(() => {
      const row = document.querySelector(${JSON.stringify(secondRow)})?.getBoundingClientRect();
      const menu = document.querySelector(${JSON.stringify(repeatedMenu)})?.getBoundingClientRect();
      return Boolean(row && menu &&
        (Math.abs(menu.top - row.bottom - 6) < 1 || Math.abs(row.top - menu.bottom - 6) < 1));
    })()`);
    if (anchoredToRow !== true)
      throw new Error('Repeating Group menu did not anchor to its second row.');

    const dismissed = await evaluate(`(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F12', bubbles: true }));
      return !document.querySelector(${JSON.stringify(repeatedMenu)}) &&
        document.querySelector('.wr-webpage').dataset.floatingMenuAction === undefined;
    })()`);
    if (dismissed !== true)
      throw new Error('A replaced Repeating Group row still accepted the menu action.');
    await paint();
    await pressEnter(secondRow);
    await click(`${repeatedMenu} [data-menu-item="action"]`);
    const refreshed = await evaluate(
      `JSON.parse(document.querySelector('.wr-webpage').dataset.floatingMenuAction ?? 'null')`,
    );
    if (
      JSON.stringify(refreshed) !==
      JSON.stringify({
        menu: 'RowFloatingMenu',
        item: 'action',
        index: 1,
        row: { id: 33, name: 'Diego' },
        field: 'Diego',
      })
    )
      throw new Error(
        `Floating Menu used an outdated Repeating Group row: ${JSON.stringify(refreshed)}`,
      );
    evidence.push({ anchoredToRow, dismissed, refreshed });
  } finally {
    if (session.isAttached()) {
      await session
        .sendCommand('Emulation.setFocusEmulationEnabled', { enabled: false })
        .catch(() => {});
      if (session.isAttached()) session.detach();
    }
  }
  log(`renderer Floating Menu compiled anchors passed: ${JSON.stringify(evidence)}`);
  log('renderer Floating Menu reopen passed: no stale highlight on same or different rows');
}
