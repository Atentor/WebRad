import {
  componentPackageSpecifier,
  createProjectComponentRegistry,
  resetComponentStyleOverrides,
} from '@webrad/component-registry';
import { RemoveComponentCommand } from '@webrad/designer';
import {
  bindComponentEvent,
  createComponentStyle,
  menuSourcePath,
  pageClassName,
  parseComponentStyle,
  parseProject,
  portableFileNameKey,
  projectSourceFilePath,
  COMPONENT_STYLE_PROPERTY_DEFINITIONS,
  type ComponentNode,
  type ComponentStyleModel,
  type PageModel,
  type WebRadProject,
} from '@webrad/project-model';
import { applyAssistantMethods } from '@webrad/language';
import type { CodexPlan, CodexProposal } from './codex-contracts';
import {
  addDocumentComponent,
  assertDocumentPropertyValue,
  resolveDocumentProperty,
  setDocumentProperty,
} from './component-edits';
import {
  assertNoCodexPrivatePlaceholder,
  readCodexJsonValue,
  readCodexPropertyValue,
} from './codex-values';

export class CodexStyleReferenceError extends Error {}

export function codexDocument(
  project: WebRadProject,
  id: string,
): {
  page: PageModel;
  kind: CodexProposal['documentKind'];
  sourcePath: string;
} {
  const page = project.pages.find((item) => item.id === id);
  if (page) return { page, kind: 'page', sourcePath: `pages/${page.name}.ts` };
  const reusable = project.reusableElements.find((item) => item.id === id);
  if (reusable)
    return { page: reusable, kind: 'reusable', sourcePath: `reusables/${reusable.name}.ts` };
  const menu = project.menus?.find((item) => item.id === id);
  if (menu) return { page: menu, kind: 'menu', sourcePath: menuSourcePath(menu) };
  throw new Error('Open a visual document before asking Codex to edit it.');
}

export function replaceCodexDocument(
  project: WebRadProject,
  page: PageModel,
  kind: CodexProposal['documentKind'],
  styles: readonly ComponentStyleModel[],
): WebRadProject {
  const collection = kind === 'page' ? 'pages' : kind === 'menu' ? 'menus' : 'reusableElements';
  return parseProject({
    ...project,
    [collection]: project[collection]?.map((document) =>
      document.id === page.id ? page : document,
    ),
    styles,
  });
}

export function prepareCodexEdits(
  project: WebRadProject,
  documentId: string,
  sources: Readonly<Record<string, string>>,
  plan: CodexPlan,
): Omit<CodexProposal, 'requestId' | 'baseRevision' | 'diagnostics'> & {
  candidate: WebRadProject;
} {
  const document = codexDocument(project, documentId);
  const componentRegistry = createProjectComponentRegistry(project.packages);
  let page = document.page;
  const styles = [...project.styles];
  const stylesByName = new Map(styles.map((style) => [portableFileNameKey(style.name), style]));
  const createdStyles: ComponentStyleModel[] = [];
  const changes: string[] = [];
  for (const style of plan.styles) {
    assertNoCodexPrivatePlaceholder(style.name, 'style name');
    const definition = componentRegistry.require(style.componentType);
    if (
      !definition.visual ||
      definition.supportsStyles === false ||
      definition.type === 'WebHtml'
    ) {
      throw new Error(`${style.componentType} does not accept native visual styles.`);
    }
    const base = createComponentStyle(style.name, style.componentType);
    const states = readCodexJsonValue(style.statesJson, `style "${style.name}"`);
    const created = parseComponentStyle({
      ...base,
      states: { ...base.states, ...objectValue(states) },
    });
    for (const [state, properties] of Object.entries(created.states)) {
      for (const name of Object.keys(properties)) {
        const property = COMPONENT_STYLE_PROPERTY_DEFINITIONS.find((item) => item.name === name);
        if (
          !property ||
          (property.componentTypes && !property.componentTypes.includes(created.componentType)) ||
          (property.stateNames && !property.stateNames.some((item) => item === state))
        ) {
          throw new Error(
            `Style property "${name}" is not supported for ${created.componentType} in ${state}.`,
          );
        }
      }
    }
    const nameKey = portableFileNameKey(created.name);
    const existing = stylesByName.get(nameKey);
    const statesSignature = JSON.stringify(created.states);
    const sameDesign = (candidate: ComponentStyleModel) =>
      candidate.componentType === created.componentType &&
      candidate.themeOverrides === undefined &&
      JSON.stringify(candidate.states) === statesSignature;
    if (existing && !sameDesign(existing)) {
      throw new CodexStyleReferenceError(
        `Style “${existing.name}” already exists for ${existing.componentType}. ` +
          'Style names are project-wide. Reuse the existing style by ID when it fits, or choose a distinct name for the new design.',
      );
    }
    const equivalent = existing ?? styles.find(sameDesign);
    if (equivalent) {
      stylesByName.set(nameKey, equivalent);
      continue;
    }
    styles.push(created);
    stylesByName.set(nameKey, created);
    createdStyles.push(created);
    changes.push(`Create ${style.componentType} style “${style.name}”`);
  }
  const resolve = (name: string): ComponentNode => {
    const node =
      name === '$root'
        ? page.components.find((item) => item.id === page.rootComponentId)
        : page.components.find((item) => item.id === name || item.name === name);
    if (!node) throw new Error(`Component "${name}" was not found.`);
    if (node.type === 'WebHtml')
      throw new Error('Codex cannot author embedded HTML; use the native component catalog.');
    return node;
  };
  const replaceNode = (node: ComponentNode): void => {
    page = {
      ...page,
      components: page.components.map((item) => (item.id === node.id ? node : item)),
    };
  };
  for (const [operationIndex, operation] of plan.operations.entries()) {
    if (operation.kind === 'add') {
      const definition = componentRegistry.require(operation.componentType);
      if (['WebPage', 'WebHtml'].includes(definition.type))
        throw new Error(`Codex cannot insert ${definition.type}.`);
      const parent = resolve(operation.parent);
      const added = addDocumentComponent(
        page,
        styles,
        operation.componentType,
        parent,
        {
          name: operation.name,
          x: operation.x,
          y: operation.y,
          width: operation.width,
          height: operation.height,
        },
        componentRegistry,
      );
      page = added.page;
      const { node } = added;
      changes.push(`Add ${definition.displayName} “${node.name}” to ${parent.name}`);
      continue;
    }
    const node = resolve(operation.component);
    const definition = componentRegistry.require(node.type);
    switch (operation.kind) {
      case 'property': {
        const registered = definition.properties.find((item) => item.name === operation.property);
        if (!registered) throw new Error(`${node.type}.${operation.property} is not registered.`);
        const property = resolveDocumentProperty(page, node, registered);
        const value = readCodexPropertyValue(
          property,
          operation.valueJson,
          `${node.name}.${operation.property}`,
          operationIndex,
        );
        page = setDocumentProperty(page, node, property, value);
        changes.push(`Set ${node.name}.${operation.property}`);
        break;
      }
      case 'layout': {
        const source = operation.section === 'container' ? 'layout-container' : 'layout-item';
        const property = definition.properties.find(
          (item) => item.source === source && item.name === operation.property,
        );
        if (!property)
          throw new Error(
            `${operation.section}.${operation.property} is not registered for ${node.type}.`,
          );
        const value = readCodexPropertyValue(
          property,
          operation.valueJson,
          `${node.name}.${operation.property}`,
          operationIndex,
        );
        page = setDocumentProperty(
          page,
          node,
          resolveDocumentProperty(page, node, property),
          value,
        );
        changes.push(`Adjust ${node.name} layout: ${operation.property}`);
        break;
      }
      case 'bounds': {
        for (const coordinate of ['x', 'y', 'width', 'height'] as const) {
          if (operation[coordinate] === node.bounds[coordinate]) continue;
          const property = definition.properties.find(
            (item) => item.source === 'bounds' && item.name === coordinate,
          );
          if (!property) {
            throw new Error(`The active layout controls ${node.name}.${coordinate}.`);
          }
          assertDocumentPropertyValue(
            node,
            resolveDocumentProperty(page, node, property),
            operation[coordinate],
          );
        }
        replaceNode({
          ...node,
          bounds: {
            x: operation.x,
            y: operation.y,
            width: operation.width,
            height: operation.height,
          },
        });
        if (node.id === page.rootComponentId)
          page = { ...page, width: operation.width, height: operation.height };
        changes.push(`Move or resize ${node.name}`);
        break;
      }
      case 'remove':
        if (node.id === page.rootComponentId)
          throw new Error('Codex cannot remove the document root.');
        page = new RemoveComponentCommand([node.id]).execute(page);
        changes.push(`Remove ${node.name} and its children`);
        break;
      case 'style': {
        const style =
          operation.style === null
            ? undefined
            : (styles.find((item) => item.id === operation.style) ??
              stylesByName.get(portableFileNameKey(operation.style)));
        if (operation.style !== null && style?.componentType !== node.type) {
          throw new CodexStyleReferenceError(
            `No compatible style “${operation.style}” exists for ${node.name} (${node.type}). ` +
              'Use an existing style of that component type or declare it in the proposal.',
          );
        }
        const { styleId: previousStyle, ...unstyled } = node;
        void previousStyle;
        replaceNode({
          ...unstyled,
          props: resetComponentStyleOverrides(node.props),
          ...(style ? { styleId: style.id } : {}),
        });
        changes.push(`Apply ${style?.name ?? 'no style'} to ${node.name}`);
        break;
      }
      case 'event': {
        const events =
          definition.eventsForNode?.(node, {
            document: page,
            reusableElements: project.reusableElements,
          }) ?? definition.events;
        if (!events.some((event) => event.name === operation.event))
          throw new Error(`${node.type}.${operation.event} is not a registered event.`);
        page = bindComponentEvent(page, node.id, operation.event, operation.method);
        changes.push(`Bind ${node.name}.${operation.event} to ${operation.method}`);
        break;
      }
    }
  }
  const sourceBefore = sources[document.sourcePath];
  if (sourceBefore === undefined)
    throw new Error('Save or reopen the document to restore its authored TypeScript source.');
  const allowedTypeImports = new Set([
    `./${page.name}.generated`,
    ...componentRegistry
      .list()
      .filter((definition) => definition.packageRuntime !== undefined)
      .map((definition) => componentPackageSpecifier(definition.type)),
    ...(project.sourceFiles ?? []).map((file) => `../${projectSourceFilePath(file).slice(0, -3)}`),
  ]);
  const sourceAfter = applyAssistantMethods(sourceBefore, pageClassName(page.name), plan.methods, {
    allowedTypeImports,
  });
  if (sourceAfter !== sourceBefore) {
    changes.push(...plan.methods.map((method) => `Write typed method ${method.name}`));
  }
  const candidate = replaceCodexDocument(project, page, document.kind, styles);
  const canonical = codexDocument(candidate, page.id).page;
  if (
    createdStyles.length === 0 &&
    sourceAfter === sourceBefore &&
    JSON.stringify(canonical) === JSON.stringify(document.page)
  ) {
    changes.length = 0;
  }
  return {
    projectId: project.id,
    documentId,
    documentKind: document.kind,
    summary: plan.summary,
    changes,
    plan,
    page: canonical,
    styles: createdStyles,
    sourcePath: document.sourcePath,
    sourceBefore,
    sourceAfter,
    candidate,
  };
}

function objectValue(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Style states must be a JSON object.');
  return Object.fromEntries(Object.entries(value));
}
