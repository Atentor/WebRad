import { promises as fs } from 'node:fs';
import path from 'node:path';
import { app, safeStorage, shell, type BrowserWindow } from 'electron';
import { z } from 'zod';
import type {
  GitHubAuthRequest,
  GitHubSession,
  GitHubUser,
} from '../shared/extension-github-contracts';
import { writeUtf8 } from './project-files';

declare const __WEBRAD_GITHUB_CLIENT_ID__: string;
declare const __WEBRAD_GITHUB_APP_SLUG__: string;

const devicePage = 'https://github.com/login/device';
const apiOrigin = 'https://api.github.com';
const maxSessionSeconds = 8 * 60 * 60;
const expired = 'The GitHub sign-in code has expired. Sign in again.';
const signInRequired = 'Sign in to GitHub again to continue.';
const clientIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9.-]{1,32}$/, 'Enter the public GitHub App client ID.');

export const githubAuthSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('github.status') }),
  z.strictObject({ action: z.literal('github.signIn'), clientId: clientIdSchema.optional() }),
  z.strictObject({
    action: z.enum(['github.poll', 'github.cancel', 'github.signOut', 'github.installApp']),
  }),
]);

const userSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1).max(128),
  name: z
    .string()
    .max(512)
    .nullish()
    .transform((value) => value ?? undefined),
});
// GitHub App user access tokens are distinct from OAuth app and personal tokens.
const tokenSchema = z.string().regex(/^ghu_[\x21-\x7e]{1,8188}$/);
const credentialSchema = z.object({
  clientId: clientIdSchema,
  user: userSchema,
  token: tokenSchema,
  expiresAt: z.number().int().positive(),
});
type Credential = z.infer<typeof credentialSchema>;
interface Profile {
  clientId?: string;
  credential?: Credential;
  requests: AbortController;
}
interface SignIn {
  readonly clientId: string;
  readonly controller: AbortController;
  readonly signal: AbortSignal;
  device?: {
    secret: string;
    code: string;
    expiresAt: number;
    interval: number;
    nextPoll: number;
    polling: boolean;
  };
}
interface WindowSession {
  readonly controller: AbortController;
  pending?: SignIn;
}

const windows = new WeakMap<BrowserWindow, WindowSession>();

function cancel(session: WindowSession): void {
  session.pending?.controller.abort();
  delete session.pending;
}

function windowSession(owner: BrowserWindow): WindowSession {
  if (owner.isDestroyed()) throw new Error('The extension window was closed.');
  const existing = windows.get(owner);
  if (existing) return existing;
  const session: WindowSession = { controller: new AbortController() };
  windows.set(owner, session);
  owner.once('closed', () => {
    cancel(session);
    session.controller.abort();
    windows.delete(owner);
  });
  return session;
}

// One account per Electron profile. Each window owns its unfinished login and requests.
let profilePromise: Promise<Profile> | undefined;
let writes = Promise.resolve();

function profileFile(): string {
  return path.join(app.getPath('userData'), 'extension-github.json');
}

async function canRemember(): Promise<boolean> {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
  if (process.platform !== 'linux') return true;
  const backend = safeStorage.getSelectedStorageBackend();
  return backend !== 'basic_text' && backend !== 'unknown';
}

function configuredId(value?: string): string | undefined {
  return clientIdSchema.safeParse(value).data;
}

function defaultApp() {
  const builtIn =
    typeof __WEBRAD_GITHUB_CLIENT_ID__ === 'string' ? __WEBRAD_GITHUB_CLIENT_ID__ : '';
  const builtInSlug =
    typeof __WEBRAD_GITHUB_APP_SLUG__ === 'string' ? __WEBRAD_GITHUB_APP_SLUG__ : '';
  const environment = configuredId(process.env.WEBRAD_GITHUB_CLIENT_ID);
  const slug =
    process.env.WEBRAD_GITHUB_APP_SLUG ??
    (environment && environment !== builtIn ? '' : builtInSlug);
  return {
    clientId: environment ?? configuredId(builtIn),
    slug: /^[a-z0-9][a-z0-9-]{0,99}$/u.test(slug) ? slug : undefined,
  };
}

function installationSlug(profile: Profile): string | undefined {
  const configured = defaultApp();
  return profile.clientId && profile.clientId === configured.clientId ? configured.slug : undefined;
}

async function loadProfile(): Promise<Profile> {
  const profile: Profile = {
    clientId: defaultApp().clientId,
    requests: new AbortController(),
  };
  try {
    const file = profileFile();
    if ((await fs.stat(file)).size > 64 * 1024) return profile;
    const saved = z
      .object({ clientId: clientIdSchema, encrypted: z.string().optional() })
      .parse(JSON.parse(await fs.readFile(file, 'utf8')));
    profile.clientId = configuredId(process.env.WEBRAD_GITHUB_CLIENT_ID) ?? saved.clientId;
    if (profile.clientId !== saved.clientId || !saved.encrypted || !(await canRemember()))
      return profile;
    const decrypted = await safeStorage.decryptStringAsync(Buffer.from(saved.encrypted, 'base64'));
    const credential = credentialSchema.parse(JSON.parse(decrypted.result));
    const remaining = credential.expiresAt - Date.now();
    if (
      credential.clientId === profile.clientId &&
      remaining > 0 &&
      remaining <= maxSessionSeconds * 1000
    ) {
      profile.credential = credential;
    } else {
      await saveProfile(profile);
    }
  } catch {
    // No saved session, an unreadable profile or a locked keychain requires a new sign-in.
  }
  return profile;
}

function saveProfile(profile: Profile): Promise<void> {
  // Serialize replacement and logout, including when encryption finishes after sign-out.
  const save = writes.then(async () => {
    const { clientId, credential } = profile;
    let encrypted: string | undefined;
    if (credential) {
      try {
        if (await canRemember()) {
          const bytes = await safeStorage.encryptStringAsync(JSON.stringify(credential));
          encrypted = bytes.toString('base64');
        }
      } catch {
        // Session only. Never write a plaintext fallback.
      }
    }
    if (profile.credential !== credential || profile.clientId !== clientId) return;
    await writeUtf8(profileFile(), JSON.stringify({ clientId, encrypted }));
  });
  writes = save.catch(() => undefined);
  return save.catch(() => {
    throw new Error('Could not update the GitHub session in your WebRAD profile.');
  });
}

function invalidate(profile: Profile): void {
  profile.requests.abort();
  profile.requests = new AbortController();
  delete profile.credential;
}

async function forget(profile: Profile): Promise<void> {
  invalidate(profile);
  await saveProfile(profile);
}

async function currentProfile(): Promise<Profile> {
  const profile = await (profilePromise ??= loadProfile());
  if (profile.credential && Date.now() >= profile.credential.expiresAt) await forget(profile);
  return profile;
}

function publicSession(profile: Profile, session: WindowSession): GitHubSession {
  session.controller.signal.throwIfAborted();
  const device = session.pending?.device;
  if (
    profile.credential ||
    session.pending?.signal.aborted ||
    (device && Date.now() >= device.expiresAt)
  )
    cancel(session);
  const pending = session.pending;
  return {
    clientId: pending?.clientId ?? profile.clientId,
    appSlug: installationSlug(profile),
    user: profile.credential?.user,
    expiresAt: profile.credential?.expiresAt,
    device: pending?.device && {
      code: pending.device.code,
      expiresAt: pending.device.expiresAt,
      interval: pending.device.interval,
    },
  };
}

interface GitHubRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PATCH' | 'PUT';
  readonly body?: unknown;
  readonly allowMissing?: boolean;
  readonly userId?: number;
}

class GitHubHttpError extends Error {
  constructor(readonly status: number) {
    const detail =
      status === 401
        ? signInRequired
        : status === 403
          ? 'Check the GitHub App installation, repository permissions and rate limits.'
          : status === 429
            ? 'Wait before trying again.'
            : 'Check the selected repository and GitHub App settings.';
    super('GitHub returned HTTP ' + status + '. ' + detail);
  }
}

class GitHubResponseError extends Error {}

async function readJson(response: Response, limit: number): Promise<unknown> {
  if (!response.body || response.status === 204) return undefined;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw new GitHubResponseError('The GitHub response is too large.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  if (!bytes) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch {
    // JSON parser errors can include a fragment of the response.
    throw new GitHubResponseError('GitHub returned an invalid JSON response.');
  }
}

async function requestJson(
  url: URL,
  init: RequestInit,
  cancellation: AbortSignal,
  device = false,
): Promise<unknown> {
  const signal = AbortSignal.any([cancellation, AbortSignal.timeout(device ? 15_000 : 60_000)]);
  try {
    const response = await fetch(url, { ...init, signal, redirect: 'error', credentials: 'omit' });
    if (!response.ok && !(device && response.status === 400)) {
      await response.body?.cancel().catch(() => undefined);
      throw new GitHubHttpError(response.status);
    }
    const data = await readJson(response, device ? 64 * 1024 : 8 * 1024 * 1024);
    signal.throwIfAborted();
    return data;
  } catch (error) {
    if (cancellation.aborted) throw new Error('GitHub request cancelled.', { cause: error });
    if (signal.aborted)
      throw new Error('GitHub did not respond in time. Try again.', { cause: error });
    if (error instanceof GitHubHttpError || error instanceof GitHubResponseError) throw error;
    throw new Error('Could not read a response from GitHub. Check your network connection.', {
      cause: error,
    });
  }
}

async function apiRequest(
  token: string,
  signal: AbortSignal,
  apiPath: string,
  options: GitHubRequestOptions = {},
): Promise<unknown> {
  if (!apiPath.startsWith('/') || apiPath.startsWith('//') || /[\\#\s]/.test(apiPath))
    throw new Error('Invalid GitHub API path.');
  const url = new URL(apiPath, apiOrigin);
  if (url.origin !== apiOrigin || url.username || url.password)
    throw new Error('Invalid GitHub API origin.');
  const body = options.body === undefined ? undefined : JSON.stringify(options.body);
  if (body && Buffer.byteLength(body) > 20 * 1024 * 1024)
    throw new Error('The GitHub request exceeds 20 MiB.');
  return requestJson(
    url,
    {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'User-Agent': 'WebRAD',
        'X-GitHub-Api-Version': '2026-03-10',
      },
      body,
    },
    signal,
  );
}

/** Only main-process repository operations supply paths, bodies and account IDs. */
export async function githubRequest(
  owner: BrowserWindow,
  apiPath: string,
  options: GitHubRequestOptions = {},
): Promise<unknown> {
  const session = windowSession(owner);
  const profile = await currentProfile();
  const credential = profile.credential;
  if (!credential) throw new Error(signInRequired);
  if (options.userId !== undefined && options.userId !== credential.user.id)
    throw new Error('The GitHub account changed. Select the repository again.');
  const signal = AbortSignal.any([session.controller.signal, profile.requests.signal]);
  try {
    return await apiRequest(credential.token, signal, apiPath, options);
  } catch (error) {
    if (error instanceof GitHubHttpError) {
      if (error.status === 404 && options.allowMissing) return undefined;
      if (error.status === 401 && profile.credential === credential) await forget(profile);
    }
    throw error;
  }
}

export async function requireGitHubUser(owner: BrowserWindow): Promise<GitHubUser> {
  const profile = await currentProfile();
  const credential = profile.credential;
  if (!credential) throw new Error(signInRequired);
  const user = userSchema.safeParse(
    await githubRequest(owner, '/user', { userId: credential.user.id }),
  );
  if (!user.success || profile.credential !== credential || credential.user.id !== user.data.id) {
    if (profile.credential === credential) await forget(profile);
    throw new Error('Could not confirm your GitHub account. Sign in again.');
  }
  credential.user = user.data;
  return user.data;
}

const challengeSchema = z.object({
  verification_uri: z.literal(devicePage),
  user_code: z.string().regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/),
  device_code: z.string().min(1).max(512),
  expires_in: z.number().int().positive().max(3600),
  interval: z.number().int().positive().max(3600).default(5),
});
const grantSchema = z.object({
  access_token: tokenSchema,
  expires_in: z.number().int().positive().optional(),
});
const failureSchema = z.object({
  error: z.string(),
  interval: z.number().int().positive().max(3600).optional(),
});

async function deviceRequest(login: SignIn): Promise<unknown> {
  const params = new URLSearchParams({ client_id: login.clientId });
  if (login.device) {
    params.set('device_code', login.device.secret);
    params.set('grant_type', 'urn:ietf:params:oauth:grant-type:device_code');
  }
  const url = new URL(
    login.device ? 'https://github.com/login/oauth/access_token' : devicePage + '/code',
  );
  return requestJson(
    url,
    {
      method: 'POST',
      headers: { Accept: 'application/json', 'User-Agent': 'WebRAD' },
      body: params,
    },
    login.signal,
    true,
  );
}

function deviceError(code: string | undefined): Error {
  switch (code) {
    case 'access_denied':
      return new Error('GitHub authorization was declined.');
    case 'expired_token':
    case 'incorrect_device_code':
      return new Error(expired);
    case 'device_flow_disabled':
      return new Error('Enable device flow in the GitHub App settings before signing in.');
    default:
      return new Error('Check the public GitHub App client ID and enable device flow on GitHub.');
  }
}

async function beginSignIn(session: WindowSession, profile: Profile, id?: string): Promise<void> {
  if (profile.credential) throw new Error('Sign out before connecting another GitHub account.');
  const clientId = id ?? profile.clientId;
  if (!clientId) throw new Error('Enter a public GitHub App client ID to sign in.');
  cancel(session);
  const controller = new AbortController();
  const login: SignIn = {
    clientId,
    controller,
    signal: AbortSignal.any([controller.signal, profile.requests.signal]),
  };
  session.pending = login;
  try {
    const data = await deviceRequest(login);
    const result = challengeSchema.safeParse(data);
    if (!result.success) throw deviceError(failureSchema.safeParse(data).data?.error);
    const challenge = result.data;
    const interval = challenge.interval * 1000;
    login.signal.throwIfAborted();
    login.device = {
      code: challenge.user_code,
      secret: challenge.device_code,
      expiresAt: Date.now() + challenge.expires_in * 1000,
      interval,
      nextPoll: Date.now() + interval,
      polling: false,
    };
    // Launch only on explicit sign-in. Never pass a URL from IPC or an HTTP response.
    await shell.openExternal(devicePage);
  } catch (error) {
    if (session.pending === login) cancel(session);
    throw error;
  }
}

async function poll(session: WindowSession, profile: Profile): Promise<void> {
  const login = session.pending;
  const device = login?.device;
  if (!login || !device) return;
  if (Date.now() >= device.expiresAt) {
    cancel(session);
    throw new Error(expired);
  }
  if (device.polling || Date.now() < device.nextPoll) return;
  device.polling = true;
  device.nextPoll = Date.now() + device.interval;
  try {
    const data = await deviceRequest(login);
    const failure = failureSchema.safeParse(data);
    if (failure.success) {
      if (failure.data.error === 'authorization_pending') return;
      if (failure.data.error === 'slow_down') {
        device.interval = Math.max(device.interval + 5000, (failure.data.interval ?? 0) * 1000);
        device.nextPoll = Date.now() + device.interval;
        return;
      }
      throw deviceError(failure.data.error);
    }
    const grant = grantSchema.safeParse(data);
    if (!grant.success) throw new Error('Sign in using the public client ID of a GitHub App.');
    const token = grant.data.access_token;
    // Never request, persist or forward refresh tokens. Even non-expiring grants end locally.
    const seconds = Math.min(maxSessionSeconds, grant.data.expires_in ?? maxSessionSeconds);
    const expiresAt = Date.now() + seconds * 1000;
    const user = userSchema.safeParse(await apiRequest(token, login.signal, '/user'));
    if (!user.success) throw new Error('Could not confirm your GitHub account. Sign in again.');
    login.signal.throwIfAborted();
    if (Date.now() >= device.expiresAt || Date.now() >= expiresAt) throw new Error(expired);
    if (profile.credential)
      throw new Error('Another window has already connected a GitHub account.');
    const credential = { clientId: login.clientId, user: user.data, token, expiresAt };
    profile.clientId = login.clientId;
    profile.credential = credential;
    cancel(session);
    try {
      await saveProfile(profile);
    } catch (error) {
      if (profile.credential === credential) invalidate(profile);
      throw error;
    }
  } catch (error) {
    if (session.pending === login) cancel(session);
    throw error;
  } finally {
    device.polling = false;
  }
}

export async function githubAuth(
  owner: BrowserWindow,
  request: GitHubAuthRequest,
): Promise<GitHubSession> {
  const session = windowSession(owner);
  const profile = await currentProfile();
  session.controller.signal.throwIfAborted();
  switch (request.action) {
    case 'github.installApp': {
      const slug = installationSlug(profile);
      if (!slug) throw new Error('Install your GitHub App from its settings on GitHub.');
      await shell.openExternal('https://github.com/apps/' + slug + '/installations/new');
      break;
    }
    case 'github.signIn':
      await beginSignIn(session, profile, request.clientId);
      break;
    case 'github.poll':
      await poll(session, profile);
      break;
    case 'github.cancel':
      cancel(session);
      break;
    case 'github.signOut':
      cancel(session);
      await forget(profile);
      break;
  }
  return publicSession(profile, session);
}
