import { z } from 'zod';
import { createProjectComponentRegistry } from '@webrad/component-registry';
import {
  COMPONENT_PACKAGE_API_VERSION,
  COMPONENT_PACKAGE_MANIFEST_VERSION,
  NpmPackageNameSchema,
  SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS,
  parseComponentPackageManifest,
} from '@webrad/project-model';
import type { ExtensionSources, ExtensionTemplate } from '../shared/extension-authoring-contracts';
import { githubPublisherSchema, type GitHubPublisher } from '../shared/extension-github-repository';
import { EXTENSION_KIND, EXTENSION_KEYWORD } from '../shared/extension-contract';
import { stableVersionSchema } from './update-release';

const metadata = z.object({
  name: NpmPackageNameSchema,
  version: stableVersionSchema.max(64),
  author: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500),
});

export const templateSchema = metadata
  .extend({
    type: z.string().regex(/^[A-Z][A-Za-z0-9]{1,57}$/u, 'Use a PascalCase class name.'),
    visual: z.boolean(),
  })
  .strict();

const sourcePackageSchema = metadata
  .extend({
    private: z.literal(true),
    type: z.literal('module'),
    keywords: z.array(z.string().trim().min(1).max(64)).max(40),
    webrad: z
      .object({
        kind: z.literal(EXTENSION_KIND).optional(),
        components: z.literal('webrad.component.json'),
        apiVersion: z.literal(SUPPORTED_COMPONENT_PACKAGE_API_VERSIONS),
        publisher: githubPublisherSchema.optional(),
      })
      .strict(),
    license: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

function json(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n';
}

function runtimeSource({ visual, type }: ExtensionTemplate): string {
  const base = visual ? 'WebComponent' : 'WebNonvisualComponent';
  const value = visual
    ? `  public get value(): number {
    return globalThis.Number(this.element.textContent);
  }

  public set value(next: number) {
    this.element.textContent = globalThis.String(next);
  }`
    : '  public value = 0;';
  return `import { ${base} } from '@webrad/runtime';

export interface ${type}Detail {
  readonly value: number;
}

export class ${type} extends ${base} {
${value}

  public increment(): number {
    this.value += 1;
    this.emit('OnValueChanged', { value: this.value } satisfies ${type}Detail);
    return this.value;
  }
}
`;
}

function previewSource({ visual, type }: ExtensionTemplate): string {
  const setup = visual
    ? `const element = document.createElement('div');
element.style.fontSize = '36px';
document.body.append(element);
const component = new ${type}(element);`
    : `const component = new ${type}({ id: 'preview', name: '${type}1' });`;
  return `import { ${type}, type ${type}Detail } from './runtime.js';

${setup}
component.value = 0;

const button = document.createElement('button');
button.textContent = 'Increment';
const result = document.createElement('output');
document.body.append(button, result);
component.bindEvent('OnValueChanged', (_sender, event) => {
  const detail = (event as globalThis.CustomEvent<${type}Detail>).detail;
  result.textContent = 'OnValueChanged · ' + globalThis.String(detail.value);
});
button.addEventListener('click', () => component.increment());
window.addEventListener('pagehide', () => component.dispose(), { once: true });
`;
}

export function createExtensionSources(
  template: ExtensionTemplate,
  publisher?: GitHubPublisher,
): ExtensionSources {
  const { type, visual, name, author, version, description } = template;
  return {
    'runtime.ts': runtimeSource(template),
    'preview.ts': previewSource(template),
    'package.json': json({
      name,
      author: publisher ? '@' + publisher.login : author,
      version,
      description,
      private: true,
      type: 'module',
      keywords: [EXTENSION_KEYWORD],
      webrad: {
        kind: EXTENSION_KIND,
        components: 'webrad.component.json',
        apiVersion: COMPONENT_PACKAGE_API_VERSION,
        publisher,
      },
    }),
    'webrad.component.json': json({
      schemaVersion: COMPONENT_PACKAGE_MANIFEST_VERSION,
      apiVersion: COMPONENT_PACKAGE_API_VERSION,
      components: [
        {
          type,
          visual,
          displayName: type,
          properties: [{ name: 'value', type: 'number', defaultValue: 0 }],
          events: [
            {
              name: 'OnValueChanged',
              detail: { type: type + 'Detail', properties: ['value'] },
            },
          ],
          runtime: { module: 'dist/runtime.js', types: 'dist/runtime.d.ts', export: type },
        },
      ],
    }),
  };
}

function parseJson<K extends 'package.json' | 'webrad.component.json'>(
  files: Pick<ExtensionSources, K>,
  key: K,
): unknown {
  try {
    return JSON.parse(files[key].replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    throw new Error(`${key}: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
}

export function extensionSourcePackage(files: Pick<ExtensionSources, 'package.json'>) {
  const source = sourcePackageSchema.safeParse(parseJson(files, 'package.json'));
  if (!source.success) throw new Error('package.json: ' + z.prettifyError(source.error));
  const { publisher } = source.data.webrad;
  if (
    publisher &&
    (publisher.packageName !== source.data.name || source.data.author !== '@' + publisher.login)
  )
    throw new Error('The package name and GitHub author must match the linked publisher.');
  return source.data;
}

/** Unlinked drafts may contain unfinished JSON. A linked folder also has a separate profile pin. */
export function extensionSourcePublisher(files: ExtensionSources): GitHubPublisher | undefined {
  let data: unknown;
  try {
    data = parseJson(files, 'package.json');
  } catch {
    return undefined;
  }
  const marker = z.object({ webrad: z.object({ publisher: z.unknown() }) }).safeParse(data);
  if (!marker.success || marker.data.webrad.publisher === undefined) return undefined;
  return extensionSourcePackage(files).webrad.publisher;
}

export function linkedExtensionSources(
  files: ExtensionSources,
  publisher: GitHubPublisher,
): ExtensionSources {
  const source = extensionSourcePackage(files);
  if (source.webrad.publisher) throw new Error('This extension already has a publisher.');
  return {
    ...files,
    'package.json': json({
      ...source,
      author: '@' + publisher.login,
      webrad: { ...source.webrad, publisher },
    }),
  };
}

/** Publish only supported metadata and always embed the same manifest as the installed file. */
export function extensionMetadata(files: ExtensionSources) {
  const source = extensionSourcePackage(files);
  const parsed = parseComponentPackageManifest(parseJson(files, 'webrad.component.json'));
  if (!parsed.success) throw new Error('webrad.component.json: ' + parsed.errors.join('\n'));
  const { manifest } = parsed;
  const { name, version, webrad, keywords } = source;
  if (webrad.apiVersion !== (manifest.apiVersion ?? 1))
    throw new Error('Use the same WebRAD API version in both JSON files.');
  for (const { runtime } of manifest.components) {
    if (
      runtime.module !== 'dist/runtime.js' ||
      (runtime.types ?? 'dist/runtime.d.ts') !== 'dist/runtime.d.ts'
    )
      throw new Error(
        'Export all components from runtime.ts using dist/runtime.js and dist/runtime.d.ts.',
      );
  }
  createProjectComponentRegistry({
    version: 1,
    dependencies: { [name]: version },
    lockfile: null,
    components: { [name]: { version, manifest } },
  });
  const published = {
    ...source,
    private: false,
    ...(webrad.publisher && {
      repository: {
        type: 'git',
        url: `git+https://github.com/${webrad.publisher.login}/${webrad.publisher.repository}.git`,
        directory: 'webrad-extension',
      },
    }),
    keywords: [...new Set([EXTENSION_KEYWORD, ...keywords])],
    webrad: { ...webrad, kind: EXTENSION_KIND, manifest },
    main: './dist/runtime.js',
    types: './dist/runtime.d.ts',
  };
  return { manifest, name, version, packageJson: json(published) };
}
