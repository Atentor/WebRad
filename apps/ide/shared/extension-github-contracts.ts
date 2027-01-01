export interface GitHubUser {
  readonly id: number;
  readonly login: string;
  readonly name?: string;
}

/** Public projection only. Device credentials and access tokens stay in main. */
export interface GitHubSession {
  readonly user?: GitHubUser;
  readonly expiresAt?: number;
  readonly clientId?: string;
  readonly appSlug?: string;
  readonly device?: {
    readonly code: string;
    /** Unix timestamp in milliseconds. */
    readonly expiresAt: number;
    /** Minimum delay between polls, in milliseconds. */
    readonly interval: number;
  };
}

export type GitHubAuthRequest =
  | { readonly action: 'github.status' }
  | { readonly action: 'github.signIn'; readonly clientId?: string }
  | { readonly action: 'github.poll' | 'github.cancel' | 'github.signOut' | 'github.installApp' };
