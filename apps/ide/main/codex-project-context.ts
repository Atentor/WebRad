import {
  createProjectComponentRegistry,
  getComponentInternalProperties,
  type ComponentRegistry,
} from '@webrad/component-registry';
import {
  DEFAULT_COMPONENT_LAYOUT,
  menuSourcePath,
  type ComponentNode,
  type PageModel,
  type WebRadProject,
} from '@webrad/project-model';
import type { CodexContextSummary, CodexGenerateRequest } from '../shared/codex-contracts';
import { codexDocument } from '../shared/codex-project-edits';
import { codexSourceOutline, codexSourceSnapshot, redactCodexData } from './codex-context-data';
import { codexContextNodes, codexFocusIds } from './codex-document-focus';

export const CODEX_INPUT_LIMIT = 1_048_576;

function publicNode(node: ComponentNode, registry: ComponentRegistry): ComponentNode {
  const definition = registry.get(node.type);
  const internal = new Set(
    definition ? getComponentInternalProperties(definition).map((property) => property.name) : [],
  );
  return {
    ...node,
    props: Object.fromEntries(Object.entries(node.props).filter(([key]) => !internal.has(key))),
  };
}

export function publicComponent(node: ComponentNode, registry: ComponentRegistry): unknown {
  return redactCodexData(publicNode(node, registry));
}

export function publicDocument(document: PageModel, registry: ComponentRegistry): unknown {
  return redactCodexData({
    ...document,
    components: document.components.map((node) => publicNode(node, registry)),
  });
}

export function codexProjectMetadata(project: WebRadProject) {
  return {
    packages: project.packages?.dependencies ?? {},
    assets: (project.assets ?? []).map(({ id, fileName, mediaType, base64 }) => ({
      id,
      fileName,
      mediaType,
      encodedCharacters: base64.length,
    })),
    settings: {
      applicationName: project.settings.applicationName,
      description: project.settings.applicationDescription,
      locale: project.settings.locale,
      timeZone: project.settings.timeZone,
      routingMode: project.settings.routingMode,
      routingBasePath: project.settings.routingBasePath,
      themes: project.settings.themes,
      environment: project.settings.environment,
      environmentVariables: project.settings.environmentVariables.map(({ name }) => ({ name })),
      restGo: redactCodexData({
        enabled: project.settings.restGo.enabled,
        baseUrl: project.settings.restGo.baseUrl,
        apiVersion: project.settings.restGo.apiVersion,
        defaultDatabase: project.settings.restGo.defaultDatabase,
      }),
    },
  };
}

function jsonBytes(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value));
}

function inlineValue<T>(value: T, budget: number): T | undefined {
  return jsonBytes(value) <= budget ? value : undefined;
}

/** Layout fields omitted here have the model's standard fixed-layout defaults. */
function overrides<T extends object>(layout: T, defaults: Readonly<T>) {
  const changed = Object.entries(layout).filter(
    ([key, value]) => value !== defaults[key as keyof T],
  );
  return changed.length > 0 ? Object.fromEntries(changed) : undefined;
}

function describeComponent(node: ComponentNode, registry: ComponentRegistry) {
  const { props } = publicNode(node, registry);
  const captions = Object.fromEntries(
    ['caption', 'title', 'text', 'placeholder']
      .filter((key) => typeof props[key] === 'string' && props[key] !== '')
      .map((key) => [key, String(redactCodexData(props[key])).slice(0, 140)]),
  );
  const events = Object.fromEntries(Object.entries(node.events).filter(([, handler]) => handler));
  return {
    name: node.name,
    type: node.type,
    parentId: node.parentId,
    bounds: node.bounds,
    container: overrides(node.layout.container, DEFAULT_COMPONENT_LAYOUT.container),
    item: overrides(node.layout.item, DEFAULT_COMPONENT_LAYOUT.item),
    styleId: node.styleId,
    captions: Object.keys(captions).length > 0 ? captions : undefined,
    events: Object.keys(events).length > 0 ? inlineValue(redactCodexData(events), 500) : undefined,
    childCount: node.children.length || undefined,
  };
}

export function codexProjectDocuments(project: WebRadProject) {
  return [
    ...project.pages.map((page) => ({ page, kind: 'page', sourcePath: `pages/${page.name}.ts` })),
    ...project.reusableElements.map((page) => ({
      page,
      kind: 'reusable',
      sourcePath: `reusables/${page.name}.ts`,
    })),
    ...(project.menus ?? []).map((page) => ({
      page,
      kind: 'menu',
      sourcePath: menuSourcePath(page),
    })),
  ];
}

export function codexSourceNames(sources: Readonly<Record<string, string>>): string[] {
  return Object.keys(sources)
    .filter(
      (name) =>
        (name.endsWith('.ts') || name.endsWith('.tsx')) &&
        !name.endsWith('.generated.ts') &&
        !name.endsWith('.generated.d.ts') &&
        !name.includes('\\') &&
        !name.startsWith('/') &&
        !name.includes(':') &&
        !name.split('/').some((part) => part === '..' || part === 'node_modules') &&
        !name.includes('\0'),
    )
    .sort();
}

/** All context comes from the current in-memory project snapshot, not disk. */
export function buildProjectContext(request: CodexGenerateRequest, project: WebRadProject) {
  const { page, kind, sourcePath } = codexDocument(project, request.documentId);
  const source = request.userSources[sourcePath];
  if (source === undefined) {
    throw new Error(
      'The active document has no authored source. Save or reopen it before using Codex.',
    );
  }

  const focusIds = codexFocusIds(request, page);
  const registry = createProjectComponentRegistry(project.packages);
  const details: [string, ReturnType<typeof describeComponent>][] = [];
  const stylesInScope = new Set<string>();
  let remaining = 16_000;
  for (const node of codexContextNodes(page, focusIds)) {
    const detail = describeComponent(node, registry);
    const bytes = jsonBytes(node.id) + jsonBytes(detail) + 2;
    if (bytes > remaining) continue;
    details.push([node.id, detail]);
    if (node.styleId) stylesInScope.add(node.styleId);
    remaining -= bytes;
    if (details.length >= 32) break;
  }
  const codeRequest =
    /\b(?:typescript|code|c[oó]digo|events?|eventos?|handler|m[eé]todo|method|function|fun[çc][aã]o|onclick|onchange)\b/iu.test(
      request.prompt,
    );
  let authoredSource: string | undefined;
  let coverage: 'full' | 'outline' | 'omitted' = 'omitted';
  if (codeRequest && source.length <= 32_000) {
    const text = codexSourceSnapshot(sourcePath, source);
    authoredSource = inlineValue(text, 4_000);
    if (authoredSource !== undefined) coverage = 'full';
    else {
      authoredSource = inlineValue(codexSourceOutline(sourcePath, text), 2_000);
      if (authoredSource !== undefined) coverage = 'outline';
    }
  }
  const documentCount =
    project.pages.length + project.reusableElements.length + (project.menus?.length ?? 0);
  const sourceCount = codexSourceNames(request.userSources).length;
  const styles = project.styles
    .filter((style) => stylesInScope.has(style.id))
    .map(({ id, name, componentType }) => ({ id, name, componentType }));
  const data = {
    project: { id: inlineValue(project.id, 2_048), name: inlineValue(project.name, 2_048) },
    activeDocument: {
      id: page.id,
      name: inlineValue(page.name, 2_048),
      kind,
      width: page.width,
      height: page.height,
      rootComponentId: inlineValue(page.rootComponentId, 2_048),
      componentCount: page.components.length,
    },
    revision: request.revision,
    sourcePath: inlineValue(sourcePath, 4_096),
    focusIds: inlineValue(focusIds, 4_096),
    components: Object.fromEntries(details),
    styles: inlineValue(styles, 2_000),
    authoredSource,
    activeSourceCoverage: coverage,
    recentConversation: request.conversation
      .filter((entry) => !entry.disposition)
      .map(({ role, text }) => ({ role, text: String(redactCodexData(text)).slice(0, 600) })),
    reviewFeedback: request.conversation
      .flatMap((entry) => entry.diagnostics ?? [])
      .slice(-5)
      .map((item) => String(redactCodexData(item)).slice(0, 500)),
    conversationDecisions: request.conversation
      .filter((entry) => entry.disposition)
      .map((entry) => ({
        summary: String(redactCodexData(entry.text)).slice(0, 200),
        disposition: entry.disposition,
      })),
  };
  const summary: CodexContextSummary = {
    documents: documentCount,
    sources: sourceCount,
    fullSources: Number(coverage === 'full'),
    summarizedSources: Number(coverage === 'outline'),
    omittedSources: sourceCount - Number(coverage !== 'omitted'),
    summarizedDocuments: 1,
    omittedDocuments: documentCount - 1,
    assets: project.assets?.length ?? 0,
    characters: JSON.stringify(data).length,
    limited: true,
  };
  return { data, summary, focusIds };
}
