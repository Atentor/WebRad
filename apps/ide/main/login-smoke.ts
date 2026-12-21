import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { BrowserWindow, WebFrameMain } from 'electron';
import { parseWebLoginConfiguration } from '@webrad/runtime/login-model';
import { bindDefaultStylesToTheme, createDefaultComponentStyles } from '@webrad/project-model';
import { defaultComponentRegistry } from '@webrad/component-registry';
import { loadProjectFiles, saveProjectFiles } from './project-files';
import { stopPreviewSmoke } from './preview-workspace-smoke';

/** Real palette/configuration/save/F9 interactions; authentication uses the RestGo HTTP fixture. */
export async function runLoginSmoke(
  window: BrowserWindow,
  {
    projectPath,
    log,
  }: {
    readonly projectPath: string;
    readonly log: (message: string) => void;
  },
): Promise<void> {
  const evaluate = (source: string): Promise<unknown> =>
    window.webContents.executeJavaScript(source, true);
  const ready = async (expression: string): Promise<void> => {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if ((await evaluate(expression)) === true) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    const evidence = await evaluate(`(() => {
      const modal = document.querySelector('.wr-login-configuration-dialog');
      const bounds = selector => modal?.querySelector(selector)?.getBoundingClientRect().toJSON();
      const style = selector => {
        const node = modal?.querySelector(selector);
        if (!node) return null;
        const computed = getComputedStyle(node);
        return { backgroundImage: computed.backgroundImage, boxShadow: computed.boxShadow,
          padding: computed.padding, zoom: computed.zoom, styleId: node.dataset.loginStyleId };
      };
      const body = modal?.querySelector('.wr-menu-editor-body');
      const canvas = modal?.querySelector('.wr-login-editor-preview-canvas');
      return { viewport: [innerWidth, innerHeight], modal: modal?.getBoundingClientRect().toJSON(),
        header: bounds('.wr-modal-header'), footer: bounds('.wr-modal-actions'), close: bounds('.wr-modal-close'),
        body: bounds('.wr-menu-editor-body'), preview: bounds('.wr-login-editor-preview'),
        fields: [...(modal?.querySelectorAll('.wr-login-editor-fields > .wr-menu-editor-field') ?? [])]
          .map(node => node.getBoundingClientRect().toJSON()),
        bodyWidth: body && [body.clientWidth, body.scrollWidth], canvasWidth: canvas && [canvas.clientWidth, canvas.scrollWidth],
        button: style('.wr-login-submit'), input: style('.wr-login-input:has(input[name="email"])'),
        form: style('.wr-login-form'), surface: style('.wr-login-editor-preview-surface') };
    })()`);
    const screenshot = path.resolve('node_modules/.cache/webrad-login-failure.png');
    await fs.writeFile(screenshot, (await window.webContents.capturePage()).toPNG());
    throw new Error(
      `Login smoke timed out: ${expression}; evidence=${JSON.stringify(evidence)}; screenshot=${screenshot}`,
    );
  };
  const click = async (selector: string): Promise<void> => {
    await ready(`document.querySelector(${JSON.stringify(selector)}) instanceof HTMLElement`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const baseline = await loadProjectFiles(projectPath);
  const dependencies = defaultComponentRegistry.require('WebLogin').styleDependencies ?? [];
  const missingStyles = bindDefaultStylesToTheme(
    createDefaultComponentStyles(baseline.project.id),
    baseline.project.settings.themes,
  ).filter(
    (style) =>
      dependencies.includes(style.componentType) &&
      !baseline.project.styles.some(
        (existing) =>
          existing.componentType === style.componentType && existing.preset === 'default',
      ),
  );
  const reloadProject = async (): Promise<void> => {
    await new Promise<void>((resolve) => {
      window.webContents.once('did-finish-load', () => resolve());
      window.webContents.reload();
    });
    await ready(`document.querySelector('[role="treeitem"][data-component-id]') !== null`);
  };
  // The legacy HelloWebRad fixture predates the field/container default library.
  // Seed only the missing Login dependencies in its smoke-owned copy; all
  // configuration, selection, persistence and F9 assertions still use the real UI.
  await saveProjectFiles({
    ...baseline,
    project: {
      ...baseline.project,
      styles: [...baseline.project.styles, ...missingStyles],
      settings: {
        ...baseline.project.settings,
        // Anonymous startup requires no HTTP request. Real authentication is
        // exercised separately by the existing RestGo HTTP fixture workflow.
        restGo: {
          ...baseline.project.settings.restGo,
          enabled: true,
          baseUrl: 'https://login-visual.webrad.invalid',
          apiToken: '',
          persistSession: false,
          sessionStorage: 'memory',
        },
      },
    },
  });
  await reloadProject();
  const original = await loadProjectFiles(projectPath);
  const page = original.project.pages.find((entry) => entry.name === 'index');
  if (!page) throw new Error('Login smoke requires the index page.');
  const panelStyle = original.project.styles.find(
    (style) => style.componentType === 'WebPanel' && style.preset === 'default',
  );
  const editStyle = original.project.styles.find(
    (style) => style.componentType === 'WebEdit' && style.preset === 'default',
  );
  const labelStyle = original.project.styles.find(
    (style) => style.componentType === 'WebLabel' && style.preset === 'default',
  );
  const buttonStyle = original.project.styles.find(
    (style) => style.componentType === 'WebButton' && style.preset === 'default',
  );
  const popupStyle = original.project.styles.find(
    (style) => style.componentType === 'WebPopup' && style.preset === 'default',
  );
  if (!panelStyle || !editStyle || !labelStyle || !buttonStyle || !popupStyle)
    throw new Error('Login style binding smoke requires the project default styles.');
  const root = `[role="treeitem"][data-component-id=${JSON.stringify(page.rootComponentId)}]`;
  const dialog = '.wr-login-configuration-dialog';
  // Exercise the same composed Edit controls in the Designer and compiled app.
  const fieldAppearance = `(root => {
    const expected = { fullName: 'user', email: 'mail', password: 'lock', passwordConfirmation: 'lock' };
    return Object.entries(expected).every(([name, iconName]) => {
      const input = root.querySelector('input[name="' + name + '"]');
      const edit = input?.closest('.wr-login-input.wr-webedit');
      const row = edit?.closest('.wr-login-field');
      const label = row?.querySelector(':scope > .wr-edit-label');
      const icon = edit?.querySelector(':scope > svg.wr-edit-icon');
      if (!input || !edit || !row || !label || !icon || row.hidden) return false;
      const fieldBounds = edit.getBoundingClientRect();
      const labelBounds = label.getBoundingClientRect();
      const iconBounds = icon.getBoundingClientRect();
      const inputBounds = input.getBoundingClientRect();
      return label.textContent.trim().length > 0 && label.htmlFor === input.id
        && icon.dataset.webradEditIcon === iconName && icon.getAttribute('aria-hidden') === 'true'
        && labelBounds.width > 0 && labelBounds.height > 0
        && labelBounds.bottom <= fieldBounds.top + 1
        && iconBounds.width > 0 && iconBounds.height > 0
        && iconBounds.left >= fieldBounds.left - 1 && iconBounds.right <= inputBounds.left + 1
        && iconBounds.top >= fieldBounds.top - 1 && iconBounds.bottom <= fieldBounds.bottom + 1;
    });
  })`;
  const tab = async (name: string): Promise<void> => {
    await evaluate(
      `[...document.querySelectorAll('${dialog} nav button')].find(button => button.textContent === ${JSON.stringify(name)}).click()`,
    );
  };
  const field = async (label: string, value: string): Promise<void> => {
    await evaluate(`(() => {
      const label = [...document.querySelectorAll('${dialog} .wr-menu-editor-field')].find(item => item.querySelector('span')?.textContent === ${JSON.stringify(label)});
      const input = label?.querySelector('input, textarea, select');
      if (!input) throw new Error('Missing Login field');
      const prototype = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    })()`);
  };
  const insert = async (): Promise<string> => {
    await click(root);
    const palette = '[data-palette-component-type="WebLogin"]';
    await ready(`document.querySelector(${JSON.stringify(palette)}) instanceof HTMLButtonElement`);
    await evaluate(`document.querySelector(${JSON.stringify(palette)}).focus()`);
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await ready(
      `document.querySelector('.wr-inspector-selection strong')?.textContent?.startsWith('Login') === true`,
    );
    const id = await evaluate(
      `document.querySelector('.wr-inspector-selection').getAttribute('title')`,
    );
    if (typeof id !== 'string') throw new Error('Login insertion has no stable identity.');
    await click('button[aria-label="Configure Login"]');
    await ready(`document.querySelector('${dialog}') !== null`);
    await ready(`(() => {
      const modal = document.querySelector('${dialog}');
      const bounds = modal.getBoundingClientRect();
      const body = modal.querySelector('.wr-menu-editor-body');
      const header = modal.querySelector('.wr-modal-header').getBoundingClientRect();
      const footer = modal.querySelector('.wr-modal-actions').getBoundingClientRect();
      const close = modal.querySelector('.wr-modal-close').getBoundingClientRect();
      const fields = [...modal.querySelectorAll('.wr-login-editor-fields > .wr-menu-editor-field')];
      const preview = modal.querySelector('.wr-login-editor-preview').getBoundingClientRect();
      const canvas = modal.querySelector('.wr-login-editor-preview-canvas');
      const sample = modal.querySelector('.wr-login-submit');
      const sampleStyle = getComputedStyle(sample);
      const sideBySide = bounds.width <= 800 || Math.abs(fields[0].getBoundingClientRect().top - fields[1].getBoundingClientRect().top) <= 1;
      return bounds.width <= 1041 && bounds.height <= 621
        && bounds.left >= 0 && bounds.right <= innerWidth
        && bounds.top >= 0 && bounds.bottom <= innerHeight
        && header.height <= 64 && close.width === 28 && close.height === 28
        && footer.bottom <= bounds.bottom && footer.top >= body.getBoundingClientRect().bottom - 1
        && body.scrollWidth <= body.clientWidth + 1 && sideBySide
        && (bounds.width <= 800 || preview.width >= body.clientWidth * 0.49)
        && canvas.scrollWidth <= canvas.clientWidth + 1
        && sampleStyle.backgroundImage.includes('linear-gradient')
        && sampleStyle.boxShadow !== 'none'
        && sample.dataset.loginStyleId === ${JSON.stringify(buttonStyle.id)}
        && getComputedStyle(modal.querySelector('.wr-login-input:has(input[name="email"])')).backgroundImage.includes('linear-gradient')
        && getComputedStyle(modal.querySelector('.wr-login-form')).padding === '0px'
        && getComputedStyle(modal.querySelector('.wr-login-editor-preview-surface')).zoom === '0.85';
    })()`);
    return id;
  };
  const saveConfiguration = async (): Promise<void> => {
    await click(`${dialog} .wr-modal-actions .primary`);
    await ready(`document.querySelector('${dialog}') === null`);
  };
  await click('button[aria-label="Design"]');
  await click('button[role="tab"][aria-label="Properties"]');
  const panelId = await insert();
  await field('Initial view', 'register');
  await field('Tag', 'smoke-customer');
  await field('Filter', '2026');
  await tab('Texts');
  await field('Registration title', 'Login smoke registration');
  await tab('Styles');
  await field('Email input', '');
  await ready(
    `document.querySelector('${dialog} .wr-login-input:has(input[name="email"])')?.dataset.loginStyled === undefined`,
  );
  await field('Email input', editStyle.id);
  await field('Title', labelStyle.id);
  await field('Panel', panelStyle.id);
  await field('Submit button', buttonStyle.id);
  await ready(`(() => {
    const modal = document.querySelector('${dialog}');
    const select = modal.querySelector('select[aria-label="Style for Login Email input"]');
    return !modal.querySelector('input[type="color"]')
      && ![...select.options].some(option => option.value === ${JSON.stringify(panelStyle.id)})
      && modal.querySelector('.wr-login-input:has(input[name="email"])').dataset.loginStyleId === ${JSON.stringify(editStyle.id)}
      && modal.querySelector('.wr-login-title').dataset.loginStyleId === ${JSON.stringify(labelStyle.id)};
  })()`);
  await tab('Recovery');
  await field('Recovery title', 'Login smoke recovery');
  for (const view of ['recovery', 'reset', 'register']) {
    await evaluate(`(() => {
      const select = document.querySelector('select[aria-label="Login preview view"]');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${JSON.stringify(view)});
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await ready(
      `document.querySelector('${dialog} .wr-weblogin')?.dataset.loginView === ${JSON.stringify(view)}`,
    );
  }
  const screenshot = path.resolve('node_modules', '.cache', 'webrad-login-configurator.png');
  await fs.mkdir(path.dirname(screenshot), { recursive: true });
  const capture = await window.webContents.capturePage(undefined, {
    stayHidden: true,
    stayAwake: true,
  });
  if (capture.isEmpty()) throw new Error('Login configuration screenshot is empty.');
  await fs.writeFile(screenshot, capture.toPNG());
  await saveConfiguration();
  await ready(`(() => {
    const panel = document.querySelector('.wr-weblogin[data-component-id=${JSON.stringify(panelId)}]');
    return panel !== null && ${fieldAppearance}(panel);
  })()`);
  const popupId = await insert();
  await field('Presentation', 'popup');
  await ready(`(() => {
    const popup = document.querySelector('${dialog} .wr-login-static-popup');
    const close = popup?.querySelector('.wr-login-close');
    return popup?.dataset.loginStyleId === ${JSON.stringify(popupStyle.id)}
      && close instanceof HTMLButtonElement && !close.hidden
      && popup.querySelector('[data-webrad-popup-children] .wr-login-panel') !== null;
  })()`);
  await saveConfiguration();
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  const saved = await loadProjectFiles(projectPath);
  const nodes = saved.project.pages.flatMap((entry) => entry.components);
  const panel = nodes.find((node) => node.id === panelId);
  const popup = nodes.find((node) => node.id === popupId);
  const panelConfiguration = parseWebLoginConfiguration(panel?.props.configuration);
  const popupConfiguration = parseWebLoginConfiguration(popup?.props.configuration);
  if (
    panel?.type !== 'WebLogin' ||
    popup?.type !== 'WebLogin' ||
    panelConfiguration.initialView !== 'register' ||
    panelConfiguration.registrationTag !== 'smoke-customer' ||
    panelConfiguration.registrationFilter !== '2026' ||
    panel.layout.item.height !== 'fit-content' ||
    popup.layout.item.height !== 'fit-content' ||
    panelConfiguration.texts.registerTitle !== 'Login smoke registration' ||
    panelConfiguration.styles?.panel !== panelStyle.id ||
    panelConfiguration.styles?.email !== editStyle.id ||
    panelConfiguration.styles?.title !== labelStyle.id ||
    panelConfiguration.styles?.submit !== buttonStyle.id ||
    panelConfiguration.recovery?.texts.requestTitle !== 'Login smoke recovery' ||
    panelConfiguration.recovery?.enabled !== true ||
    popupConfiguration.presentation !== 'popup'
  )
    throw new Error('Login saved configuration or identity differs.');
  await ready(
    `document.querySelector('button[aria-label="Build and run (F9)"]')?.disabled === false`,
  );
  await click('button[aria-label="Build and run (F9)"]');
  const previewSelector = 'iframe[title="WebRAD application preview"]';
  await ready(`!!document.querySelector('${previewSelector}')?.getAttribute('src')`);
  const url = await evaluate(`document.querySelector('${previewSelector}').getAttribute('src')`);
  const deadline = Date.now() + 20_000;
  let frame: WebFrameMain | undefined;
  const findFrame = (parent: WebFrameMain): WebFrameMain | undefined =>
    parent.url === url ? parent : parent.frames.map(findFrame).find((child) => child !== undefined);
  while (Date.now() < deadline) {
    frame = findFrame(window.webContents.mainFrame);
    if (
      frame &&
      (await frame.executeJavaScript(
        `document.querySelector('.wr-login-dialog')?.open === true`,
        true,
      )) === true
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (
    !frame ||
    (await frame.executeJavaScript(
      `document.querySelector('.wr-login-dialog')?.open === true`,
      true,
    )) !== true
  )
    throw new Error('Login compiled Popup did not open.');
  try {
    // The Preview may live in a separate Chromium target. Enable its real focus
    // lifecycle before checking either Popup focus or nested :focus-visible.
    const debuggerWasAttached = window.webContents.debugger.isAttached();
    if (!debuggerWasAttached) window.webContents.debugger.attach('1.3');
    let frameSession: string | undefined;
    try {
      await window.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', {
        enabled: true,
      });
      window.webContents.focus();
      await evaluate(
        `document.querySelector('button[aria-label="Stop preview"]').focus({preventScroll: true})`,
      );
      const focusDeadline = Date.now() + 10_000;
      while (
        window.webContents.focusedFrame !== window.webContents.mainFrame &&
        Date.now() < focusDeadline
      )
        await new Promise((resolve) => setTimeout(resolve, 50));
      if (window.webContents.focusedFrame !== window.webContents.mainFrame)
        throw new Error('Login Preview did not release focus to the IDE.');
      if (frame.processId !== window.webContents.mainFrame.processId) {
        const targets = (await window.webContents.debugger.sendCommand('Target.getTargets', {
          filter: [{ type: 'iframe' }, { exclude: true }],
        })) as { targetInfos: { targetId: string; url: string }[] };
        const target = targets.targetInfos.find((candidate) => candidate.url === frame?.url);
        if (!target) throw new Error('Login Preview has no matching debugger target.');
        const attached = (await window.webContents.debugger.sendCommand('Target.attachToTarget', {
          targetId: target.targetId,
          flatten: true,
        })) as { sessionId: string };
        frameSession = attached.sessionId;
        await window.webContents.debugger.sendCommand(
          'Emulation.setFocusEmulationEnabled',
          { enabled: true },
          frameSession,
        );
      }
      await evaluate(`document.querySelector('${previewSelector}').focus({preventScroll: true})`);
      while (window.webContents.focusedFrame !== frame && Date.now() < focusDeadline)
        await new Promise((resolve) => setTimeout(resolve, 50));
      if (window.webContents.focusedFrame !== frame)
        throw new Error('Login Preview frame did not receive focus.');
      // The IDE-to-iframe handoff can leave activeElement at BODY. Dispatch a
      // native Tab through the root Chromium target, which routes input to the
      // focused frame even for cross-site iframes in an offscreen window.
      for (const type of ['keyDown', 'keyUp'] as const) {
        await window.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
          type,
          key: 'Tab',
          code: 'Tab',
          windowsVirtualKeyCode: 9,
        });
      }
      let popupFocus: unknown;
      for (;;) {
        popupFocus = await frame.executeJavaScript(
          `(() => { const popup = document.querySelector('.wr-login-dialog');
            return { focused: document.hasFocus() && popup?.matches(':modal') === true && popup.contains(document.activeElement),
              documentFocused: document.hasFocus(), modal: popup?.matches(':modal'),
              open: popup?.open, activeTag: document.activeElement?.tagName,
              activeName: document.activeElement?.getAttribute('name') }; })()`,
          true,
        );
        if (
          typeof popupFocus === 'object' &&
          popupFocus !== null &&
          Reflect.get(popupFocus, 'focused') === true
        )
          break;
        if (Date.now() >= focusDeadline)
          throw new Error(
            'Login native Tab did not enter the modal: ' + JSON.stringify(popupFocus),
          );
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      log(
        'renderer Login Popup keyboard focus passed: native Tab enters the active modal; ' +
          JSON.stringify(popupFocus),
      );

      const result = await frame.executeJavaScript(
        `(async () => {
      // Project styles can transition the submit button's min-width when the modal opens,
      // and transition field styles when the login mode changes.
      async function waitForLayout(root) {
        for (;;) {
          void root.offsetWidth;
          const animations = root.getAnimations({ subtree: true }).filter(animation =>
            animation.playState !== 'finished' && animation.playState !== 'idle'
            && animation.effect?.getComputedTiming().iterations !== Infinity);
          if (!animations.length) return;
          let timer;
          try {
            await Promise.race([
              Promise.allSettled(animations.map(animation => animation.finished)),
              new Promise((_, reject) => { timer = setTimeout(() =>
                reject(new Error('Login style transitions did not settle.')),
                Math.max(1, ${String(deadline)} - Date.now())); }),
            ]);
          } finally { clearTimeout(timer); }
          if (Date.now() >= ${String(deadline)}) throw new Error('Login style transitions exceeded the existing deadline.');
        }
      }
      const popup = document.querySelector('.wr-login-dialog');
      if (!popup.matches(':modal') || !popup.contains(document.activeElement)) throw new Error('Popup is not modal or lacks focus: ' + JSON.stringify({ open: popup.open, modal: popup.matches(':modal'), documentFocused: document.hasFocus(), containsFocus: popup.contains(document.activeElement), activeTag: document.activeElement?.tagName, activeName: document.activeElement?.getAttribute('name') }));
      await waitForLayout(popup);
      const loginButton = popup.querySelector('.wr-login-submit').getBoundingClientRect();
      const loginFields = popup.querySelector('.wr-login-fields').getBoundingClientRect();
      if (Math.abs(loginButton.width - 120) > 1 ||
          Math.abs(loginButton.left + loginButton.width / 2 - loginFields.left - loginFields.width / 2) > 1)
        throw new Error('The sign-in button is not centered at its 120 px width: ' + JSON.stringify(loginButton.toJSON()));
      popup.querySelector('[data-login-action="recovery"]').click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const recovery = document.querySelector('.wr-login-dialog');
      if (!recovery.open || !recovery.querySelector('input[name="password"]').disabled
          || recovery.querySelector('input[name="email"]').disabled)
        throw new Error('Popup recovery did not preserve its modal or email-only form');
      recovery.querySelector('[data-login-action="login"]').click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const reopened = document.querySelector('.wr-login-dialog');
      reopened.querySelector('.wr-login-close').click();
      const panel = document.querySelector('[data-webrad-id=${JSON.stringify(panelId)}]');
      await waitForLayout(panel);
      const title = panel.querySelector('.wr-login-title');
      const field = panel.querySelector('.wr-login-input');
      const buttonBounds = panel.querySelector('.wr-login-submit').getBoundingClientRect();
      const panelBounds = panel.querySelector('.wr-login-panel').getBoundingClientRect();
      return { passed: !reopened.open && title.textContent === 'Login smoke registration'
        && ${fieldAppearance}(panel)
        && panel.querySelector('input[name="fullName"]').required
        && panel.querySelector('.wr-login-panel').dataset.loginStyleId === ${JSON.stringify(panelStyle.id)}
        && field.dataset.loginStyleId === ${JSON.stringify(editStyle.id)}
        && title.dataset.loginStyleId === ${JSON.stringify(labelStyle.id)}
        && panel.querySelector('.wr-login-submit').dataset.loginStyleId === ${JSON.stringify(buttonStyle.id)}
        && Math.abs(buttonBounds.left + buttonBounds.width / 2 - panelBounds.left - panelBounds.width / 2) <= 1
        && buttonBounds.width < field.getBoundingClientRect().width
        && panel.querySelector('.wr-login-submit').style.width === 'fit-content'
        && getComputedStyle(panel.querySelector('.wr-login-panel')).backgroundImage.includes('linear-gradient')
        && getComputedStyle(panel.querySelector('.wr-login-submit')).backgroundImage.includes('linear-gradient')
        && getComputedStyle(field).backgroundImage.includes('linear-gradient')
        && getComputedStyle(field).fontSize === '14px'
        && field.getBoundingClientRect().height <= 40
        && getComputedStyle(panel.querySelector('.wr-login-fields')).gap === '8px'
        && getComputedStyle(panel.querySelector('.wr-login-panel')).padding === '20px'
        && panel.querySelector('.wr-login-panel').getBoundingClientRect().height <= 500
        && panel.querySelector('.wr-login-options .wr-login-link') !== null,
        evidence: { open: reopened.open, title: title.textContent, fieldAppearance: ${fieldAppearance}(panel),
          fullNameRequired: panel.querySelector('input[name="fullName"]').required,
          panelStyleId: panel.querySelector('.wr-login-panel').dataset.loginStyleId,
          inputStyleId: field.dataset.loginStyleId, titleStyleId: title.dataset.loginStyleId,
          buttonStyleId: panel.querySelector('.wr-login-submit').dataset.loginStyleId,
          buttonBounds: buttonBounds.toJSON(), panelBounds: panelBounds.toJSON(), fieldBounds: field.getBoundingClientRect().toJSON(),
          buttonWidth: panel.querySelector('.wr-login-submit').style.width,
          panelBackground: getComputedStyle(panel.querySelector('.wr-login-panel')).backgroundImage,
          buttonBackground: getComputedStyle(panel.querySelector('.wr-login-submit')).backgroundImage,
          inputBackground: getComputedStyle(field).backgroundImage,
          inputFontSize: getComputedStyle(field).fontSize,
          gap: getComputedStyle(panel.querySelector('.wr-login-fields')).gap,
          padding: getComputedStyle(panel.querySelector('.wr-login-panel')).padding,
          optionsLink: panel.querySelector('.wr-login-options .wr-login-link') !== null,
          rows: [...panel.querySelector('.wr-login-fields').children].map(node => ({
            className: node.className, hidden: node.hidden, height: node.getBoundingClientRect().height,
            margin: getComputedStyle(node).margin, padding: getComputedStyle(node).padding,
          })),
          heading: [title, panel.querySelector('.wr-login-subtitle')].map(node => ({
            height: node.getBoundingClientRect().height, margin: getComputedStyle(node).margin,
            text: node.textContent, whiteSpace: getComputedStyle(node).whiteSpace,
          })),
        } };
    })()`,
        true,
      );
      if (typeof result !== 'object' || result === null || Reflect.get(result, 'passed') !== true)
        throw new Error(
          `Compiled Login Panel differs from its saved configuration: ${JSON.stringify(result)}`,
        );

      const focus = await frame.executeJavaScript(
        `(async () => {
          const panel = document.querySelector('[data-webrad-id=${JSON.stringify(panelId)}]');
          const input = panel.querySelector('input[name="password"]');
          const field = input.closest('.wr-login-input');
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const before = field.getBoundingClientRect();
          const idle = getComputedStyle(field);
          const idlePaint = [idle.borderColor, idle.boxShadow, idle.outlineStyle];
          input.focus({preventScroll: true});
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const outer = getComputedStyle(field), inner = getComputedStyle(input);
          const after = field.getBoundingClientRect();
          const evidence = { documentFocused: document.hasFocus(), inputActive: document.activeElement === input,
            inputFocused: input.matches(':focus'), inputFocusVisible: input.matches(':focus-visible'),
            fieldFocusWithin: field.matches(':focus-within'), idlePaint,
            outer: {borderColor: outer.borderColor, shadow: outer.boxShadow, outlineStyle: outer.outlineStyle},
            inner: {outlineStyle: inner.outlineStyle, outlineWidth: inner.outlineWidth, shadow: inner.boxShadow},
            before: before.toJSON(), after: after.toJSON() };
          return { passed: evidence.documentFocused && evidence.inputActive && evidence.inputFocused
            && evidence.inputFocusVisible && evidence.fieldFocusWithin
            && inner.outlineStyle === 'none' && inner.boxShadow === 'none'
            && (outer.borderColor !== idlePaint[0] || outer.boxShadow !== idlePaint[1] || outer.outlineStyle !== idlePaint[2])
            && Math.abs(after.width - before.width) <= 0.5 && Math.abs(after.height - before.height) <= 0.5,
            evidence };
        })()`,
        true,
      );
      if (typeof focus !== 'object' || focus === null || Reflect.get(focus, 'passed') !== true)
        throw new Error(
          `Login Edit focus differs from the composed field contract: ${JSON.stringify(focus)}`,
        );
    } finally {
      try {
        if (frameSession) {
          await window.webContents.debugger.sendCommand(
            'Emulation.setFocusEmulationEnabled',
            { enabled: false },
            frameSession,
          );
          await window.webContents.debugger.sendCommand('Target.detachFromTarget', {
            sessionId: frameSession,
          });
        }
        await window.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', {
          enabled: false,
        });
      } finally {
        if (!debuggerWasAttached) window.webContents.debugger.detach();
      }
    }
    await click('.wr-preview-viewports button[aria-label="Mobile"]');
    const mobile = await frame.executeJavaScript(
      `(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const panel = document.querySelector('[data-webrad-id=${JSON.stringify(panelId)}]');
      const input = panel.querySelector('input[name="email"]');
      const edit = input.closest('.wr-login-input');
      const original = [panel.style.getPropertyValue('width'), panel.style.getPropertyPriority('width')];
      panel.style.setProperty('width', '280px', 'important');
      try {
        await new Promise(resolve => requestAnimationFrame(resolve));
        // Project input styles transition size changes. Measure the settled
        // mobile controls after those real CSS animations finish.
        await Promise.all([...input.getAnimations(), ...edit.getAnimations()].map(animation => animation.finished));
        const body = panel.querySelector('.wr-login-panel');
        return { passed: innerWidth === 390 && body.scrollWidth <= body.clientWidth + 1
          && getComputedStyle(body).padding === '20px'
          && edit.getBoundingClientRect().width <= body.getBoundingClientRect().width
          && parseFloat(getComputedStyle(input).fontSize) >= 16
          && edit.getBoundingClientRect().height >= 44,
          evidence: { width: innerWidth, bodyWidth: [body.clientWidth, body.scrollWidth],
            padding: getComputedStyle(body).padding, inputWidth: edit.getBoundingClientRect().width,
            panelWidth: body.getBoundingClientRect().width, fontSize: getComputedStyle(input).fontSize,
            fieldHeight: edit.getBoundingClientRect().height } };
      } finally { panel.style.setProperty('width', original[0], original[1]); }
    })()`,
      true,
    );
    if (typeof mobile !== 'object' || mobile === null || Reflect.get(mobile, 'passed') !== true)
      throw new Error(
        `Login mobile fields overflow or lose touch sizing: ${JSON.stringify(mobile)}`,
      );
    await click('.wr-preview-viewports button[aria-label="Desktop"]');
  } finally {
    await stopPreviewSmoke(window);
  }
  await click('button[aria-label="Design"]');
  for (const id of [popupId, panelId]) {
    const tree = `[role="treeitem"][data-component-id=${JSON.stringify(id)}]`;
    await click(tree);
    await evaluate(
      `document.querySelector(${JSON.stringify(tree)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))`,
    );
    await ready(`document.querySelector(${JSON.stringify(tree)}) === null`);
  }
  await click(root);
  await window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
  const restored = await loadProjectFiles(projectPath);
  const seededIds = new Set(missingStyles.map((style) => style.id));
  await saveProjectFiles({
    ...restored,
    project: {
      ...restored.project,
      styles: restored.project.styles.filter((style) => !seededIds.has(style.id)),
      settings: { ...restored.project.settings, restGo: baseline.project.settings.restGo },
    },
  });
  await reloadProject();
  log(
    `renderer Login configuration and F9 passed: compact editor; Aurora appearance; compact template; project styles; mobile fields at least 16px type and 44px height; Edit labels, icons and focus; palette, compatible per-element Style/None bindings and persistence, native Popup modal and close, Panel, 390px viewport; screenshot ${screenshot}`,
  );
}
