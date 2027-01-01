import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ipcMain, shell, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { z } from 'zod';
import launchNotes from '../../../docs/release-notes/v1.0.0.md?raw';
import type { ReleaseNotes } from '../shared/release-notes-contract';
import {
  DEFAULT_RELEASE_REPOSITORY,
  releaseRepository,
  stableVersionSchema,
} from './update-release';

declare const __WEBRAD_RELEASE_NOTES__: unknown;
declare const __WEBRAD_RELEASE_REPOSITORY__: string;

const bundledNotesSchema = z.object({
  version: stableVersionSchema,
  markdown: z.string().min(1).max(150_000),
});
const releaseRoute =
  /^(?:\/releases\/tag\/v\d+\.\d+\.\d+|\/commits?\/[a-f0-9]{40}|\/compare\/v\d+\.\d+\.\d+\.\.\.[a-f0-9]{40})$/;

interface ReleaseNotesOptions {
  readonly profilePath: string | undefined;
  readonly installedVersion: string;
  readonly packaged: boolean;
  readonly smoke: boolean;
  readonly smokeFirstLaunch: boolean;
  readonly requireTrustedSender: (event: IpcMainInvokeEvent) => BrowserWindow;
}

export function registerReleaseNotesIpc(options: ReleaseNotesOptions): void {
  const repository = releaseRepository(
    typeof __WEBRAD_RELEASE_REPOSITORY__ === 'string'
      ? __WEBRAD_RELEASE_REPOSITORY__
      : DEFAULT_RELEASE_REPOSITORY,
  );
  const result = bundledNotesSchema.safeParse(
    typeof __WEBRAD_RELEASE_NOTES__ === 'undefined' ? null : __WEBRAD_RELEASE_NOTES__,
  );
  const bundled = result.success && result.data.version === options.installedVersion;
  const version = bundled ? result.data.version : '1.0.0';
  const markdown = bundled ? result.data.markdown : `# WebRAD 1.0.0\n\n${launchNotes}`;
  const releaseUrl = `https://github.com/${repository}/releases/tag/v${version}`;
  const statePath =
    options.profilePath && path.join(options.profilePath, `release-notes-${version}.seen`);
  const canAutoOpen = options.smokeFirstLaunch || (!options.smoke && options.packaged && bundled);

  let shown = (async (): Promise<boolean> => {
    if (!statePath || !canAutoOpen) return true;
    try {
      await fs.access(statePath);
      return true;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false;
      console.warn('[IDE] Could not read the release notes preference.', error);
      return true;
    }
  })();

  ipcMain.handle('webrad:release-notes:load', async (event, ...input): Promise<ReleaseNotes> => {
    options.requireTrustedSender(event);
    if (input.length !== 0) throw new Error('Release notes do not accept load arguments.');
    return { version, markdown, releaseUrl, showOnStartup: !(await shown) };
  });
  ipcMain.handle('webrad:release-notes:shown', async (event, ...input): Promise<void> => {
    options.requireTrustedSender(event);
    if (input.length !== 0) throw new Error('Release notes do not accept show arguments.');
    if (!statePath) return;
    shown = shown.then(async (alreadyShown) => {
      if (alreadyShown) return true;
      const temporary = `${statePath}.${randomUUID()}.tmp`;
      try {
        await fs.mkdir(path.dirname(statePath), { recursive: true });
        await fs.writeFile(temporary, '', { flag: 'wx', mode: 0o600 });
        await fs.rename(temporary, statePath);
        return true;
      } catch (error) {
        console.warn('[IDE] Could not remember the shown release notes.', error);
        return false;
      } finally {
        await fs.rm(temporary, { force: true }).catch(() => undefined);
      }
    });
    await shown;
  });
  ipcMain.handle('webrad:release-notes:link', async (event, ...input): Promise<void> => {
    options.requireTrustedSender(event);
    const [raw] = z.tuple([z.string().max(2048)]).parse(input);
    const url = URL.parse(raw);
    const prefix = `/${repository}`;
    if (
      url?.origin !== 'https://github.com' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !url.pathname.startsWith(`${prefix}/`) ||
      !releaseRoute.test(url.pathname.slice(prefix.length))
    ) {
      throw new Error('Invalid release notes link.');
    }
    await shell.openExternal(url.href);
  });
}
