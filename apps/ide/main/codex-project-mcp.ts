import { createHash, randomUUID } from 'node:crypto';
import { createProjectComponentRegistry } from '@webrad/component-registry';
import type { ComponentNode, WebRadProject } from '@webrad/project-model';
import { z } from 'zod';
import { McpImageResult, ToolInputError, type ToolDefinition } from '../../mcp-server/protocol';
import type { CodexGenerateRequest, CodexPlan, CodexProposal } from '../shared/codex-contracts';
import { CodexPlanSchema } from '../shared/codex-schema';
import type { CodexCanvasCapture } from './codex-canvas';
import type { CodexAuthoringReference } from './codex-context';
import { codexSourceSnapshot, redactCodexData } from './codex-context-data';
import { codexComponentQuery } from './codex-document-focus';
import {
  codexProjectDocuments,
  codexSourceNames,
  publicComponent,
  publicDocument,
} from './codex-project-context';

const offset = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).default(0);
const reference = z.string().min(1).max(1024);
export const CODEX_CANVAS_TOOL = 'webrad_capture_canvas';
// Tool JSON is escaped again inside the MCP text block before the 96 KiB transport limit.
const DOCUMENT_DETAIL_BYTES = 38_000;

/** The last image in one live provider thread. Only its fingerprint is retained. */
export class CodexCanvasHistory {
  #last?: { digest: string; id: string; acknowledged: boolean };

  public clear(): void {
    this.#last = undefined;
  }

  public acknowledge(result: unknown): void {
    if (!this.#last || this.#last.acknowledged) return;
    const reply = z
      .object({ content: z.array(z.record(z.string(), z.unknown())) })
      .safeParse(result);
    if (!reply.success || !reply.data.content.some((block) => block.type === 'image')) return;
    const metadata = reply.data.content.find((block) => block.type === 'text')?.text;
    if (typeof metadata !== 'string') return;
    try {
      const parsed = z.object({ imageId: z.string() }).safeParse(JSON.parse(metadata));
      if (parsed.success && parsed.data.imageId === this.#last.id) this.#last.acknowledged = true;
    } catch {
      // Clients that omit the metadata can acknowledge the image ID on their next call.
    }
  }

  public identify(digest: string, previousImageId?: string, fresh = false) {
    if (!this.#last || this.#last.digest !== digest || fresh) {
      this.#last = { digest, id: randomUUID(), acknowledged: false };
    }
    if (previousImageId === this.#last.id) this.#last.acknowledged = true;
    return { imageId: this.#last.id, unchanged: this.#last.acknowledged && !fresh };
  }
}

function textPage(text: string, start: number, length = 10_000) {
  let end = Math.min(start + length, text.length);
  if (/^[\uDC00-\uDFFF]$/u.test(text.charAt(end))) end += 1;
  return { text: text.slice(start, end), nextOffset: end < text.length ? end : null };
}

function matchesComponent(node: ComponentNode, ref: string): boolean {
  return node.id === ref || node.name === ref;
}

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
  readAuthoringReference: () => CodexAuthoringReference,
  captureCanvas?: (overview?: boolean) => Promise<CodexCanvasCapture>,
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
    captureCanvas,
    readAuthoringReference,
  };
}

export type CodexProjectMcpSnapshot = ReturnType<typeof createCodexProjectMcpSnapshot>;

interface ProjectMcpTurn {
  readonly canvasHistory?: CodexCanvasHistory;
  readonly onCanvasResult?: (sentImage: boolean) => void;
  readonly snapshot: CodexProjectMcpSnapshot;
  readonly onProjectRead: () => void;
  readonly onDraftChecked?: (valid: boolean) => void;
  readonly onReviewAccepted?: (plan: CodexPlan) => string;
}

export function createCodexProjectMcpTools(active: () => ProjectMcpTurn | undefined) {
  const current = () => {
    const session = active();
    if (!session) throw new ToolInputError('There is no active WebRAD proposal request.');
    return session;
  };
  return [
    readTool(
      'webrad_get_project',
      'Confirm the current project, revision, active document and inventory counts. Use webrad_list_project_items for individual entries.',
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
          selectionCount: request.selection.length,
          documents: inventories.documents.length,
          sources: inventories.sources.length,
          styles: inventories.styles.length,
        };
      },
    ),
    readTool(
      CODEX_CANVAS_TOOL,
      'Inspect the visible Designer canvas. The default crop follows the request automatically. Use overview for page context, previousImageId to reuse an identical image, or fresh to request pixels again.',
      z.strictObject({
        overview: z.boolean().default(false),
        previousImageId: z.uuid().optional(),
        fresh: z.boolean().default(false),
      }),
      async ({ overview, previousImageId, fresh }) => {
        const session = current();
        const { request, captureCanvas } = session.snapshot;
        if (!captureCanvas) return { available: false, reason: 'Designer capture is unavailable.' };
        const capture = await captureCanvas(overview);
        if (!capture.available) return capture;
        const { data, mimeType, ...geometry } = capture;
        const metadata = {
          ...geometry,
          documentId: request.documentId,
          revision: request.revision,
        };
        const digest = createHash('sha256')
          .update(JSON.stringify([request.project.id, request.documentId, geometry]))
          .update(data, 'base64')
          .digest('hex');
        const { imageId, unchanged } = (session.canvasHistory ?? new CodexCanvasHistory()).identify(
          digest,
          previousImageId,
          fresh,
        );
        session.onCanvasResult?.(!unchanged);
        if (unchanged) return { ...metadata, imageId, unchanged };
        return new McpImageResult(data, mimeType, JSON.stringify({ ...metadata, imageId }));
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
      'Read a sanitized authored TypeScript source by path. Use query to jump to an exact substring. Continue at nextOffset without query.',
      z.strictObject({ file: reference, query: z.string().min(1).max(256).optional(), offset }),
      ({ file, query, offset: start }) => {
        const { request, sourcePaths, sanitizedSources } = current().snapshot;
        const source = sourcePaths.has(file) ? request.userSources[file] : undefined;
        if (source === undefined)
          throw new ToolInputError('Use an authored source path from the inventory.');
        let text = sanitizedSources.get(file);
        if (text === undefined) {
          text = codexSourceSnapshot(file, source);
          sanitizedSources.set(file, text);
        }
        const position = query === undefined ? start : text.indexOf(query, start);
        if (position === -1) return { file, match: false, nextOffset: null };
        return { file, offset: position, ...textPage(text, position, query ? 2_000 : undefined) };
      },
    ),
    readTool(
      'webrad_get_style',
      'Read an existing style by exact ID or name, including states and theme overrides. For large styles continue at nextOffset.',
      z.strictObject({ style: reference, offset }),
      ({ style, offset: start }) => {
        const { project } = current().snapshot;
        const found =
          project.styles.find(({ id }) => id === style) ??
          project.styles.find(({ name }) => name === style);
        if (!found) throw new ToolInputError('Use an existing style from the inventory.');
        const sanitized = redactCodexData(found);
        const text = JSON.stringify(sanitized);
        return start > 0 || Buffer.byteLength(text) > DOCUMENT_DETAIL_BYTES
          ? { style: found.id, ...textPage(text, start) }
          : sanitized;
      },
    ),
    readTool(
      'webrad_get_document',
      'Read a component tree by document ID. Use query for a compact list of matches by visible caption or name. Filter by exact component, parent, type or selection. Continue at nextOffset.',
      z.strictObject({
        documentId: reference,
        query: z.string().trim().min(1).max(256).optional(),
        component: reference.optional(),
        parent: reference.optional(),
        componentType: reference.optional(),
        selectedOnly: z.boolean().default(false),
        offset,
        limit: z.number().int().min(1).max(20).default(20),
      }),
      ({
        documentId,
        query,
        component,
        parent,
        componentType,
        selectedOnly,
        offset: start,
        limit,
      }) => {
        const { documents, registry, request } = current().snapshot;
        const document = documents.find(({ page }) => page.id === documentId);
        if (!document) throw new ToolInputError('Use a document ID from the inventory.');
        const nodes = document.page.components;
        const parentNode =
          parent === undefined ? undefined : nodes.find((node) => matchesComponent(node, parent));
        const selection = selectedOnly
          ? new Set(documentId === request.documentId ? request.selection : [])
          : undefined;
        const matchesQuery = query === undefined ? undefined : codexComponentQuery(query);
        const filtered = nodes.filter(
          (node) =>
            (!selection || selection.has(node.id)) &&
            (!matchesQuery || matchesQuery(node)) &&
            (!component || matchesComponent(node, component)) &&
            (!parent || node.parentId === parentNode?.id) &&
            (!componentType || node.type === componentType),
        );
        if (matchesQuery) {
          const { items, total, nextOffset } = pageOf(filtered, start, limit);
          return {
            documentId,
            items: items.map(({ id, name, type, parentId, props }) => ({
              id,
              name,
              type,
              parentId,
              labels: [...new Set([props.caption, props.title, props.text, props.placeholder])]
                .filter((value): value is string => typeof value === 'string' && value !== '')
                .map((value) => String(redactCodexData(value)).slice(0, 160)),
            })),
            total,
            nextOffset,
          };
        }
        let count = Math.min(limit, Math.max(0, filtered.length - start));
        for (;;) {
          const { items, total, nextOffset } = pageOf(filtered, start, count);
          const projection = publicDocument({ ...document.page, components: [...items] }, registry);
          if (Buffer.byteLength(JSON.stringify(projection)) <= DOCUMENT_DETAIL_BYTES)
            return { document: projection, total, nextOffset };
          if (count <= 1) break;
          count = Math.ceil(count / 2);
        }
        const { items, total, nextOffset } = pageOf(filtered, start, count);
        return {
          document: {
            id: documentId,
            name: document.page.name,
            rootComponentId: document.page.rootComponentId,
            components: items.map(({ id, name, type, parentId, bounds, layout, styleId }) => ({
              id,
              name,
              type,
              parentId,
              bounds,
              layout,
              styleId,
            })),
          },
          total,
          nextOffset,
          coverage: 'structure; use webrad_read_component for the full public component',
        };
      },
    ),
    readTool(
      'webrad_read_component',
      'Read the complete sanitized public JSON of one component by ID/name, in text pages. Continue at nextOffset.',
      z.strictObject({ documentId: reference, component: reference, offset }),
      ({ documentId, component, offset: start }) => {
        const { documents, registry } = current().snapshot;
        const node = documents
          .find(({ page }) => page.id === documentId)
          ?.page.components.find((item) => matchesComponent(item, component));
        if (!node) throw new ToolInputError('Use a component from the requested document.');
        return { id: node.id, ...textPage(JSON.stringify(publicComponent(node, registry)), start) };
      },
    ),
    readTool(
      'webrad_read_reference',
      'Read the current authoring reference in pages. Filter catalog by componentType, or search for an exact substring with query. Continue at nextOffset without query.',
      z.strictObject({
        section: z.enum([
          'catalog',
          'activeInstanceTypes',
          'activePropertyRestrictions',
          'navigationTypes',
          'styleProperties',
          'publicRuntimeApi',
          'projectMetadata',
        ]),
        componentType: reference.optional(),
        query: z.string().min(1).max(256).optional(),
        offset,
      }),
      ({ section, componentType, query, offset: start }) => {
        const authoringReference = current().snapshot.readAuthoringReference();
        if (componentType && section !== 'catalog')
          throw new ToolInputError('componentType is a filter for the catalog section.');
        const value =
          section === 'catalog' && componentType
            ? authoringReference.catalog.filter((definition) => definition.type === componentType)
            : section === 'publicRuntimeApi'
              ? authoringReference.publicRuntimeApi.declarations
              : authoringReference[section];
        const text = typeof value === 'string' ? value : JSON.stringify(value);
        const position = query === undefined ? start : text.indexOf(query, start);
        if (position === -1) return { section, match: false, nextOffset: null };
        return {
          section,
          offset: position,
          ...textPage(text, position, query ? 2_000 : undefined),
        };
      },
    ),
    readTool(
      'webrad_check_proposal',
      'Review a complete proposal (summary, operations, styles, methods) as JSON text. A successful check returns a reviewedProposalId for the final response. This does not apply edits or run the app.',
      z.strictObject({ proposalJson: z.string().min(1).max(1_500_000) }),
      async ({ proposalJson }) => {
        const turn = current();
        let value: unknown;
        try {
          value = JSON.parse(proposalJson);
        } catch {
          turn.onDraftChecked?.(false);
          throw new ToolInputError('The draft proposal must be valid JSON.');
        }
        const result = CodexPlanSchema.safeParse(value);
        if (!result.success) {
          turn.onDraftChecked?.(false);
          return {
            valid: false,
            diagnostics: result.error.issues.slice(0, 8).map(({ path, message }) => ({
              path: path.map(String).join('.'),
              message: message.slice(0, 500),
            })),
          };
        }
        const proposal = await turn.snapshot.reviewPlan(result.data);
        const valid = proposal.diagnostics.length === 0;
        turn.onDraftChecked?.(valid);
        return {
          valid,
          reviewedProposalId: valid ? turn.onReviewAccepted?.(proposal.plan) : undefined,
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
