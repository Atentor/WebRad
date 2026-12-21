import {
  parseProject,
  parseVisualDocument,
  type PageModel,
  type WebRadProject,
} from '@webrad/project-model';

/** Apply the same canonical document projection used by project commits. */
export function normalizeHistoryDocument(
  document: PageModel,
  project: WebRadProject | null,
): PageModel {
  if (!project) return parseVisualDocument(document);
  const collection = project.pages.some((page) => page.id === document.id)
    ? 'pages'
    : project.menus?.some((menu) => menu.id === document.id)
      ? 'menus'
      : 'reusableElements';
  const normalized = parseProject({
    ...project,
    [collection]: project[collection]?.map((page) => (page.id === document.id ? document : page)),
  });
  const page = normalized[collection]?.find((candidate) => candidate.id === document.id);
  if (!page) throw new Error('The edited document no longer exists in this project.');
  return page;
}
