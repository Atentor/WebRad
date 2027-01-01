/** The published folder name is shared by the dialog and the main process. */
export function applicationOutputFolder(projectName: string): string | undefined {
  const name = Array.from(projectName, (character) =>
    character.charCodeAt(0) < 32 ? '_' : character,
  )
    .join('')
    .replace(/[<>:"/\\|?*]/gu, '_')
    .replace(/[. ]+$/u, '')
    .trim();
  if (
    !name ||
    name === '.' ||
    name === '..' ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(name)
  ) {
    return undefined;
  }
  return name;
}

/** Display only. IPC still resolves the path, checks grants and validates the destination. */
export function applicationOutputPreview(
  projectName: string,
  configuredPath: string,
  hostPlatform: string,
): string {
  const name = applicationOutputFolder(projectName);
  if (!name) return 'Rename the project to use a valid folder name.';
  const windows = hostPlatform === 'win32';
  const absolute = windows
    ? /^(?:[a-z]:[\\/]|[\\/])/iu.test(configuredPath)
    : configuredPath.startsWith('/');
  if (!absolute) return 'Choose folder when starting';
  const directory = windows
    ? configuredPath.replaceAll('/', '\\').replace(/\\+$/u, '')
    : configuredPath.replace(/\/+$/u, '');
  return directory + (windows ? '\\' : '/') + name;
}
