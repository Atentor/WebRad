import type { CodexProjectMcpSnapshot } from './codex-project-mcp';

/** The host retains the projection acknowledged by this provider thread. */
export interface CodexContextSession {
  readonly key: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly request: string;
  readonly repairOf?: string;
  readonly projectSnapshot: CodexProjectMcpSnapshot;
}

/** Repeat the small identity header even when the project section is unchanged. */
export function codexProjectIdentity(data: Readonly<Record<string, unknown>>): string {
  const project = data.project;
  const id =
    typeof project === 'object' && project !== null ? Reflect.get(project, 'id') : undefined;
  const name =
    typeof project === 'object' && project !== null ? Reflect.get(project, 'name') : undefined;
  return (
    'OPEN PROJECT IDENTITY (data): ' +
    JSON.stringify({
      id: typeof id === 'string' ? id : null,
      name: typeof name === 'string' && name.trim() ? name : null,
    })
  );
}

type ContextPatch =
  { op: 'add' | 'replace'; path: string; value: unknown } | { op: 'remove'; path: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function diffContext(previous: unknown, current: unknown, path: string): ContextPatch[] {
  if (previous === current) return [];
  if (current === undefined) return [{ op: 'remove', path }];
  if (previous === undefined) return [{ op: 'add', path, value: current }];
  const replace: ContextPatch[] = [{ op: 'replace', path, value: current }];
  if (!record(previous) || !record(current))
    return JSON.stringify(previous) === JSON.stringify(current) ? [] : replace;
  const patches: ContextPatch[] = [];
  for (const key of new Set([...Object.keys(previous), ...Object.keys(current)])) {
    const pointer = key.replaceAll('~', '~0').replaceAll('/', '~1');
    patches.push(
      ...diffContext(
        Object.hasOwn(previous, key) ? previous[key] : undefined,
        Object.hasOwn(current, key) ? current[key] : undefined,
        `${path}/${pointer}`,
      ),
    );
  }
  return JSON.stringify(patches).length <= JSON.stringify(replace).length ? patches : replace;
}

export function codexContextUpdate(
  previous: Readonly<Record<string, unknown>> | undefined,
  session: CodexContextSession,
): string {
  const data = { ...session.data };
  let context: string;
  const previousDocument = previous?.activeDocument;
  const currentDocument = data.activeDocument;
  if (previous) delete data.recentConversation;
  if (
    previous &&
    record(previousDocument) &&
    record(currentDocument) &&
    previousDocument.id === currentDocument.id
  ) {
    const baseline = { ...previous };
    delete baseline.recentConversation;
    const patches = diffContext(baseline, data, '');
    context = patches.length
      ? `WEBRAD CONTEXT UPDATE (JSON Patch against the last context):\n${JSON.stringify(patches)}`
      : 'WEBRAD CONTEXT UNCHANGED.';
  } else {
    context = `WEBRAD PROJECT CONTEXT (replace the previous context in full):\n${JSON.stringify(data)}`;
  }
  const original =
    !previous && session.repairOf ? `\n\nOriginal user request:\n${session.repairOf}` : '';
  return `${codexProjectIdentity(session.data)}\n${context}\n\nUSER REQUEST:\n${session.request}${original}`;
}
