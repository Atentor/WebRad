import { createProjectComponentRegistry } from '@webrad/component-registry';
import type { WebRadProject } from '@webrad/project-model';
import { z } from 'zod';
import { ToolInputError, type ToolDefinition } from '../../mcp-server/protocol';
import type { CodexGenerateRequest, CodexPlan, CodexProposal } from '../shared/codex-contracts';
import { CodexPlanSchema } from '../shared/codex-schema';
import { codexSourceSnapshot, redactCodexData } from './codex-context-data';
import { codexProjectDocuments, codexSourceNames, publicDocument } from './codex-project-context';

const offset = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).default(0);
const reference = z.string().min(1).max(1024);

function readTool<T extends z.ZodType>(
  name: string,
  description: string,
  schema: T,
  read: (args: z.output<T>) => unknown,
): ToolDefinition {
  return {
    name,
    description,
    inputSchema: z.toJSONSchema(schema, { io: 'input' }),
    readOnly: true,
    handler: async (args) => {
      const parsed = schema.safeParse(args);
      if (!parsed.success)
        throw new ToolInputError('Invalid WebRAD tool arguments. Check the schema.');
      return read(parsed.data);
    },
  };
}

function pageOf<T>(items: readonly T[], start: number, count: number) {
  return {
    items: items.slice(start, start + count),
    total: items.length,
    nextOffset: start + count < items.length ? start + count : null,
  };
}

export function createCodexProjectMcpSnapshot(
  request: CodexGenerateRequest,
  project: WebRadProject,
  reviewPlan: (plan: CodexPlan) => Promise<CodexProposal>,
) {
  const documents = codexProjectDocuments(project);
  const sourceNames = codexSourceNames(request.userSources);
  const sourcePaths = new Set(sourceNames);
  const sanitizedSources = new Map<string, string>();
  const registry = createProjectComponentRegistry(project.packages);
  const inventories = {
    documents: documents.map(({ page, kind, sourcePath }) => ({
      id: page.id,
      name: page.name,
      kind,
      sourcePath,
    })),
    sources: sourceNames,
    styles: project.styles.map(({ id, name, componentType, preset }) => ({
      id,
      name,
      componentType,
      preset,
    })),
  };

  return {
    request,
    project,
    documents,
    sourcePaths,
    sanitizedSources,
    registry,
    inventories,
    reviewPlan,
  };
}

export type CodexProjectMcpSnapshot = ReturnType<typeof createCodexProjectMcpSnapshot>;

export function createCodexProjectMcpTools(
  active: () => { snapshot: CodexProjectMcpSnapshot; onProjectRead: () => void } | undefined,
) {
  const current = () => {
    const session = active();
    if (!session) throw new ToolInputError('There is no active WebRAD proposal request.');
    return session;
  };
  return [
    readTool(
      'webrad_get_project',
      'Read the current WebRAD project, active document and initial inventories. Call this before proposing changes.',
      z.strictObject({}),
      () => {
        const { snapshot, onProjectRead } = current();
        const { project, request, inventories } = snapshot;
        onProjectRead();
        return {
          id: project.id,
          name: project.name,
          revision: request.revision,
          activeDocument: inventories.documents.find(({ id }) => id === request.documentId),
          documents: pageOf(inventories.documents, 0, 20),
          sources: pageOf(inventories.sources, 0, 20),
          styles: pageOf(inventories.styles, 0, 20),
        };
      },
    ),
    readTool(
      'webrad_list_project_items',
      'Find existing styles, authored TypeScript files or documents. Match names or paths; paginate with nextOffset.',
      z.strictObject({
        section: z.enum(['documents', 'sources', 'styles']),
        query: z.string().max(256).optional(),
        componentType: reference.optional(),
        offset,
      }),
      ({ section, query, componentType, offset: start }) => {
        const { inventories } = current().snapshot;
        const term = query?.trim().toLowerCase() ?? '';
        if (section === 'sources') {
          return pageOf(
            inventories.sources.filter((file) => file.toLowerCase().includes(term)),
            start,
            50,
          );
        }
        if (section === 'styles')
          return pageOf(
            inventories.styles.filter(
              (style) =>
                (!componentType || style.componentType === componentType) &&
                style.name.toLowerCase().includes(term),
            ),
            start,
            50,
          );
        return pageOf(
          inventories.documents.filter(
            ({ name, sourcePath }) =>
              name.toLowerCase().includes(term) || sourcePath.toLowerCase().includes(term),
          ),
          start,
          50,
        );
      },
    ),
    readTool(
      'webrad_read_source',
      'Read a sanitized, authored TypeScript source by its exact inventory path. Continue at nextOffset for more text.',
      z.strictObject({ file: reference, offset }),
      ({ file, offset: start }) => {
        const { request, sourcePaths, sanitizedSources } = current().snapshot;
        const source = sourcePaths.has(file) ? request.userSources[file] : undefined;
        if (source === undefined)
          throw new ToolInputError('Use an authored source path from the inventory.');
        let text = sanitizedSources.get(file);
        if (text === undefined) {
          text = codexSourceSnapshot(file, source);
          sanitizedSources.set(file, text);
        }
        let end = Math.min(start + 12_000, text.length);
        // Keep UTF-16 surrogate pairs together across pages.
        if (/^[\uDC00-\uDFFF]$/u.test(text.charAt(end))) end += 1;
        return { file, text: text.slice(start, end), nextOffset: end < text.length ? end : null };
      },
    ),
    readTool(
      'webrad_get_style',
      'Read an existing style by its exact ID or name, including supported states and theme overrides.',
      z.strictObject({ style: reference }),
      ({ style }) => {
        const { project } = current().snapshot;
        const found =
          project.styles.find(({ id }) => id === style) ??
          project.styles.find(({ name }) => name === style);
        if (!found) throw new ToolInputError('Use an existing style from the inventory.');
        return redactCodexData(found);
      },
    ),
    readTool(
      'webrad_get_document',
      'Read registered components from a page, reusable component or menu by document ID. Continue at nextOffset.',
      z.strictObject({
        documentId: reference,
        offset,
        limit: z.number().int().min(1).max(20).default(20),
      }),
      ({ documentId, offset: start, limit }) => {
        const { documents, registry } = current().snapshot;
        const document = documents.find(({ page }) => page.id === documentId);
        if (!document) throw new ToolInputError('Use a document ID from the inventory.');
        const { items, total, nextOffset } = pageOf(document.page.components, start, limit);
        return {
          document: publicDocument({ ...document.page, components: [...items] }, registry),
          total,
          nextOffset,
        };
      },
    ),
    readTool(
      'webrad_check_proposal',
      'Run the WebRAD proposal review, including strict TypeScript and event bindings. Pass the complete proposal as JSON text. This does not apply edits or run the app.',
      z.strictObject({ proposalJson: z.string().min(1).max(1_500_000) }),
      async ({ proposalJson }) => {
        const { reviewPlan } = current().snapshot;
        let value: unknown;
        try {
          value = JSON.parse(proposalJson);
        } catch {
          throw new ToolInputError('The draft proposal must be valid JSON.');
        }
        const result = CodexPlanSchema.safeParse(value);
        if (!result.success) {
          return {
            valid: false,
            diagnostics: result.error.issues.slice(0, 8).map(({ path, message }) => ({
              path: path.map(String).join('.'),
              message: message.slice(0, 500),
            })),
          };
        }
        const proposal = await reviewPlan(result.data);
        return {
          valid: proposal.diagnostics.length === 0,
          changes: proposal.changes.length,
          diagnostics: proposal.diagnostics.slice(0, 8).map(({ file, line, message, repair }) => ({
            file,
            line,
            message: message.slice(0, 800),
            repair,
          })),
        };
      },
    ),
  ] as const;
}
