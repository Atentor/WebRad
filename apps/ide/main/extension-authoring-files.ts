import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { create as createTar } from 'tar';
import { generateRuntimeTypings } from '@webrad/language';
import { MAX_LOCAL_EXTENSION_BYTES } from '@webrad/project-model';
import {
  extensionFiles,
  type ExtensionFile,
  type ExtensionSources,
  type ExtensionWorkspace,
} from '../shared/extension-authoring-contracts';
import { extensionMetadata } from './extension-authoring-template';
import { withRootOperation, writeUtf8 } from './project-files';

export const maximumSourceBytes = 1_048_576;

async function readSource(folder: string, name: ExtensionFile): Promise<string> {
  const file = path.join(folder, name);
  const info = await fs.lstat(file);
  if (
    !info.isFile() ||
    info.size > maximumSourceBytes ||
    path.relative(file, await fs.realpath(file)) !== ''
  )
    throw new Error(`${name} must be a regular file in the extension folder, up to 1 MiB.`);
  const handle = await fs.open(file, 'r');
  try {
    const bytes = Buffer.alloc(info.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const { bytesRead } = await handle.read(bytes, length, bytes.length - length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length !== info.size) throw new Error(`${name} changed while being read.`);
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      bytes.subarray(0, length),
    );
  } finally {
    await handle.close();
  }
}

export async function openExtensionFolder(selected: string): Promise<ExtensionWorkspace> {
  const folder = await fs.realpath(selected);
  return withRootOperation(folder, async () => {
    const files = {
      'runtime.ts': await readSource(folder, 'runtime.ts'),
      'preview.ts': await readSource(folder, 'preview.ts'),
      'webrad.component.json': await readSource(folder, 'webrad.component.json'),
      'package.json': await readSource(folder, 'package.json'),
    };
    return { id: randomUUID(), folder, files };
  });
}

/** Only a new folder may receive a template or its generated development SDK. */
export async function createExtensionFolder(
  parent: string,
  files: ExtensionSources,
): Promise<ExtensionWorkspace> {
  const component = extensionMetadata(files).manifest.components[0];
  if (!component) throw new Error('The extension must define at least one component.');
  const folder = path.join(await fs.realpath(parent), 'webrad-' + component.type);
  const created: string[] = [];
  try {
    await fs.mkdir(folder);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST')
      throw new Error(
        `${folder} already exists. Open the existing extension or choose another parent folder.`,
        { cause: error },
      );
    throw error;
  }
  try {
    const config = {
      compilerOptions: {
        module: 'ESNext',
        target: 'ES2022',
        moduleResolution: 'Bundler',
        strict: true,
        noImplicitOverride: true,
        noUncheckedIndexedAccess: true,
        skipLibCheck: true,
        verbatimModuleSyntax: true,
        types: [],
        noEmit: true,
      },
      files: ['runtime.ts', 'preview.ts', 'webrad-sdk.d.ts'],
    };
    for (const [name, content] of Object.entries({
      ...files,
      'tsconfig.json': JSON.stringify(config, null, 2) + '\n',
      'webrad-sdk.d.ts': generateRuntimeTypings(),
    })) {
      const file = path.join(folder, name);
      await fs.writeFile(file, content, { flag: 'wx' });
      created.push(file);
    }
    return { id: randomUUID(), folder, files };
  } catch (error) {
    for (const file of created) await fs.unlink(file).catch(() => undefined);
    await fs.rmdir(folder).catch(() => undefined);
    throw error;
  }
}

/** Refuse stale writes when the same authoring folder is also open in another editor. */
export async function saveExtensionFiles(
  current: ExtensionWorkspace,
  files: ExtensionSources,
): Promise<ExtensionWorkspace> {
  const { folder } = current;
  return withRootOperation(folder, async () => {
    if (path.relative(folder, await fs.realpath(folder)) !== '')
      throw new Error('Reopen the extension folder.');
    for (const name of extensionFiles) {
      if ((await readSource(folder, name)) !== current.files[name])
        throw new Error(`${name} changed on disk. Copy your edits and reopen the extension.`);
    }
    const committed: ExtensionFile[] = [];
    try {
      for (const name of extensionFiles) {
        if (files[name] === current.files[name]) continue;
        await writeUtf8(path.join(folder, name), files[name]);
        committed.push(name);
      }
      return { ...current, files };
    } catch (error) {
      const failures: unknown[] = [error];
      for (const name of committed.reverse()) {
        try {
          await writeUtf8(path.join(folder, name), current.files[name]);
        } catch (rollbackError) {
          failures.push(rollbackError);
        }
      }
      if (failures.length > 1)
        throw new AggregateError(
          failures,
          'Could not restore all source files. Reopen the extension.',
          { cause: error },
        );
      throw error;
    }
  });
}

/** Stage a precise npm archive without running scripts or including private author files. */
export async function extensionArchive(
  packageJson: string,
  manifest: string,
  compiled: Readonly<Record<string, string>>,
): Promise<Buffer> {
  if (Buffer.byteLength(packageJson) > 2_000_000 || Buffer.byteLength(manifest) > 2_000_000)
    throw new Error('Reduce the component manifest to keep published metadata within 2 MB.');
  const javascript = compiled['runtime.js'];
  const declarations = compiled['runtime.d.ts'];
  if (!javascript || !declarations) throw new Error('Missing compiled runtime files.');
  const stage = await fs.mkdtemp(path.join(tmpdir(), 'webrad-extension-'));
  try {
    const entries = {
      'package.json': packageJson,
      'webrad.component.json': manifest,
      'dist/runtime.js': javascript,
      'dist/runtime.d.ts': declarations,
    };
    await fs.mkdir(path.join(stage, 'dist'));
    for (const [name, contents] of Object.entries(entries))
      await fs.writeFile(path.join(stage, name), contents, { flag: 'wx' });
    const archive = path.join(stage, 'extension.tgz');
    await createTar(
      { cwd: stage, file: archive, gzip: true, portable: true, noMtime: true, prefix: 'package' },
      Object.keys(entries),
    );
    const bytes = await fs.readFile(archive);
    if (bytes.length > MAX_LOCAL_EXTENSION_BYTES)
      throw new Error('The extension archive exceeds 8 MiB.');
    return bytes;
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}
