import { promises as fs } from 'node:fs';
import path from 'node:path';
import { PROJECT_THEME_PRESETS, THEME_COLOR_NAMES } from '@webrad/project-model';

import type { BrowserWindow } from 'electron';
import { capturePresentedSmokePage } from './smoke-capture';
import { colorInputValueMatches } from './smoke-color-input';

interface StylesSmokeOptions {
  readonly log: (message: string) => void;
}

const editorSelector = '.wr-style-visual-editor';
const searchSelector = `${editorSelector} input[type="search"]`;
const componentSearchSelector = '.wr-style-components input[type="search"]';
const componentOptions = `Array.from(document.querySelectorAll('[aria-label="Style components"] [role="option"] strong'), (label) => label.textContent.trim())`;

function labelledControl(label: string): string {
  return `${editorSelector} [aria-label=${JSON.stringify(label)}]`;
}

async function ready(window: BrowserWindow, expression: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const result: unknown = await window.webContents.executeJavaScript(expression, true);
    if (result === true) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const state: unknown = await window.webContents.executeJavaScript(
    `(() => {
    const frame = document.querySelector('.wr-style-preview-frame');
    const previewStyle = frame?.firstElementChild ? getComputedStyle(frame.firstElementChild) : undefined;
    return {
      previewStyle: previewStyle && { color: previewStyle.color, fontFamily: previewStyle.fontFamily, fontSize: previewStyle.fontSize, fontWeight: previewStyle.fontWeight },
      component: document.querySelector('[aria-label="Style components"] [aria-selected="true"]')?.textContent,
      style: document.querySelector('.wr-style-list [aria-selected="true"]')?.textContent,
      heading: document.querySelector('.wr-style-preview-heading')?.textContent,
      controls: Array.from(frame?.querySelectorAll('input, textarea, select') ?? []).map(control => ({ tag: control.tagName, value: control.value, html: control.outerHTML })),
      frame: frame?.innerHTML,
      error: document.querySelector('.wr-error-boundary')?.textContent,
    };
  })()`,
    true,
  );
  throw new Error(`Styles renderer smoke timed out: ${expression}; state=${JSON.stringify(state)}`);
}

async function paint(window: BrowserWindow): Promise<void> {
  await window.webContents.executeJavaScript(
    'new Promise((resolve) => { const timer = setTimeout(resolve, 100); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(timer); resolve(); })); })',
    true,
  );
}

async function click(window: BrowserWindow, selector: string): Promise<void> {
  await ready(
    window,
    `(() => { const control = document.querySelector(${JSON.stringify(selector)}); return control instanceof HTMLElement && !control.disabled; })()`,
  );
  await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(selector)}).click()`,
    true,
  );
  await paint(window);
}

async function setField(window: BrowserWindow, selector: string, value: string): Promise<void> {
  await ready(window, `document.querySelector(${JSON.stringify(selector)}) !== null`);
  await window.webContents.executeJavaScript(
    `(() => {
    const control = document.querySelector(${JSON.stringify(selector)});
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement) || control.disabled) throw new Error('Missing Styles input');
    const prototype = control instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLSelectElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(control, ${JSON.stringify(value)});
    control.dispatchEvent(new Event(control instanceof HTMLInputElement ? 'input' : 'change', { bubbles: true }));
    if (control instanceof HTMLInputElement && control.type === 'color')
      control.dispatchEvent(new Event('change', { bubbles: true }));
  })()`,
    true,
  );
  await paint(window);
  await ready(
    window,
    `document.querySelector(${JSON.stringify(selector)})?.type === 'color' ? ${colorInputValueMatches(selector, value)} : document.querySelector(${JSON.stringify(selector)})?.value === ${JSON.stringify(value)}`,
  );
}

export async function applyFlatCrmInStylesSmoke(window: BrowserWindow): Promise<void> {
  const themesPanel = '[aria-label="Project themes"]';
  const presetPanel = '[aria-label="Change theme preset"]';
  const buttons = `${presetPanel} .wr-styles-theme-actions button`;
  const openPicker = async (): Promise<void> => {
    await click(window, `${themesPanel} h2 + button`);
    await setField(window, `${presetPanel} select[name="project-theme"]`, 'flat-crm');
    await ready(
      window,
      `document.querySelectorAll('${presetPanel} [data-theme="flat-crm"] .wr-project-theme-sample').length === 2`,
    );
  };
  const flat = PROJECT_THEME_PRESETS.find(({ id }) => id === 'flat-crm');
  const vivid = PROJECT_THEME_PRESETS.find(({ id }) => id === 'vivid-crm');
  if (flat === undefined || vivid === undefined) throw new Error('Missing CRM presets.');
  const lightPrimary = (color: string): string =>
    `document.querySelector('[aria-label="light primary value"]')?.value === ${JSON.stringify(color)}`;

  await click(window, '.wr-activity-bar [aria-label="Styles"]');
  await click(window, '[aria-label="Themes"]');
  await openPicker();
  await click(window, `${buttons}:first-child`);
  await ready(window, lightPrimary(vivid.themes.colors.primary.light));

  await openPicker();
  await click(window, `${presetPanel} input[type="checkbox"]`);
  await click(window, `${buttons}:last-child`);
  await click(window, '[aria-label="Themes"]');
  await ready(window, lightPrimary(flat.themes.colors.primary.light));
  await ready(
    window,
    `document.querySelector('[data-custom-theme-color="flat-crm-crm-toggle-track"]') === null`,
  );

  await openPicker();
  await click(window, `${buttons}:last-child`);
  await ready(window, `document.querySelector('${presetPanel}') === null`);
  await click(window, '[data-style-component-type="WebIcon"]');
  await ready(
    window,
    `Array.from(document.querySelectorAll('.wr-style-list strong'), (label) => label.textContent?.trim()).includes('Icon Soft (Flat CRM)')`,
  );
  window.webContents.send('webrad:menu-command', 'file.save');
  await ready(
    window,
    `document.querySelector('[data-project-save-state]')?.getAttribute('data-project-save-state') === 'Saved'`,
  );
}

async function selectStyle(window: BrowserWindow, name: string): Promise<void> {
  const componentNames: Readonly<Record<string, string>> = {
    'Default Line': 'Line',
    'Default Toast': 'Toast',
    'Default Message Dialog': 'Message Dialog',
    'Default PageTabs': 'Page Tabs',
    'Default Popup': 'Popup',
    PrimaryButton: 'Button',
  };
  const componentName = componentNames[name] ?? 'Page';
  await window.webContents.executeJavaScript(
    `(() => {
      const option = Array.from(document.querySelectorAll('[aria-label="Style components"] [role="option"]'))
        .find((item) => item.querySelector('strong')?.textContent?.trim() === ${JSON.stringify(componentName)});
      if (!(option instanceof HTMLButtonElement)) throw new Error('Missing style component');
      const glyph = option.querySelector('.wr-style-component-glyph');
      if (!glyph || !glyph.querySelector('svg') || getComputedStyle(glyph).backgroundColor !== 'rgba(0, 0, 0, 0)')
        throw new Error('Styles component icon must have a transparent background');
      option.click();
    })()`,
    true,
  );
  await paint(window);
  const selected: unknown = await window.webContents.executeJavaScript(
    `(() => {
    const option = Array.from(document.querySelectorAll('.wr-style-list [role="option"]'))
      .find((item) => item.querySelector('strong')?.textContent?.trim() === ${JSON.stringify(name)});
    if (!(option instanceof HTMLButtonElement)) return false;
    option.click();
    return true;
  })()`,
    true,
  );
  if (selected !== true) throw new Error(`Missing Styles library option: ${name}`);
  await paint(window);
  await ready(
    window,
    `document.querySelector('.wr-style-library .wr-style-list [aria-selected="true"] strong')?.textContent?.trim() === ${JSON.stringify(name)}`,
  );
}

async function createPageSnapshotStyle(window: BrowserWindow): Promise<void> {
  await click(window, '.wr-style-section-heading button');
  await ready(
    window,
    `(() => {
    const choices = document.querySelector('.wr-style-create-form select')?.options;
    return Boolean(choices?.length) && !Array.from(choices).some(option => option.value === 'WebGroup');
  })()`,
  );
  await setField(window, '.wr-style-create-form select', 'WebPage');
  await setField(window, '.wr-style-create-form input', 'Page Surface');
  await click(window, '.wr-style-create-form button[type="submit"]');
  await selectStyle(window, 'Page Surface');
  for (const [label, color] of [
    ['Background color', '#f8fbff'],
    ['Text color', '#0f172a'],
  ] as const) {
    await setField(window, searchSelector, label.toLowerCase());
    await click(window, labelledControl('Configure ' + label));
    await setField(window, labelledControl(label + ' type'), 'custom');
    await setField(window, labelledControl(label), color);
  }
  await setField(window, searchSelector, 'font family');
  await click(window, labelledControl('Configure Font family'));
  await setField(window, labelledControl('Font family'), 'roboto');
  await click(window, labelledControl('Clear search'));
  await assertSearchReset(window);

  const background = labelledControl('Background');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(background)})?.value === 'backgroundColor'`,
  );
  await setField(window, background, 'backgroundGradient');
  await ready(
    window,
    `(() => {
    const page = document.querySelector('.wr-style-preview-frame .wr-webpage');
    return document.querySelector('[aria-label="Configure Background gradient"]')?.checked === true &&
      page && getComputedStyle(page).backgroundImage.includes('linear-gradient(');
  })()`,
  );
  await setField(window, background, 'backgroundColor');
  await ready(window, colorInputValueMatches(labelledControl('Background color'), '#f8fbff'));
  await ready(
    window,
    `(() => {
    const page = document.querySelector('.wr-style-preview-frame .wr-webpage');
    return page && getComputedStyle(page).backgroundImage === 'none';
  })()`,
  );
  await ready(
    window,
    `(() => {
    const borderPaint = document.querySelector('[aria-label="Border color and gradient"]');
    return Array.from(borderPaint?.options ?? [], option => option.value).join(',') === 'borderColor,borderGradient' &&
      ['Border width', 'Border style', 'Border radius'].every(label =>
        document.querySelector('[aria-label="Configure ' + label + '"]') !== null);
  })()`,
  );
  await setField(window, searchSelector, 'border radius');
  await click(window, labelledControl('Configure Border radius'));
  await setField(window, labelledControl('Border radius mode'), 'corners');
  await setField(window, labelledControl('Top left radius value'), '14');
  await setField(window, labelledControl('Bottom right radius value'), '22');
  await ready(
    window,
    `(() => {
    const page = document.querySelector('.wr-style-preview-frame .wr-webpage');
    if (!page) return false;
    const css = getComputedStyle(page);
    return css.borderTopLeftRadius === '14px' && css.borderTopRightRadius === '4px' &&
      css.borderBottomRightRadius === '22px' && css.borderBottomLeftRadius === '4px';
  })()`,
  );
  await click(window, labelledControl('Clear Border radius'));
  await click(window, labelledControl('Clear search'));
}

async function deletePageSnapshotStyle(window: BrowserWindow): Promise<void> {
  const removed: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const button = document.querySelector('[aria-label="Delete Page Surface"]');
      if (!(button instanceof HTMLButtonElement)) return false;
      const confirm = window.confirm;
      window.confirm = () => true;
      try { button.click(); } finally { window.confirm = confirm; }
      return true;
    })()`,
    true,
  );
  if (removed !== true) throw new Error('Missing temporary Page style delete control.');
  await paint(window);
  await selectStyle(window, 'Default Popup');
}

async function propertyCount(window: BrowserWindow): Promise<number> {
  const result: unknown = await window.webContents.executeJavaScript(
    `Array.from(document.querySelectorAll('.wr-style-category-summary')).reduce((count, button) => {
      const match = button.getAttribute('aria-label')?.match(/(\\d+) properties$/);
      return count + Number(match?.[1] ?? 0);
    }, 0)`,
    true,
  );
  if (typeof result !== 'number' || result <= 0)
    throw new Error(`Styles property count is invalid: ${JSON.stringify(result)}`);
  return result;
}

async function assertSearchReset(window: BrowserWindow): Promise<void> {
  await ready(
    window,
    `document.querySelector(${JSON.stringify(searchSelector)})?.value === '' && document.querySelector('[aria-label="Property view"]') === null`,
  );
}

async function measureStyles(window: BrowserWindow, width: number): Promise<string> {
  window.setContentSize(width, 900);
  await ready(window, `innerWidth === ${String(width)}`);
  await paint(window);
  await window.webContents.executeJavaScript(
    `(() => {
      const list = document.querySelector('.wr-style-property-categories');
      if (list instanceof HTMLElement) list.scrollTop = 0;
      const library = document.querySelector('.wr-style-library-content');
      if (library instanceof HTMLElement) library.scrollTop = 0;
      document.activeElement?.blur();
    })()`,
    true,
  );
  const geometry: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const workspace = document.querySelector('.wr-styles-workspace');
      const library = workspace?.querySelector('.wr-style-library');
      const editor = document.querySelector(${JSON.stringify(editorSelector)});
      const layout = document.querySelector('.wr-style-editor-layout');
      const list = document.querySelector('.wr-style-property-categories');
      const preview = document.querySelector('.wr-style-component-preview');
      const context = document.querySelector('.wr-style-context-bar');
      const states = context?.querySelector('.wr-style-state-strip');
      const scope = context?.querySelector('.wr-style-theme-layer');
      const toolbar = editor?.querySelector('.wr-style-property-toolbar');
      const search = toolbar?.querySelector('.wr-style-property-search');
      const searchInput = search?.querySelector('input[type="search"]');
      const previewHeader = preview?.querySelector('.wr-style-preview-heading');
      const previewTheme = previewHeader?.querySelector('[aria-label="Styles preview theme"]');
      const measured = Object.entries({ workspace, library, editor, layout, list, preview, context, states, scope, toolbar, search, previewHeader });
      const missing = measured.filter(([, node]) => !(node instanceof HTMLElement)).map(([name]) => name);
      if (!(searchInput instanceof HTMLInputElement)) missing.push('searchInput');
      if (!(previewTheme instanceof HTMLSelectElement)) missing.push('previewTheme');
      if (missing.length > 0) return { ready: false, missing };

      const workspaceBounds = workspace.getBoundingClientRect();
      const editorBounds = editor.getBoundingClientRect();
      const layoutBounds = layout.getBoundingClientRect();
      const listBounds = list.getBoundingClientRect();
      const previewBounds = preview.getBoundingClientRect();
      const inSameRow = (first, second) => {
        const a = first.getBoundingClientRect();
        const b = second.getBoundingClientRect();
        const centered = Math.abs((a.top + a.bottom) - (b.top + b.bottom)) <= 4;
        return centered && (a.right <= b.left + 1 || b.right <= a.left + 1);
      };
      const desktop = innerWidth >= 1275;
      const narrowPreview = layoutBounds.width <= 700;
      const overflowing = measured
        .filter(([, node]) => node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1)
        .map(([name]) => name);
      const contextHeight = Math.round(context.getBoundingClientRect().height);
      const toolbarHeight = Math.round(toolbar.getBoundingClientRect().height);
      return {
        ready: true,
        width: innerWidth,
        layoutWidth: Math.round(layoutBounds.width),
        editorWidth: Math.round(editorBounds.width),
        previewWidth: Math.round(previewBounds.width),
        noInspector: document.querySelector('.wr-inspector-slot, .wr-object-inspector-slot') === null,
        contained: overflowing.length === 0 && editorBounds.left >= workspaceBounds.left &&
          previewBounds.right <= workspaceBounds.right + 1 && listBounds.bottom <= workspaceBounds.bottom + 1,
        previewPlacement: desktop
          ? !narrowPreview && previewBounds.width < editorBounds.width && previewBounds.left >= editorBounds.right - 1
          : narrowPreview && previewBounds.bottom <= editorBounds.top + 1 && previewBounds.width <= editorBounds.width + 1,
        compactControls: !desktop || (contextHeight <= 44 && inSameRow(states, scope) &&
          toolbarHeight <= 44),
        contextHeight,
        toolbarHeight,
        overflowing,
        scrollingProperties: getComputedStyle(list).overflowY === 'auto',
      };
    })()`,
    true,
  );
  if (
    typeof geometry !== 'object' ||
    geometry === null ||
    Reflect.get(geometry, 'ready') !== true ||
    Reflect.get(geometry, 'contained') !== true ||
    Reflect.get(geometry, 'previewPlacement') !== true ||
    Reflect.get(geometry, 'compactControls') !== true ||
    Reflect.get(geometry, 'scrollingProperties') !== true ||
    Reflect.get(geometry, 'noInspector') !== true
  ) {
    throw new Error(`Styles viewport smoke failed: ${JSON.stringify(geometry)}`);
  }
  return JSON.stringify(geometry);
}

async function captureStyles(window: BrowserWindow, width: number): Promise<string> {
  const geometry = await measureStyles(window, width);
  const screenshotPath = path.resolve(
    'node_modules',
    '.cache',
    width === 1275 ? 'webrad-styles-polished.png' : 'webrad-styles-polished-wide.png',
  );
  await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
  window.webContents.invalidate();
  await paint(window);
  const screenshot = await capturePresentedSmokePage(
    window,
    Date.now() + 10_000,
    `Styles ${String(width)}px`,
  );
  if (screenshot.isEmpty()) throw new Error('Styles screenshot is empty.');
  await fs.writeFile(screenshotPath, screenshot.toPNG());
  return `${geometry}; screenshot=${screenshotPath}`;
}

/** Exercises filtering and reversible edits in the real renderer before existing Designer checks. */
export async function runStylesWorkspaceSmoke(
  window: BrowserWindow,
  options: StylesSmokeOptions,
): Promise<void> {
  const originalSize = window.getContentSize();
  await ready(window, `${componentOptions}.length > 1`);
  const expectedComponentLists = (await window.webContents.executeJavaScript(
    `(() => {
      const input = document.querySelector(${JSON.stringify(componentSearchSelector)});
      const search = input?.parentElement;
      if (!search) throw new Error('Missing Style components search');
      const fieldStyle = getComputedStyle(input);
      const layout = {
        height: search.getBoundingClientRect().height,
        background: fieldStyle.backgroundColor,
        borderWidth: fieldStyle.borderTopWidth,
      };
      if (layout.height !== 36 || layout.background !== 'rgba(0, 0, 0, 0)' || layout.borderWidth !== '0px') {
        throw new Error('Style components search must use the compact Canvas layout: ' + JSON.stringify(layout));
      }
      const all = ${componentOptions};
      if (document.querySelector('[data-style-component-type="WebGroup"]')) {
        throw new Error('Group must be excluded from Style components.');
      }
      if (all.some((name, index) => index > 0 && all[index - 1].localeCompare(name) > 0)) {
        throw new Error('Style components are out of alphabetical order: ' + all.join(', '));
      }
      const matches = all.filter((name) => name.toLocaleLowerCase().includes('box'));
      if (matches.length === 0 || matches.length === all.length) throw new Error('Missing Style component search fixtures');
      return { all, matches };
    })()`,
    true,
  )) as { all: string[]; matches: string[] };
  await setField(window, componentSearchSelector, ' bOx ');
  await ready(
    window,
    `JSON.stringify(${componentOptions}) === ${JSON.stringify(JSON.stringify(expectedComponentLists.matches))}`,
  );
  await setField(window, componentSearchSelector, 'no such smoke component');
  await ready(
    window,
    `${componentOptions}.length === 0 && document.querySelector('.wr-style-components [role="status"]')?.textContent.trim() === 'No matching components.'`,
  );
  await click(window, '.wr-style-components [aria-label="Clear style component search"]');
  await ready(
    window,
    `JSON.stringify(${componentOptions}) === ${JSON.stringify(JSON.stringify(expectedComponentLists.all))}`,
  );
  options.log(
    'renderer Styles component search passed: compact transparent field, alphabetical list, case-insensitive filtering, empty state and clear',
  );

  for (const componentName of ['Edit', 'Text Area', 'Combo Box', 'List Box']) {
    await window.webContents.executeJavaScript(
      `(() => {
        const option = Array.from(document.querySelectorAll('[aria-label="Style components"] [role="option"]'))
          .find((item) => item.querySelector('strong')?.textContent?.trim() === ${JSON.stringify(componentName)});
        if (!(option instanceof HTMLButtonElement)) throw new Error('Missing text style component');
        option.click();
      })()`,
      true,
    );
    await paint(window);
    const needsSampleStyle: unknown = await window.webContents.executeJavaScript(
      `document.querySelector('.wr-style-library .wr-style-list [role="option"]') === null`,
      true,
    );
    const sampleName = `Smoke ${componentName} sample`;
    if (needsSampleStyle === true) {
      await click(window, '.wr-style-section-heading button');
      await setField(window, '.wr-style-create-form input', sampleName);
      await click(window, '.wr-style-create-form button[type="submit"]');
    }
    try {
      await ready(
        window,
        `(() => {
        const control = document.querySelector('.wr-style-preview-frame input, .wr-style-preview-frame textarea, .wr-style-preview-frame select');
        return (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement)
          && control.value.includes('Sample text');
      })()`,
      );
      if (componentName === 'Edit') {
        await setField(window, searchSelector, 'label position');
        const configure = labelledControl('Configure Label position');
        const position = labelledControl('Label position');
        await ready(window, `document.querySelector(${JSON.stringify(configure)}) !== null`);
        const configured: unknown = await window.webContents.executeJavaScript(
          `document.querySelector(${JSON.stringify(configure)}).checked`,
          true,
        );
        if (configured !== true) await click(window, configure);
        const previousPosition: unknown = await window.webContents.executeJavaScript(
          `document.querySelector(${JSON.stringify(position)}).value`,
          true,
        );
        if (typeof previousPosition !== 'string') throw new Error('Missing Edit label position.');
        await setField(window, position, 'right');
        await ready(
          window,
          `(() => {
          const field = document.querySelector('.wr-style-preview-frame .wr-webedit');
          const label = field?.querySelector('.wr-edit-label');
          return label?.textContent === 'Label' && label.getBoundingClientRect().left >= field.getBoundingClientRect().right;
        })()`,
        );
        await setField(window, position, previousPosition);
        if (configured !== true) await click(window, labelledControl('Clear Label position'));
        await setField(window, searchSelector, 'icon position');
        const iconConfigure = labelledControl('Configure Icon position');
        const iconPosition = labelledControl('Icon position');
        await ready(window, `document.querySelector(${JSON.stringify(iconConfigure)}) !== null`);
        const iconConfigured: unknown = await window.webContents.executeJavaScript(
          `document.querySelector(${JSON.stringify(iconConfigure)}).checked`,
          true,
        );
        if (iconConfigured !== true) await click(window, iconConfigure);
        const previousIconPosition: unknown = await window.webContents.executeJavaScript(
          `document.querySelector(${JSON.stringify(iconPosition)}).value`,
          true,
        );
        if (typeof previousIconPosition !== 'string')
          throw new Error('Missing Edit icon position.');
        await setField(window, iconPosition, 'right');
        await ready(
          window,
          `(() => {
          const field = document.querySelector('.wr-style-preview-frame .wr-webedit');
          const icon = field?.querySelector('.wr-edit-icon');
          const input = field?.querySelector('.wr-edit-input');
          if (!field || !icon || !input) return false;
          const fieldBounds = field.getBoundingClientRect();
          const iconBounds = icon.getBoundingClientRect();
          const style = getComputedStyle(field);
          const edgeGap = fieldBounds.right - iconBounds.right - parseFloat(style.borderRightWidth);
          const expectedGap = Math.max(0, parseFloat(style.paddingRight) - 4);
          return iconBounds.left >= input.getBoundingClientRect().right && Math.abs(edgeGap - expectedGap) <= 1.5;
        })()`,
        );
        await setField(window, iconPosition, previousIconPosition);
        if (iconConfigured !== true) await click(window, labelledControl('Clear Icon position'));
        await setField(window, searchSelector, '');
        options.log(
          'renderer Edit label style preview passed: label and icon position controls and right placement',
        );
      }
    } finally {
      if (needsSampleStyle === true) {
        await window.webContents.executeJavaScript(
          `(() => {
            const button = document.querySelector(${JSON.stringify('[aria-label="Delete ' + sampleName + '"]')});
            if (!(button instanceof HTMLButtonElement)) throw new Error('Missing temporary sample style delete control');
            const confirm = window.confirm;
            window.confirm = () => true;
            try { button.click(); } finally { window.confirm = confirm; }
          })()`,
          true,
        );
        await paint(window);
      }
    }
  }
  await selectStyle(window, 'Default Line');
  await ready(
    window,
    `(() => {
      const line = document.querySelector('.wr-style-preview-frame .wr-webline');
      const segments = line?.querySelectorAll('.wr-line-segment');
      const center = line?.querySelector('.wr-line-center');
      return line?.getAttribute('aria-orientation') === 'horizontal' && segments?.length === 2 &&
        center?.querySelector('.wr-line-icon') !== null && center?.textContent === 'Section' &&
        getComputedStyle(segments[0]).borderTopStyle === 'solid';
    })()`,
  );
  await setField(window, searchSelector, 'line style');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Line style'))})?.value === 'solid'`,
  );
  await setField(window, labelledControl('Line style'), 'dashed');
  await ready(
    window,
    `getComputedStyle(document.querySelector('.wr-style-preview-frame .wr-line-segment')).borderTopStyle === 'dashed'`,
  );
  const lineScreenshotPath = path.resolve('node_modules', '.cache', 'webrad-line-style.png');
  await fs.mkdir(path.dirname(lineScreenshotPath), { recursive: true });
  window.webContents.invalidate();
  await paint(window);
  const lineScreenshot = await capturePresentedSmokePage(window, Date.now() + 10_000, 'Line style');
  if (lineScreenshot.isEmpty()) throw new Error('Line style screenshot is empty.');
  await fs.writeFile(lineScreenshotPath, lineScreenshot.toPNG());
  await setField(window, labelledControl('Line style'), 'solid');
  await setField(window, searchSelector, '');
  options.log(
    `renderer Line style preview passed: centered icon and label, solid/dashed strokes; screenshot ${lineScreenshotPath}`,
  );
  await selectStyle(window, 'Default Toast');
  await ready(
    window,
    `(() => {
    const cards = [...document.querySelectorAll('.wr-style-preview-frame .wr-toast-item')];
    return cards.length === 4 && cards.every(card => getComputedStyle(card).boxShadow !== 'none' && card.querySelector('.wr-toast-icon') !== null);
  })()`,
  );
  const toastPreview: unknown = await window.webContents.executeJavaScript(
    `(() => {
      const frame = document.querySelector('.wr-style-preview-frame');
      const preview = frame?.querySelector('.wr-toast-preview');
      const cards = [...(preview?.querySelectorAll('.wr-toast-item') ?? [])];
      if (!(frame instanceof HTMLElement) || !(preview instanceof HTMLElement) || cards.length !== 4) return null;
      const bounds = frame.getBoundingClientRect();
      const states = ['sucess', 'alert', 'danger', 'notifier'];
      return cards.map((card, index) => {
        const item = card.getBoundingClientRect();
        const icon = card.querySelector('.wr-toast-icon');
        const button = card.querySelector('.wr-toast-close');
        return {
          state: card.dataset.toastState, expected: states[index],
          shadow: getComputedStyle(card).boxShadow,
          left: item.left - bounds.left, right: bounds.right - item.right,
          top: item.top - bounds.top, bottom: bounds.bottom - item.bottom,
          icon: icon instanceof SVGElement && Math.abs(icon.getBoundingClientRect().width - 22) < 0.1 && Math.abs(icon.getBoundingClientRect().height - 22) < 0.1 && getComputedStyle(icon).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(icon).backgroundImage === 'none',
          dismiss: button instanceof HTMLButtonElement && button.querySelector('svg') !== null,
        };
      });
    })()`,
    true,
  );
  if (
    !Array.isArray(toastPreview) ||
    toastPreview.length !== 4 ||
    toastPreview.some(
      (item: {
        state: string;
        expected: string;
        shadow: string;
        left: number;
        right: number;
        top: number;
        bottom: number;
        icon: boolean;
        dismiss: boolean;
      }) =>
        item.state !== item.expected ||
        item.shadow === 'none' ||
        Math.min(item.left, item.right, item.top, item.bottom) < 30 ||
        !item.icon ||
        !item.dismiss,
    )
  )
    throw new Error(
      'Toast Styles preview clips the shadow or is missing its icon and close button: ' +
        JSON.stringify(toastPreview),
    );
  const toastScreenshot = path.resolve('node_modules', '.cache', 'webrad-toast-styles-polish.png');
  await fs.mkdir(path.dirname(toastScreenshot), { recursive: true });
  window.webContents.invalidate();
  await paint(window);
  const toastCapture = await capturePresentedSmokePage(
    window,
    Date.now() + 10_000,
    'Toast Styles preview',
  );
  if (toastCapture.isEmpty()) throw new Error('Toast Styles screenshot is empty.');
  await fs.writeFile(toastScreenshot, toastCapture.toPNG());
  options.log(
    'renderer Toast style preview passed: four states, icons, dismiss controls and uncut shadow space; screenshot=' +
      toastScreenshot,
  );
  await selectStyle(window, 'Default Message Dialog');
  await ready(
    window,
    `(() => {
      const panel = document.querySelector('.wr-style-preview-frame .wr-message-dialog-preview[data-variant="info"]');
      if (!(panel instanceof HTMLElement) || panel.offsetWidth <= 0 || panel.offsetHeight <= 0) return false;
      return panel.querySelector('.wr-message-dialog-title')?.textContent === 'Message Dialog' &&
        panel.querySelector('.wr-message-dialog-message')?.textContent === 'Choose an option to continue.' &&
        panel.querySelector('.wr-message-dialog-icon svg') !== null &&
        panel.querySelector('.wr-message-dialog-close') !== null &&
        [...panel.querySelectorAll('button[data-result]')].map(button => button.dataset.result).join(',') === 'yes,no' &&
        getComputedStyle(panel).boxShadow !== 'none';
    })()`,
  );
  const variantSelector = '[aria-label="Preview variant"]';
  const successBackground = 'Success background color';
  await setField(window, searchSelector, successBackground);
  await click(window, labelledControl('Configure ' + successBackground));
  await setField(window, labelledControl(successBackground + ' type'), 'custom');
  await setField(window, labelledControl(successBackground), '#176b53');
  await setField(window, variantSelector, 'success');
  await ready(
    window,
    `(() => {
      const panel = document.querySelector('.wr-message-dialog-preview[data-variant="success"]');
      return panel !== null && getComputedStyle(panel).backgroundColor === 'rgb(23, 107, 83)';
    })()`,
  );
  await setField(window, variantSelector, 'info');
  await ready(
    window,
    `(() => {
      const panel = document.querySelector('.wr-message-dialog-preview[data-variant="info"]');
      return panel !== null && getComputedStyle(panel).backgroundColor !== 'rgb(23, 107, 83)';
    })()`,
  );
  await click(window, labelledControl('Clear ' + successBackground));
  await setField(window, searchSelector, '');
  options.log(
    'renderer Message Dialog Styles preview passed: icon, message, actions, close control and variant-specific color',
  );
  await selectStyle(window, 'Default PageTabs');
  await ready(
    window,
    `(() => {
      const tabs = document.querySelector('.wr-style-preview-frame .wr-webpagetabs');
      const strip = tabs?.querySelector('.wr-page-tabs-strip');
      const active = strip?.querySelector('[data-webrad-active="true"]');
      const inactive = strip?.querySelector('[data-webrad-active="false"]');
      const close = inactive?.querySelector('.wr-page-tabs-close');
      if (!tabs || !strip || !active || !inactive || !close) return false;
      const activePaint = getComputedStyle(active);
      const framePaint = getComputedStyle(tabs);
      const transparent = 'rgba(0, 0, 0, 0)';
      return active.querySelector('[role="tab"]')?.textContent === 'Home' &&
        inactive.querySelector('[role="tab"]')?.textContent === 'Details' &&
        framePaint.backgroundColor === transparent &&
        getComputedStyle(strip).backgroundColor === transparent &&
        activePaint.backgroundColor === transparent &&
        activePaint.borderBottomColor === activePaint.color &&
        [framePaint.borderTopWidth, framePaint.borderRightWidth,
          framePaint.borderBottomWidth, framePaint.borderLeftWidth].every(width => width === '0px') &&
        parseFloat(framePaint.borderTopLeftRadius) > 0 &&
        close.getBoundingClientRect().width === 24 && close.getBoundingClientRect().height === 24 &&
        strip.scrollWidth <= strip.clientWidth;
    })()`,
  );
  options.log(
    'renderer Page Tabs style preview passed: borderless transparent frame, transparent strip and active tab, active indicator, close size and fitted captions',
  );
  await selectStyle(window, 'Default Popup');
  await assertSearchReset(window);
  const allCount = await propertyCount(window);
  await ready(
    window,
    `document.querySelector('.wr-style-category-summary[aria-label^="Layout & size,"]') !== null`,
  );
  await setField(window, searchSelector, 'display');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Configure Display'))}) !== null`,
  );

  await selectStyle(window, 'PrimaryButton');
  await assertSearchReset(window);
  await window.webContents.executeJavaScript(
    `document.querySelector('.wr-style-name-field input').focus()`,
    true,
  );
  await setField(window, '.wr-style-name-field input', 'Discard this smoke rename');
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  await ready(
    window,
    `document.querySelector('.wr-style-name-field input')?.value === 'PrimaryButton' && document.querySelector('.wr-style-library .wr-style-list [aria-selected="true"] strong')?.textContent?.trim() === 'PrimaryButton'`,
  );
  await click(window, '.wr-style-category-summary[aria-label^="Motion,"]');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Configure Transition duration'))})?.checked === true && document.querySelector(${JSON.stringify(labelledControl('Transition duration'))})?.value === '200'`,
  );

  await setField(window, searchSelector, 'transition duration');
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Transition duration'))})?.value === '200'`,
  );
  await window.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(labelledControl('Transition duration'))}).focus()`,
    true,
  );
  await setField(window, labelledControl('Transition duration'), '');
  await setField(window, labelledControl('Transition duration'), '-');
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Transition duration'))})?.value === '200' && document.querySelector(${JSON.stringify(labelledControl('Transition duration'))})?.getAttribute('role') === 'spinbutton'`,
  );
  await setField(window, labelledControl('Transition duration'), '350');
  await click(window, labelledControl('Clear Transition duration'));
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Configure Transition duration'))})?.checked === false`,
  );
  await click(window, labelledControl('Configure Transition duration'));
  await setField(window, labelledControl('Transition duration'), '200');
  await setField(window, searchSelector, 'background color');
  await ready(window, colorInputValueMatches(labelledControl('Background color'), '#0284c7'));

  await setField(window, searchSelector, 'transition');
  await click(window, '.wr-style-state-strip [aria-label="Hover"]');
  await assertSearchReset(window);
  await setField(window, searchSelector, 'transform');
  await selectStyle(window, 'Default Popup');
  await assertSearchReset(window);

  await createPageSnapshotStyle(window);
  await setField(window, searchSelector, 'text color');
  await click(window, labelledControl('Predefined colors for Text color'));
  await click(window, '[aria-label="Use theme text for Text color"]');
  await setField(window, '[aria-label="Style theme layer"]', 'dark');
  const scope = '.wr-style-preview-scope';
  const previewSelector = '[aria-label="Styles preview theme"]';
  await setField(window, previewSelector, 'light');
  await ready(
    window,
    `document.querySelector('${scope}[data-comparing]')?.textContent?.includes('Editing Dark · Previewing Light') === true`,
  );
  await click(window, `${scope} button`);
  await ready(window, `document.querySelector('${previewSelector}')?.value === 'dark'`);
  await setField(window, previewSelector, 'light');
  await click(window, `${scope} input[type="checkbox"]`);
  await ready(
    window,
    `document.querySelector('${previewSelector}')?.disabled === true &&
      document.querySelector('.wr-style-preview-frame')?.dataset.webradTheme === 'dark' &&
      !document.querySelector('${scope}[data-comparing]')`,
  );
  await click(window, `${scope} input[type="checkbox"]`);
  await ready(window, `document.querySelector('${searchSelector}')?.value === 'text color'`);
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Set Text color'))})?.getAttribute('data-style-inherited-from') === 'Shared / Base'`,
  );
  await click(window, labelledControl('Configure Text color'));
  await ready(window, colorInputValueMatches(labelledControl('Text color'), '#f1f5f9'));
  await click(window, labelledControl('Clear Text color'));
  await ready(
    window,
    `document.querySelector(${JSON.stringify(labelledControl('Set Text color'))})?.getAttribute('data-style-inherited-from') === 'Shared / Base'`,
  );
  await setField(window, '[aria-label="Style theme layer"]', 'shared');
  await setField(window, '[aria-label="Styles preview theme"]', 'light');
  await ready(
    window,
    `document.querySelector('${scope}')?.textContent?.includes('both themes') === true`,
  );
  options.log(
    'renderer Styles theme scope passed: override comparison, preview alignment, follow edits and Shared inheritance',
  );
  options.log(
    'renderer UX Styles editing passed: native Escape cancels rename and incomplete numeric drafts; theme override inherits Shared value and origin; clearing restores inheritance',
  );
  const typography: unknown = await window.webContents.executeJavaScript(`(() => {
    const node = document.querySelector('.wr-style-preview-frame .wr-webpage');
    if (!(node instanceof HTMLElement)) throw new Error('Missing theme typography sample');
    const style = getComputedStyle(node);
    if (!style.fontFamily.includes('Roboto')) throw new Error('Default theme font must be Roboto');
    return [style.fontFamily.split(',')[0].trim(), style.fontSize, style.fontWeight];
  })()`);
  for (const [mode, expected] of [
    ['dark', 'rgb(241, 245, 249)'],
    ['light', 'rgb(15, 23, 42)'],
  ] as const) {
    await setField(window, '[aria-label="Styles preview theme"]', mode);
    await ready(
      window,
      `(() => {
      const node = document.querySelector('.wr-style-preview-frame .wr-webpage');
      if (!(node instanceof HTMLElement)) return false;
      const style = getComputedStyle(node);
      return style.color === ${JSON.stringify(expected)} &&
        JSON.stringify([style.fontFamily.split(',')[0].trim(), style.fontSize, style.fontWeight]) === ${JSON.stringify(JSON.stringify(typography))};
    })()`,
    );
  }
  await click(window, '[aria-label="Themes"]');
  await ready(
    window,
    `document.querySelectorAll('[data-theme-role]').length === ${String(THEME_COLOR_NAMES.length)} && document.querySelector('[aria-label="Color palette"]') === null`,
  );
  const originalTheme: unknown = await window.webContents.executeJavaScript(
    `document.querySelector('[aria-label="Initial application theme"]')?.value`,
    true,
  );
  await window.webContents.executeJavaScript(
    `Array.from(document.querySelectorAll('.wr-styles-themes-panel button')).find((button) => button.textContent.trim() === 'Add color').click()`,
    true,
  );
  await paint(window);
  const customId: unknown = await window.webContents.executeJavaScript(
    `Array.from(document.querySelectorAll('[data-custom-theme-color]')).at(-1)?.getAttribute('data-custom-theme-color')`,
    true,
  );
  if (typeof customId !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/u.test(customId))
    throw new Error('Missing custom theme color.');
  await setField(window, `[aria-label="Color ${customId} name"]`, 'Smoke brand');
  await setField(window, `[aria-label="light ${customId} value"]`, '#0d9488');
  await ready(
    window,
    `document.querySelector('[aria-label="dark ${customId} value"]')?.value === '#0d9488' && document.querySelector('[aria-label="dark ${customId} value"]')?.disabled === true`,
  );
  await click(window, `[aria-label="Use same color in both themes for ${customId}"]`);
  await setField(window, `[aria-label="dark ${customId} value"]`, '#5eead4');
  await setField(window, '[aria-label="Initial application theme"]', 'system');
  await click(window, '.wr-styles-themes-panel .wr-styles-theme-actions button:last-child');
  await click(window, '[aria-label="Themes"]');
  await ready(
    window,
    `document.querySelector('[aria-label="Initial application theme"]')?.value === 'system' && document.querySelector('[aria-label="Color ${customId} name"]')?.value === 'Smoke brand' && document.querySelector('[aria-label="light ${customId} value"]')?.value === '#0d9488' && document.querySelector('[aria-label="dark ${customId} value"]')?.value === '#5eead4' && document.querySelector('[aria-label="Use same color in both themes for ${customId}"]')?.checked === false`,
  );
  await click(window, `[aria-label="Remove theme color ${customId}"]`);
  await setField(window, '[aria-label="Initial application theme"]', String(originalTheme));
  await click(window, '.wr-styles-themes-panel .wr-styles-theme-actions button:last-child');
  options.log(
    'renderer unified themes Styles passed: Color palette absent / semantic color picker / Light and Dark rendered colors / fixed and adaptive custom colors / saved System mode / original mode restored',
  );
  const captures: string[] = [];
  let narrowGeometry: string;
  try {
    narrowGeometry = await measureStyles(window, 1000);
    for (const width of [1275, 1600]) captures.push(await captureStyles(window, width));
  } finally {
    await deletePageSnapshotStyle(window);
    const [width, height] = originalSize;
    if (width !== undefined && height !== undefined) window.setContentSize(width, height);
    await paint(window);
  }
  options.log(
    `renderer Styles property search passed: ${String(allCount)} properties; property comboboxes, individual preview corner radii, search and reset; ${captures.join('; ')}`,
  );
  options.log(
    'renderer Styles presented screenshots passed: Toast, 1275px and 1600px; newly presented marker-free images',
  );
  options.log(
    `renderer Styles compact layout passed: grouped state and scope, single property search; no horizontal overflow at 1000px, 1275px and 1600px; ${narrowGeometry}`,
  );
}
