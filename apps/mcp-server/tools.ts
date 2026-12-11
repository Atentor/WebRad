import path from 'node:path';
import {
  componentRegistry,
  createProjectComponentRegistry,
  getComponentInternalProperties,
} from '@webrad/component-registry';
import { checkProjectTypes, type CompileDiagnostic } from '@webrad/compiler';
import { RemoveComponentCommand } from '@webrad/designer';
import type { ComponentNode, PageModel, WebRadProject } from '@webrad/project-model';
import type { ProjectSession } from '../ide/shared/contracts';
import { loadProjectFiles, updateProjectComponentDocument } from '../ide/main/project-files';
import {
  addDocumentComponent,
  isWritableDocumentProperty,
  resolveDocumentProperty,
  setDocumentProperty,
} from '../ide/shared/component-edits';
import { ToolInputError, type ToolDefinition } from './protocol';

type Args = Readonly<Record<string, unknown>>;

function text(args: Args, key: string): string {
  const value = args[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new ToolInputError(`"${key}" must be a non-empty string.`);
  }
  return value;
}

function optionalText(args: Args, key: string): string | undefined {
  return args[key] === undefined ? undefined : text(args, key);
}

function projectFileArg(args: Args): string {
  const file = text(args, 'projectFile');
  if (!path.isAbsolute(file) || path.extname(file).toLowerCase() !== '.wrproj') {
    throw new ToolInputError('"projectFile" must be an absolute path to a .wrproj file.');
  }
  return file;
}

const documentCollections = ['pages', 'reusableElements', 'menus'] as const;

function findDocument(project: WebRadProject, key: string) {
  const documents = documentCollections.flatMap((collection) =>
    (project[collection] ?? []).map((page) => ({ collection, page })),
  );
  const exact = documents.find(({ page }) => page.id === key);
  if (exact) return exact;
  const matches = documents.filter(({ page }) => page.name === key);
  if (matches.length > 1) {
    throw new ToolInputError(`More than one document is named "${key}". Use its ID.`);
  }
  const match = matches[0];
  if (!match) {
    throw new ToolInputError(
      `Document "${key}" not found. Available: ${documents.map(({ page }) => page.name).join(', ')}.`,
    );
  }
  return match;
}

function diagnosticLines(diagnostics: readonly CompileDiagnostic[]): readonly string[] {
  return diagnostics.map((d) => {
    const where =
      d.file === undefined ? '' : ` ${d.file}${d.line === undefined ? '' : `:${String(d.line)}`}`;
    return `${d.category}${where}: ${d.message}`;
  });
}

function check(session: ProjectSession, project: WebRadProject) {
  return checkProjectTypes(project, {
    userSources: session.userSources,
    packageRoot: session.rootPath,
  });
}

function diagnosticKey(diagnostic: CompileDiagnostic, project: WebRadProject): string {
  // Use model IDs at array positions so removing a preceding sibling does not rename an error.
  let cursor: unknown = project;
  const stablePath = diagnostic.path?.map((segment) => {
    const enteredArray = Array.isArray(cursor);
    cursor =
      cursor !== null && typeof cursor === 'object' && Object.hasOwn(cursor, segment)
        ? Reflect.get(cursor, segment)
        : undefined;
    if (enteredArray && cursor !== null && typeof cursor === 'object' && 'id' in cursor) {
      return cursor.id;
    }
    return segment;
  });
  return JSON.stringify([
    diagnostic.source,
    diagnostic.code,
    diagnostic.message,
    diagnostic.file,
    diagnostic.line,
    diagnostic.column,
    stablePath,
  ]);
}

function publicProperties(type: string, registry = componentRegistry) {
  const definition = registry.require(type);
  const internal = new Set(getComponentInternalProperties(definition).map((p) => p.name));
  return definition.properties.filter((property) => !internal.has(property.name));
}

function describeComponent(type: string, registry = componentRegistry) {
  const definition = registry.require(type);
  return {
    type: definition.type,
    displayName: definition.displayName,
    category: definition.palette.category,
    visual: definition.visual,
    canHaveChildren: definition.canHaveChildren,
    defaultEvent: definition.defaultEvent,
    properties: publicProperties(type, registry).map((property) => ({
      name: property.name,
      type: property.type,
      source: property.source ?? 'props',
      options: property.options,
      description: property.description,
      readOnly: !isWritableDocumentProperty(property),
      nullable: property.nullable,
      default: Object.hasOwn(definition.defaults, property.name)
        ? definition.defaults[property.name]
        : property.defaultValue,
    })),
    events: definition.events.map((event) => ({
      name: event.name,
      description: event.description,
      eventType: event.eventType,
    })),
  };
}

/** Apply an edit only when the resulting project can be checked and introduces no new errors. */
function applyToDocument(
  args: Args,
  edit: (page: PageModel, project: WebRadProject) => { page: PageModel; result: unknown },
): Promise<unknown> {
  return updateProjectComponentDocument(projectFileArg(args), (session) => {
    const { page, collection } = findDocument(session.project, text(args, 'document'));
    const updated = edit(page, session.project);
    const project = {
      ...session.project,
      [collection]: session.project[collection]?.map((item) =>
        item.id === page.id ? updated.page : item,
      ),
    };
    const after = check(session, project);
    const errors = after.diagnostics.filter((item) => item.category === 'error');
    if (errors.length > 0) {
      const cannotTypeCheck = errors.some(
        (item) => item.source === 'model' || item.source === 'registry',
      );
      const before = new Map<string, number>();
      for (const diagnostic of check(session, session.project).diagnostics) {
        if (diagnostic.category !== 'error') continue;
        const key = diagnosticKey(diagnostic, session.project);
        before.set(key, (before.get(key) ?? 0) + 1);
      }
      const newErrors = errors.filter((diagnostic) => {
        const key = diagnosticKey(diagnostic, project);
        const previous = before.get(key) ?? 0;
        if (previous === 0) return true;
        before.set(key, previous - 1);
        return false;
      });
      if (newErrors.length > 0 || cannotTypeCheck) {
        const reported = cannotTypeCheck ? errors : newErrors;
        throw new ToolInputError(
          `Not saved. Resolve these errors before applying the change:\n${diagnosticLines(reported).join('\n')}`,
        );
      }
    }
    return {
      project,
      documentId: page.id,
      result: {
        saved: true,
        result: updated.result,
        diagnostics: diagnosticLines(after.diagnostics),
      },
    };
  });
}

function findNode(page: PageModel, id: string): ComponentNode {
  const node = page.components.find((component) => component.id === id);
  if (node === undefined) throw new ToolInputError(`Component "${id}" not found in ${page.name}.`);
  return node;
}

const projectFileProperty = {
  type: 'string',
  description: 'Absolute path to the project .wrproj file.',
} as const;
const documentProperty = {
  type: 'string',
  description: 'Page, reusable component or menu, by name or stable ID.',
} as const;

function readProject(args: Args) {
  return loadProjectFiles(projectFileArg(args), { recoverPendingCleanup: false });
}

function setProperty(
  page: PageModel,
  node: ComponentNode,
  name: string,
  value: unknown,
  registry = componentRegistry,
) {
  const registered = publicProperties(node.type, registry).find(
    (property) => property.name === name,
  );
  if (!registered) throw new ToolInputError(`Unknown property "${name}" for ${node.type}.`);
  const property = resolveDocumentProperty(page, node, registered);
  return setDocumentProperty(page, node, property, value);
}

export const tools: readonly ToolDefinition[] = [
  {
    name: 'webrad_list_components',
    description: 'List the component types registered in WebRAD, optionally by palette category.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { category: { type: 'string' }, projectFile: projectFileProperty },
    },
    handler: async (args) => {
      const category = optionalText(args, 'category');
      const registry =
        args.projectFile === undefined
          ? componentRegistry
          : createProjectComponentRegistry((await readProject(args)).project.packages);
      return registry
        .list()
        .filter((d) => category === undefined || d.palette.category === category)
        .map((d) => ({ type: d.type, displayName: d.displayName, category: d.palette.category }));
    },
  },
  {
    name: 'webrad_get_component',
    description:
      'Describe one component type: public properties, their types and defaults, and events.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', description: 'For example WebButton.' },
        projectFile: projectFileProperty,
      },
      required: ['type'],
    },
    handler: async (args) => {
      const type = text(args, 'type');
      const registry =
        args.projectFile === undefined
          ? componentRegistry
          : createProjectComponentRegistry((await readProject(args)).project.packages);
      if (!registry.has(type)) throw new ToolInputError(`Unknown component type "${type}".`);
      return describeComponent(type, registry);
    },
  },
  {
    name: 'webrad_get_project',
    description:
      'Summarize a project: pages, reusable components, menus, styles and authored source files.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectFile: projectFileProperty },
      required: ['projectFile'],
    },
    handler: async (args) => {
      const { project, userSources } = await readProject(args);
      return {
        name: project.name,
        entryPage: project.entryPage,
        pages: project.pages.map((p) => ({
          id: p.id,
          name: p.name,
          components: p.components.length,
        })),
        reusableElements: project.reusableElements.map((r) => ({ id: r.id, name: r.name })),
        menus: (project.menus ?? []).map((menu) => ({ id: menu.id, name: menu.name })),
        styles: project.styles.map((s) => s.name),
        sourceFiles: Object.keys(userSources),
      };
    },
  },
  {
    name: 'webrad_get_document',
    description: 'Read the component tree of a page, reusable component or menu.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectFile: projectFileProperty, document: documentProperty },
      required: ['projectFile', 'document'],
    },
    handler: async (args) => {
      const { project } = await readProject(args);
      return findDocument(project, text(args, 'document')).page;
    },
  },
  {
    name: 'webrad_read_source',
    description:
      'Read an authored TypeScript file. Use a path listed by webrad_get_project. Generated files are read-only.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: {
        projectFile: projectFileProperty,
        file: { type: 'string', description: 'Source path from sourceFiles.' },
      },
      required: ['projectFile', 'file'],
    },
    handler: async (args) => {
      const { userSources } = await readProject(args);
      const file = text(args, 'file');
      if (!Object.hasOwn(userSources, file))
        throw new ToolInputError(`Source "${file}" not found.`);
      return userSources[file];
    },
  },
  {
    name: 'webrad_check_project',
    description:
      'Run the WebRAD model, registry and strict TypeScript checks (same as Preview). No files are written.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectFile: projectFileProperty },
      required: ['projectFile'],
    },
    handler: async (args) => {
      const session = await readProject(args);
      const result = check(session, session.project);
      return { success: result.success, diagnostics: diagnosticLines(result.diagnostics) };
    },
  },
  {
    name: 'webrad_add_component',
    description:
      'Add a registered component to a page, reusable component or menu. Saves the project.',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        projectFile: projectFileProperty,
        document: documentProperty,
        type: { type: 'string', description: 'Registered type, for example WebButton.' },
        name: { type: 'string', description: 'TypeScript identifier. Generated when omitted.' },
        parentId: { type: 'string', description: 'Container ID. Defaults to the document root.' },
        props: {
          type: 'object',
          description: 'Initial editable values, including x, y, width, height and layout.',
        },
      },
      required: ['projectFile', 'document', 'type'],
    },
    handler: (args) =>
      applyToDocument(args, (page, project) => {
        const type = text(args, 'type');
        const registry = createProjectComponentRegistry(project.packages);
        if (!registry.has(type)) {
          throw new ToolInputError(`Unknown component type "${type}".`);
        }
        const parentId = optionalText(args, 'parentId') ?? page.rootComponentId;
        const parent = findNode(page, parentId);
        const props = args.props;
        if (
          props !== undefined &&
          (typeof props !== 'object' || props === null || Array.isArray(props))
        ) {
          throw new ToolInputError('"props" must be an object.');
        }
        const values = new Map<string, unknown>(Object.entries(props ?? {}));
        const properties = publicProperties(type, registry);
        const byName = new Map(properties.map((property) => [property.name, property]));
        for (const key of values.keys()) {
          const property = byName.get(key);
          if (!property || !isWritableDocumentProperty(property)) {
            throw new ToolInputError(`"${key}" is not an editable property of ${type}.`);
          }
        }
        // Resolve contextual restrictions against the requested initial property values.
        const added = addDocumentComponent(
          page,
          project.styles,
          type,
          parent,
          {
            name: optionalText(args, 'name'),
            props: Object.fromEntries(
              properties
                .filter(
                  (property) =>
                    (property.source ?? 'props') === 'props' && values.has(property.name),
                )
                .map(({ name }) => [name, values.get(name)]),
            ),
          },
          registry,
        );
        let updated = added.page;
        for (const property of properties) {
          if (!values.has(property.name)) continue;
          const node = findNode(updated, added.node.id);
          updated = setDocumentProperty(
            updated,
            node,
            resolveDocumentProperty(updated, node, property),
            values.get(property.name),
          );
        }
        return {
          page: updated,
          result: {
            component: { id: added.node.id, name: added.node.name },
            components: updated.components.map(({ id, name }) => ({ id, name })),
          },
        };
      }),
  },
  {
    name: 'webrad_set_property',
    description:
      'Set one public property on a component. Unknown or read-only properties are rejected. Saves the project.',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        projectFile: projectFileProperty,
        document: documentProperty,
        componentId: { type: 'string' },
        property: { type: 'string' },
        value: {},
      },
      required: ['projectFile', 'document', 'componentId', 'property', 'value'],
    },
    handler: (args) =>
      applyToDocument(args, (page, project) => {
        if (!Object.hasOwn(args, 'value')) throw new ToolInputError('"value" is required.');
        const node = findNode(page, text(args, 'componentId'));
        const updated = setProperty(
          page,
          node,
          text(args, 'property'),
          args.value,
          createProjectComponentRegistry(project.packages),
        );
        return {
          page: updated,
          result: { document: updated.name, componentId: node.id },
        };
      }),
  },
  {
    name: 'webrad_remove_component',
    description: 'Remove a component and its children from a document. Saves the project.',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        projectFile: projectFileProperty,
        document: documentProperty,
        componentId: { type: 'string' },
      },
      required: ['projectFile', 'document', 'componentId'],
    },
    handler: (args) =>
      applyToDocument(args, (page) => {
        const node = findNode(page, text(args, 'componentId'));
        if (node.id === page.rootComponentId) {
          throw new ToolInputError('The document root cannot be removed.');
        }
        const updated = new RemoveComponentCommand(node.id).execute(page);
        return { page: updated, result: { components: updated.components.length } };
      }),
  },
];
