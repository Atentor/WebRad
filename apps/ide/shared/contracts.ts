import type { PreviewTarget } from './preview-target';
import { type ProjectTemplateId } from '@webrad/component-registry';
import type { UpdateBridge } from './update-contracts';
import type { ReleaseNotesBridge } from './release-notes-contract';
import type { CodexBridge } from './codex-contracts';
import type { PackagesBridge } from './package-contracts';
import type { ExtensionAuthoringBridge } from './extension-authoring-contracts';
import type { NativeBuildBridge } from './native-build-contracts';
import type { ExternalLinkTarget } from './external-links';
import type { RestGoAdminBridge } from './restgo-admin';
import type { RestGoDevelopmentBridge } from './restgo-development';
import type { DebugBridge } from './debugger-contracts';
import type { ApplicationMenuEntry, ApplicationMenuLabel } from './window-chrome';
import type { ShortcutMap } from './shortcuts';
import type { FontPreferences } from './font-preferences';
import type {
  ComponentStyleModel,
  ProjectAsset,
  ProjectThemePresetId,
  WebRadProject,
} from '@webrad/project-model';

export const IDE_COMMANDS = [
  'file.newProject',
  'file.openProject',
  'file.closeProject',
  'file.save',
  'file.saveAll',
  'file.exit',
  'file.reviewPendingChanges',
  'edit.undo',
  'edit.redo',
  'edit.cut',
  'edit.copy',
  'edit.paste',
  'edit.delete',
  'search.find',
  'search.project',
  'code.breakpoint',
  'code.suggest',
  'code.nextProblem',
  'code.format',
  'view.toggleEditor',
  'view.styles',
  'view.restGo',
  'view.codex',
  'view.extensions',
  'tools.createExtension',
  'tools.openExtension',
  'tools.myExtensions',
  'tools.publishExtension',
  'tools.githubAccount',
  'project.settings',
  'preferences.shortcuts',
  'preferences.fonts',
  'view.design',
  'view.code',
  'view.preview',
  'view.projectExplorer',
  'view.objectInspector',
  'view.toolPalette',
  'view.output',
  'project.addPage',
  'project.addReusableElement',
  'project.addModel',
  'project.addUnit',
  'project.importAsset',
  'project.packages',
  'project.build',
  'project.buildApplication',
  'project.deploy',
  'run.run',
  'run.page',
  'run.stop',
  'debug.start',
  'debug.pause',
  'debug.stepOver',
  'debug.stepInto',
  'debug.stepOut',
  'debug.stop',
  'debug.restart',
  'view.debugger',
  'view.toggleTheme',
  'help.about',
  'help.checkUpdates',
  'help.releaseNotes',
] as const;

export type IdeCommand = (typeof IDE_COMMANDS)[number];

export interface ProjectSession {
  readonly sourceRevision?: string;
  rootPath: string;
  projectFilePath: string;
  project: WebRadProject;
  userSources: Record<string, string>;
}

export interface CreateProjectRequest {
  name: string;
  templateId?: ProjectTemplateId;
  themePresetId?: ProjectThemePresetId;
}

export interface SaveProjectRequest {
  readonly expectedSourceRevision?: string;
  rootPath: string;
  project: WebRadProject;
  userSources: Record<string, string>;
}

export interface WriteFileRequest {
  rootPath: string;
  relativePath: string;
  content: string;
}

export interface ReadFileRequest {
  rootPath: string;
  relativePath: string;
}

export interface BuildDiagnostic {
  category: 'error' | 'warning' | 'info';
  message: string;
  source?: 'model' | 'registry' | 'typescript' | 'esbuild' | 'compiler' | 'ide';
  code?: string | number;
  file?: string;
  line?: number;
  column?: number;
  length?: number;
  path?: readonly (string | number)[];
}

export interface BuildRequest extends SaveProjectRequest {
  previewTarget?: PreviewTarget;
  outputDirectory?: string;
  /** The renderer has already saved and accepted this project snapshot. */
  projectSaved?: true;
}

export interface BuildResponse {
  success: boolean;
  outputDirectory?: string;
  previewUrl?: string;
  diagnostics: readonly BuildDiagnostic[];
}

export interface DeployRequest extends SaveProjectRequest {
  requestId: string;
}

export interface DeployResponse {
  success: boolean;
  cancelled?: boolean;
  outputDirectory?: string;
  diagnostics: readonly BuildDiagnostic[];
  fileCount?: number;
}

export interface DeployProgress {
  requestId: string;
  phase: 'compiling' | 'writing' | 'complete';
  completedFiles: number;
  totalFiles: number;
  currentFile?: string;
}

export interface CompileStylesRequest {
  readonly styles: readonly ComponentStyleModel[];
}

export interface CompileStylesResponse {
  readonly css: string;
}

export interface WebRadBridge {
  readonly codex: CodexBridge;
  readonly packages: PackagesBridge;
  readonly extensionAuthoring: ExtensionAuthoringBridge;
  readonly nativeBuild: NativeBuildBridge;
  readonly updates: UpdateBridge;
  readonly releaseNotes?: ReleaseNotesBridge;
  readonly debugger: DebugBridge;
  readonly restgoAdmin: RestGoAdminBridge;
  readonly restgoDevelopment: RestGoDevelopmentBridge;
  links: { open(target: ExternalLinkTarget): Promise<void> };
  project: {
    create(request: CreateProjectRequest): Promise<ProjectSession | null>;
    open(): Promise<ProjectSession | null>;
    onOpenRequested(listener: (id: number) => void): () => void;
    respondToOpenRequest(id: number, accepted: boolean): Promise<ProjectSession | null>;
    /** Opens the startup document or reopens the last recorded project without a file picker. */
    restore(): Promise<ProjectSession | null>;
    save(request: SaveProjectRequest): Promise<ProjectSession>;
    saveAs(request: Omit<SaveProjectRequest, 'rootPath'>): Promise<ProjectSession | null>;
    release(rootPath: string): Promise<void>;
    importAsset(rootPath: string): Promise<ProjectAsset | null>;
  };
  files: {
    read(request: ReadFileRequest): Promise<string>;
    write(request: WriteFileRequest): Promise<void>;
  };
  build: {
    run(request: BuildRequest): Promise<BuildResponse>;
    navigatePreview(sessionId: string, target: PreviewTarget | null): Promise<void>;
  };
  deploy: {
    chooseDirectory(rootPath: string): Promise<string | null>;
    run(request: DeployRequest): Promise<DeployResponse>;
    subscribe(listener: (progress: DeployProgress) => void): () => void;
  };
  styles: {
    /** Compiles the project style catalog for live design-time preview. */
    compile(request: CompileStylesRequest): Promise<CompileStylesResponse>;
  };
  commands: {
    loadFonts(): Promise<FontPreferences>;
    saveFonts(fonts: FontPreferences): Promise<void>;
    loadShortcuts(): Promise<ShortcutMap>;
    saveShortcuts(shortcuts: ShortcutMap): Promise<void>;
    subscribe(listener: (command: IdeCommand) => void): () => void;
  };
  lifecycle: {
    setDirty(dirty: boolean): void;
    /** Editor drafts are separate from model changes and cannot be saved by Save Project. */
    setPendingChanges?(pending: boolean): void;
    setPreviewMode(active: boolean): Promise<void>;
  };
  chrome: {
    menuItems(label: ApplicationMenuLabel): Promise<ApplicationMenuEntry[]>;
    activateMenuItem(label: ApplicationMenuLabel, index: number): Promise<void>;
    setTheme(theme: 'dark' | 'light'): Promise<void>;
    onFocusMenu(listener: () => void): () => void;
  };
  platform: NodeJS.Platform;
}
