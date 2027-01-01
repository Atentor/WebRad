import {
  createDefaultApiClientConfiguration,
  applyDefaultComponentStyle,
  applyProjectThemePreset,
  AURORA_STYLE_NAMES,
  createDefaultDataGridConfiguration,
  createDefaultChartsConfiguration,
  createDefaultRepeatingGroupConfiguration,
  createPage,
  createProject,
  createReusableElement,
  defaultIdFactory,
  CRM_STYLE_NAMES,
  isCrmThemePreset,
  MARKETPLACE_STYLE_NAMES,
  parseProject,
  PROJECT_THEME_PRESETS,
  themeColorReference,
  YOUTUBE_STYLE_NAMES,
  type ApiClientResponseSchema,
  type ComponentStyleModel,
  type PageModel,
  type ProjectAsset,
  type ProjectThemePresetId,
  type WebRadProject,
} from '@webrad/project-model';
import { createDefaultWebFloatingMenuConfiguration } from '@webrad/runtime/floating-menu-model';
import { createDefaultWebMenuConfiguration } from '@webrad/runtime/menu-model';
import { defaultComponentRegistry } from '../mvp-components.js';
import { REUSABLE_COMPONENT_TEMPLATES } from '../reusable-templates.js';
import assets from './aurora-assets.json';
import { AURORA_DEMO_SOURCES } from './aurora-sources.js';
import { htmlControls } from './aurora-html.js';
import {
  fileControls,
  pokemonControls,
  reportControls,
  timerControls,
} from './aurora-nonvisual.js';
import {
  AURORA_RESTGO_PAGES,
  restGoAccountControls,
  restGoRecoveryControls,
  restGoProfileControls,
  restGoSessionControls,
} from './aurora-restgo.js';
import {
  button,
  composeDemoDocument,
  padding,
  panel,
  row,
  text,
  paragraph,
  status,
  sidebarContent,
  type DemoNode,
} from './demo-layout.js';

function projectResponseSchema(): ApiClientResponseSchema {
  return {
    version: 1,
    root: {
      id: defaultIdFactory(),
      name: 'Response',
      path: '',
      kind: 'object',
      fieldType: 'object',
      nullable: false,
      children: [
        {
          id: defaultIdFactory(),
          name: 'projects',
          path: '/projects',
          kind: 'list',
          fieldType: 'list',
          nullable: false,
          children: ['name', 'owner', 'status', 'progress', 'progressFormat'].map((name) => ({
            id: defaultIdFactory(),
            name,
            path: `/projects/*/${name}`,
            kind: 'field' as const,
            fieldType: name === 'progress' ? ('number' as const) : ('string' as const),
            nullable: false,
            children: [],
          })),
        },
      ],
    },
  };
}

function navigationMenu(
  name: string,
  pages: readonly PageModel[],
  activeId: string,
  themePresetId: ProjectThemePresetId,
): DemoNode {
  const defaults = createDefaultWebMenuConfiguration();
  const pageIcons =
    themePresetId === 'youtube'
      ? (['layout-dashboard', 'square-pen', 'chart-no-axes-column', 'list-video'] as const)
      : (['house', 'square-pen', 'table', 'play'] as const);
  const home = pages[0];
  if (!home) throw new Error('Demo home is missing.');
  return {
    type: 'WebMenu',
    name: 'Navigation',
    width: 264,
    height: 640,
    events: { OnUserClick: 'OpenRestGoAccount' },
    props: {
      floatingHorizontalAnchor: 'left',
      floatingVerticalAnchor: 'top',
      configuration: {
        ...defaults,
        appearance:
          themePresetId === 'youtube'
            ? {
                ...defaults.appearance,
                background: themeColorReference('background'),
                activeForeground: themeColorReference('text'),
                accent: themeColorReference('text-muted'),
                badgeForeground: themeColorReference('text'),
                itemRadius: 12,
              }
            : defaults.appearance,
        orientation: 'vertical',
        collapsible: false,
        selectedItemId: activeId,
        user: {
          ...defaults.user,
          visible: true,
          name: 'Demo user',
          description:
            themePresetId === 'marketplace' ? 'Marketplace tutorial' : 'Aurora Workspace',
        },
        brand: {
          ...defaults.brand,
          caption: name,
          subtitle:
            themePresetId === 'marketplace'
              ? 'Marketplace component showcase'
              : 'Aurora component showcase',
          page: home.id,
        },
        items: [
          ...pages.slice(0, 4).map((page, index) => ({
            id: page.id,
            page: page.id,
            label: ['Overview', 'Forms', 'Data', 'Media'][index] ?? page.name,
            icon: pageIcons[index] ?? 'house',
          })),
          {
            id: 'aurora-nonvisual',
            label: 'Nonvisual',
            icon: 'layers',
            expanded: true,
            children: pages.slice(4, 8).map((page, index) => ({
              id: page.id,
              page: page.id,
              label:
                ['API Client / PokeAPI', 'Timer', 'File / Video Upload', 'Report Builder'][index] ??
                page.name,
              icon: ['globe', 'timer', 'upload', 'file-text'][index] ?? 'layers',
            })),
          },
          {
            id: 'aurora-restgo',
            label: 'RestGO',
            icon: 'user',
            expanded: true,
            children: pages
              .filter((page) => AURORA_RESTGO_PAGES.some((name) => name === page.name))
              .map((page, index) => ({
                id: page.id,
                page: page.id,
                label:
                  [
                    'Registration / Sign in',
                    'Email / Password recovery',
                    'Profile / Avatar',
                    'Session / Logout',
                  ][index] ?? page.name,
                icon: ['user-plus', 'mail', 'user-round', 'log-out'][index] ?? 'user',
              })),
          },
        ],
      },
    },
  };
}

function sharedNavigation(
  name: string,
  pages: readonly PageModel[],
  styles: readonly ComponentStyleModel[],
  themePresetId: ProjectThemePresetId,
): PageModel {
  const template = REUSABLE_COMPONENT_TEMPLATES.find((entry) => entry.id === 'navigation-menu');
  if (!template) throw new Error('Responsive menu template is missing.');
  const definition = template.create('AuroraMenu');
  const spec = navigationMenu(name, pages, pages[0]?.id ?? '', themePresetId);
  return {
    ...definition,
    width: 264,
    components: definition.components.map((node) =>
      node.type === 'WebMenu'
        ? applyDefaultComponentStyle(
            {
              ...node,
              name: 'Menu',
              bounds: { ...node.bounds, width: 264 },
              props: { ...node.props, ...spec.props },
              events: { ...node.events, ...spec.events },
            },
            styles,
          )
        : node.id === definition.rootComponentId
          ? { ...node, bounds: { ...node.bounds, width: 264 } }
          : node,
    ),
  };
}

function navigationPlacement(definitionId: string): DemoNode {
  return {
    type: 'WebReusableElement',
    name: 'Navigation',
    width: 264,
    height: 640,
    props: {
      reusableElementId: definitionId,
      floatingHorizontalAnchor: 'left',
      floatingVerticalAnchor: 'top',
    },
  };
}

function featureCard(
  styles: readonly ComponentStyleModel[],
  themePresetId: ProjectThemePresetId,
): PageModel {
  const marketplace = themePresetId === 'marketplace';
  const aurora = themePresetId === 'aurora';
  const iconStyleName = marketplace
    ? MARKETPLACE_STYLE_NAMES.iconTile
    : isCrmThemePreset(themePresetId)
      ? CRM_STYLE_NAMES.iconSoft
      : aurora
        ? AURORA_STYLE_NAMES.iconSoft
        : undefined;
  const iconStyle = styles.find((style) => style.name === iconStyleName);
  const iconSize = iconStyle === undefined ? 28 : 36;
  const heading = row('CardHeading', [
    {
      type: 'WebIcon',
      name: 'CardIcon',
      width: iconSize,
      height: iconSize,
      styleId: iconStyle?.id,
      item: { width: 'fixed' },
      props: {
        icon: marketplace ? 'shopping-bag' : themePresetId === 'youtube' ? 'layout-grid' : 'layers',
        accessibleLabel: 'Reusable component',
      },
    },
    {
      ...text('CardTitle', 'REUSABLE CARD', 30),
      width: 144,
      item: { width: 'fixed', grow: 1, shrink: true },
    },
  ]);

  const reusable = createReusableElement('FeatureCard', { width: 440, height: 312 });
  const raisedStyle = aurora
    ? styles.find((style) => style.name === AURORA_STYLE_NAMES.panelRaised)
    : undefined;
  const quietStyle = aurora
    ? styles.find((style) => style.name === AURORA_STYLE_NAMES.buttonQuiet)
    : undefined;
  const document =
    raisedStyle === undefined
      ? reusable
      : {
          ...reusable,
          components: reusable.components.map((node) =>
            node.id === reusable.rootComponentId ? { ...node, styleId: raisedStyle.id } : node,
          ),
        };
  return composeDemoDocument(
    document,
    styles,
    [
      iconStyle === undefined
        ? heading
        : { ...heading, container: { ...heading.container, alignItems: 'center' } },
      text('CardStatus', 'This instance: 50%', 28),
      {
        type: 'WebProgressBar',
        name: 'CardProgress',
        width: 88,
        height: 88,
        props: { value: 50, format: 'dunnet' },
        item: { width: 'fixed', alignSelf: 'center' },
      },
      {
        ...button('AdvanceButton', 'Advance this instance', 'AdvanceProgress', 'add'),
        styleId: quietStyle?.id,
      },
    ],
    { ...padding, gap: 12 },
  );
}

function overview(
  reusableId: string,
  visualCount: number,
  nonvisualCount: number,
  styles: readonly ComponentStyleModel[],
  themePresetId: ProjectThemePresetId,
): readonly DemoNode[] {
  const marketplace = themePresetId === 'marketplace';
  const aurora = themePresetId === 'aurora';
  const showcasesStyles = aurora || marketplace || isCrmThemePreset(themePresetId);
  const themeLabel = showcasesStyles
    ? (PROJECT_THEME_PRESETS.find((preset) => preset.id === themePresetId)?.label ?? 'Aurora')
    : 'Aurora';
  const styleId = (name: string) =>
    showcasesStyles ? styles.find((style) => style.name === name)?.id : undefined;
  const actionLayout =
    showcasesStyles && !aurora
      ? { width: 204, item: { width: 'fixed' as const, minWidth: 180, shrink: true } }
      : {};
  const outlineStyle = marketplace
    ? MARKETPLACE_STYLE_NAMES.buttonOutline
    : aurora
      ? AURORA_STYLE_NAMES.buttonOutline
      : CRM_STYLE_NAMES.buttonOutline;
  const mediaStyle = marketplace
    ? MARKETPLACE_STYLE_NAMES.buttonOffer
    : aurora
      ? AURORA_STYLE_NAMES.buttonAccent
      : CRM_STYLE_NAMES.buttonQuiet;
  const welcomeStyle = marketplace
    ? MARKETPLACE_STYLE_NAMES.panelProduct
    : aurora
      ? AURORA_STYLE_NAMES.panelAccent
      : themePresetId === 'vivid-crm'
        ? CRM_STYLE_NAMES.panelSuccess
        : CRM_STYLE_NAMES.panelAccent;
  const badges = marketplace
    ? ([
        ['NewProductBadge', 'New', MARKETPLACE_STYLE_NAMES.labelNew],
        ['InStockBadge', 'In stock', MARKETPLACE_STYLE_NAMES.labelInStock],
        ['SaleBadge', 'Sale', MARKETPLACE_STYLE_NAMES.labelSale],
        ['LowStockBadge', 'Low stock', MARKETPLACE_STYLE_NAMES.labelLowStock],
      ] as const)
    : aurora
      ? ([
          ['InfoBadge', 'Info', AURORA_STYLE_NAMES.labelInfo],
          ['SuccessBadge', 'Success', AURORA_STYLE_NAMES.labelSuccess],
          ['WarningBadge', 'Warning', AURORA_STYLE_NAMES.labelWarning],
          ['DangerBadge', 'Error', AURORA_STYLE_NAMES.labelDanger],
        ] as const)
      : ([
          ['NewLeadBadge', 'New lead', CRM_STYLE_NAMES.labelNew],
          ['FollowUpBadge', 'Follow up', CRM_STYLE_NAMES.labelPending],
          ['WonDealBadge', 'Won', CRM_STYLE_NAMES.labelWon],
          ['LostDealBadge', 'Lost', CRM_STYLE_NAMES.labelLost],
        ] as const);
  const welcome = panel('WelcomePanel', [
    text('WelcomeHeading', `${themeLabel.toUpperCase()} COMPONENT SHOWCASE`, 30),
    paragraph(
      'WelcomeText',
      'Explore ' +
        visualCount +
        ' visual and ' +
        nonvisualCount +
        ' nonvisual components in a working example. ' +
        (showcasesStyles
          ? `Edit the ${themeLabel} styles in the Designer.`
          : 'Every styled component uses its original Default style.'),
    ),
    row('ExploreActions', [
      { ...button('ExploreForms', 'Explore the form', 'OpenForm', 'user'), ...actionLayout },
      {
        ...button('ExploreData', 'Explore the data', 'OpenData', 'table'),
        ...actionLayout,
        styleId: styleId(outlineStyle),
      },
      {
        ...button('ExploreMedia', 'Explore the media', 'OpenMedia', 'play'),
        ...actionLayout,
        styleId: styleId(mediaStyle),
      },
    ]),
    ...(showcasesStyles
      ? [
          marketplace
            ? text('ProductLabelsHeading', 'Example product labels', 24)
            : aurora
              ? text('StatusLabelsHeading', 'Status labels', 24)
              : text('LeadStagesHeading', 'Example lead stages', 24),
          {
            ...row(
              marketplace ? 'ProductLabels' : aurora ? 'StatusLabels' : 'LeadStages',
              badges.map(([name, caption, style]): DemoNode => ({
                ...text(name, caption, 30),
                width: 108,
                item: { width: 'fixed' },
                styleId: styleId(style),
              })),
            ),
            container: { mode: 'row', gap: 8, wrap: true, alignItems: 'center' },
          } satisfies DemoNode,
        ]
      : []),
  ]);
  return [
    { ...welcome, styleId: styleId(welcomeStyle) },
    text('ReusableHeading', 'SHARED DESIGN / INDEPENDENT STATE', 30),
    paragraph(
      'ReusableDescription',
      'These two cards share one FeatureCard definition. Advance either card to see its state change independently.',
    ),
    row(
      'ReusableExamples',
      ['FirstFeature', 'SecondFeature'].map((name) => ({
        type: 'WebReusableElement',
        name,
        width: 440,
        height: 312,
        props: { reusableElementId: reusableId },
        item: { width: 'fixed', minWidth: 220, grow: 1, shrink: true },
      })),
    ),
    row('CatalogPanels', [
      panel('ControlsCatalog', [
        text('ControlsTitle', 'FORM CONTROLS', 30),
        paragraph(
          'ControlsList',
          'Label, Edit, Date, Text Area, Button, Check Box, Toggle, Combo Box, List Box and Popup.',
        ),
        paragraph(
          'ControlsDetail',
          'Change the example profile, adjust preferences and open a real summary dialog.',
        ),
      ]),
      panel('CompositionCatalog', [
        text('CompositionTitle', 'LAYOUT, DATA AND MEDIA', 30),
        paragraph(
          'CompositionList',
          'Page, Panel, Group, Reusable Component, Menu, ProgressBar, Icons, Image, HTML, Data Grid, Charts, Repeating Group and Video Player.',
        ),
        paragraph(
          'CompositionDetail',
          'Bundled data and media work locally. Nonvisual pages add a live PokeAPI client, Timer, file and video uploads, and PDF reports.',
        ),
      ]),
    ]),
  ];
}

function formControls(): readonly DemoNode[] {
  return [
    text('FormsHeading', 'PROFILE / FORM CONTROLS', 30),
    paragraph(
      'FormsIntro',
      'Edit the example values, then review the summary. This demonstration keeps values in the current page session.',
    ),
    row('ProfileColumns', [
      panel(
        'ProfileFields',
        [
          text('NameLabel', 'Name', 24),
          {
            type: 'WebEdit',
            name: 'NameEdit',
            height: 38,
            props: { value: 'Alex Morgan', placeholder: 'Your name' },
          },
          text('EmailLabel', 'Email', 24),
          {
            type: 'WebEdit',
            name: 'EmailEdit',
            height: 38,
            props: {
              value: 'alex@example.com',
              inputType: 'email',
              placeholder: 'you@example.com',
            },
          },
          text('TeamLabel', 'Team / Combo Box', 24),
          {
            type: 'WebComboBox',
            name: 'TeamCombo',
            height: 38,
            props: {
              items: ['Design', 'Development', 'Support'],
              values: ['design', 'development', 'support'],
              selectedIndex: 1,
              value: 'development',
            },
            events: { OnChange: 'PreferenceChanged' },
          },
          text('StartDateLabel', 'Start date / Date', 24),
          {
            type: 'WebDate',
            name: 'StartDate',
            height: 38,
            props: { value: '2026-11-03', accessibleLabel: 'Start date' },
            events: { OnChange: 'PreferenceChanged' },
          },
          text('NotesLabel', 'Notes / Text Area', 24),
          {
            type: 'WebTextArea',
            name: 'NotesEdit',
            height: 112,
            props: { value: 'A workspace built with the Default component styles.', rows: 4 },
          },
        ],
        540,
      ),
      panel(
        'ProfilePreferences',
        [
          text('PreferencesHeading', 'PREFERENCES', 30),
          {
            type: 'WebCheckBox',
            name: 'UpdatesCheck',
            height: 40,
            props: { caption: 'Receive email updates', checked: true },
            events: { OnChange: 'PreferenceChanged' },
          },
          row('Availability', [
            {
              type: 'WebToggle',
              name: 'AvailableToggle',
              width: 48,
              height: 26,
              item: { width: 'fixed' },
              props: { checked: true },
              events: { OnChange: 'PreferenceChanged' },
            },
            {
              ...text('AvailableLabel', 'Available for new projects', 32),
              width: 230,
              item: { width: 'fixed', grow: 1, shrink: true },
            },
          ]),
          text('InterestLabel', 'Favorite feature / List Box', 30),
          {
            type: 'WebListBox',
            name: 'InterestList',
            height: 142,
            props: {
              items: ['Designer', 'Typed code', 'Preview', 'Reusable components'],
              selectedIndex: 0,
            },
            events: { OnChange: 'PreferenceChanged' },
          },
        ],
        340,
      ),
    ]),
    row('FormActions', [
      button('ReviewButton', 'Review profile', 'ReviewProfile', 'check'),
      button('ResetButton', 'Restore example values', 'ResetProfile', 'refresh'),
    ]),
    status('FormStatus', 'Change the controls above, then review your profile.', 56),
    {
      type: 'WebPopup',
      name: 'ProfilePopup',
      width: 380,
      height: 480,
      item: { width: 'fixed', height: 'fit-content', maxWidth: 380 },
      container: { ...padding, gap: 12 },
      children: [
        text('SummaryHeading', 'PROFILE SUMMARY', 30),
        text('SummaryName', 'Name', 36),
        text('SummaryEmail', 'Email', 36),
        text('SummaryTeam', 'Team', 32),
        status('SummaryPreferences', 'Preferences', 56),
        text('SummaryInterest', 'Favorite feature', 36),
        status('SummaryNotes', 'Notes', 72),
        button('CloseSummaryButton', 'Close summary', 'CloseSummary', 'close'),
      ],
    },
  ];
}

function pageTabsPanel(pages: readonly { readonly id: string; readonly name: string }[]): DemoNode {
  return panel('PageTabsPanel', [
    text('PageTabsHeading', 'PAGE TABS', 48),
    paragraph(
      'PageTabsIntro',
      'Switch between the tabs below. The main menu always opens a full page.',
    ),
    {
      type: 'WebPageTabs',
      name: 'DemoPageTabs',
      height: 320,
      props: {
        openHostMenuInTabs: false,
        tabsConfig: {
          schemaVersion: 1,
          activeKey: null,
          tabs: pages.map((page) => ({
            key: page.name,
            pageId: page.id,
            caption: page.name,
            closable: true,
          })),
        },
      },
    },
  ]);
}

function dataControls(tonalChartStyleId?: string, mainChartStyleId?: string): readonly DemoNode[] {
  const clientId = defaultIdFactory();
  const operationId = defaultIdFactory();
  const api = createDefaultApiClientConfiguration();
  const request = api.operations[0];
  const grid = createDefaultDataGridConfiguration();
  const column = grid.columns[0];
  if (!request || !column) throw new Error('Default data configuration is incomplete.');
  const studioCharts = tonalChartStyleId !== undefined;
  const chartConfig = {
    ...createDefaultChartsConfiguration(),
    title: 'Project progress',
    subtitle: studioCharts ? '' : 'Select a bar to inspect a project.',
    valueSuffix: '%',
    showLabels: !studioCharts,
    showLegend: !studioCharts,
    series: [
      {
        id: defaultIdFactory(),
        name: 'Progress',
        color: studioCharts ? '#615bff' : '#6366f1',
        apiClientId: clientId,
        operationId,
        listPath: '/projects',
        labelField: '/name',
        valueField: '/progress',
      },
    ],
  };
  const projectsChart: DemoNode = {
    type: 'WebCharts',
    name: 'ProjectsChart',
    styleId: mainChartStyleId,
    height: 320,
    props: { chartsConfig: chartConfig },
    events: { OnPointClick: 'SelectChartProject' },
  };
  return [
    text('DataHeading', 'PROJECTS / DATA COMPONENTS', 30),
    paragraph(
      'DataIntro',
      'CRUD Toolbar, Data Grid, Charts and Repeating Group share the same example projects from a bundled JSON asset, loaded through an API Client request.',
    ),
    button('ReloadProjects', 'Reload example data', 'LoadProjects', 'refresh'),
    status('DataStatus', 'Open Preview to load the bundled example projects.', 44),
    panel('CrudToolbarPanel', [
      text('CrudToolbarHeading', 'CRUD TOOLBAR / BROWSE PROJECTS', 30),
      {
        type: 'WebCrudToolbar',
        name: 'ProjectNavigator',
        height: 48,
        props: {
          insertVisible: false,
          editVisible: false,
          deleteVisible: false,
          postVisible: false,
          cancelVisible: false,
        },
        events: { AfterAction: 'ShowCurrentProject' },
      },
      status('CurrentProject', 'Open Preview to browse the projects.', 40),
    ]),
    panel('GridPanel', [
      text('GridHeading', 'DATA GRID / SELECT ANY CELL', 30),
      {
        type: 'WebDataGrid',
        name: 'ProjectsGrid',
        height: 300,
        props: {
          dataGridConfig: {
            ...grid,
            apiClientId: clientId,
            operationId,
            listPath: '/projects',
            columnCount: 4,
            wrapText: true,
            columns: ['name', 'owner', 'status', 'progress'].map((name) => ({
              ...column,
              id: defaultIdFactory(),
              header:
                name === 'progress'
                  ? 'Progress (%)'
                  : name.slice(0, 1).toUpperCase() + name.slice(1),
              fieldPath: '/' + name,
              minWidth: 120,
            })),
          },
        },
        events: { OnCellClick: 'SelectGridProject' },
      },
    ]),
    studioCharts
      ? row('ChartsRow', [
          {
            ...projectsChart,
            width: 460,
            item: { width: 'fixed', grow: 2, shrink: true },
            props: { chartsConfig: { ...chartConfig, type: 'line', smooth: false } },
          },
          {
            ...projectsChart,
            name: 'ProjectsBarChart',
            width: 300,
            styleId: tonalChartStyleId,
            item: { width: 'fixed', grow: 1, shrink: true },
            props: { chartsConfig: { ...chartConfig, title: 'Progress by project' } },
          },
        ])
      : panel('ChartsPanel', [
          text('ChartsHeading', 'CHARTS / PROJECT PROGRESS', 30),
          projectsChart,
        ]),
    status(
      'SelectedProject',
      'Select a grid cell, chart point or repeated card to inspect a project.',
      48,
    ),
    panel('RepeaterPanel', [
      text('RepeaterHeading', 'REPEATING GROUP', 48),
      {
        type: 'WebRepeatingGroup',
        name: 'ProjectsRepeater',
        height: 460,
        props: {
          repeatingGroupConfig: {
            ...createDefaultRepeatingGroupConfiguration(),
            apiClientId: clientId,
            operationId,
            listPath: '/projects',
            minRowHeight: 220,
            gap: 12,
          },
        },
        container: { mode: 'column', gap: 10, ...padding },
        children: [
          {
            ...text('ProjectName', 'Customer portal', 28),
            props: {
              caption: 'Customer portal',
              autoSize: false,
              currentRowBindings: [{ property: 'caption', fieldPath: '/name' }],
            },
          },
          {
            ...text('ProjectOwner', 'Alex Morgan', 24),
            props: {
              caption: 'Alex Morgan',
              autoSize: false,
              currentRowBindings: [{ property: 'caption', fieldPath: '/owner' }],
            },
          },
          {
            type: 'WebProgressBar',
            name: 'ProjectProgress',
            height: 48,
            props: {
              value: 75,
              currentRowBindings: [
                { property: 'value', fieldPath: '/progress' },
                { property: 'format', fieldPath: '/progressFormat' },
              ],
            },
          },
          button('SelectProjectButton', 'Select this project', 'SelectRepeatedProject', 'check'),
        ],
      },
    ]),
    {
      type: 'WebApiClient',
      id: clientId,
      name: 'DemoData',
      props: {
        apiClientConfig: {
          ...api,
          operations: [
            {
              ...request,
              id: operationId,
              name: 'LoadProjects',
              path: 'assets/imported/aurora-projects.json',
              responseSchema: projectResponseSchema(),
            },
          ],
        },
      },
    },
  ];
}

function mediaControls(tonalIconStyleId?: string): readonly DemoNode[] {
  const stop = button('StopVideoButton', 'Stop playback', 'StopVideo', 'stop');
  return [
    text('MediaHeading', 'MEDIA / IMAGES, ICONS AND VIDEO', 30),
    row('MediaColumns', [
      panel(
        'ImagePanel',
        [
          text('ImageHeading', 'IMAGE / BUNDLED PROJECT ASSET', 30),
          {
            type: 'WebImage',
            name: 'WorkspaceImage',
            height: 220,
            props: {
              src: 'assets/imported/aurora-workspace.svg',
              alt: 'Illustrated workspace with project cards and a progress chart',
              objectFit: 'contain',
            },
          },
          {
            type: 'WebLine',
            name: 'FavoritesDivider',
            height: 32,
            props: { caption: 'Favorites', icon: 'heart' },
          },
          row('FavoriteRow', [
            {
              type: 'WebIcon',
              name: 'FavoriteIcon',
              ...(tonalIconStyleId === undefined ? {} : { styleId: tonalIconStyleId }),
              width: 32,
              height: 32,
              item: { width: 'fixed' },
              props: {
                icon: 'star',
                mode: 'button',
                accessibleLabel: 'Toggle illustration favorite',
              },
              events: { OnClick: 'ToggleFavorite' },
            },
            {
              ...paragraph('FavoriteHelp', 'Click the icon to toggle your favorite.'),
              width: 250,
              item: { width: 'fixed', grow: 1, shrink: true },
            },
          ]),
          status('ImageStatus', 'The illustration is stored in Project Assets.', 44),
        ],
        380,
      ),
      panel(
        'VideoPanel',
        [
          text('VideoHeading', 'VIDEO PLAYER / BUNDLED DASH SAMPLE', 30),
          {
            type: 'WebVideoPlayer',
            name: 'DemoVideo',
            height: 270,
            props: {
              poster: 'assets/imported/aurora-workspace.svg',
              aspectRatio: '16:9',
              controls: true,
              autoplay: false,
            },
            events: { OnError: 'VideoError', OnPlay: 'VideoPlaying', OnEnded: 'VideoEnded' },
          },
          button('LoadVideo', 'Load sample video', 'LoadSampleVideo', 'play'),
          { ...stop, props: { ...stop.props, enabled: false } },
          status(
            'MediaStatus',
            'Load the included 10-second sample, then use the player controls.',
            64,
          ),
          paragraph(
            'VideoAttribution',
            'Sintel excerpt © Blender Foundation / CC BY 3.0. Full attribution and license links are included in Project Assets (aurora-media-license.txt).',
          ),
        ],
        540,
      ),
    ]),
    ...htmlControls(),
  ];
}

/** An editable, self-contained showcase of every registered visual component. */
export function createAuroraWorkspace(
  name: string,
  themePresetId: ProjectThemePresetId = 'aurora',
): {
  readonly project: WebRadProject;
  readonly userSources: Readonly<Record<string, string>>;
} {
  const base = applyProjectThemePreset(
    createProject(name, { pageWidth: 1120, pageHeight: 1200 }),
    themePresetId,
  );
  const tonalChartStyle = base.styles.find(
    (style) => style.name === YOUTUBE_STYLE_NAMES.tonalCharts,
  );
  const tonalIconStyle = base.styles.find((style) => style.name === YOUTUBE_STYLE_NAMES.tonalIcon);
  const auroraChartStyle =
    themePresetId === 'aurora'
      ? base.styles.find((style) => style.name === AURORA_STYLE_NAMES.chartsTonal)
      : undefined;
  const auroraIconStyle =
    themePresetId === 'aurora'
      ? base.styles.find((style) => style.name === AURORA_STYLE_NAMES.iconAccent)
      : undefined;
  const entry = base.pages.find((page) => page.id === base.entryPage);
  const notFound = base.pages.find((page) => page.name === '404');
  if (!entry || !notFound) throw new Error('Demo requires the mandatory index and 404 pages.');
  const pages = [
    entry,
    ...[
      'Forms',
      'Data',
      'Media',
      'Pokemon',
      'Timer',
      'Files',
      'Reports',
      ...AURORA_RESTGO_PAGES,
    ].map((pageName) => createPage(pageName, { width: 1120, height: 1200 })),
  ];
  const reusable = featureCard(base.styles, themePresetId);
  const menu = sharedNavigation(name, pages, base.styles, themePresetId);
  const tabPages = ['Forms', 'Media'].map((pageName) => {
    const page = pages.find((candidate) => candidate.name === pageName);
    if (page === undefined) throw new Error(`Demo page ${pageName} is missing.`);
    return page;
  });
  const quickLinksAnchorId = defaultIdFactory();
  const quickLinksButton: DemoNode = {
    id: quickLinksAnchorId,
    type: 'WebButton',
    name: 'OpenQuickLinks',
    height: 44,
    props: { caption: 'Open quick links', icon: 'menu' },
    item: { maxWidth: 260 },
  };
  const quickLinksMenu: DemoNode = {
    type: 'WebFloatingMenu',
    name: 'QuickLinksMenu',
    props: {
      configuration: {
        ...createDefaultWebFloatingMenuConfiguration(),
        anchorComponentId: quickLinksAnchorId,
        accessibleLabel: 'Quick links',
        items: tabPages.map((page) => ({ id: page.name, label: page.name, page: page.id })),
      },
    },
  };
  const contents = [
    overview(
      reusable.id,
      defaultComponentRegistry.list().filter((definition) => definition.visual).length,
      defaultComponentRegistry.list().filter((definition) => !definition.visual).length,
      base.styles,
      themePresetId,
    ),
    formControls(),
    [
      ...dataControls(tonalChartStyle?.id, auroraChartStyle?.id),
      pageTabsPanel(tabPages),
      quickLinksButton,
    ],
    mediaControls(tonalIconStyle?.id ?? auroraIconStyle?.id),
    pokemonControls(),
    timerControls(),
    fileControls(),
    reportControls(),
    restGoAccountControls(),
    restGoRecoveryControls(),
    restGoProfileControls(),
    restGoSessionControls(),
  ];
  const demoPages = pages.map((page, index) =>
    composeDemoDocument(
      page,
      base.styles,
      [
        navigationPlacement(menu.id),
        sidebarContent(contents[index] ?? []),
        ...(page.name === 'Data' ? [quickLinksMenu] : []),
        ...(page.name === 'Timer'
          ? [
              { type: 'WebToast', name: 'DemoToast' },
              {
                type: 'WebMessageDialog',
                name: 'DemoMessageDialog',
                props: { title: 'Confirm changes', variant: 'warning', buttonSet: 'yes-no-cancel' },
              },
            ]
          : []),
        ...(page.name === 'RestGoSession'
          ? [
              { type: 'WebPayments', name: 'DemoPayments' },
              { type: 'WebGraphQLClient', name: 'DemoGraphQLClient' },
            ]
          : []),
      ],
      {},
      {
        OnShow: 'InitializeSidebar',
        OnHide: 'ReleaseSidebar',
        ...(page.name === 'Data' ? { OnCreate: 'LoadProjects' } : {}),
        ...(AURORA_RESTGO_PAGES.some((name) => name === page.name)
          ? {
              OnLogin: 'RestGoPageLogin',
              OnLogout: 'RestGoPageLogout',
              OnUnauthenticated: 'RestGoPageUnauthenticated',
            }
          : {}),
      },
    ),
  );
  const errorPage = composeDemoDocument(
    notFound,
    base.styles,
    [
      navigationPlacement(menu.id),
      sidebarContent([
        panel('NotFoundPanel', [
          text('NotFoundHeading', '404 / PAGE NOT FOUND', 36),
          paragraph(
            'NotFoundText',
            'This page is not part of the demonstration. Return to the overview to keep exploring.',
          ),
          button('BackToOverview', 'Return to overview', 'ReturnHome', 'home'),
        ]),
      ]),
    ],
    {},
    { OnShow: 'InitializeSidebar', OnHide: 'ReleaseSidebar' },
  );
  const project = parseProject({
    ...base,
    sourceFiles: [
      ...(base.sourceFiles ?? []),
      { id: defaultIdFactory(), kind: 'unit', name: 'AuroraSidebar' },
      { id: defaultIdFactory(), kind: 'unit', name: 'AuroraAccount' },
    ],
    pages: [...demoPages, errorPage],
    reusableElements: [reusable, menu],
    assets: assets.map((asset): ProjectAsset => ({ ...asset, id: defaultIdFactory() })),
  });
  const usedTypes = new Set(
    [...project.pages, ...project.reusableElements].flatMap((document) =>
      document.components.map((node) => node.type),
    ),
  );
  const missing = defaultComponentRegistry
    .list()
    .filter((definition) => !usedTypes.has(definition.type));
  if (missing.length > 0)
    throw new Error(
      'Aurora demo is missing components: ' +
        missing.map((definition) => definition.type).join(', '),
    );
  return { project, userSources: AURORA_DEMO_SOURCES };
}
