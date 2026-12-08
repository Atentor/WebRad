import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { PROJECT_EXTENSION } from './project-files';

const classes = 'HKCU\\Software\\Classes';
const projectType = 'WebRAD.Project';
const extensionKey = `${classes}\\${PROJECT_EXTENSION}`;
const projectKey = `${classes}\\${projectType}`;
const openWithKey = `${extensionKey}\\OpenWithProgids`;

function registry(...args: string[]): string {
  return execFileSync('reg.exe', args, {
    windowsHide: true,
    encoding: 'utf8',
    timeout: 5_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function readRegistry(...args: string[]): string {
  try {
    return registry('query', ...args);
  } catch (error) {
    if (typeof error === 'object' && error !== null && Reflect.get(error, 'status') === 1)
      return '';
    throw error;
  }
}

function setDefault(key: string, value: string): void {
  registry('add', key, '/ve', '/t', 'REG_SZ', '/d', value, '/f');
}

function refreshExplorerAssociations(): void {
  const command = `
    Add-Type -Namespace WebRAD -Name Shell -MemberDefinition @'
      [System.Runtime.InteropServices.DllImport("shell32.dll")]
      public static extern void SHChangeNotify(uint eventId, uint flags, System.IntPtr item1, System.IntPtr item2);
'@
    [WebRAD.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
  `;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    windowsHide: true,
    timeout: 10_000,
  });
}

export function synchronizeWindowsProjectAssociation(
  executablePath: string,
  lifecycleEvent: string | undefined,
): void {
  if (lifecycleEvent === '--squirrel-obsolete') return;
  const applicationDirectory = path.dirname(executablePath);
  const installationDirectory = path.dirname(applicationDirectory);
  const updater = path.join(installationDirectory, 'Update.exe');
  if (!path.basename(applicationDirectory).startsWith('app-') || !existsSync(updater)) return;

  if (lifecycleEvent === '--squirrel-uninstall') {
    const currentDefault = readRegistry(extensionKey, '/ve');
    if (/\bREG_SZ\s+WebRAD\.Project\s*$/i.test(currentDefault)) {
      registry('delete', extensionKey, '/ve', '/f');
    }
    if (readRegistry(openWithKey, '/v', projectType)) {
      registry('delete', openWithKey, '/v', projectType, '/f');
    }
    if (readRegistry(projectKey)) registry('delete', projectKey, '/f');
    refreshExplorerAssociations();
    return;
  }

  const icon = path.join(installationDirectory, 'app.ico');
  setDefault(projectKey, 'WebRAD Project');
  setDefault(`${projectKey}\\DefaultIcon`, `"${icon}",0`);
  // Update.exe parses this argument before passing the quoted document path to WebRAD.
  setDefault(
    `${projectKey}\\shell\\open\\command`,
    `"${updater}" --processStart "${path.basename(executablePath)}" --process-start-args="\\"%1\\""`,
  );
  registry('add', openWithKey, '/v', projectType, '/t', 'REG_NONE', '/f');
  const defaultAssociation = readRegistry(`HKCR\\${PROJECT_EXTENSION}`, '/ve');
  if (!/\bREG_(?:EXPAND_)?SZ\s+\S/.test(defaultAssociation)) setDefault(extensionKey, projectType);
  refreshExplorerAssociations();
}
