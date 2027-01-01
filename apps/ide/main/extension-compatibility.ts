import type { CompileDiagnostic } from '@webrad/compiler';
import { createProjectComponentRegistry } from '@webrad/component-registry';
import type { ProjectPackages, WebRadProject } from '@webrad/project-model';

/** Capture the existing instances before npm runs, including nonvisual and reusable ones. */
export function checkExtensionUsage(
  project: WebRadProject,
  removing?: string,
): (discovered: ProjectPackages) => void {
  const previousRegistry = createProjectComponentRegistry(project.packages);
  const packageInstances = [...project.pages, ...project.reusableElements, ...(project.menus ?? [])]
    .flatMap((document) => document.components)
    .filter((node) => previousRegistry.get(node.type)?.origin !== undefined);
  if (
    removing &&
    packageInstances.some((node) => previousRegistry.get(node.type)?.origin?.package === removing)
  )
    throw new Error(`Remove the components from ${removing} in Designer before uninstalling it.`);
  return (discovered) => {
    const registry = createProjectComponentRegistry(discovered);
    for (const node of packageInstances) {
      const definition = registry.get(node.type);
      const previous = previousRegistry.get(node.type);
      if (
        definition === undefined ||
        definition.origin?.package !== previous?.origin?.package ||
        definition.visual !== previous?.visual
      )
        throw new Error(
          `The new package version no longer provides ${node.type}, which is used in this project.`,
        );
      const properties = new Map(
        definition.properties.map((property) => [property.name, property]),
      );
      for (const name of previous?.packageRuntime?.properties ?? []) {
        if (!Object.hasOwn(node.props, name)) continue;
        const property = properties.get(name);
        if (property === undefined || property.validateValue?.(node.props[name]) === false)
          throw new Error(
            `The new package version cannot use the saved value of ${node.name}.${name}.`,
          );
      }
      for (const event of Object.keys(node.events)) {
        const current = definition.events.find(({ name }) => name === event);
        if (!current)
          throw new Error(`The new package version no longer provides ${node.name}.${event}.`);
        const prior = previous?.events.find(({ name }) => name === event);
        if (
          prior?.eventDetailType !== current.eventDetailType ||
          prior?.eventDetailProperties?.some((key) => !current.eventDetailProperties?.includes(key))
        )
          throw new Error(
            `The new package version changes the event data used by ${node.name}.${event}.`,
          );
      }
    }
  };
}

function signature(issue: CompileDiagnostic, root: string): string {
  const relative = (value = '') =>
    value.replaceAll('\\', '/').replaceAll(root.replaceAll('\\', '/') + '/', '');
  return JSON.stringify([
    issue.source,
    issue.code,
    relative(issue.file),
    issue.path,
    relative(issue.message),
    issue.line,
    issue.column,
  ]);
}

/** Compare the candidate and the live project with identical editor buffers.
 * A pre-existing error in an unrelated unit should not prevent a safe upgrade. */
export async function checkExtensionCompatibility(
  before: WebRadProject,
  after: WebRadProject,
  userSources: Record<string, string>,
  currentRoot: string,
  candidateRoot: string,
  signal: AbortSignal,
): Promise<void> {
  const { checkProjectTypes } = await import('./compiler-service');
  const candidate = await checkProjectTypes(
    after,
    { packageRoot: candidateRoot, userSources },
    signal,
    'extension',
  );
  if (candidate.success) return;
  // Model and registry failures stop compilation before TypeScript can inspect the update.
  const blocker = candidate.diagnostics.find(
    (issue) => issue.category === 'error' && issue.source !== 'typescript',
  );
  if (blocker || !candidate.diagnostics.some((issue) => issue.category === 'error'))
    throw new Error(
      'Cannot check extension compatibility. The installation was preserved. ' +
        (blocker?.message ?? 'Review the project diagnostics.'),
    );
  const previous = await checkProjectTypes(
    before,
    { packageRoot: currentRoot, userSources },
    signal,
    'extension',
  );
  const remaining = new Map<string, number>();
  for (const diagnostic of previous.diagnostics) {
    if (diagnostic.category !== 'error') continue;
    const key = signature(diagnostic, currentRoot);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  const errors = candidate.diagnostics.filter((issue) => {
    if (issue.category !== 'error') return false;
    const key = signature(issue, candidateRoot);
    const count = remaining.get(key) ?? 0;
    if (!count) return true;
    remaining.set(key, count - 1);
    return false;
  });
  if (!errors.length) return;
  const details = errors.slice(0, 5).map((issue) => {
    const code = typeof issue.code === 'number' ? 'TS' + String(issue.code) : issue.code;
    return [issue.file, issue.line, code, issue.message].filter(Boolean).join(' ');
  });
  throw new Error(
    'This extension change introduces project errors. The previous version is still installed.\n' +
      details.join('\n'),
  );
}
