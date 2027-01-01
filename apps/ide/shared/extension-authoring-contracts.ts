import type { GitHubAuthRequest, GitHubSession } from './extension-github-contracts';
import type { GitHubPublisher, GitHubRepository } from './extension-github-repository';

export type { GitHubAuthRequest, GitHubSession, GitHubUser } from './extension-github-contracts';
export type { GitHubPublisher, GitHubRepository } from './extension-github-repository';

export type ExtensionView = 'create' | 'open' | 'account' | 'mine' | 'publish';

export interface ExtensionTemplate {
  readonly visual: boolean;
  readonly type: string;
  readonly name: string;
  readonly author: string;
  readonly version: string;
  readonly description: string;
}

export const extensionFiles = [
  'runtime.ts',
  'preview.ts',
  'webrad.component.json',
  'package.json',
] as const;

export type ExtensionFile = (typeof extensionFiles)[number];
export type ExtensionSources = Readonly<Record<ExtensionFile, string>>;

export interface ExtensionWorkspace {
  readonly id: string;
  readonly folder: string;
  readonly files: ExtensionSources;
  readonly publisher?: GitHubPublisher;
  readonly head?: string;
}

export type ExtensionAuthoringRequest =
  | GitHubAuthRequest
  | { readonly action: 'github.repositories'; readonly onlyExtensions?: boolean }
  | { readonly action: 'github.open'; readonly repositoryId: number }
  | { readonly action: 'github.workflow'; readonly id: string }
  | { readonly action: 'github.openRun'; readonly id: string }
  | {
      readonly action: 'github.link';
      readonly id: string;
      readonly files: ExtensionSources;
      readonly repositoryId: number;
    }
  | {
      readonly action: 'create';
      readonly template: ExtensionTemplate;
      readonly repositoryId?: number;
    }
  | { readonly action: 'open' }
  | { readonly action: 'close'; readonly id: string }
  | {
      readonly action: 'save' | 'preview' | 'package' | 'github.sync' | 'github.publish';
      readonly id: string;
      readonly files: ExtensionSources;
    };

export interface ExtensionAuthoringResult {
  readonly github?: GitHubSession;
  readonly repositories?: readonly GitHubRepository[];
  readonly runUrl?: string;
  readonly workspace?: ExtensionWorkspace;
  readonly message?: string;
  readonly error?: string;
}

export interface ExtensionAuthoringBridge {
  execute(request: ExtensionAuthoringRequest): Promise<ExtensionAuthoringResult>;
}
