import {
  componentRegistry,
  createProjectComponentRegistry,
  type ProjectTemplateId,
} from '@webrad/component-registry';
import {
  addComponentStyle,
  applyDefaultComponentStyle,
  menuSourcePath,
  createMenuDefinition,
  bindDefaultStylesToTheme,
  bindScrollbarColorsToTheme,
  projectSourceFilePath,
  type ProjectSourceFile,
  type ProjectAsset,
  addPage as addPageToProject,
  addReusableElement as addReusableElementToProject,
  createComponentStyle,
  getPage,
  getReusableElement,
  parseProject,
  portableFileNameKey,
  pageClassName,
  removeComponentStyle,
  removePage as removePageFromProject,
  removeReusableElement as removeReusableElementFromProject,
  renamePage as renamePageInProject,
  renameReusableElement as renameReusableElementInProject,
  updateProjectSettings as updateSettingsInProject,
  updateComponentStyle,
  switchProjectThemePreset,
  updatePage as updateProjectPage,
  updateReusableElement as updateProjectReusableElement,
  type ComponentStyleModel,
  type PageModel,
  type MenuDefinitionModel,
  type ProjectSettings,
  type ProjectThemeSettings,
  type ProjectThemePresetId,
  type ProjectDebuggerSettings,
  type ReusableElementModel,
  type WebRadProject,
} from '@webrad/project-model';
import {
  createUserPageSource,
  createUserProjectSource,
  createUserReusableElementSource,
  createUserMenuSource,
  renamePageUserSource,
  pruneEmptyEventHandlers,
} from '@webrad/language';
import type { ProjectSession, WebRadBridge } from '../../../shared/contracts';
import { duplicateDocument } from './duplicate-document';
import {
  dirtyDocumentsAfterSourceEdit,
  projectDocumentChanges,
  sameContent,
  type ProjectDocumentBaseline,
} from './project-document-changes';

export interface ProjectControllerSnapshot {
  readonly session: ProjectSession | null;
  readonly project: WebRadProject | null;
  readonly rootPath: string | null;
  readonly projectFilePath: string | null;
  readonly userSources: Readonly<Record<string, string>>;
  /** Monotonic content revision used to reject stale compiler results. */
  readonly revision: number;
  readonly dirty: boolean;
  /** Documents whose own content differs from the accepted saved baseline. */
  readonly dirtyDocumentIds: ReadonlySet<string>;
  readonly stylesDirty: boolean;
  readonly saving: boolean;
  readonly error: string | null;
}

type SnapshotListener = () => void;

interface SaveTask {
  readonly contextRevision: number;
  readonly promise: Promise<ProjectSession | null>;
}

const EMPTY_SNAPSHOT: ProjectControllerSnapshot = Object.freeze({
  session: null,
  project: null,
  rootPath: null,
  projectFilePath: null,
  userSources: Object.freeze({}),
  revision: 0,
  dirty: false,
  dirtyDocumentIds: new Set<string>(),
  stylesDirty: false,
  saving: false,
  error: null,
});

function sourcePath(pageName: string): string {
  return `pages/${pageName}.ts`;
}

function reusableSourcePath(reusableElementName: string): string {
  return `reusables/${reusableElementName}.ts`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function renameDebugSource(
  project: WebRadProject,
  oldPath: string,
  newPath: string,
): WebRadProject {
  if (project.debugger === undefined) return project;
  return {
    ...project,
    debugger: {
      ...project.debugger,
      breakpoints: project.debugger.breakpoints.map((breakpoint) =>
        breakpoint.path === oldPath ? { ...breakpoint, path: newPath } : breakpoint,
      ),
    },
  };
}

export class ProjectController {
  readonly #bridge: WebRadBridge;
  readonly #listeners = new Set<SnapshotListener>();
  #snapshot: ProjectControllerSnapshot = EMPTY_SNAPSHOT;
  #savedDocuments: ProjectDocumentBaseline | null = null;
  #saveTask: SaveTask | null = null;
  #contextRevision = 0;
  #projectOperationRevision = 0;
  #restoreTask: Promise<ProjectSession | null> | null = null;
  #editRevision = 0;
  #componentPackages = '{}';

  public constructor(bridge: WebRadBridge) {
    this.#bridge = bridge;
  }

  public readonly getSnapshot = (): ProjectControllerSnapshot => this.#snapshot;

  /** A reload can replace the installed files without changing the path or project ID. */
  public get sessionRevision(): number {
    return this.#contextRevision;
  }

  public readonly subscribe = (listener: SnapshotListener): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  public restoreLastProject(): Promise<ProjectSession | null> {
    this.#restoreTask ??= this.#restoreAtStartup(this.#projectOperationRevision);
    return this.#restoreTask;
  }

  public async create(
    name: string,
    templateId?: ProjectTemplateId,
    themePresetId?: ProjectThemePresetId,
  ): Promise<ProjectSession | null> {
    const operationRevision = ++this.#projectOperationRevision;
    this.#publish({ saving: true, error: null });
    try {
      const session = await this.#bridge.project.create({
        name,
        ...(templateId === undefined ? {} : { templateId }),
        ...(themePresetId === undefined ? {} : { themePresetId }),
      });
      if (operationRevision !== this.#projectOperationRevision) {
        this.#releaseInactiveSession(session);
        return null;
      }
      if (session) this.load(session);
      else this.#publish({ saving: false });
      return session;
    } catch (error) {
      if (operationRevision !== this.#projectOperationRevision) return null;
      this.#publish({ saving: false, error: errorMessage(error) });
      throw error;
    }
  }

  public async open(requestId?: number): Promise<ProjectSession | null> {
    const operationRevision = ++this.#projectOperationRevision;
    this.#publish({ saving: true, error: null });
    try {
      const session =
        requestId === undefined
          ? await this.#bridge.project.open()
          : await this.#bridge.project.respondToOpenRequest(requestId, true);
      if (operationRevision !== this.#projectOperationRevision) {
        this.#releaseInactiveSession(session);
        return null;
      }
      if (session) this.load(session);
      else this.#publish({ saving: false });
      return session;
    } catch (error) {
      if (operationRevision !== this.#projectOperationRevision) return null;
      this.#publish({ saving: false, error: errorMessage(error) });
      throw error;
    }
  }

  public load(session: ProjectSession): void {
    let project = parseProject(session.project);
    const userSources: Record<string, string> = { ...session.userSources };
    const previousEntry = session.project.pages.find((page) => page.id === project.entryPage);
    if (previousEntry !== undefined && previousEntry.name !== 'index') {
      const oldKey = sourcePath(previousEntry.name);
      const newKey = sourcePath('index');
      const source = userSources[oldKey];
      if (source !== undefined) {
        userSources[newKey] = renamePageUserSource(
          source,
          previousEntry.name,
          'index',
          oldKey,
        ).sourceText;
        delete userSources[oldKey];
      }
      project = renameDebugSource(project, oldKey, newKey);
    }
    for (const page of project.pages) {
      userSources[sourcePath(page.name)] ??= createUserPageSource(page);
    }
    for (const reusableElement of project.reusableElements) {
      userSources[reusableSourcePath(reusableElement.name)] ??=
        createUserReusableElementSource(reusableElement);
    }
    for (const menu of project.menus ?? []) {
      userSources[menuSourcePath(menu)] ??= createUserMenuSource(menu);
    }
    const normalizedSession = { ...session, project, userSources };
    this.#savedDocuments = normalizedSession;
    const previousRoot = this.#snapshot.rootPath;
    if (previousRoot && !this.#sameProjectRoot(previousRoot, session.rootPath)) {
      void this.#bridge.project.release(previousRoot);
    }
    this.#contextRevision += 1;
    this.#projectOperationRevision += 1;
    this.#editRevision += 1;
    this.#snapshot = {
      session: normalizedSession,
      project,
      rootPath: session.rootPath,
      projectFilePath: session.projectFilePath,
      userSources,
      revision: this.#editRevision,
      dirty: false,
      dirtyDocumentIds: new Set<string>(),
      stylesDirty: false,
      saving: false,
      error: null,
    };
    this.#bridge.lifecycle.setDirty(false);
    this.#emit();
  }

  public close(): void {
    const rootPath = this.#snapshot.rootPath;
    if (rootPath) void this.#bridge.project.release(rootPath);
    this.#contextRevision += 1;
    this.#projectOperationRevision += 1;
    this.#editRevision += 1;
    this.#snapshot = { ...EMPTY_SNAPSHOT, revision: this.#editRevision };
    this.#savedDocuments = null;
    this.#bridge.lifecycle.setDirty(false);
    this.#emit();
  }

  public async save(reason?: 'packages'): Promise<ProjectSession | null> {
    if (!this.#snapshot.project || !this.#snapshot.rootPath) return null;
    const contextRevision = this.#contextRevision;
    if (this.#saveTask?.contextRevision === contextRevision) return this.#saveTask.promise;

    let task: SaveTask | null = null;
    const promise = this.#saveUntilCurrent(contextRevision, reason)
      .catch((error: unknown) => {
        if (contextRevision !== this.#contextRevision) return null;
        this.#publish({ saving: false, error: errorMessage(error) });
        this.#bridge.lifecycle.setDirty(true);
        throw error;
      })
      .finally(() => {
        if (this.#saveTask === task) this.#saveTask = null;
      });
    task = { contextRevision, promise };
    this.#saveTask = task;
    return promise;
  }

  public async saveAs(): Promise<ProjectSession | null> {
    if (!this.#snapshot.project) return null;
    const contextRevision = this.#contextRevision;
    const initialEditRevision = this.#editRevision;
    let destinationRoot: string | null = null;
    this.#publish({ saving: true, error: null });
    try {
      const session = await this.#bridge.project.saveAs({
        ...pruneEmptyEventHandlers(this.#snapshot.project, this.#snapshot.userSources),
      });
      destinationRoot = session?.rootPath ?? null;
      if (contextRevision !== this.#contextRevision) {
        if (destinationRoot) void this.#bridge.project.release(destinationRoot);
        return null;
      }
      if (!session) {
        this.#publish({ saving: false });
        return null;
      }
      if (initialEditRevision === this.#editRevision) {
        this.load(session);
        return session;
      }

      let savedSession = session;
      while (contextRevision === this.#contextRevision) {
        const snapshot = this.#snapshot;
        if (!snapshot.project) return null;
        const editRevision = this.#editRevision;
        savedSession = await this.#bridge.project.save({
          rootPath: session.rootPath,
          ...pruneEmptyEventHandlers(snapshot.project, snapshot.userSources),
        });
        if (contextRevision !== this.#contextRevision) {
          void this.#bridge.project.release(session.rootPath);
          return null;
        }
        if (editRevision === this.#editRevision) {
          this.load(savedSession);
          return savedSession;
        }
      }
      return null;
    } catch (error) {
      if (contextRevision !== this.#contextRevision) {
        if (destinationRoot && this.#snapshot.rootPath !== destinationRoot) {
          void this.#bridge.project.release(destinationRoot);
        }
        return null;
      }
      this.#publish({ saving: false, error: errorMessage(error) });
      this.#bridge.lifecycle.setDirty(true);
      if (destinationRoot) void this.#bridge.project.release(destinationRoot);
      throw error;
    }
  }

  public replaceProject(projectInput: WebRadProject): void {
    this.#commitEdit(projectInput, this.#snapshot.userSources);
  }

  /** The main process already committed the package graph and regenerated its sources.
   * Do not save authored files a second time or mark a concurrent edit clean. */
  public acceptSavedPackages(packages: WebRadProject['packages'], revision: number): void {
    const { session, dirty } = this.#snapshot;
    const project = { ...this.#requireProject(), packages };
    if (!session || dirty || revision !== this.#editRevision) {
      this.replaceProject(project);
      return;
    }
    this.#editRevision += 1;
    this.#acceptSavedSession({ ...session, project });
  }

  /** Commit a reviewed document and its authored source/style deltas together. */
  public commitDocumentChanges(
    page: PageModel,
    kind: 'page' | 'reusable' | 'menu',
    sourcePatch: Readonly<Record<string, string>>,
    addedStyles: readonly ComponentStyleModel[],
    removedStyleIds: ReadonlySet<string> = new Set<string>(),
  ): PageModel {
    const project = this.#requireProject();
    const collection = kind === 'page' ? 'pages' : kind === 'menu' ? 'menus' : 'reusableElements';
    if (!project[collection]?.some((item) => item.id === page.id)) {
      throw new Error('The document is no longer part of the open project.');
    }
    const next = {
      ...project,
      [collection]: project[collection]?.map((item) => (item.id === page.id ? page : item)),
      styles: [...project.styles.filter((style) => !removedStyleIds.has(style.id)), ...addedStyles],
    };
    this.#commitEdit(next, { ...this.#snapshot.userSources, ...sourcePatch });
    const committed = this.#requireProject()[collection]?.find((item) => item.id === page.id);
    if (!committed) throw new Error('Could not commit the document.');
    return committed;
  }

  public updateProjectSettings(patch: Partial<ProjectSettings>): void {
    this.replaceProject(updateSettingsInProject(this.#requireProject(), patch));
  }

  public createStyle(name: string, componentType: string): ComponentStyleModel {
    const project = this.#requireProject();
    const style = createComponentStyle(name, componentType);
    this.replaceProject(addComponentStyle(project, style));
    return style;
  }

  public duplicateStyle(styleId: string): ComponentStyleModel {
    const project = this.#requireProject();
    const source = project.styles.find((style) => style.id === styleId);
    if (source === undefined) throw new Error('Style does not exist: ' + styleId);
    const base = source.name + ' Copy';
    const occupied = new Set(project.styles.map((style) => portableFileNameKey(style.name)));
    let name = base;
    let sequence = 2;
    while (occupied.has(portableFileNameKey(name))) name = base + ' ' + String(sequence++);
    const style = createComponentStyle(name, source.componentType, {
      states: source.states,
      ...(source.themeOverrides === undefined
        ? {}
        : { themeOverrides: structuredClone(source.themeOverrides) }),
    });
    this.replaceProject(addComponentStyle(project, style));
    return style;
  }

  public updateStyle(style: ComponentStyleModel): void {
    const project = this.#requireProject();
    this.replaceProject(updateComponentStyle(project, style.id, () => style));
  }

  public updateThemes(themes: ProjectThemeSettings, linkDefaults = false): void {
    const project = updateSettingsInProject(this.#requireProject(), { themes });
    if (!linkDefaults) {
      this.replaceProject(project);
      return;
    }
    this.replaceProject({
      ...project,
      styles: bindDefaultStylesToTheme(project.styles, project.settings.themes),
      settings: {
        ...project.settings,
        scrollbar: bindScrollbarColorsToTheme(project.settings.scrollbar),
      },
    });
  }

  public applyThemePreset(presetId: ProjectThemePresetId, replaceDefaults: boolean): void {
    this.replaceProject(
      switchProjectThemePreset(this.#requireProject(), presetId, replaceDefaults),
    );
  }

  public removeStyle(styleId: string): void {
    this.replaceProject(removeComponentStyle(this.#requireProject(), styleId));
  }

  public updatePage(pageId: string, updater: (page: PageModel) => PageModel): void {
    const project = this.#requireProject();
    this.replaceProject(updateProjectPage(project, pageId, updater));
  }

  public findPage(pageId: string): PageModel | undefined {
    return this.#snapshot.project?.pages.find((page) => page.id === pageId);
  }

  public getPage(pageId: string): PageModel {
    return getPage(this.#requireProject(), pageId);
  }

  public updateReusableElement(
    reusableElementId: string,
    updater: (reusableElement: ReusableElementModel) => ReusableElementModel,
  ): void {
    const project = this.#requireProject();
    this.replaceProject(updateProjectReusableElement(project, reusableElementId, updater));
  }

  public addMenu(menu: MenuDefinitionModel): void {
    const project = this.#requireProject();
    const styled = {
      ...menu,
      components: menu.components.map((node) => applyDefaultComponentStyle(node, project.styles)),
    };
    this.#commitEdit(parseProject({ ...project, menus: [...(project.menus ?? []), styled] }), {
      ...this.#snapshot.userSources,
      [menuSourcePath(menu)]: createUserMenuSource(menu),
    });
  }

  public ensureDefaultMenu(): MenuDefinitionModel {
    const project = this.#requireProject();
    const existing = project.menus?.[0];
    if (existing) return existing;
    const occupied = new Set(
      [...project.pages, ...project.reusableElements, ...(project.sourceFiles ?? [])].map((item) =>
        portableFileNameKey(item.name),
      ),
    );
    let name = 'MainMenu';
    let sequence = 1;
    while (occupied.has(portableFileNameKey(name))) name = `MainMenu${String(++sequence)}`;
    const menu = createMenuDefinition(name);
    this.addMenu(menu);
    return this.#snapshot.project?.menus?.find((entry) => entry.id === menu.id) ?? menu;
  }

  public updateMenu(id: string, updater: (menu: MenuDefinitionModel) => MenuDefinitionModel): void {
    const project = this.#requireProject();
    const current = project.menus?.find((menu) => menu.id === id);
    if (!current) throw new Error('Menu definition does not exist.');
    const next = updater(current);
    if (next.id !== current.id || next.rootComponentId !== current.rootComponentId)
      throw new Error('Menu definition IDs are immutable.');
    this.replaceProject(
      parseProject({
        ...project,
        menus: project.menus?.map((menu) => (menu.id === id ? next : menu)),
      }),
    );
  }

  public removeMenu(id: string): void {
    const project = this.#requireProject();
    const menu = project.menus?.find((entry) => entry.id === id);
    if (!menu) throw new Error('Menu definition does not exist.');
    if (
      [...project.pages, ...project.reusableElements].some((document) =>
        document.components.some((node) => node.props.menuDefinitionId === id),
      )
    )
      throw new Error(
        'This Menu is still used. Remove its placements or choose another definition before deleting it.',
      );
    const userSources = { ...this.#snapshot.userSources };
    delete userSources[menuSourcePath(menu)];
    this.#commitEdit(
      { ...project, menus: project.menus?.filter((entry) => entry.id !== id) },
      userSources,
    );
  }

  public renameMenu(id: string, name: string): void {
    const project = this.#requireProject();
    const menu = project.menus?.find((entry) => entry.id === id);
    if (!menu) throw new Error('Menu definition does not exist.');
    if (menu.name === name) return;
    const oldKey = menuSourcePath(menu);
    const newKey = menuSourcePath({ name });
    const next = parseProject({
      ...project,
      menus: project.menus?.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              name,
              caption: name,
              components: entry.components.map((node) => ({ ...node, name })),
            }
          : entry,
      ),
    });
    const text = this.#snapshot.userSources[oldKey] ?? createUserMenuSource(menu);
    const userSources = {
      ...this.#snapshot.userSources,
      [newKey]: renamePageUserSource(text, menu.name, name, oldKey).sourceText,
    };
    delete userSources[oldKey];
    this.#commitEdit(renameDebugSource(next, oldKey, newKey), userSources);
  }

  public findReusableElement(reusableElementId: string): ReusableElementModel | undefined {
    return this.#snapshot.project?.reusableElements.find(
      (reusableElement) => reusableElement.id === reusableElementId,
    );
  }

  public getReusableElement(reusableElementId: string): ReusableElementModel {
    return getReusableElement(this.#requireProject(), reusableElementId);
  }

  public setUserSource(relativePath: string, source: string): void {
    const normalizedPath = relativePath.replaceAll('\\', '/');
    if (this.#snapshot.userSources[normalizedPath] === source) return;
    const userSources = {
      ...this.#snapshot.userSources,
      [normalizedPath]: source,
    };
    const session = this.#snapshot.session ? { ...this.#snapshot.session, userSources } : null;
    this.#editRevision += 1;
    this.#snapshot = {
      ...this.#snapshot,
      session,
      userSources,
      revision: this.#editRevision,
      dirty: true,
      dirtyDocumentIds: dirtyDocumentsAfterSourceEdit(
        this.#snapshot.project,
        normalizedPath,
        source,
        this.#savedDocuments,
        this.#snapshot.dirtyDocumentIds,
      ),
      error: null,
    };
    this.#bridge.lifecycle.setDirty(true);
    this.#emit();
  }

  public addSourceFile(kind: ProjectSourceFile['kind'], name: string): ProjectSourceFile {
    const current = this.#requireProject();
    const file: ProjectSourceFile = { id: globalThis.crypto.randomUUID(), name, kind };
    const project = parseProject({
      ...current,
      sourceFiles: [...(current.sourceFiles ?? []), file],
    });
    this.#commitEdit(project, {
      ...this.#snapshot.userSources,
      [projectSourceFilePath(file)]: createUserProjectSource(file),
    });
    return file;
  }

  public duplicateProjectItem(id: string): string {
    const project = this.#requireProject();
    const source = project.sourceFiles?.find((item) => item.id === id);
    const asset = project.assets?.find((item) => item.id === id);
    const page = project.pages.find((item) => item.id === id);
    const reusable = project.reusableElements.find((item) => item.id === id);
    const menu = project.menus?.find((item) => item.id === id);
    const document = page ?? reusable ?? menu;
    const original = document?.name ?? source?.name ?? asset?.fileName;
    if (!original) throw new Error('Select a project item to duplicate.');
    const occupied = new Set(
      [
        ...project.pages.map((item) => item.name),
        ...project.reusableElements.map((item) => item.name),
        ...(project.menus ?? []).map((item) => item.name),
        ...(project.sourceFiles ?? []).map((item) => item.name),
        ...(project.assets ?? []).map((item) => item.fileName),
      ].map(portableFileNameKey),
    );
    const dot = asset ? original.lastIndexOf('.') : -1;
    const stem = dot > 0 ? original.slice(0, dot) : original === '404' ? 'Page404' : original;
    const extension = dot > 0 ? original.slice(dot) : '';
    let number = 1;
    let name = `${stem}Copy${extension}`;
    while (occupied.has(portableFileNameKey(name))) name = `${stem}Copy${++number}${extension}`;
    const copyId = crypto.randomUUID();
    const userSources = { ...this.#snapshot.userSources };
    if (asset) {
      this.#commitEdit(
        {
          ...project,
          assets: [...(project.assets ?? []), { ...asset, id: copyId, fileName: name }],
        },
        userSources,
      );
      return copyId;
    }
    if (source) {
      const copy = { ...source, id: copyId, name };
      const text = userSources[projectSourceFilePath(source)] ?? createUserProjectSource(source);
      userSources[projectSourceFilePath(copy)] =
        source.kind === 'model'
          ? renamePageUserSource(text, source.name, name, projectSourceFilePath(source)).sourceText
          : text;
      this.#commitEdit(
        { ...project, sourceFiles: [...(project.sourceFiles ?? []), copy] },
        userSources,
      );
      return copyId;
    }
    if (!document) throw new Error('Project document not found.');
    const copy = duplicateDocument(document, name);
    const oldPath = menu
      ? menuSourcePath(document)
      : page
        ? sourcePath(document.name)
        : reusableSourcePath(document.name);
    const newPath = menu
      ? menuSourcePath({ name })
      : page
        ? sourcePath(name)
        : reusableSourcePath(name);
    const text =
      userSources[oldPath] ??
      (menu
        ? createUserMenuSource(document)
        : page
          ? createUserPageSource(document)
          : createUserReusableElementSource(document));
    userSources[newPath] = renamePageUserSource(
      text,
      pageClassName(document.name),
      name,
      oldPath,
      document.name,
    ).sourceText;
    this.#commitEdit(
      menu
        ? { ...project, menus: [...(project.menus ?? []), copy] }
        : page
          ? addPageToProject(project, copy)
          : addReusableElementToProject(project, copy),
      userSources,
    );
    return copy.id;
  }

  public addAsset(asset: ProjectAsset): void {
    const current = this.#requireProject();
    this.replaceProject(parseProject({ ...current, assets: [...(current.assets ?? []), asset] }));
  }

  public removeSourceFile(id: string): void {
    const project = this.#requireProject();
    const file = project.sourceFiles?.find((candidate) => candidate.id === id);
    if (!file) throw new Error(`Project source file not found: ${id}`);
    const userSources = { ...this.#snapshot.userSources };
    delete userSources[projectSourceFilePath(file)];
    this.#commitEdit(
      { ...project, sourceFiles: project.sourceFiles?.filter((candidate) => candidate.id !== id) },
      userSources,
    );
  }

  public removeAsset(id: string): void {
    const project = this.#requireProject();
    if (!project.assets?.some((asset) => asset.id === id))
      throw new Error(`Project asset not found: ${id}`);
    this.#commitEdit(
      { ...project, assets: project.assets.filter((asset) => asset.id !== id) },
      this.#snapshot.userSources,
    );
  }

  public addPage(page: PageModel, setAsEntry = false): void {
    const project = addPageToProject(this.#requireProject(), page, setAsEntry);
    const key = sourcePath(page.name);
    const userSources = {
      ...this.#snapshot.userSources,
      [key]: this.#snapshot.userSources[key] ?? createUserPageSource(page),
    };
    this.#commitEdit(project, userSources);
  }

  public addReusableElement(reusableElement: ReusableElementModel, initialSource?: string): void {
    const project = addReusableElementToProject(this.#requireProject(), reusableElement);
    const key = reusableSourcePath(reusableElement.name);
    const userSources = {
      ...this.#snapshot.userSources,
      [key]:
        this.#snapshot.userSources[key] ??
        initialSource ??
        createUserReusableElementSource(reusableElement),
    };
    this.#commitEdit(project, userSources);
  }

  public updateDebugger(settings: ProjectDebuggerSettings): void {
    this.#commitEdit({ ...this.#requireProject(), debugger: settings }, this.#snapshot.userSources);
  }

  public removeReusableElement(reusableElementId: string): void {
    const project = this.#requireProject();
    const reusableElement = getReusableElement(project, reusableElementId);
    const nextProject = removeReusableElementFromProject(project, reusableElementId);
    const userSources = { ...this.#snapshot.userSources };
    delete userSources[reusableSourcePath(reusableElement.name)];
    this.#commitEdit(nextProject, userSources);
  }

  public renameReusableElement(reusableElementId: string, name: string): void {
    const project = this.#requireProject();
    const reusableElement = getReusableElement(project, reusableElementId);
    const nextProject = renameReusableElementInProject(project, reusableElementId, name);
    const oldKey = reusableSourcePath(reusableElement.name);
    const newKey = reusableSourcePath(name);
    const source =
      this.#snapshot.userSources[oldKey] ?? createUserReusableElementSource(reusableElement);
    const renamedSource = renamePageUserSource(
      source,
      reusableElement.name,
      name,
      oldKey,
    ).sourceText;
    const userSources = { ...this.#snapshot.userSources, [newKey]: renamedSource };
    delete userSources[oldKey];
    this.#commitEdit(renameDebugSource(nextProject, oldKey, newKey), userSources);
  }

  public removePage(pageId: string): void {
    const project = this.#requireProject();
    const page = getPage(project, pageId);
    const nextProject = removePageFromProject(project, pageId);
    const userSources = { ...this.#snapshot.userSources };
    delete userSources[sourcePath(page.name)];
    this.#commitEdit(nextProject, userSources);
  }

  public renamePage(pageId: string, newName: string): void {
    const project = this.#requireProject();
    const oldPage = getPage(project, pageId);
    if (oldPage.name === newName) return;
    const nextProject = renamePageInProject(project, pageId, newName);
    const oldKey = sourcePath(oldPage.name);
    const newKey = sourcePath(newName);
    const source = this.#snapshot.userSources[oldKey] ?? createUserPageSource(oldPage);
    const renamedSource = renamePageUserSource(source, oldPage.name, newName, oldKey).sourceText;
    const userSources = { ...this.#snapshot.userSources, [newKey]: renamedSource };
    delete userSources[oldKey];
    this.#commitEdit(renameDebugSource(nextProject, oldKey, newKey), userSources);
  }

  async #restoreAtStartup(operationRevision: number): Promise<ProjectSession | null> {
    if (operationRevision !== 0) return null;
    try {
      const session = await this.#bridge.project.restore();
      if (operationRevision !== this.#projectOperationRevision) {
        this.#releaseInactiveSession(session);
        return null;
      }
      if (session) this.load(session);
      return session;
    } catch (error) {
      if (operationRevision !== this.#projectOperationRevision) return null;
      throw error;
    }
  }

  #sameProjectRoot(left: string, right: string | null): boolean {
    if (right === null) return false;
    if (this.#bridge.platform === 'win32') {
      return left.replaceAll('\\', '/').toLowerCase() === right.replaceAll('\\', '/').toLowerCase();
    }
    return left === right;
  }

  #releaseInactiveSession(session: ProjectSession | null): void {
    if (session && !this.#sameProjectRoot(session.rootPath, this.#snapshot.rootPath)) {
      void this.#bridge.project.release(session.rootPath);
    }
  }

  #requireProject(): WebRadProject {
    if (!this.#snapshot.project) throw new Error('No WebRAD project is open.');
    return this.#snapshot.project;
  }

  async #saveUntilCurrent(
    contextRevision: number,
    reason?: 'packages',
  ): Promise<ProjectSession | null> {
    let lastSession: ProjectSession | null = null;
    let expectedSourceRevision =
      reason === 'packages' ? this.#snapshot.session?.sourceRevision : undefined;
    while (contextRevision === this.#contextRevision) {
      const snapshot = this.#snapshot;
      if (!snapshot.project || !snapshot.rootPath) return null;
      const editRevision = this.#editRevision;
      this.#publish({ saving: true, error: null });
      lastSession = await this.#bridge.project.save({
        rootPath: snapshot.rootPath,
        ...(expectedSourceRevision && { expectedSourceRevision }),
        ...pruneEmptyEventHandlers(snapshot.project, snapshot.userSources),
      });
      if (reason === 'packages') expectedSourceRevision = lastSession.sourceRevision;
      if (contextRevision !== this.#contextRevision) return null;
      if (editRevision === this.#editRevision) {
        return this.#acceptSavedSession(lastSession);
      }
      // An edit landed while the IPC save was in flight. Persist the current
      // revision before resolving so no change is overwritten or marked clean.
    }
    return lastSession;
  }

  #acceptSavedSession(session: ProjectSession): ProjectSession {
    const project = parseProject(session.project);
    const userSources = { ...session.userSources };
    if (
      Object.entries(userSources).some(
        ([path, source]) => this.#snapshot.userSources[path] !== source,
      )
    ) {
      this.#editRevision += 1;
    }
    const normalizedSession = { ...session, project, userSources };
    this.#savedDocuments = normalizedSession;
    this.#snapshot = {
      session: normalizedSession,
      project,
      rootPath: session.rootPath,
      projectFilePath: session.projectFilePath,
      userSources,
      revision: this.#editRevision,
      dirty: false,
      dirtyDocumentIds: new Set<string>(),
      stylesDirty: false,
      saving: false,
      error: null,
    };
    this.#bridge.lifecycle.setDirty(false);
    this.#emit();
    return normalizedSession;
  }

  #commitEdit(
    projectInput: WebRadProject,
    userSourcesInput: Readonly<Record<string, string>>,
  ): void {
    const debuggerSettings = projectInput.debugger;
    const availablePaths = new Set(Object.keys(userSourcesInput));
    const validated = parseProject(
      debuggerSettings === undefined
        ? projectInput
        : {
            ...projectInput,
            debugger: {
              ...debuggerSettings,
              breakpoints: debuggerSettings.breakpoints.filter((breakpoint) =>
                availablePaths.has(breakpoint.path),
              ),
            },
          },
    );
    const previousStyles = this.#snapshot.project?.styles;
    // Model validation recreates arrays. Preserve the live stylesheet input on geometry edits.
    const project =
      previousStyles !== undefined && sameContent(validated.styles, previousStyles)
        ? { ...validated, styles: previousStyles }
        : validated;
    const userSources = { ...userSourcesInput };
    const session = this.#snapshot.session
      ? { ...this.#snapshot.session, project, userSources }
      : null;
    this.#editRevision += 1;
    this.#snapshot = {
      ...this.#snapshot,
      project,
      session,
      userSources,
      revision: this.#editRevision,
      dirty: true,
      ...projectDocumentChanges(project, userSources, this.#savedDocuments),
      error: null,
    };
    this.#bridge.lifecycle.setDirty(true);
    this.#emit();
  }

  #publish(patch: Partial<ProjectControllerSnapshot>): void {
    this.#snapshot = { ...this.#snapshot, ...patch };
    this.#emit();
  }

  #emit(): void {
    const packages = this.#snapshot.project?.packages;
    const componentPackages = JSON.stringify(packages?.components ?? {});
    if (this.#componentPackages !== componentPackages) {
      const definitions = createProjectComponentRegistry(packages)
        .list()
        .filter((definition) => definition.origin !== undefined);
      for (const definition of componentRegistry.list()) {
        if (definition.origin !== undefined) componentRegistry.unregister(definition.type);
      }
      componentRegistry.registerMany(definitions);
      this.#componentPackages = componentPackages;
    }
    for (const listener of this.#listeners) listener();
  }
}
