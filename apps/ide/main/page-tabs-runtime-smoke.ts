import { defaultComponentRegistry } from '@webrad/component-registry';
import {
  addComponent,
  addPage,
  createPage,
  updateComponent,
  type PageModel,
  type PageTabsConfiguration,
  type WebRadProject,
} from '@webrad/project-model';
import type { BrowserWindow } from 'electron';

const pageName = 'TabsLayout';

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
    configuration: Omit<PageTabsConfiguration, 'schemaVersion' | 'activeKey'>,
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
            width: id === 'BoundedTabs' ? 'stretch' : 'fit-content',
            height: id === 'FitTabs' ? 'fit-content' : 'fixed',
            right: 12,
          },
        },
      },
      page.rootComponentId,
    );
  };
  fitted = addTabs(fitted, 'NestedTabs', 12, 80, { tabs: [fillTab] });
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
  host = addTabs(host, 'BoundedTabs', 12, 150, {
    tabs: [{ ...fitTab, caption: 'Content sized with a long tab caption' }, fillTab],
    layout: { position: 'right', alignment: 'end', density: 'compact' },
  });
  host = addTabs(host, 'FitTabs', 188, 150, { tabs: [fitTab, { ...fillTab, visible: false }] });
  return addPage(addPage(addPage(project, fill), fitted), host);
}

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
  log(`renderer Page Tabs responsive runtime passed: ${JSON.stringify(evidence)}`);
}
