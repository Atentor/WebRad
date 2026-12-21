import { defaultComponentRegistry } from '@webrad/component-registry';
import { createDefaultWebFloatingMenuConfiguration } from '@webrad/runtime/floating-menu-model';
import {
  addComponent,
  bindComponentEvent,
  createDefaultApiClientConfiguration,
  createDefaultDataGridConfiguration,
  createProject,
  updatePage,
  updateComponentStyleState,
  applyDefaultComponentStyle,
} from '@webrad/project-model';

export function popupSmokeProject() {
  const project = createProject('PopupLayout');
  let page = project.pages[0]!;
  page = {
    ...page,
    components: page.components.map((node) =>
      node.id === page.rootComponentId
        ? {
            ...node,
            layout: { ...node.layout, container: { ...node.layout.container, mode: 'row' } },
          }
        : node,
    ),
  };
  for (const [id, type, parentId, caption] of [
    ['popup', 'WebPopup', page.rootComponentId, ''],
    ['message', 'WebLabel', 'popup', 'Você tem certeza que deseja EXCLUIR?'],
    ['actions', 'WebGroup', 'popup', ''],
    ['yes', 'WebButton', 'actions', 'Sim'],
    ['no', 'WebButton', 'actions', 'Não'],
  ]) {
    if (!id || !type || !parentId) throw new Error('Invalid popup fixture');
    let node = defaultComponentRegistry.createComponent(type, {
      id,
      name: id === 'popup' ? 'Popup1' : `Control${id}`,
      parentId,
      x: 0,
      y: 0,
      width: id === 'popup' ? 296 : id === 'message' ? 260 : 96,
      height: id === 'popup' ? 200 : 36,
      props: { ...(caption ? { caption } : {}), visible: id !== 'popup' },
    });
    if (id === 'popup') node = applyDefaultComponentStyle(node, project.styles);
    if (id === 'popup' || id === 'actions')
      node = {
        ...node,
        layout: {
          container: {
            ...node.layout.container,
            mode: id === 'popup' ? 'column' : 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 12,
          },
          item: {
            ...node.layout.item,
            ...(id === 'actions' ? { width: 'fit-content', height: 'fit-content' } : {}),
          },
        },
      };
    page = addComponent(page, node, parentId);
  }
  const apiConfiguration = createDefaultApiClientConfiguration();
  const operation = apiConfiguration.operations[0];
  if (operation === undefined) throw new Error('Missing default API operation for Popup fixture');
  const gridApi = defaultComponentRegistry.createComponent('WebApiClient', {
    id: 'responsive-grid-api',
    name: 'ResponsiveGridApi',
    parentId: page.rootComponentId,
    props: {
      apiClientConfig: {
        ...apiConfiguration,
        operations: [
          {
            ...operation,
            responseSchema: {
              version: 1,
              root: {
                id: 'responsive-grid-response',
                name: 'Response',
                path: '',
                kind: 'list',
                fieldType: 'list',
                nullable: false,
                children: [
                  {
                    id: 'responsive-grid-id',
                    name: 'id',
                    path: '/*/id',
                    kind: 'field',
                    fieldType: 'integer',
                    nullable: false,
                    children: [],
                  },
                  {
                    id: 'responsive-grid-name',
                    name: 'name',
                    path: '/*/name',
                    kind: 'field',
                    fieldType: 'string',
                    nullable: false,
                    children: [],
                  },
                ],
              },
            },
          },
        ],
      },
    },
  });
  page = addComponent(page, gridApi, page.rootComponentId);
  const gridConfiguration = createDefaultDataGridConfiguration();
  for (const [name, type, parentId] of [
    ['ResponsiveMain', 'WebGroup', page.rootComponentId],
    ['ResponsiveSection', 'WebGroup', 'ResponsiveMain'],
    ['ResponsiveGrid', 'WebDataGrid', 'ResponsiveSection'],
    ['ViewportToast', 'WebToast', page.rootComponentId],
  ] as const) {
    const node = defaultComponentRegistry.createComponent(type, {
      id: name,
      name,
      parentId,
      props:
        type === 'WebDataGrid'
          ? {
              dataGridConfig: {
                ...gridConfiguration,
                apiClientId: gridApi.id,
                operationId: operation.id,
                columns: gridConfiguration.columns.map((column, index) =>
                  index === 0
                    ? { ...column, cellKind: 'button', fieldPath: '/id', fixedCaption: 'Actions' }
                    : column,
                ),
              },
            }
          : {},
    });
    const control =
      type === 'WebToast'
        ? applyDefaultComponentStyle(node, project.styles)
        : {
            ...node,
            layout: {
              container: {
                ...node.layout.container,
                mode: type === 'WebGroup' ? ('column' as const) : ('fixed' as const),
              },
              item: {
                ...node.layout.item,
                width: 'stretch' as const,
                height: 'fit-content' as const,
              },
            },
            props: { ...node.props, visible: name !== 'ResponsiveSection' },
          };
    page = addComponent(page, control, parentId);
  }
  for (const [name, type, parentId, container, sizing, width] of [
    [
      'FitPanel',
      'WebPanel',
      'ResponsiveSection',
      { mode: 'column', paddingLeft: 8, paddingRight: 8 },
      { width: 'fit-content', height: 'fit-content', maxWidth: 360 },
      240,
    ],
    [
      'FitRow',
      'WebGroup',
      'FitPanel',
      { mode: 'row', gap: 12 },
      { width: 'stretch', height: 'fit-content' },
      240,
    ],
    ['FitSide', 'WebButton', 'FitRow', {}, { width: 'fixed', height: 'fixed' }, 70],
    [
      'FitColumn',
      'WebGroup',
      'FitRow',
      { mode: 'column' },
      { width: 'stretch', height: 'fit-content' },
      240,
    ],
    ['FitWideChild', 'WebButton', 'FitColumn', {}, { width: 'fixed', height: 'fixed' }, 252],
    [
      'FitField',
      'WebEdit',
      'FitColumn',
      {},
      { width: 'stretch', height: 'fixed', alignSelf: 'start' },
      240,
    ],
  ] as const) {
    const node = defaultComponentRegistry.createComponent(type, {
      id: name,
      name,
      parentId,
      width,
      props: name === 'FitField' ? { marginLeft: 9, marginRight: 7 } : {},
    });
    page = addComponent(
      page,
      {
        ...node,
        layout: {
          container: { ...node.layout.container, ...container },
          item: { ...node.layout.item, ...sizing },
        },
      },
      parentId,
    );
  }
  const messageDialog = applyDefaultComponentStyle(
    defaultComponentRegistry.createComponent('WebMessageDialog', {
      id: 'MessageDialogFixture',
      name: 'MessageDialogFixture',
      parentId: page.rootComponentId,
      props: {
        title: 'Fixture title',
        message: 'Saved default message.',
        warningIcon: 'bell',
      },
    }),
    project.styles,
  );
  page = addComponent(page, messageDialog, page.rootComponentId);
  for (const [name, type, parentId, props] of [
    ['MenuRepeater', 'WebRepeatingGroup', 'ResponsiveSection', { visible: false }],
    ['RepeatedMenuLabel', 'WebLabel', 'MenuRepeater', { caption: 'Row actions' }],
    [
      'GridFloatingMenu',
      'WebFloatingMenu',
      page.rootComponentId,
      {
        offsetX: 12,
        offsetY: -9,
        configuration: {
          ...createDefaultWebFloatingMenuConfiguration(),
          anchorComponentId: 'ResponsiveGrid',
          anchorColumnId: 'column-1',
          items: [
            { id: 'action', label: 'Action' },
            { id: 'details', label: 'Details' },
          ],
        },
      },
    ],
    [
      'RowFloatingMenu',
      'WebFloatingMenu',
      page.rootComponentId,
      {
        configuration: {
          ...createDefaultWebFloatingMenuConfiguration(),
          anchorComponentId: 'RepeatedMenuLabel',
        },
      },
    ],
  ] as const) {
    const control = defaultComponentRegistry.createComponent(type, {
      id: name,
      name,
      parentId,
      props,
    });
    page = addComponent(page, control, parentId);
    if (type === 'WebFloatingMenu')
      page = bindComponentEvent(page, name, 'OnItemClick', 'floatingMenuAction');
  }
  page = bindComponentEvent(page, messageDialog.id, 'OnResult', 'messageDialogResult');
  page = bindComponentEvent(page, page.rootComponentId, 'OnCreate', 'created');
  if (messageDialog.styleId === undefined) throw new Error('Missing Message Dialog style.');
  const styledProject = updateComponentStyleState(project, messageDialog.styleId, 'base', {
    messageDialogSuccessBackgroundColor: '#ecfdf5',
    messageDialogSuccessTextColor: '#065f46',
    messageDialogSuccessBorderColor: '#a7f3d0',
  });
  return updatePage(styledProject, page.id, page);
}

export const popupSmokeSources = {
  'pages/index.ts': `import { indexGenerated } from './index.generated';
import { Theme, WebApiClient } from '@webrad/runtime';
import type { WebFloatingMenu, WebFloatingMenuItemEvent, WebMessageDialog, WebMessageDialogResult, WebMessageDialogResultEventDetail, WebMessageDialogVariant } from '@webrad/runtime';
export class index extends indexGenerated {
  private popupOpens = 0;
  private get opened(): number { return popupOpens; }
  private showPopup(): void {
    Popup1.show();
    this.element.dataset.barePageOpens = String(opened);
  }
  private dialogTrigger?: HTMLButtonElement;
  private installMessageDialogTrigger(): void {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'Show message dialog';
    trigger.dataset.launchMessageDialog = '';
    trigger.style.cssText = 'position: fixed; left: 12px; top: 12px; z-index: 1';
    this.dialogTrigger = trigger;
    document.body.append(trigger);
    trigger.addEventListener('click', async () => {
      const variant = trigger.dataset.dialogVariant as WebMessageDialogVariant | undefined;
      const message = 'The message can include <plain text>.';
      delete trigger.dataset.dialogEvents;
      delete trigger.dataset.dialogResult;
      delete trigger.dataset.componentOpen;
      const result: WebMessageDialogResult = variant
        ? await MessageDialogFixture.show(message, {
            title: 'Custom dialog title',
            variant,
            buttons: ['cancel', 'no', 'ok', 'yes'],
            labels: { yes: 'Continue' },
            focusButton: 'cancel',
            primaryButton: 'yes',
          })
        : await this.MessageDialogFixture.show();
      trigger.dataset.dialogResult = result;
      trigger.dataset.componentOpen = String(this.MessageDialogFixture.isOpen);
    });
  }

  public messageDialogResult(_sender: WebMessageDialog, event: CustomEvent<WebMessageDialogResultEventDetail>): void {
    const trigger = this.dialogTrigger;
    if (!trigger) return;
    trigger.dataset.dialogEvents = [trigger.dataset.dialogEvents, event.detail.result].filter(Boolean).join(",");
  }

  public floatingMenuAction(sender: WebFloatingMenu, event: CustomEvent<WebFloatingMenuItemEvent>): void {
    const context = event.detail.context;
    if (!context) throw new Error('Missing Floating Menu context');
    const row = context.repeatingRow?.value;
    const field = context.dataGridRow?.getValue('name') ??
      (typeof row === 'object' && row !== null && 'name' in row ? row.name : undefined);
    this.element.dataset.floatingMenuAction = JSON.stringify({
      menu: sender.name, item: event.detail.itemId, index: context.rowIndex, row: context.row,
      value: context.dataGridRow?.value, field,
    });
  }

  private async loadFloatingMenuRows(): Promise<void> {
    const rows = [{ id: 11, name: 'Ana' }, { id: 0, name: 'Bruno' }];
    const client = new WebApiClient({
      id: this.ResponsiveGridApi.id,
      baseUrl: 'https://fixture.invalid/',
      apiClientConfig: this.ResponsiveGridApi.apiClientConfig,
      fetch: async () => Response.json(rows),
    });
    this.ResponsiveSection.visible = true;
    this.MenuRepeater.visible = true;
    this.MenuRepeater.rows = rows;
    this.ResponsiveGrid.bindApiClient(client);
    await client.execute('Request');
    this.element.dataset.floatingMenuReady = 'true';
  }

  created(): void {
    this.element.dataset.themeAtCreate = document.documentElement.dataset.webradTheme;
    this.installMessageDialogTrigger();
    Theme.subscribe((_sender, event) => {
      this.element.dataset.themeMode = event.detail.mode;
      this.element.dataset.themeResolved = event.detail.resolvedMode;
    });
    document.body.addEventListener('keydown', event => {
      if (event.key === 'F6') Theme.mode = 'dark';
      if (event.key === 'F7') Theme.mode = 'light';
      if (event.key === 'F8') Theme.mode = 'system';
      if (event.key === 'F10') Theme.toggle();
      if (event.key === 'F11') Theme.reset();
      if (event.key === 'F4') ResponsiveSection.visible = !ResponsiveSection.visible;
      if (event.key === 'F2') ViewportToast.Notifier('Grid is ready');
      if (event.key === 'F3') FitWideChild.visible = !FitWideChild.visible;
      if (event.key === 'F1') void this.loadFloatingMenuRows();
      if (event.key === 'F9') {
        const details = this.GridFloatingMenu.findItem('details');
        if (details) details.visible = details.visible === false;
      }
      if (event.key === 'F5') {
        this.RowFloatingMenu.configuration = {
          ...this.RowFloatingMenu.configuration,
          anchorComponentId: this.MenuRepeater.id,
        };
      }
      if (event.key === 'F12') {
        delete this.element.dataset.floatingMenuAction;
        this.MenuRepeater.rows = [{ id: 22, name: 'Clara' }, { id: 33, name: 'Diego' }];
        this.RowFloatingMenu.activateItem('action');
      }
    });
    document.body.addEventListener('click', event => {
      if (event.target !== document.body) return;
      popupOpens += 1;
      showPopup();
    });
  }
}`,
};

export const popupLayoutEvidence = `(() => {
  const dialog = document.querySelector('dialog');
  const actions = document.querySelector('[data-webrad-id="actions"]');
  const buttons = [...document.querySelectorAll('dialog button')];
  if (!dialog?.open || !actions || buttons.length !== 2) return null;
  const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right }; };
  return { dialog: box(dialog), actions: box(actions), buttons: buttons.map(box),
    overflow: buttons.some(b => b.scrollWidth > b.clientWidth),
    viewport: innerWidth,
    barePageOpens: document.querySelector('[data-bare-page-opens]')?.dataset.barePageOpens };
})()`;
