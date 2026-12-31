import { componentRegistry } from '@webrad/component-registry';
import { documentTemplateLines } from '@webrad/language';
import {
  menuSourcePath,
  projectAssetPath,
  projectSourceFilePath,
  type PageModel,
  type WebRadProject,
} from '@webrad/project-model';

export function sourceKey(page: PageModel, kind: 'page' | 'reusable' | 'menu'): string {
  if (kind === 'menu') return menuSourcePath(page);
  return kind === 'reusable' ? `reusables/${page.name}.ts` : `pages/${page.name}.ts`;
}

export interface SearchDocument {
  readonly id: string;
  readonly path: string;
  readonly components?: readonly SearchComponent[];
  readonly source?: string;
  readonly template?: readonly string[];
}

interface SearchComponent {
  readonly id: string;
  readonly name: string;
  readonly events: Readonly<Record<string, string | null>>;
  readonly texts: readonly { member: string; value: string }[];
}

// Only index visible copy. Configuration keys, types, IDs and enum values are metadata.
const copyFields = new Set([
  'caption',
  'title',
  'subtitle',
  'label',
  'text',
  'html',
  'placeholder',
  'description',
  'alt',
  'hint',
  'tooltip',
  'message',
  'header',
  'footer',
  'emptyText',
  'buttonText',
]);

function searchableComponents(design: PageModel): SearchComponent[] {
  return design.components.map(({ id, name, type, events, props }) => {
    const definition = componentRegistry.get(type);
    const texts: { member: string; value: string }[] = [];
    function collect(member: string, key: string, value: unknown, fallback: unknown): void {
      if (value == null || value === fallback) return;
      if (typeof value === 'string') {
        if (value.trim() && (copyFields.has(key) || key === 'items' || key === 'value'))
          texts.push({ member, value });
      } else if (Array.isArray(value)) {
        value.forEach((item, index) =>
          collect(member, key, item, Array.isArray(fallback) ? fallback[index] : undefined),
        );
      } else if (typeof value === 'object') {
        for (const [child, item] of Object.entries(value)) {
          if (child === 'value') continue;
          collect(
            member,
            child,
            item,
            fallback && typeof fallback === 'object' ? Reflect.get(fallback, child) : undefined,
          );
        }
      }
    }
    for (const property of definition?.properties ?? []) {
      if (property.source && property.source !== 'props') continue;
      const key = property.name;
      if (
        ![
          'string',
          'string-list',
          'menu-config',
          'page-tabs-config',
          'data-grid-config',
          'charts-config',
          'login-config',
          'report-template',
          'combo-box-config',
        ].includes(property.type)
      )
        continue;
      collect(key, key, props[key], definition?.defaults[key] ?? property.defaultValue);
    }
    if (
      id === design.rootComponentId &&
      design.caption &&
      design.caption !== design.name &&
      !texts.some((text) => text.value === design.caption)
    ) {
      texts.push({ member: 'caption', value: design.caption });
    }
    return { id, name, events, texts };
  });
}

export function searchDocuments(
  project: WebRadProject,
  sources: Readonly<Record<string, string>>,
): SearchDocument[] {
  const documents: SearchDocument[] = [];
  for (const [kind, designs] of [
    ['page', project.pages],
    ['reusable', project.reusableElements],
    ['menu', project.menus ?? []],
  ] as const) {
    for (const design of designs) {
      const path = sourceKey(design, kind);
      documents.push({
        id: design.id,
        path,
        components: searchableComponents(design),
        source: sources[path],
        template: documentTemplateLines(design),
      });
    }
  }
  for (const file of project.sourceFiles ?? []) {
    const path = projectSourceFilePath(file);
    documents.push({ id: file.id, path, source: sources[path] });
  }
  for (const asset of project.assets ?? []) {
    documents.push({ id: asset.id, path: projectAssetPath(asset) });
  }
  return documents;
}
