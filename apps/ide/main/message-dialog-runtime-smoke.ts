import type { BrowserWindow } from 'electron';

const launcher = '[data-launch-message-dialog]';
const shell = 'dialog.wr-message-dialog-shell[open]';
const actionOrder = ['cancel', 'no', 'ok', 'yes'];
const actionLabels = ['Cancel', 'No', 'OK', 'Continue'];

/** Uses the already compiled Popup fixture to exercise native dialog actions in Electron. */
export async function runMessageDialogRuntimeSmoke(
  browser: BrowserWindow,
  log: (message: string) => void,
): Promise<void> {
  const { debugger: session } = browser.webContents;
  const evaluate = (expression: string): Promise<unknown> =>
    browser.webContents.executeJavaScript(expression, true);
  const paint = () =>
    evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const click = async (selector: string): Promise<void> => {
    const target = (await evaluate(`(() => {
      const control = document.querySelector(${JSON.stringify(selector)});
      if (!(control instanceof HTMLButtonElement) || control.disabled) return { point: null };
      const r = control.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return { point: control.contains(hit) ? { x, y } : null,
        hit: hit?.className, bounds: r.toJSON(), viewport: [innerWidth, innerHeight] };
    })()`)) as { point: { x: number; y: number } | null };
    if (!target.point)
      throw new Error(
        `Message Dialog target is not clickable: ${selector}; ${JSON.stringify(target)}`,
      );
    for (const type of ['mousePressed', 'mouseReleased']) {
      await session.sendCommand('Input.dispatchMouseEvent', {
        type,
        ...target.point,
        button: 'left',
        clickCount: 1,
      });
    }
  };
  const scenarios = [
    { viewport: 768, variant: 'info', icon: 'info', result: 'yes' },
    { viewport: 768, variant: 'success', icon: 'circle-check', result: 'ok' },
    { viewport: 320, variant: 'warning', icon: 'bell', result: 'no' },
    { viewport: 320, variant: 'danger', icon: 'circle-x', result: 'cancel' },
    { viewport: 320, variant: '', icon: 'info', result: 'dismissed' },
  ] as const;
  const evidence: unknown[] = [];
  session.attach('1.3');
  try {
    await session.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    browser.webContents.focus();
    for (const scenario of scenarios) {
      const { viewport, variant, icon, result } = scenario;
      browser.setContentSize(viewport, 500);
      await paint();
      const idle = await evaluate(`(() => {
        const trigger = document.querySelector(${JSON.stringify(launcher)});
        const host = document.querySelector('[data-webrad-id="MessageDialogFixture"]');
        if (!trigger || !host || host.getClientRects().length || document.querySelector(${JSON.stringify(shell)})) return false;
        trigger.dataset.dialogVariant = ${JSON.stringify(variant)};
        return true;
      })()`);
      if (idle !== true) throw new Error('The idle Message Dialog occupies layout or is missing.');

      await click(launcher);
      await paint();
      await evaluate(`(async () => {
        const panel = document.querySelector(${JSON.stringify(shell)});
        if (panel) await Promise.all(panel.getAnimations().map(animation => animation.finished));
      })()`);
      const open = await evaluate(`(() => {
        const panel = document.querySelector(${JSON.stringify(shell)});
        if (!(panel instanceof HTMLDialogElement)) return null;
        const buttons = [...panel.querySelectorAll('button[data-result]')];
        const description = document.getElementById(panel.getAttribute('aria-describedby'));
        const title = document.getElementById(panel.getAttribute('aria-labelledby'));
        const b = panel.getBoundingClientRect();
        const { backgroundColor, color, borderTopColor } = getComputedStyle(panel);
        const successColors = backgroundColor === "rgb(236, 253, 245)" &&
          color === "rgb(6, 95, 70)" && borderTopColor === "rgb(167, 243, 208)";
        return {
          successColors,
          focused: document.hasFocus(), modal: panel.matches(':modal'), variant: panel.dataset.variant,
          title: title?.textContent, message: description?.textContent,
          icon: panel.querySelector('.wr-message-dialog-icon svg')?.getAttribute('data-lucide-icon'),
          width: b.width, viewport: innerWidth, centered: Math.abs(b.left + b.right - innerWidth) < 2,
          fits: b.left > 0 && b.right < innerWidth && b.top >= 0 && b.bottom <= innerHeight &&
            buttons.every(button => {
              const r = button.getBoundingClientRect();
              return r.width > 0 && r.height >= ${viewport === 320 ? 44 : 40} &&
                r.left >= b.left && r.right <= b.right;
            }),
          order: buttons.map(button => button.dataset.result),
          labels: buttons.map(button => button.textContent),
          initial: document.activeElement?.dataset.result,
          primary: buttons.find(button => button.dataset.primary === 'true')?.dataset.result,
        };
      })()`);
      const expected = {
        focused: true,
        modal: true,
        successColors: variant === 'success',
        variant: variant || 'info',
        title: variant ? 'Custom dialog title' : 'Fixture title',
        message: variant ? 'The message can include <plain text>.' : 'Saved default message.',
        icon,
        viewport,
        centered: true,
        fits: true,
        order: variant ? actionOrder : ['ok'],
        labels: variant ? actionLabels : ['OK'],
        initial: variant ? 'cancel' : 'ok',
        primary: variant ? 'yes' : 'ok',
      };
      if (
        !open ||
        typeof open !== 'object' ||
        Object.entries(expected).some(
          ([key, value]) => JSON.stringify(Reflect.get(open, key)) !== JSON.stringify(value),
        ) ||
        (viewport === 768 && Reflect.get(open, 'width') !== 480)
      ) {
        throw new Error(
          `Message Dialog open state failed at ${String(viewport)}px: ${JSON.stringify(open)}`,
        );
      }

      if (result === 'dismissed') {
        for (const type of ['keyDown', 'keyUp']) {
          await session.sendCommand('Input.dispatchKeyEvent', {
            type,
            key: 'Escape',
            code: 'Escape',
            windowsVirtualKeyCode: 27,
          });
        }
      } else {
        await click(`${shell} button[data-result="${result}"]`);
      }
      const deadline = Date.now() + 10_000;
      for (;;) {
        const settled = await evaluate(`(() => {
          const trigger = document.querySelector(${JSON.stringify(launcher)});
          return { open: document.querySelector(${JSON.stringify(shell)}) !== null,
            active: document.activeElement === trigger, result: trigger.dataset.dialogResult,
            events: trigger.dataset.dialogEvents, isOpen: trigger.dataset.componentOpen };
        })()`);
        if (
          JSON.stringify(settled) ===
          JSON.stringify({ open: false, active: true, result, events: result, isOpen: 'false' })
        ) {
          evidence.push({ open, settled });
          break;
        }
        if (Date.now() >= deadline)
          throw new Error(`Message Dialog failed to settle ${result}: ${JSON.stringify(settled)}`);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  } finally {
    if (session.isAttached()) {
      await session
        .sendCommand('Emulation.setFocusEmulationEnabled', { enabled: false })
        .catch(() => {});
      if (session.isAttached()) session.detach();
    }
  }
  log(`renderer Message Dialog compiled runtime passed: ${JSON.stringify(evidence)}`);
}
