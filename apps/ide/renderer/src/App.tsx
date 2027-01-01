import { menuInspectorTarget, type ProjectTemplateId } from '@webrad/component-registry';
import { useUpdates } from './use-updates';
import { UpdateIndicator, UpdateInstallingDialog } from './components/UpdateIndicator';
import { ProjectAssetPreview } from './components/ProjectAssetPreview';
import { AboutDialog } from './components/AboutDialog';
import { ShortcutsDialog } from './components/ShortcutsDialog';
import { ProjectSearchDialog, type ProjectSearchState } from './components/ProjectSearchDialog';
import { sourceKey } from './project-documents';
import type { SearchMatch } from './project-search';
import { FontsDialog } from './components/FontsDialog';
import { EditorFontContext, useFontPreferences } from './font-preferences';
import { defaultFonts, type FontPreferences } from '../../shared/font-preferences';
import { ShortcutContext } from './shortcuts';
import { defaultShortcuts, isEditShortcut, shortcutForKey } from '../../shared/shortcuts';
import { DeployDialog } from './components/DeployDialog';
import { useDeploy } from './use-deploy';
import { useProjectPackages } from './use-project-packages';
import { useReleaseNotes } from './use-release-notes';
import { ReleaseNotesTabs } from './components/ReleaseNotesTabs';
import type { PackageAction } from '../../shared/package-contracts';
import { PackagesDialog } from './components/PackagesDialog';
import { ExtensionAuthoring } from './components/ExtensionAuthoring';
import type { ExtensionView } from '../../shared/extension-authoring-contracts';
import { ExtensionStore } from './extensions/ExtensionStore';
import { ExtensionRecovery } from './extensions/ExtensionRecovery';
import { projectExtensions, type ExtensionSection } from './extensions/project-extensions';
import { useBuildApplication } from './use-build-application';
import { BuildApplicationDialog } from './components/BuildApplicationDialog';
import type { NativeBuildResponse } from '../../shared/native-build-contracts';
import { type DesignerViewportName } from '@webrad/designer';
import { ActivityBar } from './components/ActivityBar';
import { CodexPanel } from './components/CodexPanel';
import { CodexProposalPreview } from './components/CodexProposalPreview';
import type { CodexProposal } from '../../shared/codex-contracts';
import { useCodex } from './state/useCodex';
import {
  DesignerSidebar,
  NONVISUAL_TAB_ID,
  type DesignerSidebarMode,
} from './components/DesignerSidebar';
import { ElementTree } from './components/ElementTree';
import {
  AddComponentCommand,
  BringToFrontCommand,
  ChangePropertyCommand,
  ChangeMenuDefinitionCommand,
  ChangePageParametersCommand,
  MoveCommand,
  ReparentComponentsCommand,
  ReorderComponentsCommand,
  RemoveComponentCommand,
  ResizeCommand,
  SelectionManager,
  SendToBackCommand,
  normalizeTopLevelIds,
  planPaletteInsertion,
  projectInsertionBounds,
} from '@webrad/designer';
import {
  componentRegistry,
  REUSABLE_COMPONENT_TEMPLATES,
  getCurrentRowBindableProperties,
  requireComponentDefinition,
  resolveComponentDesignerPresentation,
  type ComponentDesignerAction,
  type ComponentPropertyDefinition,
} from '@webrad/component-registry';
import {
  pageClassName,
  applyDefaultComponentStyle,
  projectSourceFilePath,
  portableFileNameKey,
  ProjectValidationError,
  createPage,
  createReusableElement,
  createMenuDefinition,
  linkMenuDefinition,
  resolveMenuDocument,
  menuSourcePath,
  DEFAULT_PROJECT_SETTINGS,
  projectThemeCss,
  type ResolvedThemeMode,
  type ProjectThemePresetId,
  getComponent,
  type ApiClientConfiguration,
  type Bounds,
  type ComponentNode,
  type ComponentStyleModel,
  type DataGridConfiguration,
  type ComboBoxConfiguration,
  type PageTabsConfiguration,
  type ChartsConfiguration,
  type RepeatingGroupConfiguration,
  type CurrentRowBinding,
  normalizeCurrentRowBindings,
  graphQLClientConfiguration,
  graphQLClientOperationIds,
  graphQLEndpointKey,
  selectComponentGraphQLOperations,
  selectedGraphQLEndpointKeys,
  normalizeDataGridConfiguration,
  ComboBoxConfigurationSchema,
  type PageModel,
  type WebRadProject,
  type PageParameterDefinition,
  type ProjectSettings,
  type ProjectGraphQLOperation,
  type RestGoProjectSettings,
} from '@webrad/project-model';
import {
  createUserPageSource,
  createUserReusableElementSource,
  createUserMenuSource,
  generateMenuTypings,
  currentRowHandlerType,
  ensureEventHandler,
  eventHandlerName,
  generateEnvironmentTypings,
  generateNavigationTypings,
  generatePageTypings,
  generateReusableElementTypings,
  generateRuntimeTypings,
} from '@webrad/language';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from 'react';
import type {
  BuildDiagnostic,
  DeployResponse,
  IdeCommand,
  ProjectSession,
} from '../../shared/contracts';
import { BottomPanel, type BottomPanelTab, type OutputEntry } from './components/BottomPanel';
import { ApiClientTesterDialog } from './components/ApiClientTesterDialog';
import { GraphQLClientConfigurationDialog } from './components/GraphQLClientConfigurationDialog';
import {
  CodeEditor,
  releaseMonacoWorkspace,
  type EditorNavigationTarget,
} from './components/CodeEditor';
import { AddPageDialog, type AddDocumentKind } from './components/AddPageDialog';
import {
  DataGridConfigurationDialog,
  type DataGridResponseSchemaUpdate,
} from './components/DataGridConfigurationDialog';
import { dataGridClientCommands, withGridResponseSchemas } from './data-grid-clients';
import { DeleteComponentsDialog } from './components/DeleteComponentsDialog';
import { DesignerSurface } from './components/DesignerSurface';
import { DesignerViewControls, type DesignerMetrics } from './components/DesignerViewControls';
import { MenuConfigurationDialog } from './components/MenuConfigurationDialog';
import { NonvisualComponents } from './components/NonvisualComponents';
import { LoginConfigurationDialog } from './components/LoginConfigurationDialog';
import type { WebLoginConfiguration } from '@webrad/runtime/login-model';
import type { WebMenuConfiguration } from '@webrad/runtime/menu-model';
import type { WebFloatingMenuConfiguration } from '@webrad/runtime/floating-menu-model';
import { ComboBoxConfigurationDialog } from './components/ComboBoxConfigurationDialog';
import { ChartsConfigurationDialog } from './components/ChartsConfigurationDialog';
import { PageParametersDialog } from './components/PageParametersDialog';
import { ComboBoxItemsDialog } from './components/ComboBoxItemsDialog';
import { PageTabsConfigurationDialog } from './components/PageTabsConfigurationDialog';
import { RepeatingGroupConfigurationDialog } from './components/RepeatingGroupConfigurationDialog';
import { ReportBuilderDialog } from './components/ReportBuilderDialog';
import type { WebReportTemplate } from '@webrad/runtime/report-template';
import { CurrentRowBindingsDialog } from './components/CurrentRowBindingsDialog';
import {
  designerInsertionBounds,
  designerInsertionSiblings,
} from './components/designer-insertion-bounds';
import {
  currentRowGroup,
  repeatingGroupSource,
  compatibleCurrentRowField,
} from './components/repeating-group-editor';
import { EditorWorkspace, type DocumentTab, type ViewMode } from './components/EditorWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IdeShell } from './components/IdeShell';
import { WindowTitleBar } from './components/WindowTitleBar';
import { NewProjectDialog } from './components/NewProjectDialog';
import { ObjectInspector, type InspectorTarget } from './components/ObjectInspector';
import { PreviewWorkspace } from './components/PreviewWorkspace';
import { PreviewPageDialog } from './components/PreviewPageDialog';
import type { PreviewTarget } from '../../shared/preview-target';
import { ProjectExplorer } from './components/ProjectExplorer';
import { normalizeHistoryDocument } from './state/project-history';
import { ProjectSettingsDialog } from './components/ProjectSettingsDialog';
import { RestGoWorkspace } from './components/RestGoWorkspace';
import { RestGoSidebar, type RestGoSection } from './components/RestGoSidebar';

import { StylesWorkspace } from './components/StylesWorkspace';
import { StyleComponentList } from './components/StyleComponentList';
import { ProjectVisualResources } from './ProjectVisualResources';
import { ToolPalette } from './components/ToolPalette';

import {
  countEditorProblems,
  mergeEditorProblems,
  normalizeBuildDiagnostics,
  normalizeMonacoMarkers,
  type EditorProblem,
  type MonacoMarkerLike,
} from './editor-problems';
import { canonicalMonacoResource } from './monaco-resource';
import {
  editCommandTarget,
  executeTextEditingCommand,
  isTextEditingElement,
} from './workbench-commands';
import { DesignerController } from './state/designer-controller';
import { ProjectController } from './state/project-controller';
import { synchronizeProjectRestGoClients } from './state/restgo-api-sync';
import { restGoCatalogToPublishedApis } from './components/restgo-workspace-model';
import type { RestGoAdminCatalog } from '../../shared/restgo-admin';
import { useDebugger } from './state/useDebugger';
import { DebuggerPanel } from './components/DebuggerPanel';
import type { DebugLocation } from '../../shared/debugger-contracts';

const STYLES_DOCUMENT_ID = 'webrad:project-styles';
const RESTGO_DOCUMENT_ID = 'webrad:restgo';

type ActiveWorkspace = 'page' | 'styles' | 'restgo';

function createUserSource(page: PageModel, kind: 'page' | 'reusable' | 'menu'): string {
  if (kind === 'menu') return createUserMenuSource(page);
  return kind === 'reusable' ? createUserReusableElementSource(page) : createUserPageSource(page);
}

function sourceUri(rootPath: string | null, projectId: string, relativePath: string): string {
  if (!rootPath) {
    return canonicalMonacoResource(`inmemory://webrad/${projectId}/${relativePath}`);
  }
  const portableRoot = rootPath.replaceAll('\\', '/');
  const base = portableRoot.endsWith('/') ? portableRoot.slice(0, -1) : portableRoot;
  const encoded = encodeURI(`${base}/${relativePath}`)
    .replaceAll('#', '%23')
    .replaceAll('?', '%3F');
  const resource = encoded.startsWith('//')
    ? `file:${encoded}`
    : encoded.startsWith('/')
      ? `file://${encoded}`
      : `file:///${encoded}`;
  return canonicalMonacoResource(resource);
}

function matchingSourceResourceKey(
  resource: string,
  sources: Readonly<Record<string, string>>,
  toUri: (path: string) => string,
  ignoreCase: boolean,
): string | undefined {
  const canonical = canonicalMonacoResource(resource);
  const folded = ignoreCase ? canonical.toLocaleLowerCase() : undefined;
  let fallback: string | undefined;
  for (const key of Object.keys(sources)) {
    const candidate = toUri(key);
    if (candidate === canonical) return key;
    if (fallback === undefined && folded !== undefined && candidate.toLocaleLowerCase() === folded)
      fallback = key;
  }
  return fallback;
}

function matchingSourceKey(
  fileName: string,
  userSources: Readonly<Record<string, string>>,
  caseInsensitive: boolean,
): string | undefined {
  const portableFileName = fileName.replaceAll('\\', '/');
  const comparableFileName = caseInsensitive
    ? portableFileName.toLocaleLowerCase()
    : portableFileName;
  return Object.keys(userSources).find((sourcePath) => {
    const portableSourcePath = sourcePath.replaceAll('\\', '/');
    const comparableSourcePath = caseInsensitive
      ? portableSourcePath.toLocaleLowerCase()
      : portableSourcePath;
    return (
      comparableFileName === comparableSourcePath ||
      comparableFileName.endsWith(`/${comparableSourcePath}`)
    );
  });
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function selectionNodes(page: PageModel | null, ids: readonly string[]): readonly ComponentNode[] {
  if (!page) return [];
  const idSet = new Set(ids);
  return page.components.filter((component) => idSet.has(component.id));
}

function graphQLBinding(component: ComponentNode):
  | {
      readonly clientId: string | null;
      readonly operationIds: readonly (string | null)[];
    }
  | undefined {
  if (component.type === 'WebDataGrid') {
    const grid = normalizeDataGridConfiguration(component.props.dataGridConfig);
    const binding = grid.graphql;
    if (binding !== undefined) {
      return {
        clientId: binding.clientId,
        operationIds: [
          grid.operationId,
          binding.insertOperationId,
          binding.updateOperationId,
          binding.deleteOperationId,
        ],
      };
    }
  }
  if (component.type === 'WebComboBox') {
    const combo = ComboBoxConfigurationSchema.safeParse(component.props.comboBoxConfig).data;
    if (combo?.graphqlClientId !== undefined) {
      return { clientId: combo.graphqlClientId, operationIds: [combo.operationId] };
    }
  }
  return undefined;
}

function clientOperationUsers(components: readonly ComponentNode[], clientId: string) {
  const users = new Map<string, string[]>();
  for (const component of components) {
    const binding = graphQLBinding(component);
    if (binding?.clientId !== clientId) continue;
    for (const id of new Set(binding.operationIds)) {
      if (id === null) continue;
      const names = users.get(id) ?? [];
      names.push(component.name);
      users.set(id, names);
    }
  }
  return users;
}

export function App({
  initialFonts = defaultFonts,
}: {
  initialFonts?: FontPreferences;
}): ReactElement {
  const projectController = useMemo(() => new ProjectController(window.webrad), []);
  const updates = useUpdates(projectController);
  const checkForUpdates = updates.check;
  const { open: openReleaseNotes, ...releaseNotesTabs } = useReleaseNotes();
  const releaseNotesActive = releaseNotesTabs.active;
  const selectProjectTab = releaseNotesTabs.selectProject;
  const designerController = useMemo(
    () =>
      new DesignerController((page) =>
        normalizeHistoryDocument(page, projectController.getSnapshot().project),
      ),
    [projectController],
  );
  const selectionManager = useMemo(() => new SelectionManager(), []);
  const projectState = useSyncExternalStore(
    projectController.subscribe,
    projectController.getSnapshot,
    projectController.getSnapshot,
  );
  const [selection, setSelection] = useState(() => selectionManager.snapshot());
  const [openPageIds, setOpenPageIds] = useState<readonly string[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [stylesOpen, setStylesOpen] = useState(false);
  const [extensionStore, setExtensionStore] = useState<ExtensionSection | null>(null);
  const [authoringView, setAuthoringView] = useState<ExtensionView | null>(null);
  const authoringExtension = authoringView !== null;
  const [extensionPendingChanges, setExtensionPendingChanges] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexPreview, setCodexPreview] = useState<CodexProposal | null>(null);
  const codexPreviewFocus = useRef<HTMLElement | null>(null);
  const [restGoOpen, setRestGoOpen] = useState(false);
  const [restGoVisited, setRestGoVisited] = useState(false);
  const [restGoPendingChanges, setRestGoPendingChanges] = useState(false);
  const [settingsPendingChanges, setSettingsPendingChanges] = useState(false);
  const [fieldDraftsPending, setFieldDraftsPending] = useState(false);
  const pendingFieldIds = useRef(new Set<string>());
  const [restGoSection, setRestGoSection] = useState<RestGoSection>('connection');

  const [activeWorkspace, setActiveWorkspace] = useState<ActiveWorkspace>('page');
  const [activeView, setActiveView] = useState<ViewMode>('design');
  const [inspectTarget, setInspectTarget] = useState<InspectorTarget | null>(null);
  const [pageLayoutTarget, setPageLayoutTarget] = useState<string | null>(null);
  const [componentDeletion, setComponentDeletion] = useState<{
    readonly pageId: string;
    readonly components: readonly Pick<ComponentNode, 'id' | 'name'>[];
  } | null>(null);
  const deleteReturnFocusRef = useRef<HTMLElement | null>(null);
  const [selectedPaletteType, setSelectedPaletteType] = useState<string | null>(null);
  const cancelPaletteInsertion = useCallback(() => setSelectedPaletteType(null), []);
  const [styleComponentType, setStyleComponentType] = useState('WebPage');
  const [canvasZoom, setCanvasZoom] = useState<number | 'fit'>(100);
  const zoom = canvasZoom === 'fit' ? 100 : canvasZoom;
  const [designerMetrics, setDesignerMetrics] = useState<DesignerMetrics>();
  const [placementWarning, setPlacementWarning] = useState<{
    id: string;
    revision: number;
    message: string;
  }>();
  const [viewportName, setViewportName] = useState<DesignerViewportName>('desktop');
  const [sidebarMode, setSidebarMode] = useState<DesignerSidebarMode>('builder');
  const previousSidebar = useRef<DesignerSidebarMode>('builder');
  const [treeRevealSelection, setTreeRevealSelection] = useState(0);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [projectPreviewTheme, setProjectPreviewTheme] = useState<ResolvedThemeMode>('light');
  const [output, setOutput] = useState<readonly OutputEntry[]>([]);
  const [buildDiagnostics, setBuildDiagnostics] = useState<readonly BuildDiagnostic[]>([]);
  const [monacoMarkers, setMonacoMarkers] = useState<readonly MonacoMarkerLike[]>([]);
  const [bottomPanelTab, setBottomPanelTab] = useState<BottomPanelTab>('output');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewProject, setPreviewProject] = useState<WebRadProject | null>(null);
  const [previewActive, setPreviewActive] = useState(false);
  const previewActiveRef = useRef(false);
  const previewBuildPendingRef = useRef(false);
  const previewSaveContextRef = useRef<{ projectId: string; rootPath: string } | null>(null);
  const previewReturnFocusRef = useRef<HTMLElement | null>(null);
  const [compiledStylesCss, setCompiledStylesCss] = useState('');
  const [building, setBuilding] = useState(false);
  const [aboutDialogOpen, setAboutDialogOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [previousSearch, setPreviousSearch] = useState<ProjectSearchState>();
  const [fontsOpen, setFontsOpen] = useState(false);
  const { fonts, setFonts } = useFontPreferences(initialFonts);
  const [shortcuts, setShortcuts] = useState(defaultShortcuts);

  useEffect(() => {
    let active = true;
    void window.webrad.commands
      .loadShortcuts()
      .then((saved) => {
        if (active) setShortcuts(saved);
      })
      .catch((error: unknown) => {
        console.error('[IDE] Could not load keyboard shortcuts.', error);
      });
    return () => {
      active = false;
    };
  }, []);
  const [newProjectDialogOpen, setNewProjectDialogOpen] = useState(false);
  const [creationIntent, setCreationIntent] = useState<'new' | 'example' | 'required'>('new');
  const [addDocumentDialogKind, setAddDocumentDialogKind] = useState<AddDocumentKind | null>(null);
  const [menuPlacementTarget, setMenuPlacementTarget] = useState<{
    documentId: string;
    componentIds: readonly string[];
  } | null>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [projectSettingsDialogOpen, setProjectSettingsDialogOpen] = useState(false);
  const [projectSettingsInitialSection, setProjectSettingsInitialSection] = useState<
    'general' | 'build'
  >('general');
  const [apiClientTesterComponentId, setApiClientTesterComponentId] = useState<string | null>(null);
  const [graphQLClientComponentId, setGraphQLClientComponentId] = useState<string | null>(null);
  const [menuConfiguratorComponentId, setMenuConfiguratorComponentId] = useState<string | null>(
    null,
  );
  const [loginConfiguratorComponentId, setLoginConfiguratorComponentId] = useState<string | null>(
    null,
  );
  const [pageTabsConfiguratorComponentId, setPageTabsConfiguratorComponentId] = useState<
    string | null
  >(null);
  const [comboBoxEditorMode, setComboBoxEditorMode] = useState<'api' | 'items' | 'values'>('api');
  const [comboBoxConfiguratorComponentId, setComboBoxConfiguratorComponentId] = useState<
    string | null
  >(null);
  const [chartsConfiguratorComponentId, setChartsConfiguratorComponentId] = useState<string | null>(
    null,
  );
  const [parametersPageId, setParametersPageId] = useState<string | null>(null);
  const [previewPageId, setPreviewPageId] = useState<string | null>(null);
  const [gridTarget, setGridTarget] = useState<{
    readonly componentId: string;
    readonly documentId: string;
    readonly suspendedChanges?: boolean;
  } | null>(null);
  const [repeatingGroupConfiguratorComponentId, setRepeatingGroupConfiguratorComponentId] =
    useState<string | null>(null);
  const [reportBuilderComponentId, setReportBuilderComponentId] = useState<string | null>(null);
  const [currentRowBindingsComponentId, setCurrentRowBindingsComponentId] = useState<string | null>(
    null,
  );
  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectError, setNewProjectError] = useState<string | null>(null);
  const [navigateTo, setNavigateTo] = useState<EditorNavigationTarget | null>(null);
  const navigationRequestRef = useRef(0);
  const buildRequestRef = useRef(0);
  const stylesCompileRequestRef = useRef(0);
  const [visiblePanels, setVisiblePanels] = useState({
    explorer: true,
    palette: true,
    inspector: true,
    output: false,
  });
  const project = projectState.project;
  const packageComponents = project?.packages?.components;
  const packageCatalog = useMemo(
    () => JSON.stringify(packageComponents ?? {}),
    [packageComponents],
  );
  const previousPackageCatalog = useRef({ projectId: project?.id, catalog: packageCatalog });
  useEffect(() => {
    const previous = previousPackageCatalog.current;
    previousPackageCatalog.current = { projectId: project?.id, catalog: packageCatalog };
    if (previous.projectId !== project?.id || previous.catalog === packageCatalog) return;
    const previousEntries = Object.entries(JSON.parse(previous.catalog) as Record<string, unknown>);
    const currentEntries = JSON.parse(packageCatalog) as Record<string, unknown>;
    if (
      previousEntries.some(
        ([name, entry]) => JSON.stringify(entry) !== JSON.stringify(currentEntries[name]),
      )
    ) {
      designerController.clear();
      setSelectedPaletteType(null);
    }
  }, [designerController, packageCatalog, project?.id]);
  const menuPrivilegeBaseUrl = project?.settings.restGo.enabled
    ? project.settings.restGo.baseUrl.trim()
    : '';
  const loadMenuPrivileges = useCallback(
    () => window.webrad.restgoDevelopment.privileges({ baseUrl: menuPrivilegeBaseUrl }),
    [menuPrivilegeBaseUrl],
  );
  const parametersPage = project?.pages.find((page) => page.id === parametersPageId) ?? null;
  useEffect(() => {
    const receiveDraftState = (event: Event): void => {
      if (!(event instanceof CustomEvent)) return;
      const detail: unknown = event.detail;
      if (typeof detail !== 'object' || detail === null) return;
      const id: unknown = Reflect.get(detail, 'id');
      const pending: unknown = Reflect.get(detail, 'pending');
      if (typeof id !== 'string' || id.length > 200 || typeof pending !== 'boolean') return;
      if (pending) pendingFieldIds.current.add(id);
      else pendingFieldIds.current.delete(id);
      setFieldDraftsPending(pendingFieldIds.current.size > 0);
    };
    window.addEventListener('webrad:editor-draft-state', receiveDraftState);
    return () => window.removeEventListener('webrad:editor-draft-state', receiveDraftState);
  }, []);
  useEffect(() => {
    window.webrad.lifecycle.setPendingChanges?.(
      restGoPendingChanges ||
        settingsPendingChanges ||
        fieldDraftsPending ||
        extensionPendingChanges,
    );
  }, [restGoPendingChanges, settingsPendingChanges, fieldDraftsPending, extensionPendingChanges]);
  const projectStyles = project?.styles;
  const stylesActive = activeWorkspace === 'styles' && project !== null;
  const restGoActive = activeWorkspace === 'restgo' && project !== null;
  const activePage =
    stylesActive || restGoActive
      ? null
      : (project?.pages.find((page) => page.id === activePageId) ??
        project?.reusableElements.find((reusableElement) => reusableElement.id === activePageId) ??
        project?.menus?.find((menu) => menu.id === activePageId) ??
        null);
  const activeSourceFile =
    stylesActive || restGoActive
      ? undefined
      : project?.sourceFiles?.find((file) => file.id === activePageId);
  const activeAsset =
    stylesActive || restGoActive
      ? undefined
      : project?.assets?.find((asset) => asset.id === activePageId);
  const activeDocumentKind =
    activePage === null
      ? null
      : project?.pages.some((page) => page.id === activePage.id)
        ? 'page'
        : project?.menus?.some((menu) => menu.id === activePage.id)
          ? 'menu'
          : 'reusable';
  const designerPage = useMemo(
    () => (activePage ? resolveMenuDocument(activePage, project?.menus) : null),
    [activePage, project?.menus],
  );
  const designerReusableElements = useMemo(
    () =>
      project?.reusableElements.map((document) => resolveMenuDocument(document, project?.menus)),
    [project?.reusableElements, project?.menus],
  );
  const selectedComponents = useMemo(
    () => selectionNodes(activePage, selection.ids),
    [activePage, selection.ids],
  );
  const hasSelectedNonvisualComponent = selectedComponents.some(({ type }) => {
    const definition = componentRegistry.get(type);
    return definition !== undefined && resolveComponentDesignerPresentation(definition) === 'tray';
  });
  const primaryComponent =
    activePage && selection.primaryId
      ? (activePage.components.find((component) => component.id === selection.primaryId) ?? null)
      : null;
  const paletteContainer =
    primaryComponent && componentRegistry.get(primaryComponent.type)?.canHaveChildren
      ? primaryComponent
      : activePage?.components.find(
          (node) => node.id === (primaryComponent?.parentId ?? activePage.rootComponentId),
        );
  const canvasMetrics =
    activeView === 'design' &&
    designerMetrics?.pageId === activePage?.id &&
    designerMetrics?.viewport === viewportName
      ? designerMetrics
      : undefined;
  const canvasScale = canvasMetrics?.scale ?? zoom / 100;
  const apiClientTesterComponent = useMemo(() => {
    if (activePage === null || apiClientTesterComponentId === null) return null;
    return (
      activePage.components.find((component) => component.id === apiClientTesterComponentId) ?? null
    );
  }, [activePage, apiClientTesterComponentId]);
  const graphQLClientComponent =
    activePage?.components.find(
      ({ id, type }) => id === graphQLClientComponentId && type === 'WebGraphQLClient',
    ) ?? null;
  const graphQLClientOperationUsers = useMemo(
    () =>
      graphQLClientComponent === null
        ? new Map<string, string[]>()
        : clientOperationUsers(activePage?.components ?? [], graphQLClientComponent.id),
    [activePage?.components, graphQLClientComponent],
  );
  const gridDocument = useMemo(
    () =>
      gridTarget === null
        ? undefined
        : (project?.pages.find(({ id }) => id === gridTarget.documentId) ??
          project?.reusableElements.find(({ id }) => id === gridTarget.documentId)),
    [gridTarget, project],
  );
  const dataGridConfiguratorComponent = useMemo(
    () => gridDocument?.components.find(({ id }) => id === gridTarget?.componentId) ?? null,
    [gridDocument, gridTarget],
  );
  const gridSuspended = activePage?.id !== gridDocument?.id;
  const canLeaveGridDraft = useCallback((): boolean => {
    if (!gridSuspended || !gridTarget?.suspendedChanges || !dataGridConfiguratorComponent) {
      return true;
    }
    return window.confirm(
      `Discard the unfinished changes to ${dataGridConfiguratorComponent.name}?`,
    );
  }, [dataGridConfiguratorComponent, gridSuspended, gridTarget]);
  const loginConfiguratorComponent =
    activePage?.components.find(
      (component) => component.id === loginConfiguratorComponentId && component.type === 'WebLogin',
    ) ?? null;
  const menuConfiguratorDocument = [
    ...(activePage ? [activePage] : []),
    ...(project?.reusableElements ?? []),
    ...(project?.menus ?? []),
  ].find((document) =>
    document.components.some((component) => component.id === menuConfiguratorComponentId),
  );
  const menuConfiguratorComponent =
    menuConfiguratorDocument?.components.find(
      (component) => component.id === menuConfiguratorComponentId,
    ) ?? null;
  const sharedMenuUsage = project?.menus?.some((menu) => menu.id === menuConfiguratorDocument?.id)
    ? [...(project?.pages ?? []), ...(project?.reusableElements ?? [])].reduce(
        (count, document) =>
          count +
          document.components.filter(
            (node) => node.props.menuDefinitionId === menuConfiguratorDocument?.id,
          ).length,
        0,
      )
    : undefined;
  const comboBoxConfiguratorComponent = useMemo(
    () =>
      activePage?.components.find(
        (component) => component.id === comboBoxConfiguratorComponentId,
      ) ?? null,
    [activePage, comboBoxConfiguratorComponentId],
  );
  const pageTabsConfiguratorComponent = useMemo(
    () =>
      activePage?.components.find(
        (component) => component.id === pageTabsConfiguratorComponentId,
      ) ?? null,
    [activePage, pageTabsConfiguratorComponentId],
  );
  const chartsConfiguratorComponent = useMemo(
    () =>
      activePage?.components.find((component) => component.id === chartsConfiguratorComponentId) ??
      null,
    [activePage, chartsConfiguratorComponentId],
  );
  const repeatingGroupConfiguratorComponent = useMemo(
    () =>
      activePage?.components.find(
        (component) => component.id === repeatingGroupConfiguratorComponentId,
      ) ?? null,
    [activePage, repeatingGroupConfiguratorComponentId],
  );
  const reportBuilderComponent = useMemo(
    () =>
      activePage?.components.find((component) => component.id === reportBuilderComponentId) ?? null,
    [activePage, reportBuilderComponentId],
  );
  const currentRowBindingsComponent = useMemo(
    () =>
      activePage?.components.find((component) => component.id === currentRowBindingsComponentId) ??
      null,
    [activePage, currentRowBindingsComponentId],
  );
  const currentRowBindingsGroup =
    currentRowBindingsComponent === null
      ? undefined
      : currentRowGroup(currentRowBindingsComponent, activePage?.components ?? []);
  const codeEditorVisible =
    activeWorkspace === 'page' &&
    !releaseNotesActive &&
    !previewActive &&
    (activeSourceFile !== undefined || (activePage !== null && activeView === 'code'));

  const addOutput = useCallback((category: string, message: string): void => {
    setOutput((current) => [
      ...current.slice(-499),
      {
        id: globalThis.crypto.randomUUID(),
        category,
        message,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
  }, []);

  const reportError = useCallback(
    (error: unknown, category = 'IDE', context?: string): void => {
      const issue = error instanceof ProjectValidationError ? error.issues[0] : undefined;
      const detail = issue
        ? [issue.path.map(String).join('.'), issue.message].filter(Boolean).join(': ')
        : asError(error).message;
      const message = context ? `${context} ${detail}` : detail;
      addOutput(category, message);
      setBuildDiagnostics([{ category: 'error', source: 'ide', message }]);
      setBottomPanelTab('problems');
      setVisiblePanels((current) => ({ ...current, output: true }));
    },
    [addOutput],
  );

  const activateProjectSession = useCallback(
    (session: ProjectSession): void => {
      const initialTheme = session.project.settings.themes.initialMode;
      setProjectPreviewTheme(
        initialTheme === 'system'
          ? window.matchMedia?.('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : initialTheme,
      );
      setSidebarMode('builder');
      setViewportName('desktop');
      setSelectedPaletteType(null);
      releaseMonacoWorkspace();
      const initialPageId = session.project.entryPage || session.project.pages[0]?.id || null;
      setSearchOpen(false);
      setPreviousSearch(undefined);
      setOpenPageIds(initialPageId ? [initialPageId] : []);
      setActivePageId(initialPageId);
      setStylesOpen(false);
      setRestGoOpen(false);
      setRestGoVisited(false);
      setRestGoSection('connection');

      setActiveWorkspace('page');
      setActiveView('design');
      selectionManager.clear();
      designerController.clear();
      setPreviewUrl(null);
      previewActiveRef.current = false;
      setPreviewActive(false);
      setCompiledStylesCss('');
      setBuildDiagnostics([]);
      setMonacoMarkers([]);
      setBottomPanelTab('output');
      setApiClientTesterComponentId(null);
      setGraphQLClientComponentId(null);
      setMenuConfiguratorComponentId(null);
      setLoginConfiguratorComponentId(null);
      setGridTarget(null);
      setRepeatingGroupConfiguratorComponentId(null);
      setReportBuilderComponentId(null);
      setCurrentRowBindingsComponentId(null);
      setComboBoxConfiguratorComponentId(null);
      setPageTabsConfiguratorComponentId(null);
      setAddDocumentDialogKind(null);
      setChartsConfiguratorComponentId(null);
      setParametersPageId(null);
      setProjectSettingsDialogOpen(false);
      addOutput('PROJECT', `Opened ${session.project.name}.`);
    },
    [addOutput, designerController, selectionManager],
  );

  useEffect(() => selectionManager.subscribe(setSelection), [selectionManager]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const requestId = (stylesCompileRequestRef.current += 1);
    if (projectStyles === undefined) {
      return;
    }
    const timeout = window.setTimeout(() => {
      void window.webrad.styles
        .compile({ styles: projectStyles })
        .then((result) => {
          if (requestId === stylesCompileRequestRef.current) setCompiledStylesCss(result.css);
        })
        .catch((error: unknown) => {
          if (requestId !== stylesCompileRequestRef.current) return;
          setCompiledStylesCss('');
          addOutput('IDE', `Could not compile the live style preview: ${asError(error).message}`);
        });
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [addOutput, projectStyles]);

  const observedProjectRevisionRef = useRef(projectState.revision);
  useEffect(() => {
    const current = projectController.getSnapshot();
    if (observedProjectRevisionRef.current === current.revision) return;
    observedProjectRevisionRef.current = current.revision;
    const saveContext = previewSaveContextRef.current;
    // Save may prune empty handlers. That clean revision belongs to this run;
    // authored edits and project changes must still invalidate it.
    if (
      saveContext !== null &&
      !current.dirty &&
      current.project?.id === saveContext.projectId &&
      current.rootPath === saveContext.rootPath
    )
      return;
    if (previewActiveRef.current) {
      // A background catalog refresh must not dismiss an exclusive Preview.
      // Keep an already running snapshot; reject an in-flight outdated build.
      if (previewBuildPendingRef.current) {
        buildRequestRef.current += 1;
        setBuildDiagnostics([
          {
            category: 'error',
            source: 'ide',
            message:
              'The project changed while Preview was building. Use Stop, then start Preview again to include the latest changes.',
          },
        ]);
      }
      return;
    }
    buildRequestRef.current += 1;
    if (!previewBuildPendingRef.current) setBuilding(false);
    setBuildDiagnostics((diagnostics) => (diagnostics.length === 0 ? diagnostics : []));
    setPreviewUrl(null);
    previewActiveRef.current = false;
    setPreviewActive(false);
  }, [projectController, projectState.revision]);

  useEffect(() => {
    selectionManager.retain(new Set(activePage?.components.map((component) => component.id) ?? []));
  }, [activePage, selectionManager]);

  useEffect(() => {
    const handleBoundaryError = (event: Event): void => {
      const detail = (event as CustomEvent<{ category?: string; message?: string }>).detail;
      if (detail?.message) addOutput(detail.category ?? 'IDE', detail.message);
    };
    window.addEventListener('webrad:error', handleBoundaryError);
    return () => window.removeEventListener('webrad:error', handleBoundaryError);
  }, [addOutput]);

  const openPage = useCallback(
    (pageId: string): void => {
      const document =
        project?.pages.find((page) => page.id === pageId) ??
        project?.reusableElements.find((reusableElement) => reusableElement.id === pageId) ??
        project?.menus?.find((menu) => menu.id === pageId) ??
        project?.sourceFiles?.find((file) => file.id === pageId) ??
        project?.assets?.find((asset) => asset.id === pageId);
      if (document === undefined) return;
      selectProjectTab();
      setOpenPageIds((current) => (current.includes(pageId) ? current : [...current, pageId]));
      setActivePageId(pageId);
      setActiveWorkspace('page');
      setActiveView(project?.sourceFiles?.some((file) => file.id === pageId) ? 'code' : 'design');
      setSidebarMode((mode) => (mode === 'nonvisual' ? 'builder' : mode));
      setSelectedPaletteType(null);
      selectionManager.clear();
    },
    [project, selectionManager, selectProjectTab],
  );

  const openStyles = useCallback((): void => {
    if (!project) return;
    selectProjectTab();
    setStylesOpen(true);
    setActiveWorkspace('styles');
    selectionManager.clear();
  }, [project, selectionManager, selectProjectTab]);

  const openRestGo = useCallback((): void => {
    if (!project) return;
    selectProjectTab();
    setRestGoOpen(true);
    setRestGoVisited(true);
    setActiveWorkspace('restgo');
    selectionManager.clear();
  }, [project, selectionManager, selectProjectTab]);

  const updateActivePage = useCallback(
    (nextPage: PageModel): void => {
      if (!activePage || nextPage === activePage) return;
      if (activeDocumentKind === 'menu') {
        projectController.updateMenu(activePage.id, () => nextPage);
      } else if (activeDocumentKind === 'reusable') {
        projectController.updateReusableElement(activePage.id, () => nextPage);
      } else {
        projectController.updatePage(activePage.id, () => nextPage);
      }
    },
    [activeDocumentKind, activePage, projectController],
  );

  const commitDesignerCommand = useCallback(
    (command: Parameters<DesignerController['execute']>[1]): PageModel | null => {
      if (!activePage) return null;
      const next = designerController.execute(activePage, command);
      updateActivePage(next);
      return next;
    },
    [activePage, designerController, updateActivePage],
  );

  const addComponentAt = useCallback(
    (
      type: string,
      point: { x: number; y: number } | 'palette',
      requestedParentId: string,
      beforeComponentId?: string | null,
      openInDesigner = false,
    ): void => {
      if (!activePage || activeDocumentKind === 'menu') return;
      try {
        const definition = requireComponentDefinition(type);
        const appearsOnCanvas = resolveComponentDesignerPresentation(definition) === 'canvas';
        const requestedParent = getComponent(activePage, requestedParentId);
        const requestedParentDefinition = componentRegistry.get(requestedParent.type);
        const parentId =
          appearsOnCanvas && requestedParentDefinition?.canHaveChildren === true
            ? requestedParent.id
            : activePage.rootComponentId;
        const parent = getComponent(activePage, parentId);
        const surface = document.querySelector<HTMLElement>('.wr-page-surface');
        const parentBounds = designerInsertionBounds(parent, activePage, surface, canvasScale);
        const grid = project?.settings.snapToGrid ? project.settings.gridSize : undefined;
        const fixed = parent.layout.container.mode === 'fixed';
        const placement =
          point === 'palette' && appearsOnCanvas
            ? planPaletteInsertion(
                definition.defaultBounds,
                parentBounds,
                fixed ? designerInsertionSiblings(parent, activePage, surface, canvasScale) : [],
                grid,
              )
            : undefined;
        const bounds =
          placement?.bounds ??
          projectInsertionBounds(
            appearsOnCanvas && point !== 'palette' ? point : { x: 0, y: 0 },
            definition.defaultBounds,
            parentBounds,
            grid,
          );
        let createdNode = componentRegistry.createComponent(type, {
          existingNames: activePage.components,
          parentId,
          x: bounds.x,
          y: bounds.y,
        }) as ComponentNode;
        if (type === 'WebMenu') {
          const menu = projectController.ensureDefaultMenu();
          createdNode = linkMenuDefinition(createdNode, menu.id);
        }
        const node = definition.visual
          ? applyDefaultComponentStyle(createdNode, project?.styles ?? [])
          : createdNode;
        const siblingIndex = beforeComponentId ? parent.children.indexOf(beforeComponentId) : -1;
        commitDesignerCommand(
          new AddComponentCommand(node, {
            parentId,
            ...(siblingIndex >= 0 ? { siblingIndex } : {}),
          }),
        );
        setSelectedPaletteType(null);
        selectionManager.selectSingle(node.id);
        if ((fixed || parent.layout.container.mode === 'align-to-parent') && placement?.issue) {
          setPlacementWarning({
            id: node.id,
            revision: projectController.getSnapshot().revision,
            message:
              placement.issue === 'oversize'
                ? `${node.name} exceeds ${parent.name}. Resize the component or its container.`
                : `${node.name} overlaps another item. Move it or enlarge ${parent.name}.`,
          });
        }
        if (openInDesigner) setActiveView('design');
        if (!appearsOnCanvas && !openInDesigner) {
          setSidebarMode('nonvisual');
          setVisiblePanels((current) => ({ ...current, inspector: true }));
          setCodexOpen(false);
        } else {
          setSidebarMode((mode) => (mode === 'nonvisual' ? 'builder' : mode));
        }
        addOutput('DESIGNER', `Added ${node.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      activeDocumentKind,
      addOutput,
      commitDesignerCommand,
      project,
      projectController,
      reportError,
      selectionManager,
      canvasScale,
    ],
  );

  const addReusableElementAt = useCallback(
    (
      reusableElementId: string,
      point: { x: number; y: number },
      requestedParentId: string,
      beforeComponentId?: string | null,
    ): void => {
      const reusable = project?.reusableElements.find((item) => item.id === reusableElementId);
      if (!project || !activePage || !reusable) {
        return;
      }
      try {
        if (activeDocumentKind === 'reusable' && reusableElementId === activePage.id) {
          throw new Error('A reusable component cannot contain an instance of itself.');
        }
        const reusableRoot = getComponent(reusable, reusable.rootComponentId);
        const parent = getComponent(activePage, requestedParentId);
        const parentBounds = designerInsertionBounds(
          parent,
          activePage,
          document.querySelector<HTMLElement>('.wr-page-surface'),
          canvasScale,
        );
        const bounds = projectInsertionBounds(
          point,
          reusable,
          parentBounds,
          project.settings.snapToGrid ? project.settings.gridSize : undefined,
        );
        const node = componentRegistry.createComponent('WebReusableElement', {
          existingNames: activePage.components,
          parentId: requestedParentId,
          x: bounds.x,
          y: bounds.y,
          width: reusable.width,
          height: reusable.height,
          props: { reusableElementId },
        }) as ComponentNode;
        const placement = {
          ...node,
          layout: {
            ...node.layout,
            item: { ...reusableRoot.layout.item },
          },
        };
        const siblingIndex = beforeComponentId ? parent.children.indexOf(beforeComponentId) : -1;
        commitDesignerCommand(
          new AddComponentCommand(placement, {
            parentId: requestedParentId,
            ...(siblingIndex >= 0 ? { siblingIndex } : {}),
          }),
        );
        selectionManager.selectSingle(node.id);
        addOutput('DESIGNER', `Added reusable component ${node.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activeDocumentKind,
      activePage,
      addOutput,
      commitDesignerCommand,
      project,
      reportError,
      selectionManager,
      canvasScale,
    ],
  );

  const moveComponents = useCallback(
    (ids: readonly string[], delta: { x: number; y: number }): void => {
      if (!activePage) return;
      try {
        const topLevelIds = normalizeTopLevelIds(activePage, ids);
        const groups = new Map<string, string[]>();
        for (const id of topLevelIds) {
          if (id === activePage.rootComponentId) continue;
          const component = getComponent(activePage, id);
          if (!component.parentId) continue;
          groups.set(component.parentId, [...(groups.get(component.parentId) ?? []), id]);
        }
        // Designer geometry already accounts for responsive dimensions, intrinsic
        // content, padding and zoom. Persist its delta without applying fallback bounds again.
        const commands = [...groups.values()].map(
          (group) => new MoveCommand(group, delta, { snapToGrid: false, constrainToParent: false }),
        );
        if (commands.length === 0) return;
        const next = designerController.executeMany(activePage, 'Move selection', commands);
        updateActivePage(next);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [activePage, designerController, reportError, updateActivePage],
  );

  const reorderComponents = useCallback(
    (parentId: string, componentIds: readonly string[], beforeComponentId: string | null): void => {
      try {
        commitDesignerCommand(
          new ReorderComponentsCommand(parentId, componentIds, beforeComponentId),
        );
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [commitDesignerCommand, reportError],
  );

  const reparentComponents = useCallback(
    (
      ids: readonly string[],
      parentId: string,
      bounds: ReadonlyMap<string, Bounds>,
      beforeComponentId: string | null,
    ): void => {
      try {
        commitDesignerCommand(
          new ReparentComponentsCommand(ids, parentId, bounds, beforeComponentId),
        );
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [commitDesignerCommand, reportError],
  );

  const resizeComponent = useCallback(
    (id: string, bounds: Bounds): void => {
      try {
        commitDesignerCommand(new ResizeCommand(id, bounds));
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [commitDesignerCommand, reportError],
  );

  const reparentTreeComponent = (
    id: string,
    parentId: string,
    beforeComponentId: string | null,
  ): void => {
    const node = activePage?.components.find((component) => component.id === id);
    const parent = activePage?.components.find((component) => component.id === parentId);
    if (!activePage || !node || !parent) return;
    const mode = parent.layout.container.mode;
    const bounds =
      mode === 'fixed'
        ? projectInsertionBounds(
            node.bounds,
            node.bounds,
            designerInsertionBounds(
              parent,
              activePage,
              document.querySelector<HTMLElement>('.wr-page-surface'),
              canvasScale,
            ),
          )
        : node.bounds;
    reparentComponents([id], parentId, new Map([[id, bounds]]), beforeComponentId);
  };

  const removeDesignerComponents = useCallback(
    (requestedIds: readonly string[]): void => {
      if (!activePage) return;
      const ids = requestedIds.filter(
        (id) =>
          id !== activePage.rootComponentId && activePage.components.some((node) => node.id === id),
      );
      if (ids.length === 0) return;
      try {
        const next = commitDesignerCommand(new RemoveComponentCommand(ids));
        if (next === null) return;
        selectionManager.retain(new Set(next.components.map(({ id }) => id)));
        addOutput('DESIGNER', `Deleted ${ids.length} component${ids.length === 1 ? '' : 's'}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [activePage, addOutput, commitDesignerCommand, reportError, selectionManager],
  );

  const deleteSelection = useCallback(
    () => removeDesignerComponents(selection.ids),
    [removeDesignerComponents, selection.ids],
  );

  const requestComponentDeletion = useCallback(
    (ids: readonly string[]): void => {
      if (!activePage) return;
      const components = activePage.components
        .filter(({ id }) => id !== activePage.rootComponentId && ids.includes(id))
        .map(({ id, name }) => ({ id, name }));
      if (components.length === 0) return;
      deleteReturnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setComponentDeletion({ pageId: activePage.id, components });
    },
    [activePage],
  );

  const closeComponentDeletion = (): void => {
    setComponentDeletion(null);
    const returnFocus = deleteReturnFocusRef.current;
    deleteReturnFocusRef.current = null;
    window.requestAnimationFrame(() => {
      if (returnFocus?.isConnected && returnFocus !== document.body) returnFocus.focus();
      else document.getElementById(NONVISUAL_TAB_ID)?.focus();
    });
  };

  const copySelection = useCallback((): void => {
    if (!activePage) return;
    const ids = selection.ids.filter((id) => id !== activePage.rootComponentId);
    if (ids.length === 0) return;
    try {
      designerController.copy(activePage, ids);
      addOutput('DESIGNER', `Copied ${ids.length} component${ids.length === 1 ? '' : 's'}.`);
    } catch (error) {
      reportError(error, 'DESIGNER');
    }
  }, [activePage, addOutput, designerController, reportError, selection.ids]);

  const pasteSelection = useCallback((): void => {
    if (!activePage || !project) return;
    try {
      const primary = selection.primaryId ? getComponent(activePage, selection.primaryId) : null;
      const parentId =
        primary && componentRegistry.get(primary.type)?.canHaveChildren
          ? primary.id
          : (primary?.parentId ?? activePage.rootComponentId);
      const result = designerController.paste(
        activePage,
        parentId,
        project.settings.gridSize,
        project.settings.snapToGrid,
      );
      if (result.page !== activePage) {
        updateActivePage(result.page);
        selectionManager.set(result.selectedIds);
      }
    } catch (error) {
      reportError(error, 'DESIGNER');
    }
  }, [
    activePage,
    designerController,
    project,
    reportError,
    selection.primaryId,
    selectionManager,
    updateActivePage,
  ]);

  const undo = useCallback((): void => {
    if (!activePage) return;
    try {
      if (!designerController.canUndo(activePage)) return;
      const next = designerController.undo(activePage);
      updateActivePage(next);
      selectionManager.retain(new Set(next.components.map((component) => component.id)));
    } catch (error) {
      reportError(error, 'DESIGNER');
    }
  }, [activePage, designerController, reportError, selectionManager, updateActivePage]);

  const redo = useCallback((): void => {
    if (!activePage) return;
    try {
      if (!designerController.canRedo(activePage)) return;
      updateActivePage(designerController.redo(activePage));
    } catch (error) {
      reportError(error, 'DESIGNER');
    }
  }, [activePage, designerController, reportError, updateActivePage]);

  const changeZOrder = useCallback(
    (direction: 'front' | 'back'): void => {
      if (!activePage) return;
      const ids = selection.ids.filter((id) => {
        if (id === activePage.rootComponentId) return false;
        const component = activePage.components.find((candidate) => candidate.id === id);
        const definition =
          component === undefined ? undefined : componentRegistry.get(component.type);
        return (
          definition !== undefined && resolveComponentDesignerPresentation(definition) === 'canvas'
        );
      });
      if (ids.length === 0) return;
      try {
        commitDesignerCommand(
          direction === 'front' ? new BringToFrontCommand(ids) : new SendToBackCommand(ids),
        );
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [activePage, commitDesignerCommand, reportError, selection.ids],
  );

  const changeProperty = useCallback(
    (name: string, value: unknown, definition: ComponentPropertyDefinition): boolean => {
      if (!activePage) return false;
      const root = activePage.components.find(
        (component) => component.id === activePage.rootComponentId,
      );
      const targets = selectedComponents.length > 0 ? selectedComponents : root ? [root] : [];
      if (targets.length === 0) return false;
      try {
        if (definition.type === 'menu-definition' && typeof value === 'string') {
          const ids = targets.filter((node) => node.type === 'WebMenu').map((node) => node.id);
          if (value === 'webrad:new-menu') {
            setMenuPlacementTarget({ documentId: activePage.id, componentIds: ids });
            setAddDocumentDialogKind('menu');
            return true;
          }
          let menuId = value;
          if (value === 'webrad:duplicate-menu') {
            const id = targets[0]?.props.menuDefinitionId;
            if (typeof id !== 'string') return false;
            menuId = projectController.duplicateProjectItem(id);
          }
          updateActivePage(
            designerController.execute(activePage, new ChangeMenuDefinitionCommand(ids, menuId)),
          );
          return true;
        }
        if (
          targets.length === 1 &&
          targets[0]?.id === activePage.rootComponentId &&
          definition.source === 'node' &&
          definition.name === 'name' &&
          typeof value === 'string'
        ) {
          if (activeDocumentKind === 'menu') {
            projectController.renameMenu(activePage.id, value);
          } else if (activeDocumentKind === 'reusable') {
            projectController.renameReusableElement(activePage.id, value);
          } else {
            projectController.renamePage(activePage.id, value);
          }
          return true;
        }
        updateActivePage(designerController.changeProperty(activePage, targets, definition, value));
        return true;
      } catch (error) {
        const target = targets.length === 1 ? targets[0]!.name : `${targets.length} components`;
        reportError(
          error,
          'DESIGNER',
          `Could not change ${definition.label ?? name} on ${target}.`,
        );
        return false;
      }
    },
    [
      activePage,
      activeDocumentKind,
      designerController,
      projectController,
      reportError,
      selectedComponents,
      updateActivePage,
    ],
  );

  const createStyle = useCallback(
    (name: string, componentType: string): string | null => {
      try {
        const definition = componentRegistry.get(componentType);
        if (definition?.visual !== true) {
          throw new Error(
            `Styles can only target registered visual components (${componentType}).`,
          );
        }
        const style = projectController.createStyle(name, componentType);
        addOutput('PROJECT', `Created style ${style.name}.`);
        return style.id;
      } catch (error) {
        reportError(error, 'PROJECT');
        return null;
      }
    },
    [addOutput, projectController, reportError],
  );

  const duplicateStyle = useCallback(
    (styleId: string): string | null => {
      try {
        const style = projectController.duplicateStyle(styleId);
        addOutput('PROJECT', 'Duplicated style ' + style.name + '.');
        return style.id;
      } catch (error) {
        reportError(error, 'PROJECT');
        return null;
      }
    },
    [addOutput, projectController, reportError],
  );

  const updateStyle = useCallback(
    (style: ComponentStyleModel): void => {
      try {
        projectController.updateStyle(style);
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [projectController, reportError],
  );

  const deleteStyle = useCallback(
    (styleId: string): void => {
      try {
        const style = projectStyles?.find((candidate) => candidate.id === styleId);
        projectController.removeStyle(styleId);
        addOutput('PROJECT', `Deleted style ${style?.name ?? styleId}.`);
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [addOutput, projectController, projectStyles, reportError],
  );

  const changeStyle = useCallback(
    (styleId: string | null): void => {
      if (!activePage) return;
      try {
        const root = activePage.components.find(
          (component) => component.id === activePage.rootComponentId,
        );
        const targets = selectedComponents.length > 0 ? selectedComponents : root ? [root] : [];
        if (targets.length === 0) return;
        if (styleId !== null) {
          const style = projectStyles?.find((candidate) => candidate.id === styleId);
          if (style === undefined) throw new Error(`Style ${styleId} does not exist.`);
          const incompatible = targets.find((component) => component.type !== style.componentType);
          if (incompatible !== undefined) {
            throw new Error(
              `Style ${style.name} targets ${style.componentType}, not ${incompatible.type}.`,
            );
          }
        }
        const sharedMenuIds = new Set(
          targets.flatMap((node) =>
            node.type === 'WebMenu' && typeof node.props.menuDefinitionId === 'string'
              ? [node.props.menuDefinitionId]
              : [],
          ),
        );
        for (const id of sharedMenuIds) {
          const menu = project?.menus?.find((entry) => entry.id === id);
          if (!menu) continue;
          const root = getComponent(menu, menu.rootComponentId);
          projectController.updateMenu(id, () =>
            designerController.changeStyle(menu, [root], styleId),
          );
        }
        const localTargets = targets.filter(
          (node) => !sharedMenuIds.has(String(node.props.menuDefinitionId)),
        );
        if (localTargets.length > 0)
          updateActivePage(designerController.changeStyle(activePage, localTargets, styleId));
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      designerController,
      projectStyles,
      reportError,
      selectedComponents,
      updateActivePage,
      project,
      projectController,
    ],
  );

  const bindEvent = useCallback(
    (eventName: string, handlerName: string | null): void => {
      if (!activePage) return;
      try {
        const targets =
          selectedComponents.length > 0
            ? selectedComponents
            : activePage.components.filter((node) => node.id === activePage.rootComponentId);
        const ids = targets
          .filter((node) => {
            const definition = componentRegistry.get(node.type);
            const events =
              definition?.eventsForNode?.(node, {
                document: activePage,
                reusableElements: project?.reusableElements,
                menus: project?.menus,
              }) ?? definition?.events;
            return events?.some((event) => event.name === eventName);
          })
          .map((node) => node.id);
        updateActivePage(designerController.bindEvents(activePage, ids, eventName, handlerName));
      } catch (error) {
        reportError(error, 'LANGUAGE');
      }
    },
    [
      activePage,
      designerController,
      reportError,
      selectedComponents,
      updateActivePage,
      project?.reusableElements,
      project?.menus,
    ],
  );

  const createOrOpenEvent = useCallback(
    (componentId: string, eventName: string): void => {
      if (!activePage) return;
      if (activeDocumentKind === null) return;
      try {
        const component = getComponent(activePage, componentId);
        const definition = componentRegistry.get(component.type);
        const eventDefinition = (
          definition?.eventsForNode?.(component, {
            document: activePage,
            reusableElements: project?.reusableElements,
            menus: project?.menus,
          }) ?? definition?.events
        )?.find((candidate) => candidate.name === eventName);
        const handlerName =
          component.events[eventName] ?? eventHandlerName(pageClassName(component.name), eventName);
        const key = sourceKey(activePage, activeDocumentKind);
        const currentSource =
          projectState.userSources[key] ?? createUserSource(activePage, activeDocumentKind);
        const edit = ensureEventHandler(currentSource, {
          className: pageClassName(activePage.name),
          componentName: pageClassName(component.name),
          componentType: component.type,
          eventName,
          eventType: eventDefinition?.eventType,
          eventDetailType: eventDefinition?.eventDetailType,
          eventDetailTypeArgument:
            eventDefinition?.eventDetailTypeArgumentSuffix === undefined
              ? undefined
              : component.name + eventDefinition.eventDetailTypeArgumentSuffix,
          eventDetailProperties: eventDefinition?.eventDetailProperties,
          eventDetailContextProperties: eventDefinition?.eventDetailContextProperties,
          async: eventDefinition?.async,
          currentRowType: currentRowHandlerType(activePage, component.id),
          handlerName,
          fileName: key,
        });
        const nextPage = designerController.bindEvent(
          activePage,
          component.id,
          eventName,
          handlerName,
        );
        updateActivePage(nextPage);
        if (edit.changed) projectController.setUserSource(key, edit.sourceText);
        setOpenPageIds((current) =>
          current.includes(activePage.id) ? current : [...current, activePage.id],
        );
        setActivePageId(activePage.id);
        setActiveWorkspace('page');
        setActiveView('code');
        setNavigateTo({
          resource: sourceUri(projectState.rootPath, project?.id ?? 'project', key),
          line: edit.cursor.line,
          column: edit.cursor.column,
          requestId: (navigationRequestRef.current += 1),
        });
        addOutput(
          'LANGUAGE',
          edit.changed ? `Created ${handlerName}.` : `Opened existing ${handlerName}.`,
        );
      } catch (error) {
        reportError(error, 'LANGUAGE');
      }
    },
    [
      activePage,
      activeDocumentKind,
      addOutput,
      designerController,
      projectController,
      project,
      projectState.rootPath,
      projectState.userSources,
      reportError,
      updateActivePage,
    ],
  );

  const runDesignerAction = useCallback(
    (action: ComponentDesignerAction, component: ComponentNode): void => {
      selectionManager.selectSingle(component.id);
      if (action === 'page-parameters') {
        if (activePage && component.id === activePage.rootComponentId)
          setParametersPageId(activePage.id);
      } else if (action === 'api-client-tester') {
        setApiClientTesterComponentId(component.id);
      } else if (action === 'graphql-client-configurator') {
        setGraphQLClientComponentId(component.id);
      } else if (action === 'menu-definition-edit') {
        const menu = project?.menus?.find((entry) => entry.id === component.props.menuDefinitionId);
        if (menu) {
          openPage(menu.id);
          selectionManager.selectSingle(menu.rootComponentId);
        } else setMenuConfiguratorComponentId(component.id);
      } else if (action === 'menu-configurator') {
        setMenuConfiguratorComponentId(
          menuInspectorTarget(component, {
            document: activePage ?? undefined,
            reusableElements: project?.reusableElements,
            menus: project?.menus,
          })?.id ?? component.id,
        );
      } else if (action === 'data-grid-configurator') {
        if (activePage && canLeaveGridDraft()) {
          setGridTarget({ documentId: activePage.id, componentId: component.id });
        }
      } else if (action === 'login-configurator') {
        setLoginConfiguratorComponentId(component.id);
      } else if (action === 'repeating-group-configurator') {
        setRepeatingGroupConfiguratorComponentId(component.id);
      } else if (action === 'report-builder') {
        setReportBuilderComponentId(component.id);
      } else if (action === 'current-row-bindings') {
        setCurrentRowBindingsComponentId(component.id);
      } else if (action === 'combo-box-configurator') {
        setComboBoxEditorMode('api');
        setComboBoxConfiguratorComponentId(component.id);
      } else if (action === 'page-tabs-configurator') {
        setPageTabsConfiguratorComponentId(component.id);
      } else if (action === 'charts-configurator') {
        setChartsConfiguratorComponentId(component.id);
      } else if (action === 'combo-box-items' || action === 'combo-box-values') {
        setComboBoxEditorMode(action === 'combo-box-items' ? 'items' : 'values');
        setComboBoxConfiguratorComponentId(component.id);
      }
    },
    [
      selectionManager,
      activePage,
      project?.reusableElements,
      project?.menus,
      openPage,
      canLeaveGridDraft,
    ],
  );

  const activateComponent = useCallback(
    (componentId: string): void => {
      if (!activePage) return;
      try {
        const component = getComponent(activePage, componentId);
        const definition = componentRegistry.get(component.type);
        if (definition?.designerAction !== undefined) {
          runDesignerAction(definition.designerAction, component);
          return;
        }
        if (typeof definition?.defaultEvent === 'string') {
          createOrOpenEvent(componentId, definition.defaultEvent);
        }
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [activePage, createOrOpenEvent, reportError, runDesignerAction],
  );

  const savePageParameters = useCallback(
    (parameters: readonly PageParameterDefinition[]): void => {
      if (!activePage || activePage.id !== parametersPageId) return;
      try {
        commitDesignerCommand(new ChangePageParametersCommand(parameters));
        setParametersPageId(null);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [activePage, parametersPageId, commitDesignerCommand, reportError],
  );

  const saveApiClientConfiguration = useCallback(
    (baseUrl: string, configuration: ApiClientConfiguration): void => {
      if (!activePage || apiClientTesterComponent === null) return;
      try {
        const next = designerController.executeMany(
          activePage,
          'Configure API Client',
          dataGridClientCommands(
            activePage,
            {
              ...apiClientTesterComponent,
              props: { ...apiClientTesterComponent.props, baseUrl, apiClientConfig: configuration },
            },
            project?.settings.restGo.baseUrl ?? '',
          ),
        );
        updateActivePage(next);
        setApiClientTesterComponentId(null);
        addOutput('DESIGNER', `Configured API Client ${apiClientTesterComponent.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      addOutput,
      apiClientTesterComponent,
      project,
      designerController,
      reportError,
      updateActivePage,
    ],
  );

  const saveDataGridConfiguration = useCallback(
    (
      configuration: DataGridConfiguration,
      responseSchemas: readonly DataGridResponseSchemaUpdate[] = [],
      clientDrafts: readonly ComponentNode[] = [],
    ): void => {
      if (!activePage || dataGridConfiguratorComponent === null || gridSuspended) return;
      try {
        const clientIds = new Set([
          ...clientDrafts.map(({ id }) => id),
          ...responseSchemas.map(({ clientId }) => clientId),
        ]);
        const clientCommands = [...clientIds].flatMap((clientId) => {
          const client =
            clientDrafts.find(({ id }) => id === clientId) ?? getComponent(activePage, clientId);
          return dataGridClientCommands(
            activePage,
            withGridResponseSchemas(client, responseSchemas),
            project?.settings.restGo.baseUrl ?? '',
            dataGridConfiguratorComponent.id,
          );
        });
        const next = designerController.executeMany(activePage, 'Configure Data Grid', [
          ...clientCommands,
          new ChangePropertyCommand(
            dataGridConfiguratorComponent.id,
            'dataGridConfig',
            configuration,
          ),
        ]);
        updateActivePage(next);
        setGridTarget(null);
        addOutput('DESIGNER', `Configured Data Grid ${dataGridConfiguratorComponent.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      addOutput,
      dataGridConfiguratorComponent,
      gridSuspended,
      project?.settings.restGo.baseUrl,
      designerController,
      reportError,
      updateActivePage,
    ],
  );

  const saveReportTemplate = useCallback(
    (template: WebReportTemplate): void => {
      if (activePage === null || reportBuilderComponent === null) return;
      try {
        updateActivePage(
          designerController.executeMany(activePage, 'Configure Report Builder', [
            new ChangePropertyCommand(reportBuilderComponent.id, 'reportTemplate', template),
          ]),
        );
        setReportBuilderComponentId(null);
        addOutput('DESIGNER', `Configured Report Builder ${reportBuilderComponent.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      reportBuilderComponent,
      designerController,
      updateActivePage,
      addOutput,
      reportError,
    ],
  );

  const saveRepeatingGroupConfiguration = useCallback(
    (configuration: RepeatingGroupConfiguration): void => {
      if (activePage === null || repeatingGroupConfiguratorComponent === null) return;
      try {
        const fields = repeatingGroupSource(activePage.components, configuration).fields;
        const commands = [
          new ChangePropertyCommand(
            repeatingGroupConfiguratorComponent.id,
            'repeatingGroupConfig',
            configuration,
          ),
        ];
        for (const component of activePage.components) {
          if (
            currentRowGroup(component, activePage.components)?.id !==
            repeatingGroupConfiguratorComponent.id
          )
            continue;
          const bindings = normalizeCurrentRowBindings(component.props.currentRowBindings);
          const definition = componentRegistry.get(component.type);
          const properties =
            definition === undefined ? [] : getCurrentRowBindableProperties(definition);
          const nextBindings = bindings.filter((binding) =>
            properties.some(
              (property) =>
                property.name === binding.property &&
                fields.some(
                  (field) =>
                    field.path === binding.fieldPath && compatibleCurrentRowField(property, field),
                ),
            ),
          );
          if (nextBindings.length !== bindings.length)
            commands.push(
              new ChangePropertyCommand(component.id, 'currentRowBindings', nextBindings),
            );
        }
        updateActivePage(
          designerController.executeMany(activePage, 'Configure Repeating Group', commands),
        );
        setRepeatingGroupConfiguratorComponentId(null);
        addOutput(
          'DESIGNER',
          `Configured Repeating Group ${repeatingGroupConfiguratorComponent.name}.`,
        );
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      repeatingGroupConfiguratorComponent,
      designerController,
      updateActivePage,
      addOutput,
      reportError,
    ],
  );

  const saveCurrentRowBindings = useCallback(
    (bindings: readonly CurrentRowBinding[]): void => {
      if (activePage === null || currentRowBindingsComponent === null) return;
      try {
        updateActivePage(
          designerController.executeMany(activePage, 'Bind Current Row', [
            new ChangePropertyCommand(
              currentRowBindingsComponent.id,
              'currentRowBindings',
              bindings,
            ),
          ]),
        );
        setCurrentRowBindingsComponentId(null);
        addOutput('DESIGNER', `Bound current row values for ${currentRowBindingsComponent.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      currentRowBindingsComponent,
      designerController,
      updateActivePage,
      addOutput,
      reportError,
    ],
  );

  const saveComboBoxConfiguration = useCallback(
    (configuration: ComboBoxConfiguration | null): void => {
      if (!activePage || comboBoxConfiguratorComponent === null) return;
      try {
        const next = designerController.executeMany(activePage, 'Configure Combo Box', [
          new ChangePropertyCommand(
            comboBoxConfiguratorComponent.id,
            'comboBoxConfig',
            configuration,
          ),
        ]);
        updateActivePage(next);
        setComboBoxConfiguratorComponentId(null);
        addOutput('DESIGNER', `Configured Combo Box ${comboBoxConfiguratorComponent.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      comboBoxConfiguratorComponent,
      designerController,
      updateActivePage,
      addOutput,
      reportError,
    ],
  );

  const saveChartsConfiguration = useCallback(
    (configuration: ChartsConfiguration): void => {
      if (activePage === null || chartsConfiguratorComponent === null) return;
      try {
        const next = designerController.executeMany(activePage, 'Configure Charts', [
          new ChangePropertyCommand(chartsConfiguratorComponent.id, 'chartsConfig', configuration),
        ]);
        updateActivePage(next);
        setChartsConfiguratorComponentId(null);
        addOutput('DESIGNER', `Configured Charts ${chartsConfiguratorComponent.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      chartsConfiguratorComponent,
      designerController,
      updateActivePage,
      addOutput,
      reportError,
    ],
  );

  const savePageTabsConfiguration = useCallback(
    (configuration: PageTabsConfiguration): void => {
      if (activePage === null || pageTabsConfiguratorComponent === null) return;
      try {
        const next = designerController.executeMany(activePage, 'Configure Page Tabs', [
          new ChangePropertyCommand(pageTabsConfiguratorComponent.id, 'tabsConfig', configuration),
        ]);
        updateActivePage(next);
        setPageTabsConfiguratorComponentId(null);
        addOutput('DESIGNER', `Configured Page Tabs ${pageTabsConfiguratorComponent.name}.`);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      pageTabsConfiguratorComponent,
      designerController,
      updateActivePage,
      addOutput,
      reportError,
    ],
  );

  const saveComboBoxItems = useCallback(
    (items: readonly string[], values: readonly string[]): void => {
      if (activePage === null || comboBoxConfiguratorComponent === null) return;
      try {
        const next = designerController.executeMany(activePage, 'Edit Combo Box items', [
          new ChangePropertyCommand(comboBoxConfiguratorComponent.id, 'items', [...items]),
          new ChangePropertyCommand(comboBoxConfiguratorComponent.id, 'values', [...values]),
        ]);
        updateActivePage(next);
        setComboBoxConfiguratorComponentId(null);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [activePage, comboBoxConfiguratorComponent, designerController, updateActivePage, reportError],
  );

  const saveMenuConfiguration = useCallback(
    (configuration: WebMenuConfiguration | WebFloatingMenuConfiguration): void => {
      if (!activePage || !menuConfiguratorComponent) return;
      try {
        const next = designerController.executeMany(
          menuConfiguratorDocument ?? activePage,
          menuConfiguratorComponent.type === 'WebFloatingMenu'
            ? 'Configure Floating Menu'
            : 'Configure Menu',
          [new ChangePropertyCommand(menuConfiguratorComponent.id, 'configuration', configuration)],
        );
        if (project?.menus?.some((menu) => menu.id === next.id))
          projectController.updateMenu(next.id, () => next);
        else if (next.id === activePage.id) updateActivePage(next);
        else projectController.updateReusableElement(next.id, () => next);
        setMenuConfiguratorComponentId(null);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [
      activePage,
      menuConfiguratorComponent,
      designerController,
      updateActivePage,
      reportError,
      menuConfiguratorDocument,
      projectController,
      project,
    ],
  );

  const saveLoginConfiguration = useCallback(
    (configuration: WebLoginConfiguration): void => {
      if (!activePage || !loginConfiguratorComponent) return;
      try {
        const next = designerController.executeMany(activePage, 'Configure Login', [
          new ChangePropertyCommand(loginConfiguratorComponent.id, 'configuration', configuration),
        ]);
        updateActivePage(next);
        setLoginConfiguratorComponentId(null);
      } catch (error) {
        reportError(error, 'DESIGNER');
      }
    },
    [activePage, loginConfiguratorComponent, designerController, updateActivePage, reportError],
  );

  const saveProjectSettings = useCallback(
    (settings: ProjectSettings): void => {
      try {
        projectController.updateProjectSettings(settings);
        setProjectSettingsDialogOpen(false);
        addOutput('PROJECT', 'Applied project settings. Save the project to persist them.');
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [addOutput, projectController, reportError],
  );

  const saveRestGoSettings = useCallback(
    (settings: RestGoProjectSettings): void => {
      projectController.updateProjectSettings({ restGo: settings });
      addOutput('PROJECT', 'Updated RestGo connection settings. Save the project to persist them.');
    },
    [projectController, addOutput],
  );

  const saveGraphQLOperations = useCallback(
    (operations: readonly ProjectGraphQLOperation[]): void => {
      const ids = new Set(operations.map((operation) => operation.id));
      const endpoints = new Set(
        operations.map(({ database, runtime }) => graphQLEndpointKey(database, runtime.table)),
      );
      const removedEndpoints = new Set(
        (project?.settings.graphQLOperations ?? [])
          .map(({ database, runtime }) => graphQLEndpointKey(database, runtime.table))
          .filter((key) => !endpoints.has(key)),
      );
      const removed = new Set(
        (project?.settings.graphQLOperations ?? [])
          .map((operation) => operation.id)
          .filter((id) => !ids.has(id)),
      );
      for (const operation of operations) {
        const usesRemovedQuery = Object.values(operation.runtime.editorChoices ?? {}).some(
          (choice) => choice.source === 'graphql' && removed.has(choice.operationId),
        );
        if (usesRemovedQuery) {
          throw new Error(
            `Remove the Combo Box query binding from ${operation.name} before deleting its source query.`,
          );
        }
      }
      const documents =
        (removed.size === 0 && removedEndpoints.size === 0) || project === null
          ? []
          : [...project.pages, ...project.reusableElements, ...(project.menus ?? [])];
      for (const document of documents) {
        for (const component of document.components) {
          if (
            graphQLBinding(component)?.operationIds.some((id) => id !== null && removed.has(id))
          ) {
            throw new Error(
              `Remove the GraphQL binding from ${document.name}.${component.name} before deleting the operation.`,
            );
          }
          if (graphQLClientOperationIds(component).some((id) => removed.has(id))) {
            throw new Error(
              `Remove the GraphQL operation from ${document.name}.${component.name} before deleting it.`,
            );
          }
          const attachedEndpoints = selectedGraphQLEndpointKeys(
            graphQLClientConfiguration(component),
          );
          if (attachedEndpoints.some((key) => removedEndpoints.has(key))) {
            throw new Error(
              `Detach the GraphQL endpoint from ${document.name}.${component.name} before deleting it.`,
            );
          }
        }
      }
      projectController.updateProjectSettings({ graphQLOperations: operations });
      addOutput('PROJECT', 'Updated GraphQL operations. Save the project to persist them.');
    },
    [addOutput, project, projectController],
  );

  const synchronizeRestGoClients = useCallback(
    (catalog: RestGoAdminCatalog, projectId: string, baseUrl: string): string | undefined => {
      const result = synchronizeProjectRestGoClients(
        projectController,
        designerController,
        projectId,
        baseUrl,
        restGoCatalogToPublishedApis(catalog),
      );
      if (result.updated > 0)
        addOutput(
          'PROJECT',
          `Updated ${String(result.updated)} RestGo API Client(s). Save the project to persist them.`,
        );
      return result.issues.length > 0
        ? `Some API Clients could not be synchronized: ${result.issues.join(' ')}`
        : undefined;
    },
    [projectController, designerController, addOutput],
  );

  const prepareToReplaceProject = useCallback(async (): Promise<boolean> => {
    if (!canLeaveGridDraft()) return false;
    if (!window.dispatchEvent(new Event('webrad:commit-editor-drafts', { cancelable: true })))
      return false;
    if (
      restGoPendingChanges &&
      !window.confirm('Discard the unapplied RestGo connection, endpoint, or GraphQL changes?')
    ) {
      openRestGo();
      return false;
    }
    if (!projectController.getSnapshot().dirty) return true;
    if (window.confirm('Save unsaved changes before continuing?')) {
      await projectController.save();
      return true;
    }
    return window.confirm('Discard the unsaved changes?');
  }, [projectController, restGoPendingChanges, openRestGo, canLeaveGridDraft]);

  const openNewProjectDialog = useCallback(
    async (intent: 'new' | 'example' | 'required' = 'new'): Promise<void> => {
      try {
        if (!(await prepareToReplaceProject())) return;
        setCreationIntent(intent);
        setNewProjectError(null);
        setNewProjectDialogOpen(true);
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [prepareToReplaceProject, reportError],
  );

  const submitNewProject = useCallback(
    async (
      name: string,
      templateId: ProjectTemplateId,
      themePresetId: ProjectThemePresetId,
    ): Promise<void> => {
      setCreatingProject(true);
      setNewProjectError(null);
      try {
        const session = await projectController.create(name, templateId, themePresetId);
        if (session) {
          activateProjectSession(session);
          addOutput('PROJECT', `Created ${session.project.name}.`);
          setNewProjectDialogOpen(false);
        }
      } catch (error) {
        const normalized = asError(error);
        setNewProjectError(normalized.message);
        reportError(normalized, 'PROJECT');
      } finally {
        setCreatingProject(false);
      }
    },
    [activateProjectSession, addOutput, projectController, reportError],
  );

  const openProject = useCallback(async (): Promise<void> => {
    try {
      if (!(await prepareToReplaceProject())) return;
      const session = await projectController.open();
      if (session) activateProjectSession(session);
    } catch (error) {
      reportError(error, 'PROJECT');
    }
  }, [activateProjectSession, prepareToReplaceProject, projectController, reportError]);

  const openRequestedProject = useEffectEvent(async (id: number): Promise<void> => {
    try {
      let accepted = false;
      try {
        accepted = await prepareToReplaceProject();
      } finally {
        if (!accepted) await window.webrad.project.respondToOpenRequest(id, false);
      }
      if (!accepted) return;
      const session = await projectController.open(id);
      if (session) activateProjectSession(session);
    } catch (error) {
      reportError(error, 'PROJECT');
    }
  });

  useEffect(() => {
    let active = true;
    const initialization = projectController
      .restoreLastProject()
      .then((session) => {
        if (active && session) activateProjectSession(session);
      })
      .catch((error: unknown) => {
        if (active) {
          addOutput('PROJECT', `Could not open the startup project: ${asError(error).message}`);
        }
      });
    let pending = initialization;
    let latestId: number | undefined;
    const unsubscribe = window.webrad.project.onOpenRequested((id) => {
      if (id === latestId) return;
      latestId = id;
      pending = pending.then(async () => {
        if (active && id === latestId) await openRequestedProject(id);
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [activateProjectSession, addOutput, projectController]);

  const saveProject = useCallback(async (): Promise<void> => {
    try {
      if (!window.dispatchEvent(new Event('webrad:commit-editor-drafts', { cancelable: true })))
        return;
      const session = await projectController.save();
      if (session)
        addOutput(
          'PROJECT',
          `Saved project ${session.project.name} and all edited documents to disk.`,
        );
    } catch (error) {
      reportError(error, 'PROJECT');
    }
  }, [addOutput, projectController, reportError]);

  const closeProject = useCallback(async (): Promise<void> => {
    try {
      if (!(await prepareToReplaceProject())) return;
      projectController.close();
      setSearchOpen(false);
      setPreviousSearch(undefined);
      setMenuConfiguratorComponentId(null);
      setLoginConfiguratorComponentId(null);
      releaseMonacoWorkspace();
      setOpenPageIds([]);
      setActivePageId(null);
      setStylesOpen(false);
      setActiveWorkspace('page');
      selectionManager.clear();
      designerController.clear();
      setRestGoOpen(false);

      setRestGoVisited(false);
      stylesCompileRequestRef.current += 1;
      setPreviewUrl(null);
      setCompiledStylesCss('');
      setBuildDiagnostics([]);
      setMonacoMarkers([]);
      setApiClientTesterComponentId(null);
      setGraphQLClientComponentId(null);
      setGridTarget(null);
      setComboBoxConfiguratorComponentId(null);
      setPageTabsConfiguratorComponentId(null);
      setChartsConfiguratorComponentId(null);
      setParametersPageId(null);
      setRepeatingGroupConfiguratorComponentId(null);
      setReportBuilderComponentId(null);
      setCurrentRowBindingsComponentId(null);
      setAddDocumentDialogKind(null);
      setProjectSettingsDialogOpen(false);
    } catch (error) {
      reportError(error, 'PROJECT');
    }
  }, [
    designerController,
    prepareToReplaceProject,
    projectController,
    reportError,
    selectionManager,
  ]);

  const openAddDocumentDialog = useCallback(
    (kind: AddDocumentKind): void => {
      if (!project) return;
      setAddDocumentDialogKind(kind);
    },
    [project],
  );

  const addPageToProject = useCallback((): void => {
    openAddDocumentDialog('page');
  }, [openAddDocumentDialog]);

  const addReusableElementToProject = useCallback((): void => {
    openAddDocumentDialog('reusable');
  }, [openAddDocumentDialog]);

  const submitAddDocument = useCallback(
    (name: string, templateId?: string): void => {
      const kind = addDocumentDialogKind;
      if (!project || kind === null) return;
      try {
        if (kind === 'menu') {
          const menu = createMenuDefinition(name);
          projectController.addMenu(menu);
          const target = menuPlacementTarget;
          if (target) {
            const current = projectController.getSnapshot().project;
            const page = current?.pages.find((entry) => entry.id === target.documentId);
            const reusable = current?.reusableElements.find(
              (entry) => entry.id === target.documentId,
            );
            const owner = page ?? reusable;
            if (owner) {
              const next = designerController.execute(
                owner,
                new ChangeMenuDefinitionCommand(target.componentIds, menu.id),
              );
              if (page) projectController.updatePage(owner.id, () => next);
              else projectController.updateReusableElement(owner.id, () => next);
            }
          } else {
            setOpenPageIds((current) => [...current, menu.id]);
            setActivePageId(menu.id);
            setActiveWorkspace('page');
            setActiveView('design');
            selectionManager.clear();
          }
          setMenuPlacementTarget(null);
          setAddDocumentDialogKind(null);
          addOutput('PROJECT', `Added shared Menu ${name}.`);
          return;
        }
        if (kind === 'model' || kind === 'unit') {
          const file = projectController.addSourceFile(kind, name);
          setOpenPageIds((current) => [...current, file.id]);
          setActivePageId(file.id);
          setActiveWorkspace('page');
          setActiveView('code');
          selectionManager.clear();
          setAddDocumentDialogKind(null);
          addOutput('PROJECT', `Added ${kind} ${name}.`);
          return;
        }
        const template = REUSABLE_COMPONENT_TEMPLATES.find(
          (entry) => entry.id === (templateId ?? 'blank'),
        );
        const created =
          kind === 'page'
            ? createPage(name)
            : (template?.create(name) ?? createReusableElement(name));
        const document = {
          ...created,
          components: created.components.map((node) =>
            kind === 'reusable' && node.id === created.rootComponentId
              ? node
              : applyDefaultComponentStyle(node, project.styles),
          ),
        };
        if (kind === 'page') projectController.addPage(document);
        else projectController.addReusableElement(document, template?.createSource?.(document));
        setOpenPageIds((current) =>
          current.includes(document.id) ? current : [...current, document.id],
        );
        setActivePageId(document.id);
        setActiveWorkspace('page');
        setActiveView('design');
        selectionManager.clear();
        setAddDocumentDialogKind(null);
        addOutput('PROJECT', `Added ${kind === 'page' ? 'page' : 'reusable component'} ${name}.`);
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [
      addDocumentDialogKind,
      addOutput,
      project,
      projectController,
      reportError,
      selectionManager,
      menuPlacementTarget,
      designerController,
    ],
  );

  const importProjectAsset = useCallback(async (): Promise<void> => {
    const current = projectController.getSnapshot();
    if (!current.project || !current.rootPath) return;
    try {
      const asset = await window.webrad.project.importAsset(current.rootPath);
      if (
        asset === null ||
        projectController.getSnapshot().project?.id !== current.project.id ||
        projectController.getSnapshot().rootPath !== current.rootPath
      )
        return;
      projectController.addAsset(asset);
      setOpenPageIds((ids) => [...ids, asset.id]);
      setActivePageId(asset.id);
      setActiveWorkspace('page');
      setActiveView('design');
      selectionManager.clear();
      addOutput('PROJECT', `Imported asset ${asset.fileName}.`);
    } catch (error) {
      reportError(error, 'PROJECT');
    }
  }, [projectController, addOutput, reportError, selectionManager]);

  const deletePage = useCallback(
    (pageId: string): void => {
      if (!project) return;
      const page = project.pages.find((candidate) => candidate.id === pageId);
      if (!page || !window.confirm(`Delete ${page.name} from this project?`)) return;
      try {
        const fallbackId = project.pages.find((candidate) => candidate.id !== pageId)?.id ?? null;
        projectController.removePage(pageId);
        setOpenPageIds((current) => {
          const remaining = current.filter((id) => id !== pageId);
          return remaining.length === 0 && fallbackId ? [fallbackId] : remaining;
        });
        setActivePageId((current) => (current === pageId ? fallbackId : current));
        selectionManager.clear();
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [project, projectController, reportError, selectionManager],
  );

  const renamePage = useCallback(
    (pageId: string, name: string): string | void => {
      try {
        projectController.renamePage(pageId, name);
      } catch (error) {
        return asError(error).message;
      }
    },
    [projectController],
  );

  const renameMenu = useCallback(
    (id: string, name: string): string | void => {
      try {
        projectController.renameMenu(id, name);
      } catch (error) {
        return asError(error).message;
      }
    },
    [projectController],
  );

  const duplicateProjectItem = useCallback(
    (id: string): void => {
      try {
        const copyId = projectController.duplicateProjectItem(id);
        const currentProject = projectController.getSnapshot().project;
        setOpenPageIds((current) => [...current, copyId]);
        setActivePageId(copyId);
        setActiveWorkspace('page');
        setActiveView(
          currentProject?.sourceFiles?.some((file) => file.id === copyId) ? 'code' : 'design',
        );
        selectionManager.clear();
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [projectController, reportError, selectionManager],
  );

  const deleteProjectResource = useCallback(
    (id: string): void => {
      if (!project) return;
      const source = project.sourceFiles?.find((file) => file.id === id);
      const asset = project.assets?.find((candidate) => candidate.id === id);
      const menu = project.menus?.find((entry) => entry.id === id);
      const name = source?.name ?? menu?.name ?? asset?.fileName;
      if (
        !name ||
        !window.confirm(
          `Delete ${source?.kind ?? (menu ? 'menu' : 'asset')} ${name} from this project? References in your code will not be changed.`,
        )
      )
        return;
      try {
        if (source) projectController.removeSourceFile(id);
        else if (menu) projectController.removeMenu(id);
        else projectController.removeAsset(id);
        const fallbackId = project.pages[0]?.id ?? null;
        setOpenPageIds((current) => {
          const remaining = current.filter((openId) => openId !== id);
          return activePageId === id && fallbackId && !remaining.includes(fallbackId)
            ? [...remaining, fallbackId]
            : remaining;
        });
        if (activePageId === id) {
          setActivePageId(fallbackId);
          setActiveView('design');
        }
        selectionManager.clear();
        addOutput('PROJECT', `Deleted ${source?.kind ?? (menu ? 'menu' : 'asset')} ${name}.`);
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [activePageId, addOutput, project, projectController, reportError, selectionManager],
  );

  const deleteReusableElement = useCallback(
    (reusableElementId: string): void => {
      if (!project) return;
      const reusableElement = project.reusableElements.find(
        (candidate) => candidate.id === reusableElementId,
      );
      if (
        !reusableElement ||
        !window.confirm(`Delete reusable component ${reusableElement.name} from this project?`)
      ) {
        return;
      }
      try {
        projectController.removeReusableElement(reusableElementId);
        const fallbackId = project.pages[0]?.id ?? null;
        setOpenPageIds((current) => {
          const remaining = current.filter((id) => id !== reusableElementId);
          if (activePageId !== reusableElementId || fallbackId === null) return remaining;
          return remaining.includes(fallbackId) ? remaining : [...remaining, fallbackId];
        });
        if (activePageId === reusableElementId) {
          setActivePageId(fallbackId);
          setActiveView('design');
        }
        selectionManager.clear();
      } catch (error) {
        reportError(error, 'PROJECT');
      }
    },
    [activePageId, project, projectController, reportError, selectionManager],
  );

  const renameReusableElement = useCallback(
    (reusableElementId: string, name: string): string | void => {
      try {
        projectController.renameReusableElement(reusableElementId, name);
      } catch (error) {
        return asError(error).message;
      }
    },
    [projectController],
  );

  const navigateDebugLocation = useCallback(
    (location: DebugLocation): void => {
      const current = projectController.getSnapshot();
      if (!current.project) return;
      const document =
        current.project.pages.find((page) => sourceKey(page, 'page') === location.path) ??
        current.project.reusableElements.find(
          (page) => sourceKey(page, 'reusable') === location.path,
        ) ??
        current.project.menus?.find((menu) => menuSourcePath(menu) === location.path) ??
        current.project.sourceFiles?.find((file) => projectSourceFilePath(file) === location.path);
      if (!document) return;
      openPage(document.id);
      setActiveView('code');
      setNavigateTo({
        resource: sourceUri(current.rootPath, current.project.id, location.path),
        line: location.line,
        column: location.column,
        requestId: ++navigationRequestRef.current,
      });
    },
    [openPage, projectController],
  );
  const showDebugger = useCallback((): void => {
    setVisiblePanels((current) => ({ ...current, output: true }));
    setBottomPanelTab('debug');
  }, []);
  const [reviewDebugFailure, setReviewDebugFailure] = useState(false);
  const acceptDebugDiagnostics = useCallback((diagnostics: readonly BuildDiagnostic[]): void => {
    setBuildDiagnostics(diagnostics);
    if (diagnostics.some((item) => item.category === 'error')) {
      setBottomPanelTab('problems');
      setReviewDebugFailure(true);
    }
  }, []);
  const debuggerSession = useDebugger({
    controller: projectController,
    project,
    onOutput: addOutput,
    onShow: showDebugger,
    onNavigate: navigateDebugLocation,
    onDiagnostics: acceptDebugDiagnostics,
  });
  const {
    busy: debugBusy,
    command: debugCommand,
    start: debugStart,
    active: debugActive,
    state: debugState,
  } = debuggerSession;

  const configureDeploy = useCallback(() => {
    setProjectSettingsInitialSection('build');
    setProjectSettingsDialogOpen(true);
  }, []);
  const acceptDeployResult = useCallback(
    (result: DeployResponse): void => {
      setBuildDiagnostics(result.diagnostics);
      addOutput(
        'COMPILER',
        result.success
          ? `Deploy completed: ${result.fileCount ?? 0} files in ${result.outputDirectory ?? ''}.`
          : 'Deploy failed. See Problems for details.',
      );
      if (!result.success) {
        setBottomPanelTab('problems');
        setVisiblePanels((current) => ({ ...current, output: true }));
      }
    },
    [addOutput],
  );
  const acceptNativeBuildResult = useCallback(
    (result: NativeBuildResponse, exportingCi: boolean): void => {
      setBuildDiagnostics(result.diagnostics);
      addOutput(
        'COMPILER',
        result.cancelled
          ? 'Build Application cancelled.'
          : result.success
            ? `${exportingCi ? 'CI project exported' : 'Build Application completed'}: ${result.outputDirectory ?? ''}.`
            : 'Build Application failed. See Problems for details.',
      );
      if (!result.success && !result.cancelled) {
        setBottomPanelTab('problems');
        setVisiblePanels((current) => ({ ...current, output: true }));
      }
    },
    [addOutput],
  );
  const nativeBuild = useBuildApplication({
    controller: projectController,
    isBlocked: (): boolean => building || debugBusy || debugActive || deploy.busy,
    onResult: acceptNativeBuildResult,
  });
  const { open: openBuildApplication, busy: nativeBuildBusy } = nativeBuild;
  const deploy = useDeploy({
    controller: projectController,
    blocked: building || debugBusy || debugActive || nativeBuild.busy,
    onConfigure: configureDeploy,
    onResult: acceptDeployResult,
  });
  const { run: deployProject } = deploy;
  const packageOperationsBlocked =
    building || debugBusy || debugActive || nativeBuild.busy || deploy.busy || previewActive;
  const packages = useProjectPackages({
    controller: projectController,
    snapshot: projectState,
    blocked: packageOperationsBlocked,
  });
  const { show: showPackages, run: runPackage } = packages;
  const extensions = useMemo(
    () => projectExtensions(project, packages.status, extensionStore !== null),
    [project, packages.status, extensionStore],
  );
  const missingExtensions = extensions.filter((entry) => entry.issue);
  const runPackageOperation = useCallback(
    (action: PackageAction, name?: string): void => {
      void runPackage(action, name);
    },
    [runPackage],
  );
  const closeCodexPreview = useCallback((): void => {
    setCodexPreview(null);
    const target = codexPreviewFocus.current;
    codexPreviewFocus.current = null;
    window.requestAnimationFrame(() => {
      if (target?.isConnected) target.focus();
    });
  }, []);
  useEffect(() => {
    if (
      codexPreview &&
      (codexPreview.projectId !== project?.id ||
        codexPreview.baseRevision !== projectState.revision ||
        codexPreview.documentId !== activePage?.id)
    ) {
      const frame = window.requestAnimationFrame(closeCodexPreview);
      return () => window.cancelAnimationFrame(frame);
    }
  }, [activePage?.id, closeCodexPreview, codexPreview, project?.id, projectState.revision]);
  const modalOpen =
    previewPageId !== null ||
    updates.state.status === 'installing' ||
    componentDeletion !== null ||
    aboutDialogOpen ||
    searchOpen ||
    shortcutsOpen ||
    fontsOpen ||
    parametersPage !== null ||
    newProjectDialogOpen ||
    addDocumentDialogKind !== null ||
    iconPickerOpen ||
    projectSettingsDialogOpen ||
    extensionStore !== null ||
    authoringExtension ||
    packages.open ||
    nativeBuild.state !== null ||
    deploy.state !== null ||
    apiClientTesterComponent !== null ||
    graphQLClientComponent !== null ||
    menuConfiguratorComponent !== null ||
    loginConfiguratorComponent !== null ||
    (dataGridConfiguratorComponent !== null && !gridSuspended) ||
    pageTabsConfiguratorComponent !== null ||
    repeatingGroupConfiguratorComponent !== null ||
    reportBuilderComponent !== null ||
    (currentRowBindingsComponent !== null && currentRowBindingsGroup !== undefined) ||
    comboBoxConfiguratorComponent !== null ||
    chartsConfiguratorComponent !== null ||
    codexPreview !== null;

  const debugPreview = !previewActive && (debugActive || debugBusy || reviewDebugFailure);
  const previewVisible =
    !modalOpen && (previewActive || (debugPreview && debugState.status !== 'paused'));
  const previewError = useCallback(
    (error: unknown) => {
      reportError(error, 'IPC');
      if (previewActiveRef.current) setPreviewUrl(null);
      else void debugCommand('stop');
    },
    [debugCommand, reportError],
  );
  useEffect(() => {
    void window.webrad.lifecycle.setPreviewMode(previewVisible).catch((error: unknown) => {
      reportError(error, 'IPC');
    });
  }, [previewVisible, reportError]);

  const releasePreview = useCallback(
    (url: string) => {
      const id = new URL(url).pathname.split('/')[1];
      if (!id) return;
      void window.webrad.debugger.setPreviewBounds(id, null, true).catch((error: unknown) => {
        reportError(error, 'IPC');
      });
    },
    [reportError],
  );
  useEffect(() => {
    if (!previewUrl) return;
    return () => releasePreview(previewUrl);
  }, [previewUrl, releasePreview]);

  const stopPreview = useCallback((): void => {
    previewActiveRef.current = false;
    setPreviewProject(null);
    setPreviewActive(false);
    setPreviewUrl(null);
    const returnFocus = previewReturnFocusRef.current;
    previewReturnFocusRef.current = null;
    window.requestAnimationFrame(() => {
      if (returnFocus?.isConnected) returnFocus.focus();
    });
  }, []);

  const runProject = useCallback(
    async (previewTarget?: PreviewTarget): Promise<void> => {
      if (!window.dispatchEvent(new Event('webrad:commit-editor-drafts', { cancelable: true })))
        return;
      const initial = projectController.getSnapshot();
      if (!initial.project || !initial.rootPath) return;
      if (
        previewActiveRef.current ||
        previewBuildPendingRef.current ||
        building ||
        debugBusy ||
        deploy.busy ||
        nativeBuild.busy
      )
        return;
      previewReturnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      previewActiveRef.current = true;
      previewBuildPendingRef.current = true;
      previewSaveContextRef.current = { projectId: initial.project.id, rootPath: initial.rootPath };
      setPreviewActive(true);
      setPreviewUrl(null);
      let requestId = (buildRequestRef.current += 1);
      setBuilding(true);
      setBuildDiagnostics([]);
      addOutput('COMPILER', 'Build started.');
      try {
        await debugCommand('stop');
        if (!previewActiveRef.current) return;
        const saved = await projectController.save();
        const current = projectController.getSnapshot();
        if (!current.project || !current.rootPath)
          throw new Error('The project is no longer open.');
        if (
          requestId !== buildRequestRef.current ||
          !previewActiveRef.current ||
          current.project.id !== initial.project.id ||
          current.rootPath !== initial.rootPath
        )
          return;
        // Accept the saved model before issuing the build, including when its
        // revision effect has not run yet. Later edits retain normal invalidation.
        observedProjectRevisionRef.current = current.revision;
        previewSaveContextRef.current = null;
        requestId = buildRequestRef.current += 1;
        const buildRevision = current.revision;
        const buildRootPath = current.rootPath;
        const result = await window.webrad.build.run({
          ...(previewTarget && { previewTarget }),
          ...(saved !== null && current.session === saved && !current.dirty
            ? { projectSaved: true as const }
            : {}),
          rootPath: current.rootPath,
          project: current.project,
          userSources: { ...current.userSources },
        });
        const latest = projectController.getSnapshot();
        if (
          requestId !== buildRequestRef.current ||
          !previewActiveRef.current ||
          latest.rootPath !== buildRootPath ||
          latest.revision !== buildRevision
        ) {
          if (result.previewUrl) releasePreview(result.previewUrl);
          addOutput('COMPILER', 'Ignored an outdated build result after the project changed.');
          return;
        }
        setBuildDiagnostics(result.diagnostics);
        if (result.success && result.previewUrl) {
          if (!window.webrad.debugger.subscribePreview)
            throw new Error('Restart WebRAD to load the native Preview.');
          setPreviewProject(current.project);
          setPreviewUrl(result.previewUrl);
          addOutput('COMPILER', `Build completed in ${result.outputDirectory ?? 'dist'}.`);
        } else {
          setPreviewUrl(null);
          if (!result.diagnostics.some((diagnostic) => diagnostic.category === 'error')) {
            setBuildDiagnostics([
              ...result.diagnostics,
              { category: 'error', message: 'The compiler did not produce a runnable preview.' },
            ]);
          }
          setVisiblePanels((currentPanels) => ({ ...currentPanels, output: true }));
          setBottomPanelTab('problems');
          addOutput('COMPILER', 'Build failed. See Problems for details.');
        }
      } catch (error) {
        if (requestId === buildRequestRef.current && previewActiveRef.current) {
          setBuildDiagnostics([{ category: 'error', message: asError(error).message }]);
          setVisiblePanels((current) => ({ ...current, output: true }));
          setBottomPanelTab('problems');
          reportError(error, 'COMPILER');
        }
      } finally {
        previewSaveContextRef.current = null;
        previewBuildPendingRef.current = false;
        setBuilding(false);
      }
    },
    [
      addOutput,
      projectController,
      releasePreview,
      reportError,
      building,
      debugBusy,
      deploy.busy,
      nativeBuild.busy,
      debugCommand,
    ],
  );

  const executeCommand = useCallback(
    (command: IdeCommand, target?: 'designer'): void => {
      if (command === 'file.reviewPendingChanges') {
        if (previewVisible || previewActiveRef.current) {
          document.querySelector<HTMLButtonElement>('.wr-preview-stop')?.focus();
          return;
        }
        const pendingField = document.querySelector<HTMLElement>(
          '[data-editor-draft-pending="true"]',
        );
        if (
          pendingField &&
          pendingField.getClientRects().length > 0 &&
          !pendingField.closest('[inert]')
        ) {
          pendingField.focus();
          return;
        }
        if (modalOpen)
          document
            .querySelector<HTMLButtonElement>(
              '[role="alertdialog"] button, [role="dialog"]:not([inert]) button',
            )
            ?.focus();
        else openRestGo();
        return;
      }
      // Native accelerators can bypass the modal's inert authoring surface.
      if (previewActiveRef.current && command !== 'run.stop' && command !== 'file.exit') return;
      if (debugPreview && previewVisible && command !== 'file.exit') {
        if (command === 'debug.stop' || command === 'run.stop') {
          setReviewDebugFailure(false);
          if (debugActive || debugBusy) void debugCommand('stop');
        } else if (debugState.status === 'running') {
          if (command === 'debug.pause') void debugCommand('pause');
          if (command === 'debug.restart') void debugCommand('restart');
        }
        return;
      }
      if (authoringExtension) {
        if (command === 'run.run') window.dispatchEvent(new Event('webrad:extension-preview'));
        if (command === 'file.save' || command === 'file.saveAll')
          window.dispatchEvent(new Event('webrad:extension-save'));
        if (command.startsWith('edit.')) {
          if (document.activeElement?.closest('.monaco-editor'))
            window.dispatchEvent(new CustomEvent('webrad:extension-edit', { detail: command }));
          else executeTextEditingCommand(command);
        }
        return;
      }
      if (document.querySelector('[data-package-definition-dialog]') !== null) return;
      if (releaseNotesActive && (command.startsWith('edit.') || command.startsWith('code.')))
        return;
      // Native menu accelerators bypass the inert workbench and DOM event propagation.
      if (
        modalOpen &&
        !(
          command === 'view.toggleTheme' &&
          (dataGridConfiguratorComponent !== null ||
            comboBoxConfiguratorComponent !== null ||
            chartsConfiguratorComponent !== null ||
            repeatingGroupConfiguratorComponent !== null ||
            reportBuilderComponent !== null ||
            currentRowBindingsComponent !== null)
        )
      ) {
        return;
      }
      if (
        !project &&
        (command.startsWith('project.') ||
          command.startsWith('run.') ||
          command.startsWith('debug.') ||
          command.startsWith('code.') ||
          command.startsWith('search.') ||
          command.startsWith('file.save') ||
          [
            'view.design',
            'view.code',
            'view.preview',
            'view.styles',
            'view.restGo',
            'view.debugger',
            'file.closeProject',
          ].includes(command))
      ) {
        void openNewProjectDialog('required');
        return;
      }
      if (target !== 'designer' && command.startsWith('edit.')) {
        const focusedElement = document.activeElement;
        const nonvisualFocused = Boolean(
          focusedElement?.closest(`.wr-nonvisual-components, #${NONVISUAL_TAB_ID}`),
        );
        const editTarget = editCommandTarget(
          codeEditorVisible && !nonvisualFocused,
          activeWorkspace === 'page' &&
            activePage !== null &&
            (activeView === 'design' || nonvisualFocused),
          focusedElement,
        );
        if (editTarget === 'editor') {
          window.dispatchEvent(new CustomEvent('webrad:editor-command', { detail: command }));
          return;
        }
        if (editTarget === 'text') {
          executeTextEditingCommand(command);
          return;
        }
      }
      switch (command) {
        case 'preferences.shortcuts':
          setShortcutsOpen(true);
          break;
        case 'preferences.fonts':
          setFontsOpen(true);
          break;
        case 'view.toggleEditor':
          if (activeWorkspace === 'page' && activePage && !activeSourceFile && !activeAsset) {
            setActiveView(activeView === 'design' ? 'code' : 'design');
            if (activeView !== 'design') setSidebarMode('builder');
          }
          break;
        case 'view.styles':
          openStyles();
          break;
        case 'view.restGo':
          openRestGo();
          break;
        case 'view.codex':
          setCodexOpen((current) => !current);
          break;
        case 'view.extensions':
          setExtensionStore('discover');
          break;
        case 'tools.createExtension':
          setAuthoringView('create');
          break;
        case 'tools.openExtension':
          setAuthoringView('open');
          break;
        case 'tools.myExtensions':
          setAuthoringView('mine');
          break;
        case 'tools.publishExtension':
          setAuthoringView('publish');
          break;
        case 'tools.githubAccount':
          setAuthoringView('account');
          break;
        case 'project.settings':
          if (project) {
            setProjectSettingsInitialSection('general');
            setProjectSettingsDialogOpen(true);
          }
          break;
        case 'code.suggest':
        case 'code.nextProblem':
        case 'code.format':
        case 'code.breakpoint':
          if (codeEditorVisible)
            window.dispatchEvent(new CustomEvent('webrad:editor-command', { detail: command }));
          break;
        case 'help.checkUpdates':
          void checkForUpdates();
          break;
        case 'help.releaseNotes':
          openReleaseNotes();
          break;
        case 'help.about':
          setAboutDialogOpen(true);
          break;
        case 'file.newProject':
          void openNewProjectDialog();
          break;
        case 'file.openProject':
          void openProject();
          break;
        case 'file.closeProject':
          void closeProject();
          break;
        case 'file.save':
        case 'file.saveAll':
          void saveProject();
          break;
        case 'edit.undo':
          undo();
          break;
        case 'edit.redo':
          redo();
          break;
        case 'edit.cut':
          copySelection();
          deleteSelection();
          break;
        case 'edit.copy':
          copySelection();
          break;
        case 'edit.paste':
          pasteSelection();
          break;
        case 'edit.delete':
          if (hasSelectedNonvisualComponent) requestComponentDeletion(selection.ids);
          else deleteSelection();
          break;
        case 'search.find':
        case 'search.project':
          if (command === 'search.find' && codeEditorVisible) {
            window.dispatchEvent(new Event('webrad:find'));
          } else if (
            project &&
            window.dispatchEvent(new Event('webrad:commit-editor-drafts', { cancelable: true }))
          ) {
            setSearchOpen(true);
          }
          break;
        case 'view.design':
          if (activeWorkspace === 'page' && activePage && !activeSourceFile && !activeAsset) {
            setActiveView('design');
            setSidebarMode('builder');
          }
          break;
        case 'view.code':
          if (activeWorkspace === 'page') setActiveView('code');
          break;
        case 'view.preview':
          void runProject();
          break;
        case 'run.page':
          if (
            project &&
            !building &&
            !debugActive &&
            !debugBusy &&
            !deploy.busy &&
            !nativeBuildBusy
          ) {
            const page = project.pages.find((item) => item.id === activePage?.id);
            if (page && !page.parameters?.length) void runProject({ pageId: page.id, params: {} });
            else setPreviewPageId(page?.id ?? project.entryPage);
          }
          break;
        case 'view.projectExplorer':
          setActiveWorkspace('page');
          setVisiblePanels((current) => ({ ...current, explorer: true }));
          if (activeWorkspace === 'page' && sidebarMode === 'project') {
            setSidebarMode(previousSidebar.current);
          } else {
            if (sidebarMode !== 'project') previousSidebar.current = sidebarMode;
            setSidebarMode('project');
          }
          break;
        case 'view.objectInspector':
          setVisiblePanels((current) => ({ ...current, inspector: !current.inspector }));
          break;
        case 'view.toolPalette':
          setVisiblePanels((current) => ({ ...current, palette: !current.palette }));
          break;
        case 'view.output':
          setVisiblePanels((current) => ({ ...current, output: !current.output }));
          break;
        case 'project.addPage':
          addPageToProject();
          break;
        case 'project.addReusableElement':
          addReusableElementToProject();
          break;
        case 'project.addModel':
          openAddDocumentDialog('model');
          break;
        case 'project.addUnit':
          openAddDocumentDialog('unit');
          break;
        case 'project.importAsset':
          void importProjectAsset();
          break;
        case 'project.packages':
          showPackages();
          break;
        case 'project.build':
        case 'run.run':
          void runProject();
          break;
        case 'run.stop':
          if (previewActiveRef.current) stopPreview();
          break;
        case 'project.deploy':
          void deployProject();
          break;
        case 'project.buildApplication':
          openBuildApplication();
          break;
        case 'view.debugger':
          showDebugger();
          break;
        case 'debug.start':
          if (!building && !deploy.busy && !nativeBuildBusy && project) {
            if (
              !window.dispatchEvent(new Event('webrad:commit-editor-drafts', { cancelable: true }))
            )
              break;
            setActiveWorkspace('page');
            setActiveView('code');
            void debugStart();
          }
          break;
        case 'debug.pause':
          if (debugState.status === 'running') void debugCommand('pause');
          break;
        case 'debug.stepOver':
        case 'debug.stepInto':
        case 'debug.stepOut':
          if (debugState.status === 'paused')
            void debugCommand(
              command === 'debug.stepOver'
                ? 'stepOver'
                : command === 'debug.stepInto'
                  ? 'stepInto'
                  : 'stepOut',
            );
          break;
        case 'debug.stop':
          void debugCommand('stop');
          break;
        case 'debug.restart':
          if (debugActive) void debugCommand('restart');
          break;
        case 'file.exit':
          window.close();
          break;
        case 'view.toggleTheme':
          setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
          break;
      }
    },
    [
      checkForUpdates,
      authoringExtension,
      openReleaseNotes,
      releaseNotesActive,
      addPageToProject,
      addReusableElementToProject,
      openAddDocumentDialog,
      importProjectAsset,
      showPackages,
      activeWorkspace,
      activePage,
      activeAsset,
      activeSourceFile,
      sidebarMode,
      openStyles,
      activeView,
      codeEditorVisible,
      modalOpen,
      closeProject,
      copySelection,
      deleteSelection,
      requestComponentDeletion,
      hasSelectedNonvisualComponent,
      selection.ids,
      openNewProjectDialog,
      openProject,
      pasteSelection,
      redo,
      runProject,
      stopPreview,
      openRestGo,
      deployProject,
      deploy.busy,
      openBuildApplication,
      nativeBuildBusy,
      saveProject,
      undo,
      dataGridConfiguratorComponent,
      comboBoxConfiguratorComponent,
      chartsConfiguratorComponent,
      repeatingGroupConfiguratorComponent,
      reportBuilderComponent,
      currentRowBindingsComponent,
      showDebugger,
      debugStart,
      debugCommand,
      debugActive,
      debugBusy,
      debugPreview,
      previewVisible,
      debugState.status,
      building,
      project,
    ],
  );

  useEffect(() => window.webrad.commands.subscribe(executeCommand), [executeCommand]);

  // Closing Preferences and activating the saved keys must happen in the same commit.
  useLayoutEffect(() => {
    // Capture before Monaco, leaving component edits to their focused Designer surface.
    const handleShortcut = (event: KeyboardEvent): void => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        (modalOpen && !authoringExtension) ||
        event.getModifierState('AltGraph')
      )
        return;
      const command = shortcutForKey(shortcuts, event);
      if (authoringExtension) {
        if (command === 'run.run' || command === 'file.save' || command === 'file.saveAll') {
          event.preventDefault();
          event.stopPropagation();
          executeCommand(command);
        }
        return;
      }
      const focused = event.target instanceof Element ? event.target : document.activeElement;
      const inCode = codeEditorVisible && focused?.closest('.wr-code-workspace .monaco-editor');
      const original =
        inCode || isTextEditingElement(focused)
          ? shortcutForKey(defaultShortcuts, event)
          : undefined;
      // Text fields and Monaco retain their own native clipboard and history bindings.
      if (
        original &&
        isEditShortcut(original) &&
        original !== 'edit.rename' &&
        original !== 'edit.duplicate'
      )
        return;
      if (!command || isEditShortcut(command)) {
        if (inCode && (original?.startsWith('code.') || original === 'search.find')) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      if (
        document.querySelector(
          '[data-package-definition-dialog], dialog[open]:not(.wr-preview-workspace)',
        )
      )
        return;
      if (
        command === 'view.toggleEditor' &&
        (activeWorkspace !== 'page' || !activePage || activeSourceFile || activeAsset)
      )
        return;
      if (previewVisible || previewActiveRef.current) {
        if (
          debugPreview
            ? !['debug.pause', 'debug.stop', 'debug.restart', 'run.stop'].includes(command)
            : command !== 'run.stop'
        )
          return;
      }
      if (command.startsWith('code.') && !inCode) return;
      if (
        (command === 'run.stop' && !previewVisible && !previewActiveRef.current) ||
        (command === 'debug.pause' && !debugPreview)
      )
        return;
      if (command === 'search.find' && !codeEditorVisible && focused?.closest('.monaco-editor'))
        return;
      // Keep native Monaco context conditions for its unchanged built-in actions.
      if (
        inCode &&
        original === command &&
        ['code.suggest', 'code.nextProblem', 'search.find'].includes(command)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      executeCommand(command);
    };
    const handleNonvisualDelete = (event: KeyboardEvent): void => {
      if (
        !event.defaultPrevented &&
        !event.isComposing &&
        !event.repeat &&
        !modalOpen &&
        !previewVisible &&
        !event.getModifierState('AltGraph') &&
        shortcutForKey(shortcuts, event) === 'edit.delete' &&
        (activeView === 'design' || document.activeElement?.id === NONVISUAL_TAB_ID) &&
        hasSelectedNonvisualComponent &&
        activeWorkspace === 'page' &&
        activePage !== null &&
        !isTextEditingElement(document.activeElement) &&
        !document.activeElement?.closest('.wr-project-tree')
      ) {
        event.preventDefault();
        executeCommand('edit.delete');
      }
    };
    window.addEventListener('keydown', handleShortcut, true);
    window.addEventListener('keydown', handleNonvisualDelete);
    return () => {
      window.removeEventListener('keydown', handleShortcut, true);
      window.removeEventListener('keydown', handleNonvisualDelete);
    };
  }, [
    activeView,
    activeWorkspace,
    activePage,
    activeSourceFile,
    activeAsset,
    codeEditorVisible,
    executeCommand,
    authoringExtension,
    hasSelectedNonvisualComponent,
    modalOpen,
    previewVisible,
    debugPreview,
    shortcuts,
  ]);

  const documents: readonly DocumentTab[] = useMemo(() => {
    const pageDocuments: readonly DocumentTab[] = openPageIds.flatMap<DocumentTab>((id) => {
      const page = project?.pages.find((candidate) => candidate.id === id);
      if (page !== undefined) {
        return [
          {
            id,
            label: page.name,
            dirty: projectState.dirtyDocumentIds.has(id),
            kind: 'page' as const,
          },
        ];
      }
      const sourceFile = project?.sourceFiles?.find((candidate) => candidate.id === id);
      const asset = project?.assets?.find((candidate) => candidate.id === id);
      if (sourceFile || asset)
        return [
          {
            id,
            label: sourceFile ? `${sourceFile.name}.ts` : (asset?.fileName ?? ''),
            dirty: projectState.dirtyDocumentIds.has(id),
            kind: sourceFile ? 'code' : 'asset',
          },
        ];
      const reusableElement = project?.reusableElements.find((candidate) => candidate.id === id);
      const menu = project?.menus?.find((candidate) => candidate.id === id);
      if (menu)
        return [
          {
            id,
            label: menu.name,
            dirty: projectState.dirtyDocumentIds.has(id),
            kind: 'menu' as const,
          },
        ];
      return reusableElement === undefined
        ? []
        : [
            {
              id,
              label: reusableElement.name,
              dirty: projectState.dirtyDocumentIds.has(id),
              kind: 'reusable' as const,
            },
          ];
    });
    return [
      ...pageDocuments,
      ...(stylesOpen
        ? [
            {
              id: STYLES_DOCUMENT_ID,
              label: 'Styles',
              dirty: projectState.stylesDirty,
              kind: 'styles' as const,
            },
          ]
        : []),
      ...(restGoOpen
        ? [
            {
              id: RESTGO_DOCUMENT_ID,
              label: 'RestGo',
              dirty: restGoPendingChanges,
              kind: 'restgo' as const,
            },
          ]
        : []),
    ];
  }, [
    openPageIds,
    project,
    projectState.dirtyDocumentIds,
    projectState.stylesDirty,
    stylesOpen,
    restGoOpen,
    restGoPendingChanges,
  ]);

  const editorPageComponents = useMemo(
    () =>
      activePage?.components
        .filter((component) => component.id !== activePage.rootComponentId)
        .map((component) => ({ name: component.name, type: component.type })) ?? [],
    [activePage],
  );

  const editorSourceUri = useCallback(
    (relativePath: string) =>
      sourceUri(projectState.rootPath, project?.id ?? 'project', relativePath),
    [project?.id, projectState.rootPath],
  );

  const editingSource =
    activeSourceFile !== undefined || (activePage !== null && activeView === 'code');
  const extraLibraries = useMemo<Readonly<Record<string, string>>>(() => {
    if (!project || !editingSource) return {};
    return Object.fromEntries([
      ...Object.entries(packages.packageLibraries),
      ['file:///node_modules/@webrad/runtime/index.d.ts', generateRuntimeTypings()],
      [
        sourceUri(projectState.rootPath, project.id, 'webrad-navigation.d.ts'),
        generateNavigationTypings(project.pages),
      ],
      [
        sourceUri(projectState.rootPath, project.id, 'webrad-environment.d.ts'),
        generateEnvironmentTypings(project.settings.environmentVariables),
      ],
      ...project.pages.map(
        (page) =>
          [
            sourceUri(projectState.rootPath, project.id, `pages/${page.name}.generated.d.ts`),
            generatePageTypings(page, {
              menus: project.menus,
              graphQLOperations: project.settings.graphQLOperations,
            }),
          ] as const,
      ),
      ...project.reusableElements.map(
        (reusableElement) =>
          [
            sourceUri(
              projectState.rootPath,
              project.id,
              `reusables/${reusableElement.name}.generated.d.ts`,
            ),
            generateReusableElementTypings(reusableElement, {
              menus: project.menus,
              graphQLOperations: project.settings.graphQLOperations,
            }),
          ] as const,
      ),
      ...(project.menus ?? []).map(
        (menu) =>
          [
            sourceUri(projectState.rootPath, project.id, `menus/${menu.name}.generated.d.ts`),
            generateMenuTypings(menu),
          ] as const,
      ),
    ]);
  }, [editingSource, project, projectState.rootPath, packages.packageLibraries]);

  const buildProblems = useMemo(
    () =>
      normalizeBuildDiagnostics(buildDiagnostics, {
        resolveResource: (file) => {
          const key = matchingSourceKey(
            file,
            projectState.userSources,
            window.webrad.platform === 'win32',
          );
          return key === undefined
            ? undefined
            : sourceUri(projectState.rootPath, project?.id ?? 'project', key);
        },
        getSourceText: (file) => {
          const key = matchingSourceKey(
            file,
            projectState.userSources,
            window.webrad.platform === 'win32',
          );
          return key === undefined ? undefined : projectState.userSources[key];
        },
      }),
    [buildDiagnostics, project?.id, projectState.rootPath, projectState.userSources],
  );

  const problems = useMemo(
    () => mergeEditorProblems(normalizeMonacoMarkers(monacoMarkers), buildProblems),
    [buildProblems, monacoMarkers],
  );
  const problemCounts = useMemo(() => countEditorProblems(problems), [problems]);

  const updateEditorSource = useCallback(
    (relativePath: string, source: string): void => {
      projectController.setUserSource(relativePath, source);
    },
    [projectController],
  );

  const activateProblem = useCallback(
    (problem: EditorProblem): void => {
      if (!project) return;
      if (problem.range === undefined) {
        const collection = problem.path?.[0];
        const documentIndex = typeof problem.path?.[1] === 'number' ? problem.path[1] : undefined;
        const page =
          documentIndex === undefined
            ? undefined
            : collection === 'menus'
              ? project.menus?.[documentIndex]
              : collection === 'reusableElements'
                ? project.reusableElements[documentIndex]
                : collection === 'pages'
                  ? project.pages[documentIndex]
                  : undefined;
        if (page === undefined) return;
        openPage(page.id);
        setActiveView('design');
        const componentIndex =
          problem.path?.[2] === 'components' && typeof problem.path[3] === 'number'
            ? problem.path[3]
            : undefined;
        const component =
          componentIndex === undefined ? undefined : page.components[componentIndex];
        if (component === undefined) selectionManager.clear();
        else {
          selectionManager.set([component.id], component.id);
          const member = problem.path?.[4] === 'props' ? problem.path[5] : undefined;
          if (typeof member === 'string') {
            setCodexOpen(false);
            setVisiblePanels((current) => ({ ...current, inspector: true }));
            setInspectTarget({ id: component.id, member });
          }
        }
        return;
      }
      const sources = projectState.userSources;
      const ignoreCase = window.webrad.platform === 'win32';
      const relativePath =
        (problem.resource === undefined
          ? undefined
          : matchingSourceResourceKey(problem.resource, sources, editorSourceUri, ignoreCase)) ??
        (problem.file === undefined
          ? undefined
          : matchingSourceKey(problem.file, sources, ignoreCase));
      if (relativePath === undefined) return;
      const document =
        project.pages.find((candidate) => sourceKey(candidate, 'page') === relativePath) ??
        project.reusableElements.find(
          (candidate) => sourceKey(candidate, 'reusable') === relativePath,
        ) ??
        project.menus?.find((menu) => menuSourcePath(menu) === relativePath) ??
        project.sourceFiles?.find((file) => projectSourceFilePath(file) === relativePath);
      if (document === undefined) return;
      const resource = editorSourceUri(relativePath);
      openPage(document.id);
      setActiveView('code');
      setNavigateTo({
        resource,
        line: problem.range.startLineNumber,
        column: problem.range.startColumn,
        endLine: problem.range.endLineNumber,
        endColumn: problem.range.endColumn,
        requestId: (navigationRequestRef.current += 1),
      });
    },
    [editorSourceUri, openPage, project, projectState.userSources, selectionManager],
  );

  const activeSourceKey =
    activePage === null || activeDocumentKind === null
      ? null
      : sourceKey(activePage, activeDocumentKind);

  const codexEditingEnabled =
    activeWorkspace === 'page' &&
    activePage !== null &&
    !activeSourceFile &&
    !activeAsset &&
    !previewActive &&
    !building &&
    !projectState.saving &&
    !fieldDraftsPending &&
    !debuggerSession.active &&
    !debuggerSession.busy;
  const codex = useCodex(
    projectController,
    designerController,
    projectState,
    activePage,
    selection.ids,
    codexOpen,
    codexEditingEnabled,
  );

  const selectDesignerComponents = (ids: readonly string[], primaryId?: string): void => {
    selectionManager.set(ids, primaryId);
    if (ids.length > 0) {
      setSidebarMode('builder');
      setTreeRevealSelection((current) => current + 1);
    }
  };

  const closeProjectSearch = (state: ProjectSearchState, match?: SearchMatch): void => {
    setPreviousSearch(state);
    setSearchOpen(false);
    if (!match || !project) return;
    if (match.field !== 'Code' || activeWorkspace !== 'page' || activePageId !== match.documentId)
      openPage(match.documentId);
    if (match.field === 'Code') {
      setActiveView('code');
      setNavigateTo({
        resource: sourceUri(projectState.rootPath, project.id, match.path),
        line: match.line,
        column: match.column,
        endColumn: match.column + match.length,
        requestId: ++navigationRequestRef.current,
      });
    } else if (match.componentId) {
      const page = [...project.pages, ...project.reusableElements, ...(project.menus ?? [])].find(
        (document) => document.id === match.documentId,
      );
      const node = page?.components.find((component) => component.id === match.componentId);
      if (!node) return;
      const definition = componentRegistry.get(node.type);
      const tray = definition && resolveComponentDesignerPresentation(definition) === 'tray';
      selectionManager.selectSingle(node.id);
      setSidebarMode(tray ? 'nonvisual' : 'builder');
      setTreeRevealSelection((current) => current + 1);
      setCodexOpen(false);
      setVisiblePanels((current) => ({ ...current, explorer: true, inspector: true }));
      setInspectTarget({ id: node.id, member: match.member, event: match.field === 'Events' });
      if (!tray)
        window.requestAnimationFrame(() => {
          document
            .querySelector('.wr-designer-scroll .wr-design-hit.selected')
            ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        });
    }
  };

  const nonvisualPanel =
    activePage !== null && activeDocumentKind !== 'menu' ? (
      <ErrorBoundary area="Nonvisual Components">
        <NonvisualComponents
          page={activePage}
          selectedIds={selection.ids}
          revealSelection={treeRevealSelection}
          onSelect={(ids, primaryId) => selectionManager.set(ids, primaryId)}
          onActivate={activateComponent}
          onInspect={(id) => {
            selectionManager.selectSingle(id);
            setCodexOpen(false);
            setVisiblePanels((current) => ({ ...current, inspector: true }));
            setInspectTarget({ id });
          }}
          onDelete={(id) => requestComponentDeletion([id])}
          onInsert={(type) => addComponentAt(type, { x: 0, y: 0 }, activePage.rootComponentId)}
          onCancelInsertion={cancelPaletteInsertion}
          onEditCommand={(command) => executeCommand(command, 'designer')}
        />
      </ErrorBoundary>
    ) : undefined;

  const pageEditorContent = stylesActive ? (
    <ErrorBoundary area="Styles">
      <StylesWorkspace
        themes={project?.settings.themes}
        previewTheme={projectPreviewTheme}
        onPreviewThemeChange={setProjectPreviewTheme}
        onUpdateThemes={(themes, linkDefaults) => {
          projectController.updateThemes(themes, linkDefaults);
          addOutput('PROJECT', 'Updated application themes.');
        }}
        onApplyThemePreset={(presetId, replaceDefaults) => {
          projectController.applyThemePreset(presetId, replaceDefaults);
          addOutput('PROJECT', 'Applied an application theme preset.');
        }}
        styles={project?.styles ?? []}
        selectedComponentType={styleComponentType}
        onSelectComponentType={setStyleComponentType}
        compiledCss={compiledStylesCss}
        onCreateStyle={createStyle}
        onDuplicateStyle={duplicateStyle}
        onUpdateStyle={updateStyle}
        onDeleteStyle={deleteStyle}
      />
    </ErrorBoundary>
  ) : activeAsset ? (
    <ProjectAssetPreview asset={activeAsset} />
  ) : activeSourceFile ? (
    <ErrorBoundary area="Monaco">
      <CodeEditor
        sourcePath={projectSourceFilePath(activeSourceFile)}
        debugBreakpoints={debuggerSession.breakpoints}
        debugLocation={debuggerSession.location}
        debugHoverContext={debuggerSession.hoverContext}
        debugging={debuggerSession.active || debuggerSession.busy}
        onToggleBreakpoint={debuggerSession.toggleBreakpoint}
        onBreakpointsMoved={debuggerSession.moveBreakpoints}
        path={sourceUri(
          projectState.rootPath,
          project?.id ?? 'project',
          projectSourceFilePath(activeSourceFile),
        )}
        value={projectState.userSources[projectSourceFilePath(activeSourceFile)] ?? ''}
        theme={theme}
        breadcrumb={[
          project?.name ?? 'Project',
          activeSourceFile.kind === 'model' ? 'Models' : 'Units',
          `${activeSourceFile.name}.ts`,
        ]}
        extraLibraries={extraLibraries}
        pageComponents={[]}
        projectSources={projectState.userSources}
        projectSourceUri={editorSourceUri}
        buildProblems={buildProblems}
        navigateTo={navigateTo}
        onSourceChange={updateEditorSource}
        onMarkersChange={setMonacoMarkers}

        onSave={() => void saveProject()}
      />
    </ErrorBoundary>
  ) : !activePage ? null : activeView === 'design' ? (
    <ErrorBoundary area="Designer">
      <DesignerSurface
        codexSnapshot={
          codexOpen && project
            ? { projectId: project.id, revision: projectState.revision }
            : undefined
        }
        previewTheme={projectPreviewTheme}
        page={designerPage ?? activePage}
        reusableElements={designerReusableElements}
        styles={project?.styles}
        compiledStylesCss={compiledStylesCss}
        settings={project?.settings ?? DEFAULT_PROJECT_SETTINGS}
        selectedIds={selection.ids}
        selectedPaletteType={selectedPaletteType}
        onCancelInsertion={cancelPaletteInsertion}
        zoom={zoom}
        fitWidth={canvasZoom === 'fit'}
        onMetricsChange={setDesignerMetrics}
        onSelect={selectDesignerComponents}
        onAddComponent={addComponentAt}
        onAddReusableElement={addReusableElementAt}
        onMoveComponents={moveComponents}
        onReorderComponents={reorderComponents}
        onReparentComponents={reparentComponents}
        onResizeComponent={resizeComponent}
        onDeleteSelection={() => executeCommand('edit.delete', 'designer')}
        onCopy={copySelection}
        onPaste={pasteSelection}
        onUndo={undo}
        onRedo={redo}
        onBringToFront={() => changeZOrder('front')}
        onSendToBack={() => changeZOrder('back')}
        onZoomChange={setCanvasZoom}
        onComponentActivate={activateComponent}
        onOpenReusableElement={openPage}
        viewportName={viewportName}
        onViewportChange={setViewportName}
        showToolbar={false}
      />
    </ErrorBoundary>
  ) : (
    <ErrorBoundary area="Monaco">
      <CodeEditor
        sourcePath={activeSourceKey ?? undefined}
        debugBreakpoints={debuggerSession.breakpoints}
        debugLocation={debuggerSession.location}
        debugHoverContext={debuggerSession.hoverContext}
        debugging={debuggerSession.active || debuggerSession.busy}
        onToggleBreakpoint={debuggerSession.toggleBreakpoint}
        onBreakpointsMoved={debuggerSession.moveBreakpoints}
        path={sourceUri(projectState.rootPath, project?.id ?? 'project', activeSourceKey ?? '')}
        value={
          activeSourceKey === null || activeDocumentKind === null
            ? ''
            : (projectState.userSources[activeSourceKey] ??
              createUserSource(activePage, activeDocumentKind))
        }
        theme={theme}
        breadcrumb={[
          project?.name ?? 'Project',
          activeDocumentKind === 'menu'
            ? 'Menus'
            : activeDocumentKind === 'reusable'
              ? 'Reusable Components'
              : 'Pages',
          `${activePage.name}.ts`,
        ]}
        extraLibraries={extraLibraries}
        pageComponents={editorPageComponents}
        projectSources={projectState.userSources}
        projectSourceUri={editorSourceUri}
        buildProblems={buildProblems}
        navigateTo={navigateTo}
        onSourceChange={updateEditorSource}
        onMarkersChange={setMonacoMarkers}

        onSave={() => void saveProject()}
      />
    </ErrorBoundary>
  );

  const editorContent = (
    <EditorFontContext.Provider value={fonts.editor}>
      {project !== null && restGoVisited && (
        <div hidden={!restGoActive} style={{ height: '100%', minHeight: 0 }}>
          <ErrorBoundary area="RestGo integration">
            <RestGoWorkspace
              key={project.id}
              theme={theme}
              projectId={project.id}
              settings={project.settings.restGo}
              section={restGoSection}
              onSectionChange={setRestGoSection}
              onSaveSettings={saveRestGoSettings}
              graphQLOperations={project.settings.graphQLOperations ?? []}
              onSaveGraphQLOperations={saveGraphQLOperations}
              onCatalogChange={synchronizeRestGoClients}
              onPendingChangesChange={setRestGoPendingChanges}
            />
          </ErrorBoundary>
        </div>
      )}
      {!restGoActive && pageEditorContent}
    </EditorFontContext.Provider>
  );

  return (
    <ShortcutContext.Provider value={shortcuts}>
      <ProjectVisualResources
        styles={project?.styles ?? []}
        themes={project?.settings.themes}
        themeMode={projectPreviewTheme}
        assets={project?.assets ?? []}
      >
        <style data-webrad-themes>
          {projectThemeCss(project?.settings.themes ?? DEFAULT_PROJECT_SETTINGS.themes, {
            layered: true,
          })}
        </style>
        <WindowTitleBar preview={previewVisible} disabled={modalOpen} theme={theme} />
        <div className="wr-window-content">
          <div
            className="wr-ide-modal-host"
            data-project-save-state={
              projectState.saving
                ? 'Saving...'
                : restGoPendingChanges ||
                    settingsPendingChanges ||
                    fieldDraftsPending ||
                    extensionPendingChanges
                  ? 'Pending edits'
                  : projectState.dirty
                    ? 'Unsaved'
                    : project
                      ? 'Saved'
                      : 'No project'
            }
            data-project-issue-count={problemCounts.total}
            inert={modalOpen || previewVisible ? true : undefined}
            aria-hidden={modalOpen || previewVisible ? true : undefined}
          >
            <IdeShell
              explorer={
                stylesActive ? (
                  <StyleComponentList
                    styles={project?.styles ?? []}
                    selectedType={styleComponentType}
                    onSelect={setStyleComponentType}
                  />
                ) : restGoActive && project !== null ? (
                  <RestGoSidebar
                    section={restGoSection}
                    onSelect={setRestGoSection}
                    enabled={project.settings.restGo.enabled}
                    baseUrl={project.settings.restGo.baseUrl}
                    gridReturn={
                      gridDocument && dataGridConfiguratorComponent
                        ? {
                            name: dataGridConfiguratorComponent.name,
                            open: () => {
                              openPage(gridDocument.id);
                              selectionManager.selectSingle(dataGridConfiguratorComponent.id);
                            },
                          }
                        : undefined
                    }
                  />
                ) : (
                  <DesignerSidebar
                    previewTheme={projectPreviewTheme}
                    onPreviewThemeChange={setProjectPreviewTheme}
                    nonvisual={nonvisualPanel}
                    mode={sidebarMode === 'nonvisual' && !nonvisualPanel ? 'builder' : sidebarMode}
                    onModeChange={setSidebarMode}
                    page={activePage}
                    viewport={viewportName}
                    metrics={canvasMetrics}
                    onInspectOverflow={(id, member) => {
                      setCodexOpen(false);
                      setVisiblePanels((current) => ({ ...current, inspector: true }));
                      setSelectedPaletteType(null);
                      selectionManager.selectSingle(id);
                      setInspectTarget({ id, member });
                      window.requestAnimationFrame(() => {
                        document
                          .querySelector('.wr-designer-scroll .wr-design-hit.selected')
                          ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
                      });
                    }}
                    onViewportChange={(viewport) => {
                      setViewportName(viewport);
                      if (!stylesActive) setActiveView('design');
                    }}
                    onInspectPage={() => {
                      if (!activePage) return;
                      setCodexOpen(false);
                      setVisiblePanels((current) => ({ ...current, inspector: true }));
                      setSelectedPaletteType(null);
                      selectionManager.set(
                        [activePage.rootComponentId],
                        activePage.rootComponentId,
                      );
                      setPageLayoutTarget(activePage.rootComponentId);
                    }}
                    tree={
                      visiblePanels.explorer ? (
                        <ElementTree
                          page={activePage}
                          selectedIds={selection.ids}
                          revealSelection={treeRevealSelection}
                          onSelect={(ids, primaryId) => {
                            setSelectedPaletteType(null);
                            selectionManager.set(ids, primaryId);
                          }}
                          onEditCommand={(command) => executeCommand(command, 'designer')}
                          onReorderComponents={reorderComponents}
                          onReparentComponent={reparentTreeComponent}
                        />
                      ) : null
                    }
                    explorer={
                      visiblePanels.explorer ? (
                        <ErrorBoundary area="Project Explorer">
                          <ProjectExplorer
                            project={project}
                            dirtyDocumentIds={projectState.dirtyDocumentIds}
                            packages={packages.status?.dependencies}
                            packageOperationsDisabled={packageOperationsBlocked || packages.busy}
                            onManagePackages={showPackages}
                            onPackageOperation={runPackageOperation}
                            activeResourceId={stylesActive || restGoActive ? null : activePageId}
                            onOpenResource={openPage}
                            onDeleteResource={deleteProjectResource}
                            onDuplicateItem={duplicateProjectItem}
                            activePageId={
                              stylesActive || restGoActive || activeDocumentKind === 'reusable'
                                ? null
                                : activePageId
                            }
                            onOpenPage={openPage}
                            onAddPage={addPageToProject}
                            onDeletePage={deletePage}
                            onRenamePage={renamePage}
                            activeReusableElementId={
                              stylesActive || restGoActive || activeDocumentKind !== 'reusable'
                                ? null
                                : activePageId
                            }
                            onOpenReusableElement={openPage}
                            onDeleteReusableElement={deleteReusableElement}
                            onRenameReusableElement={renameReusableElement}
                            activeMenuId={activeDocumentKind === 'menu' ? activePageId : null}
                            onOpenMenu={openPage}
                            onDeleteMenu={deleteProjectResource}
                            onRenameMenu={renameMenu}
                          />
                        </ErrorBoundary>
                      ) : null
                    }
                  />
                )
              }
              palette={
                visiblePanels.palette &&
                !restGoActive &&
                !stylesActive &&
                activeDocumentKind !== 'menu' ? (
                  <ErrorBoundary area="Tool Palette">
                    <ToolPalette
                      key={project?.id ?? 'welcome'}
                      compact
                      canInsert={activePage !== null}
                      destination={paletteContainer?.name}
                      placementWarning={
                        placementWarning &&
                        placementWarning.revision === projectState.revision &&
                        placementWarning.id === primaryComponent?.id
                          ? placementWarning.message
                          : undefined
                      }
                      selectedType={selectedPaletteType}
                      onSelect={setSelectedPaletteType}
                      onInsert={(type) => {
                        if (paletteContainer) addComponentAt(type, 'palette', paletteContainer.id);
                      }}
                      allowNonvisual
                    />
                  </ErrorBoundary>
                ) : null
              }
              activity={
                <ActivityBar
                  updateIndicator={
                    <UpdateIndicator state={updates.state} onUpdate={() => void updates.update()} />
                  }
                  canPreview={
                    project !== null &&
                    projectState.rootPath !== null &&
                    !building &&
                    !deploy.busy &&
                    !nativeBuild.busy
                  }
                  building={building}
                  onPreview={() => executeCommand('run.run')}
                  codexActive={codexOpen}
                  codexBusy={codex.busy}
                  onToggleCodex={() => setCodexOpen((current) => !current)}
                  onOpenExtensions={() => executeCommand('view.extensions')}
                  extensionsActive={extensionStore !== null || authoringExtension}
                  missingExtensions={missingExtensions.length}
                  stylesActive={stylesActive}
                  restGoActive={restGoActive}
                  projectActive={
                    activeWorkspace === 'page' &&
                    visiblePanels.explorer &&
                    sidebarMode === 'project'
                  }
                  hasProject={project !== null}
                  outputVisible={visiblePanels.output}
                  onShowProject={() => {
                    if (activeWorkspace !== 'page' || sidebarMode !== 'project')
                      executeCommand('view.projectExplorer');
                  }}
                  onOpenStyles={openStyles}
                  onOpenSettings={() => {
                    setProjectSettingsInitialSection('general');
                    setProjectSettingsDialogOpen(true);
                  }}
                  onOpenRestGo={openRestGo}
                  onToggleOutput={() =>
                    setVisiblePanels((current) => ({ ...current, output: !current.output }))
                  }
                />
              }
              editor={
                <ReleaseNotesTabs {...releaseNotesTabs}>
                  <EditorWorkspace
                    documents={documents}
                    designerControls={
                      canvasMetrics && (
                        <DesignerViewControls
                          metrics={canvasMetrics}
                          zoom={canvasZoom}
                          onZoomChange={setCanvasZoom}
                          onOpenResponsive={() => {
                            setVisiblePanels((current) => ({ ...current, explorer: true }));
                            setSidebarMode('responsive');
                          }}
                        />
                      )
                    }
                    activeDocumentId={
                      restGoActive
                        ? RESTGO_DOCUMENT_ID
                        : stylesActive
                          ? STYLES_DOCUMENT_ID
                          : activePageId
                    }
                    activeView={activeView}
                    onNewProject={() => void openNewProjectDialog()}
                    onExploreExample={() => void openNewProjectDialog('example')}
                    onOpenProject={() => void openProject()}
                    onSelectView={(view) => {
                      if (view !== 'code' && (activeSourceFile || activeAsset)) return;
                      setActiveWorkspace('page');
                      setActiveView(view);
                      if (view !== 'code') setSidebarMode('builder');
                    }}
                  >
                    {editorContent}
                  </EditorWorkspace>
                </ReleaseNotesTabs>
              }
              inspector={
                codexOpen ? (
                  <ErrorBoundary area="Codex">
                    <CodexPanel
                      assistant={codex}
                      page={activePage}
                      revision={projectState.revision}
                      selectionCount={selection.ids.length}
                      editingEnabled={codexEditingEnabled}
                      onClose={() => setCodexOpen(false)}
                      onPreview={(proposal) => {
                        codexPreviewFocus.current =
                          document.activeElement instanceof HTMLElement
                            ? document.activeElement
                            : null;
                        setCodexPreview(proposal);
                      }}
                    />
                  </ErrorBoundary>
                ) : visiblePanels.inspector &&
                  !stylesActive &&
                  !restGoActive &&
                  !activeSourceFile &&
                  !activeAsset ? (
                  <ErrorBoundary area="Object Inspector">
                    <ObjectInspector
                      pageLayoutTarget={pageLayoutTarget}
                      onPageLayoutOpened={() => setPageLayoutTarget(null)}
                      inspectTarget={inspectTarget}
                      onTargetInspected={() => setInspectTarget(null)}
                      primaryId={selection.primaryId}
                      selection={selectedComponents.map(
                        (node) =>
                          designerPage?.components.find((entry) => entry.id === node.id) ?? node,
                      )}
                      page={activePage}
                      definition={
                        selectedComponents.length === 0 && activePage
                          ? componentRegistry.get(
                              activePage.components.find(
                                (component) => component.id === activePage.rootComponentId,
                              )?.type ?? 'WebPage',
                            )
                          : undefined
                      }
                      availableComponents={activePage?.components}
                      availableReusableElements={project?.reusableElements}
                      availableMenus={project?.menus}
                      graphQLOperations={project?.settings.graphQLOperations}
                      restGoEnabled={project?.settings.restGo.enabled}
                      restGoBaseUrl={project?.settings.restGo.baseUrl}
                      styles={project?.styles}
                      onStyleChange={changeStyle}
                      onPropertyChange={changeProperty}
                      onDesignerAction={(action, component) => runDesignerAction(action, component)}
                      onIconPickerOpenChange={setIconPickerOpen}
                      onEventChange={(eventName, handlerName) => bindEvent(eventName, handlerName)}
                      onEventDoubleClick={(eventName) => {
                        const targetId = selection.primaryId ?? activePage?.rootComponentId;
                        if (targetId) createOrOpenEvent(targetId, eventName);
                      }}
                      eventsEnabled
                    />
                  </ErrorBoundary>
                ) : null
              }
              bottom={
                visiblePanels.output ? (
                  <BottomPanel
                    activeTab={bottomPanelTab}
                    problems={problems}
                    output={output}
                    building={building}
                    onActiveTabChange={setBottomPanelTab}
                    onProblemActivate={activateProblem}
                    debugContent={
                      project ? (
                        <DebuggerPanel
                          key={project.id}
                          state={debuggerSession.state}
                          bridge={debuggerSession.bridge}
                          breakpoints={debuggerSession.settings.breakpoints}
                          watches={debuggerSession.settings.watches}
                          pauseOnExceptions={debuggerSession.settings.pauseOnExceptions}
                          selectedFrameId={debuggerSession.selectedFrameId}
                          busy={debugBusy}
                          canStart={!building}
                          onAction={(action) => void debuggerSession.command(action)}
                          onStart={() => executeCommand('debug.start')}
                          onToggleBreakpoint={debuggerSession.toggleBreakpoint}
                          onUpdateBreakpoint={debuggerSession.updateBreakpoint}
                          onRemoveBreakpoint={debuggerSession.removeBreakpoint}
                          onClearBreakpoints={debuggerSession.clearBreakpoints}
                          onWatchesChange={debuggerSession.setWatches}
                          onExceptionModeChange={debuggerSession.setExceptionMode}
                          onSelectFrame={debuggerSession.selectFrame}
                          onNavigateLocation={navigateDebugLocation}
                        />
                      ) : (
                        <div className="wr-empty-state compact">
                          Open a project to debug its code.
                        </div>
                      )
                    }
                  />
                ) : null
              }
              bottomMinimumHeight={bottomPanelTab === 'debug' ? 300 : 96}
            />
            {missingExtensions.length > 0 && (
              <ExtensionRecovery
                key={JSON.stringify([
                  projectController.sessionRevision,
                  missingExtensions.map((entry) => [entry.name, entry.saved.version]),
                ])}
                missing={missingExtensions}
                disabled={
                  packageOperationsBlocked || packages.busy || !packages.status?.toolchain.available
                }
                onReview={() => setExtensionStore('missing')}
                onRestore={() => {
                  setExtensionStore('missing');
                  void runPackage('restore', undefined, undefined, { extension: true });
                }}
              />
            )}
          </div>
          {extensionStore !== null && (
            <ExtensionStore
              key={projectController.sessionRevision}
              initialSection={extensionStore}
              projectName={project?.name}
              projectExtensions={extensions}
              controller={packages}
              blocked={packageOperationsBlocked}
              hidden={authoringExtension}
              onCreate={() => setAuthoringView('create')}
              onManage={() => setAuthoringView('mine')}
              onOpenProject={() => void openProject()}
              onClose={() => setExtensionStore(null)}
            />
          )}
          {authoringExtension && (
            <ExtensionAuthoring
              initialView={authoringView}
              theme={theme}
              onPendingChangesChange={setExtensionPendingChanges}
              onClose={() => {
                setExtensionPendingChanges(false);
                setAuthoringView(null);
              }}
            />
          )}
          {codexPreview &&
            project &&
            activePage &&
            codexPreview.projectId === project.id &&
            codexPreview.baseRevision === projectState.revision &&
            codexPreview.documentId === activePage.id && (
              <CodexProposalPreview
                key={codexPreview.requestId}
                proposal={codexPreview}
                currentPage={activePage}
                project={project}
                theme={projectPreviewTheme}
                onClose={closeCodexPreview}
                onViewed={codex.markPreviewViewed}
              />
            )}
          {previewPageId && project && (
            <PreviewPageDialog
              project={project}
              initialPage={previewPageId}
              onClose={() => setPreviewPageId(null)}
              onOpen={(target) => {
                setPreviewPageId(null);
                return runProject(target);
              }}
            />
          )}
          {(previewActive || debugPreview) && (
            <PreviewWorkspace
              project={previewUrl ? previewProject : null}
              key={debugPreview ? 'debug' : 'preview'}
              visible={previewVisible}
              debug={
                debugPreview
                  ? {
                      sessionId: debugState.status === 'running' ? debugState.sessionId : null,
                      path: debugState.previewPath,
                      boundsVersion: debugState.previewBoundsVersion,
                      onAction: (action) => void debugCommand(action),
                    }
                  : undefined
              }
              onError={previewError}
              projectName={project?.name ?? 'Application'}
              url={debugPreview ? null : previewUrl}
              building={debugPreview ? debugBusy || debugState.status === 'starting' : building}
              diagnostics={buildDiagnostics}
              onStop={(diagnostic) => {
                if (debugPreview) {
                  setReviewDebugFailure(false);
                  if (debugActive || debugBusy) {
                    void debugCommand('stop');
                    return;
                  }
                } else stopPreview();
                const errors = buildProblems.filter((problem) => problem.category === 'error');
                if (errors.length > 0) {
                  setVisiblePanels((current) => ({ ...current, output: true }));
                  setBottomPanelTab('problems');
                  const target = diagnostic
                    ? buildProblems[buildDiagnostics.indexOf(diagnostic)]
                    : errors.find(
                        (problem) => problem.range !== undefined || problem.path !== undefined,
                      );
                  if (target) window.requestAnimationFrame(() => activateProblem(target));
                }
              }}
            />
          )}
          {updates.state.status === 'installing' && <UpdateInstallingDialog />}
          {aboutDialogOpen && <AboutDialog onClose={() => setAboutDialogOpen(false)} />}
          {searchOpen && project && (
            <ProjectSearchDialog
              project={project}
              sources={projectState.userSources}
              currentId={activeWorkspace === 'page' ? activePageId : null}
              openIds={openPageIds}
              previous={previousSearch}
              onClose={closeProjectSearch}
            />
          )}
          {fontsOpen && (
            <FontsDialog
              fonts={fonts}
              theme={theme}
              onClose={() => setFontsOpen(false)}
              onSaved={(saved) => {
                setFonts(saved);
                setFontsOpen(false);
              }}
            />
          )}
          {shortcutsOpen && (
            <ShortcutsDialog
              onClose={() => setShortcutsOpen(false)}
              onSaved={(saved) => {
                setShortcuts(saved);
                setShortcutsOpen(false);
              }}
            />
          )}
          {componentDeletion !== null && (
            <DeleteComponentsDialog
              names={componentDeletion.components.map(({ name }) => name)}
              onCancel={closeComponentDeletion}
              onConfirm={() => {
                if (activePage?.id === componentDeletion.pageId) {
                  removeDesignerComponents(componentDeletion.components.map(({ id }) => id));
                }
                closeComponentDeletion();
              }}
            />
          )}

          {newProjectDialogOpen && (
            <NewProjectDialog
              initialTemplate={creationIntent === 'example' ? 'aurora-workspace' : 'blank'}
              needsProject={creationIntent === 'required'}
              busy={creatingProject}
              error={newProjectError}
              onClearError={() => setNewProjectError(null)}
              onCancel={() => {
                setNewProjectDialogOpen(false);
                setNewProjectError(null);
              }}
              onCreate={(name, templateId, themePresetId) =>
                void submitNewProject(name, templateId, themePresetId)
              }
            />
          )}
          {addDocumentDialogKind !== null && project !== null && (
            <AddPageDialog
              key={addDocumentDialogKind}
              kind={addDocumentDialogKind}
              suggestedName={(() => {
                const occupiedNames = new Set([
                  ...(project.sourceFiles ?? [])
                    .filter((file) => file.kind === addDocumentDialogKind)
                    .map((file) => file.name),
                  ...project.pages.map((page) => page.name),
                  ...project.reusableElements.map((reusableElement) => reusableElement.name),
                  ...(project.menus ?? []).map((menu) => menu.name),
                ]);
                const prefix = {
                  page: 'Page',
                  reusable: 'Reusable',
                  menu: 'Menu',
                  model: 'Model',
                  unit: 'Unit',
                }[addDocumentDialogKind];
                let sequence = addDocumentDialogKind === 'page' ? 2 : 1;
                while (
                  [...occupiedNames].some(
                    (name) =>
                      portableFileNameKey(name) ===
                      portableFileNameKey(`${prefix}${String(sequence)}`),
                  )
                )
                  sequence += 1;
                return `${prefix}${String(sequence)}`;
              })()}
              occupiedNames={[
                ...(project.sourceFiles ?? [])
                  .filter((file) => file.kind === addDocumentDialogKind)
                  .map((file) => file.name),
                ...project.pages.map((page) => page.name),
                ...project.reusableElements.map((reusableElement) => reusableElement.name),
                ...(project.menus ?? []).map((menu) => menu.name),
              ]}
              onCancel={() => {
                setAddDocumentDialogKind(null);
                setMenuPlacementTarget(null);
              }}
              onCreate={submitAddDocument}
            />
          )}
          {projectSettingsDialogOpen && project !== null && (
            <ProjectSettingsDialog
              projectName={project.name}
              settings={project.settings}
              initialSectionId={projectSettingsInitialSection}
              onChooseDeployDirectory={async () => {
                const rootPath = projectController.getSnapshot().rootPath;
                return rootPath ? window.webrad.deploy.chooseDirectory(rootPath) : null;
              }}
              onChooseNativeDirectory={async () => {
                const rootPath = projectController.getSnapshot().rootPath;
                return rootPath ? window.webrad.nativeBuild.chooseDirectory(rootPath) : null;
              }}
              onClose={() => setProjectSettingsDialogOpen(false)}
              onPendingChangesChange={setSettingsPendingChanges}
              onSave={saveProjectSettings}
            />
          )}
          {packages.open && project !== null && (
            <PackagesDialog
              projectName={project.name}
              controller={packages}
              blocked={packageOperationsBlocked}
            />
          )}
          {deploy.state !== null && <DeployDialog state={deploy.state} onClose={deploy.close} />}
          {nativeBuild.state !== null && project !== null && (
            <BuildApplicationDialog
              projectName={project.name}
              environment={project.settings.build.environment}
              onChooseDirectory={async () => {
                const rootPath = projectController.getSnapshot().rootPath;
                return rootPath ? window.webrad.nativeBuild.chooseDirectory(rootPath) : null;
              }}
              settings={project.settings.nativeApplication}
              build={nativeBuild}
              hostPlatform={window.webrad.platform}
            />
          )}
          {apiClientTesterComponent !== null && (
            <ApiClientTesterDialog
              component={apiClientTesterComponent}
              restGoSettings={project?.settings.restGo}
              onClose={() => setApiClientTesterComponentId(null)}
              onSave={saveApiClientConfiguration}
            />
          )}
          {gridDocument && dataGridConfiguratorComponent !== null && (
            <DataGridConfigurationDialog
              key={JSON.stringify([gridDocument.id, dataGridConfiguratorComponent.id])}
              availableComponents={gridDocument.components}
              graphQLOperations={project?.settings.graphQLOperations ?? []}
              restGoSettings={project?.settings.restGo}
              component={dataGridConfiguratorComponent}
              suspended={gridSuspended}
              onCreateClient={(type, pending) =>
                componentRegistry.createComponent(type, {
                  existingNames: [...gridDocument.components, ...pending],
                  parentId: gridDocument.rootComponentId,
                  x: 0,
                  y: 0,
                }) as ComponentNode
              }
              operationUsers={(id) => clientOperationUsers(gridDocument.components, id)}
              onOpenRestGo={(section, suspendedChanges) => {
                setGridTarget((current) => current && { ...current, suspendedChanges });
                setRestGoSection(section);
                setVisiblePanels((current) => ({ ...current, explorer: true }));
                openRestGo();
              }}
              onClose={() => setGridTarget(null)}
              onSave={saveDataGridConfiguration}
            />
          )}
          {graphQLClientComponent !== null && (
            <GraphQLClientConfigurationDialog
              key={graphQLClientComponent.id}
              component={graphQLClientComponent}
              operations={project?.settings.graphQLOperations ?? []}
              operationUsers={graphQLClientOperationUsers}
              onClose={() => setGraphQLClientComponentId(null)}
              onSave={(configuration) => {
                try {
                  const selected = new Set(
                    selectComponentGraphQLOperations(
                      {
                        ...graphQLClientComponent,
                        props: {
                          ...graphQLClientComponent.props,
                          graphQLOperationIds: configuration,
                        },
                      },
                      project?.settings.graphQLOperations ?? [],
                    ).map(({ id }) => id),
                  );
                  for (const [id, users] of graphQLClientOperationUsers) {
                    if (!selected.has(id)) {
                      throw new Error(`Remove the GraphQL binding from ${users.join(', ')} first.`);
                    }
                  }
                  commitDesignerCommand(
                    new ChangePropertyCommand(
                      graphQLClientComponent.id,
                      'graphQLOperationIds',
                      configuration,
                    ),
                  );
                  setGraphQLClientComponentId(null);
                } catch (error) {
                  reportError(error, 'DESIGNER');
                }
              }}
            />
          )}
          {menuConfiguratorComponent !== null && (
            <MenuConfigurationDialog
              key={menuConfiguratorComponent.id}
              component={menuConfiguratorComponent}
              pages={project?.pages ?? []}
              assets={project?.assets ?? []}
              onSave={saveMenuConfiguration}
              sharedUsage={sharedMenuUsage}
              loadPrivileges={menuPrivilegeBaseUrl ? loadMenuPrivileges : undefined}
              onClose={() => setMenuConfiguratorComponentId(null)}
            />
          )}
          {loginConfiguratorComponent !== null && (
            <LoginConfigurationDialog
              key={loginConfiguratorComponent.id}
              component={loginConfiguratorComponent}
              restGoEnabled={project?.settings.restGo.enabled === true}
              onSave={saveLoginConfiguration}
              onClose={() => setLoginConfiguratorComponentId(null)}
            />
          )}
          {repeatingGroupConfiguratorComponent !== null && (
            <RepeatingGroupConfigurationDialog
              component={repeatingGroupConfiguratorComponent}
              availableComponents={activePage?.components ?? []}
              onClose={() => setRepeatingGroupConfiguratorComponentId(null)}
              onSave={saveRepeatingGroupConfiguration}
            />
          )}
          {reportBuilderComponent !== null && (
            <ReportBuilderDialog
              component={reportBuilderComponent}
              availableComponents={activePage?.components ?? []}
              onClose={() => setReportBuilderComponentId(null)}
              onSave={saveReportTemplate}
            />
          )}
          {currentRowBindingsComponent !== null && currentRowBindingsGroup !== undefined && (
            <CurrentRowBindingsDialog
              component={currentRowBindingsComponent}
              group={currentRowBindingsGroup}
              availableComponents={activePage?.components ?? []}
              onClose={() => setCurrentRowBindingsComponentId(null)}
              onSave={saveCurrentRowBindings}
            />
          )}
          {chartsConfiguratorComponent !== null && (
            <ChartsConfigurationDialog
              component={chartsConfiguratorComponent}
              availableComponents={activePage?.components ?? []}
              onClose={() => setChartsConfiguratorComponentId(null)}
              onSave={saveChartsConfiguration}
            />
          )}
          {parametersPage !== null && (
            <PageParametersDialog
              key={parametersPage.id}
              page={parametersPage}
              onClose={() => setParametersPageId(null)}
              onSave={savePageParameters}
            />
          )}
          {pageTabsConfiguratorComponent !== null && (
            <PageTabsConfigurationDialog
              component={pageTabsConfiguratorComponent}
              pages={(project?.pages ?? []).filter((page) => page.id !== activePage?.id)}
              onClose={() => setPageTabsConfiguratorComponentId(null)}
              onSave={savePageTabsConfiguration}
            />
          )}
          {comboBoxConfiguratorComponent !== null && comboBoxEditorMode === 'api' && (
            <ComboBoxConfigurationDialog
              graphQLOperations={project?.settings.graphQLOperations ?? []}
              component={comboBoxConfiguratorComponent}
              availableComponents={activePage?.components ?? []}
              onClose={() => setComboBoxConfiguratorComponentId(null)}
              onSave={saveComboBoxConfiguration}
            />
          )}
          {comboBoxConfiguratorComponent !== null && comboBoxEditorMode !== 'api' && (
            <ComboBoxItemsDialog
              component={comboBoxConfiguratorComponent}
              focusField={comboBoxEditorMode}
              onClose={() => setComboBoxConfiguratorComponentId(null)}
              onSave={saveComboBoxItems}
            />
          )}
        </div>
      </ProjectVisualResources>
    </ShortcutContext.Provider>
  );
}
