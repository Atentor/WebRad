import { defaultComponentRegistry } from '@webrad/component-registry';
import {
  addComponent,
  addPage,
  bindComponentEvent,
  createPage,
  updateComponent,
  type LayoutItem,
  type PageModel,
  type PageTabsConfiguration,
  type WebRadProject,
} from '@webrad/project-model';
import { createDefaultWebMenuConfiguration } from '@webrad/runtime/menu-model';
import type { BrowserWindow } from 'electron';

const pageName = 'TabsLayout';
const editorHostName = 'TextAreaTabsLayout';
const navigationHostName = 'TabNavigation';
const navigationSourceName = 'TabNavigationSource';
const initialNotes = [
  'Inspection notes',
  'First observation',
  'Second observation',
  'Third observation',
  'A longer paragraph wraps onto more lines as the available width decreases. '.repeat(5),
].join('\n');

export function addPageTabsSmokePages(project: WebRadProject): WebRadProject {
  const fill = createPage('TabFill');
  let fitted = createPage('TabContent');
  fitted = updateComponent(fitted, fitted.rootComponentId, (root) => ({
    ...root,
    layout: {
      ...root.layout,
      item: {
        ...root.layout.item,
        width: 'fit-content',
        height: 'fit-content',
        minHeight: 200,
        maxHeight: 224,
      },
    },
  }));

  const fitTab = {
    key: 'intrinsic',
    pageId: fitted.id,
    caption: 'Content sized',
    closable: true,
  };
  const fillTab = { key: 'fill', pageId: fill.id, caption: 'Fill', closable: false };
  const addTabs = (
    page: PageModel,
    id: string,
    y: number,
    height: number,
    sizing: Pick<LayoutItem, 'width' | 'height'>,
    configuration: Omit<PageTabsConfiguration, 'schemaVersion' | 'activeKey'>,
    openHostMenuInTabs = true,
  ): PageModel => {
    const node = defaultComponentRegistry.createComponent('WebPageTabs', {
      id,
      name: id,
      parentId: page.rootComponentId,
      x: 12,
      y,
      width: 140,
      height,
      props: {
        openHostMenuInTabs,
        persistTabs: false,
        syncUrl: false,
        tabsConfig: { schemaVersion: 1, activeKey: null, ...configuration },
      },
    });
    return addComponent(
      page,
      {
        ...node,
        layout: {
          ...node.layout,
          item: {
            ...node.layout.item,
            ...sizing,
            right: 12,
          },
        },
      },
      page.rootComponentId,
    );
  };
  fitted = addTabs(
    fitted,
    'NestedTabs',
    12,
    80,
    { width: 'fit-content', height: 'fixed' },
    { tabs: [fillTab] },
  );
  fitted = addComponent(
    fitted,
    defaultComponentRegistry.createComponent('WebButton', {
      id: 'TabBottomButton',
      name: 'TabBottomButton',
      parentId: fitted.rootComponentId,
      x: 16,
      y: 176,
      width: 264,
      height: 48,
    }),
    fitted.rootComponentId,
  );

  let host = createPage(pageName);
  host = addTabs(
    host,
    'BoundedTabs',
    12,
    150,
    { width: 'stretch', height: 'fixed' },
    {
      tabs: [{ ...fitTab, caption: 'Content sized with a long tab caption' }, fillTab],
      layout: { position: 'right', alignment: 'end', density: 'compact' },
    },
  );
  host = addTabs(
    host,
    'FitTabs',
    188,
    150,
    { width: 'fit-content', height: 'fit-content' },
    { tabs: [fitTab, { ...fillTab, visible: false }] },
  );

  let notes = createPage('TabNotes');
  notes = updateComponent(notes, notes.rootComponentId, (root) => ({
    ...root,
    layout: {
      container: { ...root.layout.container, mode: 'column' },
      item: { ...root.layout.item, height: 'fit-content' },
    },
  }));
  const field = defaultComponentRegistry.createComponent('WebTextArea', {
    id: 'TabNotesField',
    name: 'TabNotesField',
    parentId: notes.rootComponentId,
    props: { rows: 1, value: initialNotes },
  });
  notes = addComponent(
    notes,
    {
      ...field,
      layout: {
        ...field.layout,
        item: { ...field.layout.item, width: 'stretch', height: 'fit-content', minHeight: 64 },
      },
    },
    notes.rootComponentId,
  );
  const editorHost = addTabs(
    createPage(editorHostName),
    'TextAreaTabs',
    12,
    150,
    { width: 'stretch', height: 'fit-content' },
    { tabs: [fillTab, { key: 'notes', pageId: notes.id, caption: 'Notes', closable: false }] },
  );
  const addNavigationMenu = (page: PageModel, id: string): PageModel =>
    addComponent(
      page,
      defaultComponentRegistry.createComponent('WebMenu', {
        id,
        name: id,
        parentId: page.rootComponentId,
        x: 12,
        y: 12,
        width: 180,
        height: 44,
        props: {
          configuration: {
            ...createDefaultWebMenuConfiguration(),
            items: [{ id: 'go-to-fill', label: 'Open Fill', page: fill.id }],
          },
        },
      }),
      page.rootComponentId,
    );
  let navigationSource = addNavigationMenu(createPage(navigationSourceName), 'EmbeddedMenu');
  navigationSource = addComponent(
    navigationSource,
    defaultComponentRegistry.createComponent('WebButton', {
      id: 'NavigateToFill',
      name: 'NavigateToFill',
      parentId: navigationSource.rootComponentId,
      x: 210,
      y: 12,
      props: { caption: 'Navigate to Fill' },
    }),
    navigationSource.rootComponentId,
  );
  navigationSource = bindComponentEvent(
    navigationSource,
    'NavigateToFill',
    'OnClick',
    'NavigateToFillPage',
  );
  let navigationHost = addTabs(
    addNavigationMenu(createPage(navigationHostName), 'HostMenu'),
    'NavigationTabs',
    72,
    220,
    { width: 'stretch', height: 'fixed' },
    { tabs: [{ key: 'source', pageId: navigationSource.id, caption: 'Source', closable: false }] },
    false,
  );
  navigationHost = addComponent(
    navigationHost,
    defaultComponentRegistry.createComponent('WebButton', {
      id: 'OpenFillTab',
      name: 'OpenFillTab',
      parentId: navigationHost.rootComponentId,
      x: 210,
      y: 12,
      props: { caption: 'Open by code' },
    }),
    navigationHost.rootComponentId,
  );
  navigationHost = bindComponentEvent(navigationHost, 'OpenFillTab', 'OnClick', 'OpenFill');
  return [fill, fitted, host, notes, editorHost, navigationSource, navigationHost].reduce(
    (next, page) => addPage(next, page),
    project,
  );
}

export const pageTabsSmokeSources = {
  [`pages/${navigationHostName}.ts`]: `import { TabNavigationGenerated } from './TabNavigation.generated';
export class TabNavigation extends TabNavigationGenerated {
  private OpenFill(): void {
    this.NavigationTabs.open('TabFill');
  }
}
`,
  [`pages/${navigationSourceName}.ts`]: `import { TabNavigationSourceGenerated } from './TabNavigationSource.generated';
export class TabNavigationSource extends TabNavigationSourceGenerated {
  private NavigateToFillPage(): void {
    Navigate('TabFill');
  }
}
`,
};

/** Checks the compiled browser page in the integration smoke's existing Electron window. */
export async function runPageTabsRuntimeSmoke(
  browser: BrowserWindow,
  previewUrl: string,
  log: (message: string) => void,
): Promise<void> {
  await browser.loadURL(new URL(pageName.toLowerCase(), previewUrl).href);
  const evidence: unknown[] = [];
  for (const width of [960, 320, 960]) {
    browser.setContentSize(width, 500);
    evidence.push(
      await browser.webContents.executeJavaScript(
        `(async () => {
          const paint = () => new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)));
          await paint();
          const bounded = document.querySelector('[data-webrad-id="BoundedTabs"]');
          const fit = document.querySelector('[data-webrad-id="FitTabs"]');
          const panelFor = tabs => tabs.querySelector(':scope > .wr-page-tabs-body > [role="tabpanel"]:not([hidden])');
          const headers = bounded?.querySelectorAll(':scope > .wr-page-tabs-strip [role="tab"]');
          const boundedPanel = bounded && panelFor(bounded);
          const fitPanel = fit && panelFor(fit);
          if (!boundedPanel || !fitPanel || headers?.length !== 2)
            throw new Error('Page Tabs responsive fixture did not mount.');
          const page = boundedPanel.firstElementChild;
          const nestedLabel = page.querySelector('.wr-page-tabs-label');
          const sizes = {
            viewport: innerWidth,
            document: document.documentElement.scrollWidth,
            page: [page.offsetWidth, page.offsetHeight],
            minimum: getComputedStyle(page).minHeight,
            panel: [boundedPanel.clientWidth, boundedPanel.clientHeight],
            scroll: [boundedPanel.scrollWidth, boundedPanel.scrollHeight],
            fit: [fit.offsetWidth, fit.offsetHeight, fitPanel.clientHeight],
            nestedDensity: getComputedStyle(nestedLabel).minHeight,
          };
          if (sizes.viewport !== ${String(width)} || sizes.document > sizes.viewport ||
              sizes.page[0] !== 280 || sizes.page[1] !== 224 || sizes.minimum !== '200px' ||
              sizes.scroll[1] < 224 || sizes.panel[1] >= sizes.scroll[1] ||
              (sizes.scroll[0] > sizes.panel[0]) !== (sizes.viewport === 320) ||
              sizes.fit[0] < 280 || sizes.fit[1] <= 224 || sizes.fit[2] !== 224 ||
              sizes.nestedDensity !== '34px') {
            throw new Error('Page Tabs sizing failed: ' + JSON.stringify(sizes));
          }
          boundedPanel.scrollTop = boundedPanel.scrollHeight;
          const bottom = page.querySelector('[data-webrad-id="TabBottomButton"]');
          if (boundedPanel.scrollTop <= 0 ||
              bottom.getBoundingClientRect().bottom > boundedPanel.getBoundingClientRect().bottom + 1) {
            throw new Error('Page Tabs content could not scroll into view: ' + JSON.stringify(sizes));
          }
          headers[1].click();
          await paint();
          const fillPanel = panelFor(bounded);
          const fillPage = fillPanel.firstElementChild;
          const fillSize = [fillPage.offsetWidth, fillPage.offsetHeight];
          if (!boundedPanel.hidden || fillSize[0] !== fillPanel.clientWidth ||
              fillSize[1] !== fillPanel.clientHeight) {
            throw new Error('Page Tabs fill sizing failed: ' + JSON.stringify(fillSize));
          }
          headers[0].click();
          await paint();
          if (panelFor(bounded).firstElementChild !== page || page.offsetHeight !== 224)
            throw new Error('Page Tabs fit-content page changed after reactivation.');

          return { ...sizes, fillSize };
        })()`,
        true,
      ),
    );
  }
  await browser.webContents.executeJavaScript(
    `(() => {
      const fit = document.querySelector('[data-webrad-id="FitTabs"]');
      const strip = fit.querySelector(':scope > .wr-page-tabs-strip');
      strip.querySelector('.wr-page-tabs-close').click();
      if (getComputedStyle(strip).display !== 'none' || fit.offsetHeight > 2)
        throw new Error('A Page Tabs strip with only hidden headers still occupies space.');
    })()`,
    true,
  );
  await browser.loadURL(new URL(editorHostName.toLowerCase(), previewUrl).href);
  evidence.push(await checkTextAreaTab(browser));
  await browser.loadURL(new URL(navigationHostName.toLowerCase(), previewUrl).href);
  evidence.push(
    await browser.webContents.executeJavaScript(
      `(async () => {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const tabs = document.querySelector('[data-webrad-id="NavigationTabs"]');
        const embeddedLink = document.querySelector('[data-webrad-id="EmbeddedMenu"] [data-menu-item="go-to-fill"]');
        const hostLink = document.querySelector('[data-webrad-id="HostMenu"] [data-menu-item="go-to-fill"]');
        const openByCode = document.querySelector('[data-webrad-id="OpenFillTab"]');
        const navigateButton = document.querySelector('[data-webrad-id="NavigateToFill"]');
        if (!tabs || !embeddedLink || !hostLink || !openByCode || !navigateButton)
          throw new Error('Page Tabs navigation fixture did not mount.');
        const isFillActive = () => tabs.querySelector('[role="tab"][aria-selected="true"]')?.textContent === 'TabFill';
        const closeFill = () => tabs.querySelector('.wr-page-tabs-close:not([hidden])').click();
        embeddedLink.click();
        if (!isFillActive()) throw new Error('Embedded menu did not open Fill in a tab.');
        closeFill();
        openByCode.click();
        await Promise.resolve();
        if (!isFillActive()) throw new Error('Explicit open() did not open Fill in a tab.');
        closeFill();
        navigateButton.focus();
        navigateButton.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        navigateButton.click();
        await Promise.resolve();
        if (!isFillActive()) throw new Error('Embedded Navigate() did not open Fill in a tab.');
        closeFill();
        hostLink.click();
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (tabs.isConnected || !location.pathname.endsWith('/tabfill'))
          throw new Error('Host menu did not navigate to Fill as a project page.');
        return { embeddedMenuTab: true, explicitTab: true, embeddedNavigateTab: true, hostMenuPage: true };
      })()`,
      true,
    ),
  );
  log(`renderer Page Tabs responsive runtime passed: ${JSON.stringify(evidence)}`);
}

interface TextAreaTabSize {
  fieldWidth: number;
  fieldHeight: number;
  pageHeight: number;
  tabsHeight: number;
}

async function checkTextAreaTab(
  browser: BrowserWindow,
): Promise<Readonly<Record<string, TextAreaTabSize>>> {
  const { webContents } = browser;
  const controls = `
    const tabs = document.querySelector('[data-webrad-id="TextAreaTabs"]');
    const headers = tabs.querySelectorAll(':scope > .wr-page-tabs-strip [role="tab"]');
    const field = tabs.querySelector('textarea[data-webrad-id="TabNotesField"]');
    const panel = field.closest('[role="tabpanel"]');
    const page = panel.firstElementChild;`;
  const measure = async (value: string, width: number): Promise<TextAreaTabSize> =>
    webContents.executeJavaScript(
      `(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      ${controls}
      const strip = tabs.querySelector(':scope > .wr-page-tabs-strip');
      const size = {
        fieldWidth: field.offsetWidth, fieldHeight: field.offsetHeight,
        pageHeight: page.offsetHeight, tabsHeight: tabs.offsetHeight,
      };
      if (innerWidth !== ${width} || panel.hidden || field.value !== ${JSON.stringify(value)} ||
          field.scrollHeight > field.clientHeight + 1 || size.pageHeight < size.fieldHeight - 1 ||
          panel.clientHeight < size.pageHeight - 1 || size.tabsHeight < strip.offsetHeight + size.pageHeight - 1)
        throw new Error('Text Area content does not fit in its active page and tabs: ' + JSON.stringify(size));
      return size;
    })()`,
      true,
    );
  const grew = (after: TextAreaTabSize, before: TextAreaTabSize): boolean =>
    after.fieldHeight > before.fieldHeight &&
    after.pageHeight > before.pageHeight &&
    after.tabsHeight > before.tabsHeight;

  webContents.focus();
  await webContents.executeJavaScript(
    `(() => {
    ${controls}
    if (!panel.hidden || headers[0].getAttribute('aria-selected') !== 'true')
      throw new Error('The Text Area page must start in an inactive tab.');
    headers[1].click();
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  })()`,
    true,
  );
  const initial = await measure(initialNotes, 960);
  const addition = '\nFourth observation\nFifth observation\nSixth observation';
  await webContents.insertText(addition);
  const editedNotes = initialNotes + addition;
  const edited = await measure(editedNotes, 960);
  if (initial.fieldHeight <= 64 || !grew(edited, initial))
    throw new Error('Typing additional lines did not grow the Text Area, page and tabs.');

  browser.setContentSize(320, 500);
  const wrapped = await measure(editedNotes, 320);
  if (wrapped.fieldWidth >= edited.fieldWidth || !grew(wrapped, edited))
    throw new Error(
      'Wrapping the same text at mobile width did not grow the Text Area, page and tabs.',
    );
  await webContents.executeJavaScript(
    `(() => {
    ${controls}
    headers[0].click();
    if (!panel.hidden) throw new Error('The Text Area tab did not deactivate.');
    headers[1].click();
    if (panel.hidden || !tabs.contains(panel) || panel.firstElementChild !== page || !page.contains(field))
      throw new Error('Reactivating the tab replaced the edited Text Area page.');
    field.focus();
    field.select();
  })()`,
    true,
  );
  const reopened = await measure(editedNotes, 320);
  if (
    reopened.fieldHeight !== wrapped.fieldHeight ||
    reopened.pageHeight !== wrapped.pageHeight ||
    reopened.tabsHeight !== wrapped.tabsHeight
  )
    throw new Error('The preserved Text Area changed height after tab reactivation.');

  browser.setContentSize(960, 500);
  const widened = await measure(editedNotes, 960);
  if (widened.fieldWidth !== edited.fieldWidth || !grew(reopened, widened))
    throw new Error('Widening the tab did not shrink the wrapped Text Area, page and tabs.');
  await webContents.insertText('Short note');
  const short = await measure('Short note', 960);
  if (short.fieldHeight !== 64 || !grew(widened, short))
    throw new Error(
      'Replacing the text did not shrink the field to its minimum and resize its page and tabs.',
    );
  return { initial, edited, wrapped, reopened, widened, short };
}
