import type { CodexHistory } from '../shared/codex-history';
import type { UpdateState } from '../shared/update-contracts';
import type { ReleaseNotes } from '../shared/release-notes-contract';
import type { ExtensionAuthoringResult } from '../shared/extension-authoring-contracts';
import type {
  ExtensionSearchResult,
  LocalExtension,
  PackageOperationResult,
  PackageProgress,
  PackageSearchResult,
  PackageStatus,
  PackageTypesSnapshot,
} from '../shared/package-contracts';
import type { NativeBuildProgress, NativeBuildResponse } from '../shared/native-build-contracts';
import type { NativePrerequisiteReport } from '@webrad/native-build/contracts';
import type { RestGoPrivilege } from '@webrad/restgo-sdk';
import type { RestGoDevelopmentStatus } from '../shared/restgo-development';
import type { GraphQLSchema, ProjectAsset } from '@webrad/project-model';
import type { ExternalLinkTarget } from '../shared/external-links';
import type {
  DebugEvent,
  DebugStartResponse,
  DebugState,
  DebugEvaluation,
  DebugVariable,
} from '../shared/debugger-contracts';
import { contextBridge, ipcRenderer } from 'electron';
import type {
  RestGoAdminCatalog,
  RestGoAdminEndpoint,
  RestGoAdminGraphQLDatabase,
  RestGoAdminPublication,
  RestGoAdminStatus,
} from '../shared/restgo-admin';
import type {
  BuildRequest,
  BuildResponse,
  CompileStylesRequest,
  CompileStylesResponse,
  CreateProjectRequest,
  DeployProgress,
  DeployRequest,
  DeployResponse,
  IdeCommand,
  ProjectSession,
  ReadFileRequest,
  SaveProjectRequest,
  WebRadBridge,
  WriteFileRequest,
} from '../shared/contracts';

import type {
  CodexProgress,
  CodexProposal,
  CodexStatus,
  CodexUsage,
} from '../shared/codex-contracts';

import type { ShortcutMap } from '../shared/shortcuts';
import type { FontPreferences } from '../shared/font-preferences';

const bridge: WebRadBridge = {
  codex: {
    readHistory: () => ipcRenderer.invoke('webrad:codex:history-read') as Promise<CodexHistory>,
    saveHistory: (scope, group) =>
      ipcRenderer.invoke('webrad:codex:history-save', scope, group) as Promise<void>,
    usage: () => ipcRenderer.invoke('webrad:codex:usage') as Promise<CodexUsage>,
    onUsageChanged: (listener) => {
      const handler = (): void => listener();
      ipcRenderer.on('webrad:codex:usage-changed', handler);
      return () => ipcRenderer.removeListener('webrad:codex:usage-changed', handler);
    },
    status: () => ipcRenderer.invoke('webrad:codex:status') as Promise<CodexStatus>,
    chooseExecutable: () =>
      ipcRenderer.invoke('webrad:codex:choose-executable') as Promise<CodexStatus>,
    preferences: (preferences) =>
      ipcRenderer.invoke('webrad:codex:preferences', preferences) as Promise<CodexStatus>,
    login: () => ipcRenderer.invoke('webrad:codex:login') as Promise<void>,
    cancelLogin: () => ipcRenderer.invoke('webrad:codex:cancel-login') as Promise<void>,
    generate: (request) =>
      ipcRenderer.invoke('webrad:codex:generate', request) as Promise<CodexProposal>,
    review: (request) =>
      ipcRenderer.invoke('webrad:codex:review', request) as Promise<CodexProposal>,
    cancel: (requestId) => ipcRenderer.invoke('webrad:codex:cancel', requestId) as Promise<void>,
    subscribe: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: CodexProgress): void =>
        listener(progress);
      ipcRenderer.on('webrad:codex:progress', handler);
      return () => ipcRenderer.removeListener('webrad:codex:progress', handler);
    },
    onAccountChanged: (listener) => {
      const handler = (): void => listener();
      ipcRenderer.on('webrad:codex:account-changed', handler);
      return () => ipcRenderer.removeListener('webrad:codex:account-changed', handler);
    },
  },
  extensionAuthoring: {
    execute: (request) =>
      ipcRenderer.invoke(
        'webrad:extension-authoring:execute',
        request,
      ) as Promise<ExtensionAuthoringResult>,
  },
  packages: {
    extensions: (request) =>
      ipcRenderer.invoke('webrad:packages:extensions', request) as Promise<ExtensionSearchResult>,
    chooseExtension: () =>
      ipcRenderer.invoke('webrad:packages:choose-extension') as Promise<LocalExtension | null>,
    status: (request) =>
      ipcRenderer.invoke('webrad:packages:status', request) as Promise<PackageStatus>,
    run: (request) =>
      ipcRenderer.invoke('webrad:packages:run', request) as Promise<PackageOperationResult>,
    search: (request) =>
      ipcRenderer.invoke('webrad:packages:search', request) as Promise<PackageSearchResult>,
    cancel: (requestId) => ipcRenderer.invoke('webrad:packages:cancel', requestId) as Promise<void>,
    types: (request) =>
      ipcRenderer.invoke('webrad:packages:types', request) as Promise<PackageTypesSnapshot>,
    subscribe: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: PackageProgress): void =>
        listener(progress);
      ipcRenderer.on('webrad:packages:progress', handler);
      return () => ipcRenderer.removeListener('webrad:packages:progress', handler);
    },
  },
  nativeBuild: {
    inspect: (request) =>
      ipcRenderer.invoke(
        'webrad:native-build:inspect',
        request,
      ) as Promise<NativePrerequisiteReport>,
    chooseDirectory: (rootPath) =>
      ipcRenderer.invoke('webrad:native-build:choose-directory', rootPath) as Promise<
        string | null
      >,
    run: (request) =>
      ipcRenderer.invoke('webrad:native-build:run', request) as Promise<NativeBuildResponse>,
    exportCi: (request) =>
      ipcRenderer.invoke('webrad:native-build:export-ci', request) as Promise<NativeBuildResponse>,
    cancel: (requestId) =>
      ipcRenderer.invoke('webrad:native-build:cancel', requestId) as Promise<void>,
    openOutput: (request) =>
      ipcRenderer.invoke('webrad:native-build:open-output', request) as Promise<void>,
    copyArtifact: (request) =>
      ipcRenderer.invoke('webrad:native-build:copy-artifact', request) as Promise<void>,
    subscribe: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: NativeBuildProgress): void =>
        listener(progress);
      ipcRenderer.on('webrad:native-build:progress', handler);
      return () => ipcRenderer.removeListener('webrad:native-build:progress', handler);
    },
  },
  restgoDevelopment: {
    status: (request) =>
      ipcRenderer.invoke(
        'webrad:restgo-development:status',
        request,
      ) as Promise<RestGoDevelopmentStatus>,
    login: (request) =>
      ipcRenderer.invoke(
        'webrad:restgo-development:login',
        request,
      ) as Promise<RestGoDevelopmentStatus>,
    logout: (request) =>
      ipcRenderer.invoke('webrad:restgo-development:logout', request) as Promise<void>,
    token: (request) =>
      ipcRenderer.invoke('webrad:restgo-development:token', request) as Promise<string>,
    privileges: (request) =>
      ipcRenderer.invoke('webrad:restgo-development:privileges', request) as Promise<
        readonly RestGoPrivilege[]
      >,
  },
  updates: {
    getState: () => ipcRenderer.invoke('webrad:updates:state') as Promise<UpdateState>,
    check: () => ipcRenderer.invoke('webrad:updates:check') as Promise<UpdateState>,
    download: () => ipcRenderer.invoke('webrad:updates:download') as Promise<UpdateState>,
    install: () => ipcRenderer.invoke('webrad:updates:install') as Promise<UpdateState>,
    subscribe: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, state: UpdateState): void =>
        listener(state);
      ipcRenderer.on('webrad:updates:state', handler);
      return () => ipcRenderer.removeListener('webrad:updates:state', handler);
    },
  },
  debugger: {
    subscribePreview: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        event: Parameters<typeof listener>[0],
      ): void => listener(event);
      ipcRenderer.on('webrad:preview:event', handler);
      return () => ipcRenderer.removeListener('webrad:preview:event', handler);
    },
    setPreviewBounds: (sessionId, bounds, release) =>
      ipcRenderer.invoke('webrad:debug:viewport', {
        sessionId,
        bounds,
        ...(release ? { release: true } : {}),
      }) as Promise<void>,
    start: (request) =>
      ipcRenderer.invoke('webrad:debug:start', request) as Promise<DebugStartResponse>,
    command: (action) => ipcRenderer.invoke('webrad:debug:command', action) as Promise<DebugState>,
    getState: () => ipcRenderer.invoke('webrad:debug:state') as Promise<DebugState>,
    setBreakpoints: (breakpoints) =>
      ipcRenderer.invoke('webrad:debug:breakpoints', breakpoints) as Promise<DebugState>,
    setPauseOnExceptions: (mode) =>
      ipcRenderer.invoke('webrad:debug:exceptions', mode) as Promise<void>,
    evaluate: (request) =>
      ipcRenderer.invoke('webrad:debug:evaluate', request) as Promise<DebugEvaluation>,
    properties: (request) =>
      ipcRenderer.invoke('webrad:debug:properties', request) as Promise<readonly DebugVariable[]>,
    subscribe: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, event: DebugEvent): void =>
        listener(event);
      ipcRenderer.on('webrad:debug:event', handler);
      return () => ipcRenderer.removeListener('webrad:debug:event', handler);
    },
  },
  restgoAdmin: {
    status: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:status', request) as Promise<RestGoAdminStatus>,
    connect: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:connect', request) as Promise<RestGoAdminStatus>,
    disconnect: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:disconnect', request) as Promise<void>,
    catalog: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:catalog', request) as Promise<RestGoAdminCatalog>,
    graphqlDatabases: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:graphql-databases', request) as Promise<
        readonly RestGoAdminGraphQLDatabase[]
      >,
    graphqlSchema: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:graphql-schema', request) as Promise<GraphQLSchema>,
    getEndpoint: (request) =>
      ipcRenderer.invoke(
        'webrad:restgo-admin:get-endpoint',
        request,
      ) as Promise<RestGoAdminEndpoint>,
    saveEndpoint: (request) =>
      ipcRenderer.invoke(
        'webrad:restgo-admin:save-endpoint',
        request,
      ) as Promise<RestGoAdminEndpoint>,
    setEndpointActive: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:set-endpoint-active', request) as Promise<void>,
    savePublication: (request) =>
      ipcRenderer.invoke(
        'webrad:restgo-admin:save-publication',
        request,
      ) as Promise<RestGoAdminPublication>,
    setPublicationActive: (request) =>
      ipcRenderer.invoke('webrad:restgo-admin:set-publication-active', request) as Promise<void>,
  },
  links: {
    open: (target: ExternalLinkTarget) =>
      ipcRenderer.invoke('webrad:links:open', target) as Promise<void>,
  },
  releaseNotes: {
    load: () => ipcRenderer.invoke('webrad:release-notes:load') as Promise<ReleaseNotes>,
    markShown: () => ipcRenderer.invoke('webrad:release-notes:shown') as Promise<void>,
    openLink: (url: string) =>
      ipcRenderer.invoke('webrad:release-notes:link', url) as Promise<void>,
  },
  project: {
    importAsset: (rootPath: string) =>
      ipcRenderer.invoke('webrad:project:import-asset', rootPath) as Promise<ProjectAsset | null>,
    create: (request: CreateProjectRequest) =>
      ipcRenderer.invoke('webrad:project:create', request) as Promise<ProjectSession | null>,
    open: () => ipcRenderer.invoke('webrad:project:open') as Promise<ProjectSession | null>,
    onOpenRequested: (listener: (id: number) => void) => {
      const handler = (_event: unknown, id: unknown) => {
        if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) listener(id);
      };
      ipcRenderer.on('webrad:project:open-requested', handler);
      return () => ipcRenderer.removeListener('webrad:project:open-requested', handler);
    },
    respondToOpenRequest: (id: number, accepted: boolean) =>
      ipcRenderer.invoke(
        'webrad:project:respond-to-open',
        id,
        accepted,
      ) as Promise<ProjectSession | null>,
    restore: () => ipcRenderer.invoke('webrad:project:restore') as Promise<ProjectSession | null>,
    save: (request: SaveProjectRequest) =>
      ipcRenderer.invoke('webrad:project:save', request) as Promise<ProjectSession>,
    saveAs: (request: Omit<SaveProjectRequest, 'rootPath'>) =>
      ipcRenderer.invoke('webrad:project:save-as', request) as Promise<ProjectSession | null>,
    release: (rootPath: string) =>
      ipcRenderer.invoke('webrad:project:release', rootPath) as Promise<void>,
  },
  files: {
    read: (request: ReadFileRequest) =>
      ipcRenderer.invoke('webrad:files:read', request) as Promise<string>,
    write: (request: WriteFileRequest) =>
      ipcRenderer.invoke('webrad:files:write', request) as Promise<void>,
  },
  build: {
    navigatePreview: (sessionId, target) =>
      ipcRenderer.invoke('webrad:build:navigate-preview', sessionId, target) as Promise<void>,
    run: (request: BuildRequest) =>
      ipcRenderer.invoke('webrad:build:run', request) as Promise<BuildResponse>,
  },
  deploy: {
    chooseDirectory: (rootPath: string) =>
      ipcRenderer.invoke('webrad:deploy:choose-directory', rootPath) as Promise<string | null>,
    run: (request: DeployRequest) =>
      ipcRenderer.invoke('webrad:deploy:run', request) as Promise<DeployResponse>,
    subscribe: (listener: (progress: DeployProgress) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: DeployProgress): void =>
        listener(progress);
      ipcRenderer.on('webrad:deploy:progress', handler);
      return () => ipcRenderer.removeListener('webrad:deploy:progress', handler);
    },
  },
  styles: {
    compile: (request: CompileStylesRequest) =>
      ipcRenderer.invoke('webrad:styles:compile', request) as Promise<CompileStylesResponse>,
  },
  commands: {
    loadFonts: () => ipcRenderer.invoke('webrad:fonts:load') as Promise<FontPreferences>,
    saveFonts: (fonts) => ipcRenderer.invoke('webrad:fonts:save', fonts) as Promise<void>,
    loadShortcuts: () => ipcRenderer.invoke('webrad:shortcuts:load') as Promise<ShortcutMap>,
    saveShortcuts: (shortcuts) =>
      ipcRenderer.invoke('webrad:shortcuts:save', shortcuts) as Promise<void>,
    subscribe: (listener: (command: IdeCommand) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, command: IdeCommand): void =>
        listener(command);
      ipcRenderer.on('webrad:menu-command', handler);
      return () => ipcRenderer.removeListener('webrad:menu-command', handler);
    },
  },
  lifecycle: {
    setDirty: (dirty: boolean) => ipcRenderer.send('webrad:lifecycle:set-dirty', dirty),
    setPendingChanges: (pending: boolean) =>
      ipcRenderer.send('webrad:lifecycle:set-pending-changes', pending),
    setPreviewMode: (active) =>
      ipcRenderer.invoke('webrad:lifecycle:set-preview-mode', active) as Promise<void>,
  },
  chrome: {
    menuItems: (label) => ipcRenderer.invoke('webrad:chrome:menu-items', label),
    activateMenuItem: (label, index) =>
      ipcRenderer.invoke('webrad:chrome:activate-menu-item', label, index) as Promise<void>,
    setTheme: (theme) => ipcRenderer.invoke('webrad:chrome:set-theme', theme) as Promise<void>,
    onFocusMenu: (listener) => {
      const handler = (): void => listener();
      ipcRenderer.on('webrad:chrome:focus-menu', handler);
      return () => ipcRenderer.removeListener('webrad:chrome:focus-menu', handler);
    },
  },
  platform: process.platform,
};

contextBridge.exposeInMainWorld('webrad', bridge);
