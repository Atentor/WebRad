import type { PageModel, WebRadProject } from '@webrad/project-model';

export interface PreviewTarget {
  readonly pageId: string;
  readonly params: Readonly<Record<string, string>>;
}

export interface PreviewRoutes {
  readonly entryPage: string;
  readonly mode: WebRadProject['settings']['routingMode'];
  readonly pages: readonly Pick<PageModel, 'id' | 'name' | 'parameters'>[];
}

export function previewRouteName(page: PreviewRoutes['pages'][number], entry: string): string {
  return page.id === entry ? '/index' : '/' + page.name.toLowerCase();
}

/** Build a route solely from the compiled project's page definitions. */
export function previewTargetPath(routes: PreviewRoutes, target: PreviewTarget): string {
  const page = routes.pages.find(({ id }) => id === target.pageId);
  if (!page) throw new Error('Select a page in this application.');
  const path = previewRouteName(page, routes.entryPage);
  if (!/^\/[a-z0-9_-]+$/u.test(path)) throw new Error('Invalid preview page route.');
  const definitions = page.parameters ?? [];
  if (Object.keys(target.params).some((name) => !definitions.some((item) => item.name === name)))
    throw new Error('This page does not declare one of the supplied parameters.');
  const search = new URLSearchParams();
  for (const { name, type, required, defaultValue } of definitions) {
    const value = target.params[name];
    if (value === undefined || value === '') {
      if (required && defaultValue === undefined) throw new Error(`Enter a value for ${name}.`);
      continue;
    }
    if (type === 'boolean' && value !== 'true' && value !== 'false')
      throw new Error(`Choose true or false for ${name}.`);
    if (
      type === 'number' &&
      (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u.test(value) ||
        !Number.isFinite(Number(value)))
    )
      throw new Error(`Enter a finite number for ${name}.`);
    search.set(name, value);
  }
  return search.size ? `${path}?${search.toString()}` : path;
}
