import type { GitHubExtensionPublisher, WebRadProject } from '@webrad/project-model';
import type { SaveProjectRequest } from './contracts';

export interface PackageProjectRequest {
  readonly rootPath: string;
  readonly projectId: string;
}
export interface InstalledPackage {
  readonly name: string;
  readonly requested: string;
  readonly installedVersion: string | null;
  readonly description?: string;
  readonly latestVersion?: string;
  readonly local?: boolean;
  readonly extension?: ExtensionPackage;
  readonly extensionUpdate?: boolean;
  readonly extensionUpdateError?: string;
  readonly extensionIssue?: string;
  readonly extensionRequiresUpdate?: boolean;
}
export interface PackageToolchain {
  readonly available: boolean;
  readonly nodeVersion?: string;
  readonly npmVersion?: string;
  readonly message?: string;
}
export interface PackageStatus {
  readonly rollback?: { readonly name: string; readonly version: string };
  readonly dependencies: readonly InstalledPackage[];
  readonly toolchain: PackageToolchain;
  readonly revision: string;
}
export interface PackageOperationRequest extends SaveProjectRequest {
  readonly requestId: string;
  readonly action: 'install' | 'update' | 'remove' | 'restore';
  readonly name?: string;
  readonly version?: string;
  readonly extension?: boolean;
  readonly localToken?: string;
  readonly rollback?: boolean;
}
export type PackageAction = PackageOperationRequest['action'];
export interface PackageOperationResult {
  readonly success: boolean;
  readonly cancelled?: boolean;
  readonly error?: string;
  readonly state: PackageStatus;
  readonly project: WebRadProject;
}
export interface PackageProgress {
  readonly requestId: string;
  readonly phase: 'preparing' | 'running' | 'complete';
  readonly stream?: 'stdout' | 'stderr';
  readonly message: string;
}
export interface RegistryPackage {
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly homepage?: string;
  readonly license?: string;
}
export interface PackageSearchRequest {
  readonly requestId: string;
  readonly query: string;
  readonly offset?: number;
}
export interface PackageSearchResult {
  readonly packages: readonly RegistryPackage[];
  readonly total: number;
  readonly offset: number;
}
export interface ExtensionSearchRequest {
  readonly requestId: string;
  readonly query?: string;
  readonly offset?: number;
}
export interface ExtensionComponent {
  readonly type: string;
  readonly displayName: string;
  readonly visual: boolean;
  readonly properties: readonly {
    readonly name: string;
    readonly type: string;
    readonly description?: string;
  }[];
  readonly events: readonly {
    readonly name: string;
    readonly description?: string;
  }[];
}
export interface ExtensionRelease {
  readonly version: string;
  readonly description: string;
  readonly author: string;
  readonly verified: boolean;
  readonly official?: boolean;
  readonly publisher?: GitHubExtensionPublisher;
  readonly license?: string;
  readonly apiVersion: number;
  readonly components: readonly ExtensionComponent[];
}
export interface ExtensionPackage extends ExtensionRelease {
  readonly name: string;
  readonly releases: readonly ExtensionRelease[];
  /** Only a bounded window of npm releases could be inspected. */
  readonly partialHistory?: boolean;
}
export interface LocalExtension extends ExtensionPackage {
  readonly token: string;
}
export interface ExtensionSearchResult {
  readonly extensions: readonly ExtensionPackage[];
  readonly nextOffset: number | null;
  readonly failed: number;
}
export interface PackageTypesRequest extends PackageProjectRequest {
  readonly imports: readonly string[];
}
export interface PackageTypesSnapshot {
  readonly revision: string;
  /** Keys are file:///node_modules/... URIs consumed by the existing TS worker. */
  readonly files: Readonly<Record<string, string>>;
  readonly warnings: readonly string[];
}
export interface PackagesBridge {
  status(
    request: PackageProjectRequest & { readonly checkUpdates?: boolean },
  ): Promise<PackageStatus>;
  run(request: PackageOperationRequest): Promise<PackageOperationResult>;
  search(request: PackageSearchRequest): Promise<PackageSearchResult>;
  extensions(request: ExtensionSearchRequest): Promise<ExtensionSearchResult>;
  chooseExtension(): Promise<LocalExtension | null>;
  cancel(requestId: string): Promise<void>;
  types(request: PackageTypesRequest): Promise<PackageTypesSnapshot>;
  subscribe(listener: (progress: PackageProgress) => void): () => void;
}
