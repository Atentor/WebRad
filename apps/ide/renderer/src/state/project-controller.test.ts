import { createUpdateTestBridge } from '../../../shared/update-test-bridge';
import { createPackageTestBridge } from '../../../shared/package-test-bridge';
import { createCodexTestBridge } from '../../../shared/codex-test-bridge';
import {
  addPage as addPageToProject,
  createPage,
  createProject,
  createReusableElement,
  setComponentStyle,
} from '@webrad/project-model';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectSession, WebRadBridge } from '../../../shared/contracts';
import { ProjectController } from './project-controller';
import { createDebugTestBridge } from '../../../shared/debugger-test-bridge';
import { defaultComponentRegistry } from '@webrad/component-registry';
import {
  addComponent,
  parseApiClientConfiguration,
  serializeVisualDocument,
  parseVisualDocument,
} from '@webrad/project-model';
import { importRestGoPublishedApis, type RestGoPublishedApi } from '@webrad/designer';
import { DesignerController } from './designer-controller';
import { synchronizeProjectRestGoClients } from './restgo-api-sync';
function deferred<T>(): {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}
function projectSession(name: string): ProjectSession {
  const rootPath = 'C:/projects/' + name;
  return {
    rootPath,
    projectFilePath: rootPath + '/' + name + '.wrproj',
    project: createProject(name),
    userSources: {},
  };
}
function fakeBridge(session: ProjectSession): WebRadBridge {
  return {
    chrome: {
      menuItems: vi.fn(async () => []),
      activateMenuItem: vi.fn(async () => undefined),
      setTheme: vi.fn(async () => undefined),
      onFocusMenu: vi.fn(() => () => undefined),
    },
    codex: createCodexTestBridge(),
    updates: createUpdateTestBridge(),
    packages: createPackageTestBridge(),
    extensionAuthoring: { execute: vi.fn<WebRadBridge['extensionAuthoring']['execute']>() },
    debugger: createDebugTestBridge(),
    restgoDevelopment: {
      status: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      token: vi.fn(),
      privileges: vi.fn(async () => []),
    },
    restgoAdmin: {
      status: vi.fn(async (request) => ({
        baseUrl: request.baseUrl,
        connected: false,
        storage: 'none' as const,
        encryptionAvailable: false,
      })),
      connect: vi.fn(),
      disconnect: vi.fn(),
      catalog: vi.fn(async () => ({ endpoints: [], bancos: [], publications: [], operations: [] })),
      graphqlDatabases: vi.fn(),
      graphqlSchema: vi.fn(),
      getEndpoint: vi.fn(),
      saveEndpoint: vi.fn(),
      setEndpointActive: vi.fn(),
      savePublication: vi.fn(),
      setPublicationActive: vi.fn(),
    },
    project: {
      importAsset: vi.fn(async () => null),
      restore: vi.fn(async () => null),
      create: vi.fn(async () => session),
      open: vi.fn(async () => session),
      onOpenRequested: () => () => undefined,
      respondToOpenRequest: vi.fn(async () => null),
      save: vi.fn(async (request) => ({ ...session, ...request })),
      saveAs: vi.fn(async (request) => ({ ...session, ...request })),
      release: vi.fn(async () => undefined),
    },
    files: { read: vi.fn(), write: vi.fn() },
    build: { run: vi.fn(), navigatePreview: vi.fn() },
    nativeBuild: {
      chooseDirectory: vi.fn(async () => null),
      inspect: vi.fn(async (request) => ({
        platform: request.settings.build.platform,
        hostPlatform: 'win32',
        ready: true,
        checks: [],
      })),
      run: vi.fn(),
      exportCi: vi.fn(),
      cancel: vi.fn(async () => undefined),
      subscribe: vi.fn(() => () => undefined),
      openOutput: vi.fn(async () => undefined),
      copyArtifact: vi.fn(async () => undefined),
    },
    deploy: {
      chooseDirectory: vi.fn(async () => null),
      run: vi.fn(),
      subscribe: vi.fn(() => () => undefined),
    },
    styles: { compile: vi.fn(async () => ({ css: '' })) },
    commands: {
      subscribe: vi.fn(() => () => undefined),
      loadShortcuts: vi.fn(),
      loadFonts: vi.fn(),
      saveFonts: vi.fn(),
      saveShortcuts: vi.fn(),
    },
    lifecycle: { setDirty: vi.fn(), setPreviewMode: vi.fn(async () => undefined) },
    links: { open: vi.fn().mockResolvedValue(undefined) },
    platform: 'win32',
  };
}
describe('ProjectController', () => {
  it('retains code typed into an empty handler while its cleaned save is in flight', async () => {
    const seed = projectSession('CleanupRace');
    const page = seed.project.pages[0]!;
    const session = {
      ...seed,
      project: {
        ...seed.project,
        pages: [
          {
            ...page,
            components: page.components.map((component) => ({
              ...component,
              events: { OnShow: 'Empty' },
            })),
          },
        ],
      },
      userSources: { 'pages/index.ts': 'export class index { Empty() {} }' },
    };
    const first = deferred<ProjectSession>();
    const bridge = fakeBridge(session);
    bridge.project.save = vi
      .fn()
      .mockImplementationOnce(() => first.promise)
      .mockImplementation(async (request) => ({ ...session, ...request }));
    const controller = new ProjectController(bridge);
    controller.load(session);
    const saving = controller.save();
    const firstRequest = vi.mocked(bridge.project.save).mock.calls[0]![0];
    expect(firstRequest.userSources['pages/index.ts']).not.toContain('Empty()');
    const authored = 'export class index { Empty() { return; } }';
    controller.setUserSource('pages/index.ts', authored);
    first.resolve({ ...session, ...firstRequest });
    await saving;
    expect(bridge.project.save).toHaveBeenCalledTimes(2);
    expect(controller.getSnapshot().userSources['pages/index.ts']).toBe(authored);
    expect(controller.getSnapshot().project?.pages[0]?.components[0]?.events.OnShow).toBe('Empty');
  });
  it.each(['save', 'saveAs'] as const)(
    'removes an empty event and its bindings together on %s and reload',
    async (operation) => {
      const seed = projectSession('Cleanup');
      const page = seed.project.pages[0]!;
      const project = {
        ...seed.project,
        pages: [
          {
            ...page,
            components: page.components.map((component) => ({
              ...component,
              events: { OnShow: 'Empty', OnHide: 'Keep' },
            })),
          },
        ],
      };
      const source = 'export class index { async Empty() {} Keep() { return; } }';
      const session = { ...seed, project, userSources: { 'pages/index.ts': source } };
      const bridge = fakeBridge(session);
      const controller = new ProjectController(bridge);
      controller.load(session);
      const revision = controller.getSnapshot().revision;
      const saved = await controller[operation]();
      expect(saved?.userSources['pages/index.ts']).not.toContain('Empty()');
      expect(saved?.userSources['pages/index.ts']).toContain('Keep() { return; }');
      expect(saved?.project.pages[0]?.components[0]?.events).toEqual({
        OnShow: null,
        OnHide: 'Keep',
      });
      expect(controller.getSnapshot().revision).toBeGreaterThan(revision);
      expect(controller.getSnapshot().dirty).toBe(false);
      controller.load(saved!);
      expect(controller.getSnapshot().project?.pages[0]?.components[0]?.events.OnShow).toBeNull();
    },
  );
  it('preserves the authored source and bindings on save failure and save-as cancellation', async () => {
    const seed = projectSession('Cleanup');
    const page = seed.project.pages[0]!;
    const session = {
      ...seed,
      project: {
        ...seed.project,
        pages: [
          {
            ...page,
            components: page.components.map((component) => ({
              ...component,
              events: { OnShow: 'Empty' },
            })),
          },
        ],
      },
      userSources: { 'pages/index.ts': 'export class index { Empty() {} }' },
    };
    const bridge = fakeBridge(session);
    bridge.project.save = vi.fn().mockRejectedValue(new Error('Disk unavailable'));
    bridge.project.saveAs = vi.fn().mockResolvedValue(null);
    const controller = new ProjectController(bridge);
    controller.load(session);
    const beforeSave = controller.getSnapshot();
    await expect(controller.save()).rejects.toThrow('Disk unavailable');
    expect(controller.getSnapshot().userSources).toEqual(beforeSave.userSources);
    expect(controller.getSnapshot().project).toEqual(beforeSave.project);
    await controller.saveAs();
    expect(controller.getSnapshot().userSources).toEqual(beforeSave.userSources);
    expect(controller.getSnapshot().project).toEqual(beforeSave.project);
  });
  it('synchronizes imported clients across pages and reusables, persists the inputs, and supports undo without touching authored sources', async () => {
    const seed = projectSession('RestGoSync');
    const api: RestGoPublishedApi = {
      id: '20:11',
      name: 'anotacoes',
      database: 'demo',
      endpoint: 'anotacoes',
      method: 'GET',
      apiVersion: 1,
      authentication: 'jwt',
      kind: 'sql',
      script: 'SELECT :id',
    };
    const configuration = importRestGoPublishedApis([api]);
    const attachClient = <T extends ReturnType<typeof createPage>>(document: T): T => ({
      ...document,
      ...addComponent(document, {
        ...defaultComponentRegistry.createComponent('WebApiClient', { name: 'ApiNotas' }),
        parentId: document.rootComponentId,
        props: { apiClientConfig: configuration, baseUrl: '' },
      }),
    });
    const first = attachClient(seed.project.pages[0]!);
    const second = attachClient(createPage('OtherPage'));
    const reusable = attachClient(createReusableElement('ReusableNotes'));
    const baseUrl = 'https://restgo.example.test/backend';
    const session = {
      ...seed,
      project: {
        ...seed.project,
        pages: [first, second],
        reusableElements: [reusable],
        settings: {
          ...seed.project.settings,
          restGo: { ...seed.project.settings.restGo, enabled: true, baseUrl },
        },
      },
    };
    const bridge = fakeBridge(session);
    const controller = new ProjectController(bridge);
    const designer = new DesignerController();
    controller.load(session);
    const beforeSources = controller.getSnapshot().userSources;
    const changed = { ...api, script: 'SELECT :id, :pesquisa' };
    expect(
      synchronizeProjectRestGoClients(controller, designer, 'another-project', baseUrl, [changed])
        .updated,
    ).toBe(0);
    expect(
      synchronizeProjectRestGoClients(
        controller,
        designer,
        session.project.id,
        'https://other.example',
        [changed],
      ).updated,
    ).toBe(0);
    expect(
      synchronizeProjectRestGoClients(controller, designer, session.project.id, baseUrl, [changed]),
    ).toEqual({ updated: 3, issues: [] });
    const project = controller.getSnapshot().project!;
    for (const document of [
      ...project.pages.filter((page) => page.name !== '404'),
      ...project.reusableElements,
    ]) {
      const restored = parseVisualDocument(JSON.parse(serializeVisualDocument(document)));
      const client = restored.components.find((component) => component.type === 'WebApiClient')!;
      expect(
        parseApiClientConfiguration(client.props.apiClientConfig).operations[0]!.query.map(
          (entry) => entry.name,
        ),
      ).toEqual(['id', 'page', 'pesquisa']);
    }
    expect(controller.getSnapshot().userSources).toEqual(beforeSources);
    expect(controller.getSnapshot().dirty).toBe(true);
    const revision = controller.getSnapshot().revision;
    expect(
      synchronizeProjectRestGoClients(controller, designer, session.project.id, baseUrl, [changed])
        .updated,
    ).toBe(0);
    expect(controller.getSnapshot().revision).toBe(revision);
    await controller.save();
    expect(bridge.project.save).toHaveBeenCalled();
    const undone = designer.undo(controller.getSnapshot().project!.pages[0]!);
    expect(
      parseApiClientConfiguration(
        undone.components.find((component) => component.type === 'WebApiClient')!.props
          .apiClientConfig,
      ).operations[0]!.query.some((entry) => entry.name === 'pesquisa'),
    ).toBe(false);
  });
  it('duplicates all style states with unique names and saves an independent removable copy', async () => {
    const session = projectSession('StyleCopies');
    const bridge = fakeBridge(session);
    const controller = new ProjectController(bridge);
    controller.load(session);
    const source = session.project.styles.find((style) => style.componentType === 'WebButton')!;
    controller.updateStyle({
      ...source,
      states: {
        ...source.states,
        hover: { backgroundColor: '#123456' },
        focus: { opacity: 80 },
        active: { scale: 95 },
        disabled: { opacity: 40 },
      },
    });
    const original = controller
      .getSnapshot()
      .project!.styles.find((style) => style.id === source.id)!;
    const copy = controller.duplicateStyle(source.id);
    expect(copy.id).not.toBe(original.id);
    expect(copy.name).toBe(original.name + ' Copy');
    expect(copy.componentType).toBe(original.componentType);
    expect(copy.preset).toBeUndefined();
    expect(copy.states).toEqual(original.states);
    expect(copy.states.base).not.toBe(original.states.base);
    expect(copy.states.base.backgroundGradient).not.toBe(original.states.base.backgroundGradient);
    controller.updateStyle({ ...copy, states: { ...copy.states, hover: { opacity: 20 } } });
    expect(
      controller.getSnapshot().project!.styles.find((style) => style.id === source.id),
    ).toEqual(original);
    const another = controller.duplicateStyle(source.id);
    expect(another.name).toBe(original.name + ' Copy 2');
    await controller.save();
    expect(bridge.project.save).toHaveBeenCalled();
    expect(
      controller.getSnapshot().project!.styles.find((style) => style.id === another.id),
    ).toEqual(another);
    controller.removeStyle(copy.id);
    expect(controller.getSnapshot().project!.styles.some((style) => style.id === copy.id)).toBe(
      false,
    );
    const before = controller.getSnapshot();
    expect(() => controller.duplicateStyle('missing')).toThrow('Style does not exist');
    expect(controller.getSnapshot()).toBe(before);
  });
  it('removes project resources, authored sources and their breakpoints without changing other sources', () => {
    const session = projectSession('Resources');
    const controller = new ProjectController(fakeBridge(session));
    controller.load(session);
    const model = controller.addSourceFile('model', 'Customer');
    const unit = controller.addSourceFile('unit', 'Helpers');
    controller.addAsset({
      id: 'logo',
      fileName: 'logo.png',
      mediaType: 'image/png',
      base64: 'AP8B',
    });
    controller.updateDebugger({
      version: 1,
      breakpoints: [
        { path: 'models/Customer.ts', line: 1, enabled: true },
        { path: 'units/Helpers.ts', line: 1, enabled: true },
      ],
      watches: [],
      pauseOnExceptions: 'uncaught',
    });
    const before = controller.getSnapshot();
    controller.removeSourceFile(model.id);
    controller.removeAsset('logo');
    const after = controller.getSnapshot();
    expect(after.project?.sourceFiles).toEqual([unit]);
    expect(after.project?.assets).toEqual([]);
    expect(after.userSources['models/Customer.ts']).toBeUndefined();
    expect(after.userSources['units/Helpers.ts']).toBe(before.userSources['units/Helpers.ts']);
    expect(after.userSources['pages/index.ts']).toBe(before.userSources['pages/index.ts']);
    expect(after.project?.debugger?.breakpoints).toEqual([
      { path: 'units/Helpers.ts', line: 1, enabled: true },
    ]);
    expect(after.dirty).toBe(true);
    expect(after.revision).toBe(before.revision + 2);
    expect(() => controller.removeSourceFile('missing')).toThrow('not found');
    expect(() => controller.removeAsset('missing')).toThrow('not found');
    expect(controller.getSnapshot()).toBe(after);
  });
  it('keeps debugger breakpoints attached to renamed pages and removes deleted source breakpoints', () => {
    const session = projectSession('Debug');
    const page = createPage('DebugPage');
    const controller = new ProjectController(fakeBridge(session));
    controller.load(session);
    controller.addPage(page);
    controller.updateDebugger({
      version: 1,
      breakpoints: [{ path: 'pages/DebugPage.ts', line: 7, enabled: true }],
      watches: ['this.name'],
      pauseOnExceptions: 'uncaught',
    });
    controller.renamePage(page.id, 'Renamed');
    expect(controller.getSnapshot().project?.debugger?.breakpoints[0]?.path).toBe(
      'pages/Renamed.ts',
    );
    controller.addPage(createPage('Other'));
    controller.removePage(page.id);
    expect(controller.getSnapshot().project?.debugger?.breakpoints).toEqual([]);
  });
  it('restores once, shares the startup promise, and loads a clean authored project', async () => {
    const session = {
      ...projectSession('Previous'),
      userSources: { 'pages/index.ts': '// preserved authored source' },
    };
    const bridge = fakeBridge(session);
    const restored = deferred<ProjectSession | null>();
    bridge.project.restore = vi.fn(() => restored.promise);
    const controller = new ProjectController(bridge);
    const result = controller.restoreLastProject();
    expect(controller.restoreLastProject()).toBe(result);
    expect(bridge.project.restore).toHaveBeenCalledOnce();
    restored.resolve(session);
    await expect(result).resolves.toBe(session);
    expect(controller.restoreLastProject()).toBe(result);
    expect(controller.getSnapshot()).toMatchObject({
      project: session.project,
      rootPath: session.rootPath,
      projectFilePath: session.projectFilePath,
      userSources: session.userSources,
      dirty: false,
      saving: false,
      error: null,
    });
    expect(controller.getSnapshot().project?.pages[0]?.id).toBe(session.project.pages[0]?.id);
    expect(bridge.lifecycle.setDirty).toHaveBeenCalledExactlyOnceWith(false);
    expect(bridge.project.release).not.toHaveBeenCalled();
  });
  it('keeps the empty startup state when there is no project to restore', async () => {
    const bridge = fakeBridge(projectSession('Previous'));
    const controller = new ProjectController(bridge);
    const initial = controller.getSnapshot();
    await expect(controller.restoreLastProject()).resolves.toBeNull();
    await expect(controller.restoreLastProject()).resolves.toBeNull();
    expect(bridge.project.restore).toHaveBeenCalledOnce();
    expect(controller.getSnapshot()).toBe(initial);
  });
  it('rejects startup errors without presenting a project error or retrying automatically', async () => {
    const bridge = fakeBridge(projectSession('Previous'));
    bridge.project.restore = vi.fn(async () => {
      throw new Error('Last project could not be read');
    });
    const controller = new ProjectController(bridge);
    const initial = controller.getSnapshot();
    const result = controller.restoreLastProject();
    await expect(result).rejects.toThrow('Last project could not be read');
    expect(controller.restoreLastProject()).toBe(result);
    expect(controller.getSnapshot()).toBe(initial);
    expect(bridge.project.restore).toHaveBeenCalledOnce();
  });
  it.each(['create', 'open'] as const)(
    'discards restoration as soon as manual %s starts, before its response arrives',
    async (operation) => {
      const previous = projectSession('Previous');
      const selected = projectSession('Selected');
      const bridge = fakeBridge(selected);
      const restored = deferred<ProjectSession | null>();
      const manual = deferred<ProjectSession | null>();
      bridge.project.restore = vi.fn(() => restored.promise);
      bridge.project.create = vi.fn(() => manual.promise);
      bridge.project.open = vi.fn(() => manual.promise);
      const controller = new ProjectController(bridge);
      const restoration = controller.restoreLastProject();
      const selection = operation === 'create' ? controller.create('Selected') : controller.open();
      restored.resolve(previous);
      await expect(restoration).resolves.toBeNull();
      expect(controller.getSnapshot()).toMatchObject({ project: null, saving: true, error: null });
      expect(bridge.project.release).toHaveBeenCalledExactlyOnceWith(previous.rootPath);
      manual.resolve(selected);
      await expect(selection).resolves.toBe(selected);
      expect(controller.getSnapshot()).toMatchObject({ rootPath: selected.rootPath, dirty: false });
    },
  );
  it('preserves a manually loaded project and releases the discarded restored root', async () => {
    const previous = projectSession('Previous');
    const selected = projectSession('Selected');
    const bridge = fakeBridge(selected);
    const restored = deferred<ProjectSession | null>();
    bridge.project.restore = vi.fn(() => restored.promise);
    const controller = new ProjectController(bridge);
    const restoration = controller.restoreLastProject();
    controller.load(selected);
    controller.setUserSource('pages/index.ts', '// selected project edit');
    const active = controller.getSnapshot();
    restored.resolve(previous);
    await expect(restoration).resolves.toBeNull();
    expect(controller.getSnapshot()).toBe(active);
    expect(bridge.project.release).toHaveBeenCalledExactlyOnceWith(previous.rootPath);
  });
  it('does not release an active root when restoration of the same project becomes stale', async () => {
    const session = projectSession('Previous');
    const bridge = fakeBridge(session);
    const restored = deferred<ProjectSession | null>();
    bridge.project.restore = vi.fn(() => restored.promise);
    const controller = new ProjectController(bridge);
    const restoration = controller.restoreLastProject();
    controller.load(session);
    controller.setUserSource('pages/index.ts', '// manual edit to the same project');
    const active = controller.getSnapshot();
    restored.resolve(session);
    await expect(restoration).resolves.toBeNull();
    expect(controller.getSnapshot()).toBe(active);
    expect(bridge.project.release).not.toHaveBeenCalled();
  });
  it('preserves the active Windows root across path casing and separator variants', async () => {
    const previous = {
      ...projectSession('Portal'),
      rootPath: 'C:/Projects/Portal',
      projectFilePath: 'C:/Projects/Portal/Portal.wrproj',
    };
    const selected = {
      ...previous,
      rootPath: 'c:\\projects\\portal',
      projectFilePath: 'c:\\projects\\portal\\Portal.wrproj',
    };
    const bridge = fakeBridge(selected);
    const restored = deferred<ProjectSession | null>();
    bridge.project.restore = vi.fn(() => restored.promise);
    const controller = new ProjectController(bridge);
    const restoration = controller.restoreLastProject();
    controller.load(previous);
    controller.load(selected);
    controller.setUserSource('pages/index.ts', '// manual Windows project edit');
    const active = controller.getSnapshot();
    restored.resolve(previous);
    await expect(restoration).resolves.toBeNull();
    expect(controller.getSnapshot()).toBe(active);
    expect(bridge.project.release).not.toHaveBeenCalled();
  });
  it('releases a discarded Linux root with different path casing', async () => {
    const previous = { ...projectSession('Portal'), rootPath: '/projects/Portal' };
    const selected = { ...previous, rootPath: '/projects/portal' };
    const bridge = fakeBridge(selected);
    bridge.platform = 'linux';
    const restored = deferred<ProjectSession | null>();
    bridge.project.restore = vi.fn(() => restored.promise);
    const controller = new ProjectController(bridge);
    const restoration = controller.restoreLastProject();
    controller.load(selected);
    const active = controller.getSnapshot();
    restored.resolve(previous);
    await expect(restoration).resolves.toBeNull();
    expect(controller.getSnapshot()).toBe(active);
    expect(bridge.project.release).toHaveBeenCalledExactlyOnceWith(previous.rootPath);
  });
  it('leaves the project closed when restoration finishes after Close', async () => {
    const session = projectSession('Previous');
    const bridge = fakeBridge(session);
    const restored = deferred<ProjectSession | null>();
    bridge.project.restore = vi.fn(() => restored.promise);
    const controller = new ProjectController(bridge);
    const restoration = controller.restoreLastProject();
    controller.close();
    const closed = controller.getSnapshot();
    restored.resolve(session);
    await expect(restoration).resolves.toBeNull();
    expect(controller.getSnapshot()).toBe(closed);
    expect(bridge.project.release).toHaveBeenCalledExactlyOnceWith(session.rootPath);
  });
  it('ignores a restoration error after the user has changed project context', async () => {
    const selected = projectSession('Selected');
    const bridge = fakeBridge(selected);
    const restored = deferred<ProjectSession | null>();
    bridge.project.restore = vi.fn(() => restored.promise);
    const controller = new ProjectController(bridge);
    const restoration = controller.restoreLastProject();
    controller.load(selected);
    const active = controller.getSnapshot();
    restored.reject(new Error('Stale restoration failed'));
    await expect(restoration).resolves.toBeNull();
    expect(controller.getSnapshot()).toBe(active);
  });
  it('skips startup restoration after an earlier manual operation was canceled', async () => {
    const bridge = fakeBridge(projectSession('Previous'));
    bridge.project.open = vi.fn(async () => null);
    const controller = new ProjectController(bridge);
    await controller.open();
    const empty = controller.getSnapshot();
    await expect(controller.restoreLastProject()).resolves.toBeNull();
    expect(bridge.project.restore).not.toHaveBeenCalled();
    expect(controller.getSnapshot()).toBe(empty);
  });
  it('keeps a save response valid when a manual picker is canceled', async () => {
    const session = projectSession('Current');
    const bridge = fakeBridge(session);
    const saved = deferred<ProjectSession>();
    bridge.project.save = vi.fn(() => saved.promise);
    bridge.project.open = vi.fn(async () => null);
    const controller = new ProjectController(bridge);
    controller.load(session);
    controller.setUserSource('pages/index.ts', '// authored edit');
    const saving = controller.save();
    await controller.open();
    saved.resolve({ ...session, userSources: { 'pages/index.ts': '// authored edit' } });
    await expect(saving).resolves.toMatchObject({ rootPath: session.rootPath });
    expect(controller.getSnapshot()).toMatchObject({ dirty: false, saving: false, error: null });
  });
  it('publishes a monotonic content revision and ignores identical source updates', () => {
    const project = createProject('Project1');
    const session = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project,
      userSources: {},
    };
    const controller = new ProjectController(fakeBridge(session));
    controller.load(session);
    const loaded = controller.getSnapshot();
    const source = loaded.userSources['pages/index.ts'];
    expect(source).toBeDefined();
    controller.setUserSource('pages\\index.ts', source!);
    expect(controller.getSnapshot()).toBe(loaded);
    controller.setUserSource('pages/index.ts', `${source!}\n// edited`);
    expect(controller.getSnapshot().revision).toBe(loaded.revision + 1);
    controller.close();
    expect(controller.getSnapshot().revision).toBe(loaded.revision + 2);
  });
  it('keeps the aggregate authoritative and tracks dirty/save transitions', async () => {
    const project = createProject('Project1');
    const session = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project,
      userSources: {},
    };
    const bridge = fakeBridge(session);
    const controller = new ProjectController(bridge);
    controller.load(session);
    controller.addPage(createPage('PageOther'));
    expect(controller.getSnapshot().project?.pages).toHaveLength(3);
    expect(
      controller.getSnapshot().project?.pages.find((page) => page.name === 'PageOther')
        ?.components[0]?.styleId,
    ).toBe(
      project.styles.find(
        (style) => style.componentType === 'WebPage' && style.preset === 'default',
      )?.id,
    );
    expect(controller.getSnapshot().dirty).toBe(true);
    await controller.save();
    expect(controller.getSnapshot().dirty).toBe(false);
  });
  it('owns reusable authored sources while adding, renaming, and removing definitions', () => {
    const project = createProject('Project1');
    const session = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project,
      userSources: {},
    };
    const controller = new ProjectController(fakeBridge(session));
    controller.load(session);
    const reusableElement = createReusableElement('CustomerCard');
    controller.addReusableElement(reusableElement);
    const originalPath = 'reusables/CustomerCard.ts';
    expect(controller.getSnapshot().userSources[originalPath]).toContain(
      'export class CustomerCard extends CustomerCardGenerated',
    );
    controller.setUserSource(
      originalPath,
      `${controller.getSnapshot().userSources[originalPath]}\n// authored reusable code\n`,
    );
    controller.renameReusableElement(reusableElement.id, 'CustomerSummary');
    const renamedPath = 'reusables/CustomerSummary.ts';
    expect(controller.getSnapshot().userSources[originalPath]).toBeUndefined();
    expect(controller.getSnapshot().userSources[renamedPath]).toContain(
      'export class CustomerSummary extends CustomerSummaryGenerated',
    );
    expect(controller.getSnapshot().userSources[renamedPath]).toContain(
      '// authored reusable code',
    );
    controller.removeReusableElement(reusableElement.id);
    expect(controller.getSnapshot().userSources[renamedPath]).toBeUndefined();
  });
  it('projects style CRUD into the aggregate and clears assigned references on delete', () => {
    const project = createProject('Project1');
    const session = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project,
      userSources: {},
    };
    const bridge = fakeBridge(session);
    const controller = new ProjectController(bridge);
    controller.load(session);
    const style = controller.createStyle('Page Surface', 'WebPage');
    controller.updateStyle({
      ...style,
      name: 'Application Surface',
      states: {
        ...style.states,
        base: { backgroundColor: '#f1f5f9', textColor: '#0f172a' },
      },
    });
    const page = controller.getSnapshot().project?.pages[0];
    expect(page).toBeDefined();
    controller.replaceProject(
      setComponentStyle(
        controller.getSnapshot().project!,
        page!.id,
        page!.rootComponentId,
        style.id,
      ),
    );
    expect(
      controller.getSnapshot().project?.styles.find((candidate) => candidate.id === style.id),
    ).toMatchObject({
      id: style.id,
      name: 'Application Surface',
      componentType: 'WebPage',
      states: { base: { backgroundColor: '#f1f5f9', textColor: '#0f172a' } },
    });
    expect(controller.getSnapshot().project?.pages[0]?.components[0]?.styleId).toBe(style.id);
    expect(controller.getSnapshot().dirty).toBe(true);
    expect(bridge.lifecycle.setDirty).toHaveBeenCalledWith(true);
    controller.removeStyle(style.id);
    expect(controller.getSnapshot().project?.styles).toEqual(project.styles);
    expect(controller.getSnapshot().project?.pages[0]?.components[0]?.styleId).toBeUndefined();
  });
  it('queues edits made while a save is in flight and never restores the stale response', async () => {
    const project = createProject('Project1');
    const session = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project,
      userSources: {},
    };
    const bridge = fakeBridge(session);
    let finishFirstSave: ((value: ProjectSession) => void) | undefined;
    const save = vi
      .fn()
      .mockImplementationOnce(
        (request: ProjectSession) =>
          new Promise<ProjectSession>((resolve) => {
            finishFirstSave = resolve;
            void request;
          }),
      )
      .mockImplementation(async (request: ProjectSession) => ({ ...session, ...request }));
    bridge.project.save = save;
    const controller = new ProjectController(bridge);
    controller.load(session);
    controller.setUserSource('pages/index.ts', '// before save');
    const saving = controller.save();
    controller.setUserSource('pages/index.ts', '// during save');
    finishFirstSave?.({
      ...session,
      userSources: { 'pages/index.ts': '// before save' },
    });
    await saving;
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]?.[0].userSources['pages/index.ts']).toBe('// during save');
    expect(controller.getSnapshot().userSources['pages/index.ts']).toBe('// during save');
    expect(controller.getSnapshot().dirty).toBe(false);
  });
  it('does not mutate sources when remove or rename validation fails', () => {
    const initialProject = createProject('Project1');
    const initialSession = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project: initialProject,
      userSources: { 'pages/index.ts': '// main source' },
    };
    const controller = new ProjectController(fakeBridge(initialSession));
    controller.load(initialSession);
    const beforeRemove = controller.getSnapshot();
    expect(() => controller.removePage(initialProject.pages[0]!.id)).toThrow(
      'Mandatory pages cannot be deleted',
    );
    expect(controller.getSnapshot()).toBe(beforeRemove);
    const otherPage = createPage('PageOther');
    const projectWithOther = addPageToProject(initialProject, otherPage);
    const sessionWithOther = {
      ...initialSession,
      project: projectWithOther,
      userSources: {
        'pages/index.ts': '// main source',
        'pages/PageOther.ts': '// other source',
      },
    };
    controller.load(sessionWithOther);
    const beforeRename = controller.getSnapshot();
    expect(() => controller.renamePage(otherPage.id, 'index')).toThrow('already exists');
    expect(controller.getSnapshot()).toBe(beforeRename);
  });
  it('discards a project picker result if the current context was closed', async () => {
    const projectA = createProject('ProjectA');
    const sessionA = {
      rootPath: 'C:/projects/ProjectA',
      projectFilePath: 'C:/projects/ProjectA/ProjectA.wrproj',
      project: projectA,
      userSources: {},
    };
    const projectB = createProject('ProjectB');
    const sessionB = {
      rootPath: 'C:/projects/ProjectB',
      projectFilePath: 'C:/projects/ProjectB/ProjectB.wrproj',
      project: projectB,
      userSources: {},
    };
    const bridge = fakeBridge(sessionA);
    const opening = deferred<ProjectSession | null>();
    bridge.project.open = vi.fn(() => opening.promise);
    const controller = new ProjectController(bridge);
    controller.load(sessionA);
    const result = controller.open();
    controller.close();
    opening.resolve(sessionB);
    await expect(result).resolves.toBeNull();
    expect(controller.getSnapshot().project).toBeNull();
    expect(bridge.project.release).toHaveBeenCalledWith(sessionA.rootPath);
    expect(bridge.project.release).toHaveBeenCalledWith(sessionB.rootPath);
  });
  it('persists edits made while Save As is in flight before switching roots', async () => {
    const project = createProject('Project1');
    const session = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project,
      userSources: { 'pages/index.ts': '// initial' },
    };
    const destinationSession = {
      ...session,
      rootPath: 'C:/copies/Project1',
      projectFilePath: 'C:/copies/Project1/Project1.wrproj',
      userSources: { 'pages/index.ts': '// before save as' },
    };
    const bridge = fakeBridge(session);
    const saveAsResult = deferred<ProjectSession | null>();
    bridge.project.saveAs = vi.fn(() => saveAsResult.promise);
    bridge.project.save = vi.fn(async (request) => ({
      rootPath: request.rootPath,
      projectFilePath: `${request.rootPath}/Project1.wrproj`,
      project: request.project,
      userSources: request.userSources,
    }));
    const controller = new ProjectController(bridge);
    controller.load(session);
    controller.setUserSource('pages/index.ts', '// before save as');
    const saving = controller.saveAs();
    controller.setUserSource('pages/index.ts', '// during save as');
    const currentSources = controller.getSnapshot().userSources;
    saveAsResult.resolve(destinationSession);
    await expect(saving).resolves.toMatchObject({ rootPath: destinationSession.rootPath });
    expect(bridge.project.save).toHaveBeenCalledWith(
      expect.objectContaining({
        rootPath: destinationSession.rootPath,
        userSources: currentSources,
      }),
    );
    expect(controller.getSnapshot()).toMatchObject({
      rootPath: destinationSession.rootPath,
      dirty: false,
      userSources: { 'pages/index.ts': '// during save as' },
    });
  });
  it('starts a new-context save immediately and ignores a stale save failure', async () => {
    const projectA = createProject('ProjectA');
    const sessionA = {
      rootPath: 'C:/projects/ProjectA',
      projectFilePath: 'C:/projects/ProjectA/ProjectA.wrproj',
      project: projectA,
      userSources: {},
    };
    const projectB = createProject('ProjectB');
    const sessionB = {
      rootPath: 'C:/projects/ProjectB',
      projectFilePath: 'C:/projects/ProjectB/ProjectB.wrproj',
      project: projectB,
      userSources: {},
    };
    const staleSave = deferred<ProjectSession>();
    const bridge = fakeBridge(sessionA);
    const save = vi
      .fn()
      .mockImplementationOnce(() => staleSave.promise)
      .mockImplementationOnce(async (request: ProjectSession) => ({ ...sessionB, ...request }));
    bridge.project.save = save;
    const controller = new ProjectController(bridge);
    controller.load(sessionA);
    controller.setUserSource('pages/index.ts', '// project A');
    const savingA = controller.save();
    controller.load(sessionB);
    controller.setUserSource('pages/index.ts', '// project B');
    const savingB = controller.save();
    await expect(savingB).resolves.toMatchObject({ rootPath: sessionB.rootPath });
    staleSave.reject(new Error('Project A failed'));
    await expect(savingA).resolves.toBeNull();
    expect(save).toHaveBeenCalledTimes(2);
    expect(controller.getSnapshot()).toMatchObject({
      project: expect.objectContaining({ name: 'ProjectB' }),
      rootPath: sessionB.rootPath,
      dirty: false,
      error: null,
    });
  });
  it('releases a Save As destination when its follow-up save becomes stale', async () => {
    const project = createProject('Project1');
    const session = {
      rootPath: 'C:/projects/Project1',
      projectFilePath: 'C:/projects/Project1/Project1.wrproj',
      project,
      userSources: { 'pages/index.ts': '// initial' },
    };
    const destination = {
      ...session,
      rootPath: 'C:/copies/Project1',
      projectFilePath: 'C:/copies/Project1/Project1.wrproj',
      userSources: { 'pages/index.ts': '// before' },
    };
    const saveAsResult = deferred<ProjectSession | null>();
    const followUpSave = deferred<ProjectSession>();
    const bridge = fakeBridge(session);
    bridge.project.saveAs = vi.fn(() => saveAsResult.promise);
    bridge.project.save = vi.fn(() => followUpSave.promise);
    const controller = new ProjectController(bridge);
    controller.load(session);
    controller.setUserSource('pages/index.ts', '// before');
    const saving = controller.saveAs();
    controller.setUserSource('pages/index.ts', '// during');
    saveAsResult.resolve(destination);
    await vi.waitFor(() => expect(bridge.project.save).toHaveBeenCalledOnce());
    controller.close();
    followUpSave.reject(new Error('stale destination failed'));
    await expect(saving).resolves.toBeNull();
    expect(bridge.project.release).toHaveBeenCalledWith(destination.rootPath);
    expect(controller.getSnapshot()).toEqual(
      expect.objectContaining({ project: null, error: null, saving: false }),
    );
  });
});
