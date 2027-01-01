import { menuSourcePath, projectSourceFilePath, type WebRadProject } from '@webrad/project-model';

export interface ProjectDocumentBaseline {
  readonly project: WebRadProject;
  readonly userSources: Readonly<Record<string, string>>;
}

export interface ProjectDocumentChanges {
  readonly dirtyDocumentIds: ReadonlySet<string>;
  readonly stylesDirty: boolean;
}

interface ProjectDocument {
  readonly id: string;
  readonly model: unknown;
  readonly sourcePath?: string;
}

interface ProjectDocuments {
  readonly byId: ReadonlyMap<string, ProjectDocument>;
  readonly bySourcePath: ReadonlyMap<string, ProjectDocument>;
}

const documentIndexes = new WeakMap<WebRadProject, ProjectDocuments>();

/** Compare persisted JSON values independently of object key insertion order. */
export function sameContent(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null)
    return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value: unknown, index: number) => sameContent(value, right[index]))
    );
  }
  const leftKeys = Object.keys(left).filter((key) => Reflect.get(left, key) !== undefined);
  const rightKeys = Object.keys(right).filter((key) => Reflect.get(right, key) !== undefined);
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(
      (key) =>
        Object.hasOwn(right, key) && sameContent(Reflect.get(left, key), Reflect.get(right, key)),
    )
  );
}

function projectDocuments(project: WebRadProject): ProjectDocuments {
  const cached = documentIndexes.get(project);
  if (cached !== undefined) return cached;
  const byId = new Map<string, ProjectDocument>();
  const bySourcePath = new Map<string, ProjectDocument>();
  const add = (id: string, model: unknown, sourcePath?: string): void => {
    const document = { id, model, sourcePath };
    byId.set(id, document);
    if (sourcePath !== undefined) bySourcePath.set(sourcePath, document);
  };
  for (const page of project.pages) add(page.id, page, `pages/${page.name}.ts`);
  for (const reusable of project.reusableElements)
    add(reusable.id, reusable, `reusables/${reusable.name}.ts`);
  for (const menu of project.menus ?? []) add(menu.id, menu, menuSourcePath(menu));
  for (const file of project.sourceFiles ?? []) add(file.id, file, projectSourceFilePath(file));
  for (const asset of project.assets ?? []) add(asset.id, asset);
  const documents = { byId, bySourcePath };
  documentIndexes.set(project, documents);
  return documents;
}

function documentChanged(
  document: ProjectDocument,
  source: string | undefined,
  saved: ProjectDocumentBaseline | null,
  previous: ProjectDocument | undefined,
): boolean {
  return (
    previous === undefined ||
    previous.sourcePath !== document.sourcePath ||
    (previous.sourcePath !== undefined && saved?.userSources[previous.sourcePath] !== source) ||
    !sameContent(document.model, previous.model)
  );
}

export function dirtyDocumentsAfterSourceEdit(
  project: WebRadProject | null,
  path: string,
  source: string,
  saved: ProjectDocumentBaseline | null,
  dirtyDocumentIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const document =
    project === null ? undefined : projectDocuments(project).bySourcePath.get(path);
  if (document === undefined) return dirtyDocumentIds;
  const previous =
    saved === null ? undefined : projectDocuments(saved.project).byId.get(document.id);
  const dirty = documentChanged(document, source, saved, previous);
  if (dirty === dirtyDocumentIds.has(document.id)) return dirtyDocumentIds;
  const next = new Set(dirtyDocumentIds);
  if (dirty) next.add(document.id);
  else next.delete(document.id);
  return next;
}

/** Model and authored source belong to one document, identified by its stable ID. */
export function projectDocumentChanges(
  project: WebRadProject | null,
  sources: Readonly<Record<string, string>>,
  saved: ProjectDocumentBaseline | null,
): ProjectDocumentChanges {
  const dirtyDocumentIds = new Set<string>();
  if (project === null) return { dirtyDocumentIds, stylesDirty: false };
  const previous = saved === null ? undefined : projectDocuments(saved.project).byId;
  for (const [id, document] of projectDocuments(project).byId) {
    const source = document.sourcePath === undefined ? undefined : sources[document.sourcePath];
    if (documentChanged(document, source, saved, previous?.get(id))) dirtyDocumentIds.add(id);
  }
  return {
    dirtyDocumentIds,
    stylesDirty:
      saved === null ||
      !sameContent(project.styles, saved.project.styles) ||
      !sameContent(project.settings.themes, saved.project.settings.themes),
  };
}
