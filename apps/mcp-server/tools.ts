import path from 'node:path';
import { componentRegistry, getComponentInternalProperties } from '@webrad/component-registry';
import { checkProjectTypes, type CompileDiagnostic } from '@webrad/compiler';
import {
  AddComponentCommand,
  ChangePropertyCommand,
  RemoveComponentCommand,
} from '@webrad/designer';
import type { ComponentNode, PageModel, WebRadProject } from '@webrad/project-model';
import type { ProjectSession } from '../ide/shared/contracts';
import { loadProjectFiles, saveProjectFiles } from '../ide/main/project-files';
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
  if (!path.isAbsolute(file) || !file.endsWith('.wrproj')) {
    throw new ToolInputError('"projectFile" must be an absolute path to a .wrproj file.');
  }
  return file;
}

function findDocument(project: WebRadProject, key: string): PageModel {
  const documents = [...project.pages, ...project.reusableElements];
  const match =
    documents.find((document) => document.id === key) ??
    documents.find((document) => document.name === key);
  if (match === undefined) {
    throw new ToolInputError(
      `Document "${key}" not found. Available: ${documents.map((d) => d.name).join(', ')}.`,
    );
  }
  return match;
}

function replaceDocument(project: WebRadProject, updated: PageModel): WebRadProject {
  const swap = (document: PageModel): PageModel =>
    document.id === updated.id ? updated : document;
  return {
    ...project,
    pages: project.pages.map(swap),
    reusableElements: project.reusableElements.map(swap),
  };
}

function diagnosticLines(diagnostics: readonly CompileDiagnostic[]): readonly string[] {
  return diagnostics.map((d) => {
    const where =
      d.file === undefined ? '' : ` ${d.file}${d.line === undefined ? '' : `:${String(d.line)}`}`;
    return `${d.category}${where}: ${d.message}`;
  });
}

function check(session: ProjectSession, project: WebRadProject) {
  return checkProjectTypes(project, { userSources: session.userSources });
}

function countErrors(diagnostics: readonly CompileDiagnostic[]): number {
  return diagnostics.filter((d) => d.category === 'error').length;
}

function publicProperties(type: string) {
  const definition = componentRegistry.require(type);
  const internal = new Set(getComponentInternalProperties(definition).map((p) => p.name));
  return definition.properties
    .filter((property) => !internal.has(property.name))
    .map((property) => ({
      name: property.name,
      type: property.type,
      options: property.options,
      description: property.description,
      readOnly: property.readOnly === true,
      default: definition.defaults[property.name] ?? property.defaultValue,
    }));
}

function describeComponent(type: string) {
  const definition = componentRegistry.require(type);
  return {
    type: definition.type,
    displayName: definition.displayName,
    category: definition.palette.category,
    visual: definition.visual,
    canHaveChildren: definition.canHaveChildren,
    defaultEvent: definition.defaultEvent,
    properties: publicProperties(type),
    events: definition.events.map((event) => ({
      name: event.name,
      description: event.description,
      eventType: event.eventType,
    })),
  };
}

/** Run a Designer command, then save only if it adds no new project diagnostics. */
async function applyToDocument(
  args: Args,
  edit: (page: PageModel, project: WebRadProject) => PageModel,
  summarize: (updated: PageModel) => unknown,
): Promise<unknown> {
  const session = await loadProjectFiles(projectFileArg(args));
  const page = findDocument(session.project, text(args, 'document'));
  const updated = edit(page, session.project);
  const project = replaceDocument(session.project, updated);
  const before = countErrors(check(session, session.project).diagnostics);
  const after = check(session, project);
  const afterErrors = countErrors(after.diagnostics);
  if (afterErrors > before) {
    throw new ToolInputError(
      `Not saved: the change adds ${String(afterErrors - before)} error(s).\n${diagnosticLines(
        after.diagnostics.filter((d) => d.category === 'error'),
      ).join('\n')}`,
    );
  }
  await saveProjectFiles({
    rootPath: session.rootPath,
    project,
    userSources: session.userSources,
  });
  return {
    saved: true,
    result: summarize(updated),
    diagnostics: diagnosticLines(after.diagnostics),
  };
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
  description: 'Page or reusable component, by name or stable ID.',
} as const;

export const tools: readonly ToolDefinition[] = [
  {
    name: 'webrad_list_components',
    description: 'List the component types registered in WebRAD, optionally by palette category.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { category: { type: 'string' } },
    },
    handler: (args) => {
      const category = optionalText(args, 'category');
      return Promise.resolve(
        componentRegistry
          .list()
          .filter((d) => category === undefined || d.palette.category === category)
          .map((d) => ({ type: d.type, displayName: d.displayName, category: d.palette.category })),
      );
    },
  },
  {
    name: 'webrad_get_component',
    description:
      'Describe one component type: public properties, their types and defaults, and events.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { type: { type: 'string', description: 'For example WebButton.' } },
      required: ['type'],
    },
    handler: (args) => {
      const type = text(args, 'type');
      if (!componentRegistry.has(type))
        throw new ToolInputError(`Unknown component type "${type}".`);
      return Promise.resolve(describeComponent(type));
    },
  },
  {
    name: 'webrad_get_project',
    description:
      'Summarize a project: pages, reusable components, styles and the authored source files.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectFile: projectFileProperty },
      required: ['projectFile'],
    },
    handler: async (args) => {
      const { project, userSources } = await loadProjectFiles(projectFileArg(args));
      return {
        name: project.name,
        entryPage: project.entryPage,
        pages: project.pages.map((p) => ({
          id: p.id,
          name: p.name,
          components: p.components.length,
        })),
        reusableElements: project.reusableElements.map((r) => ({ id: r.id, name: r.name })),
        styles: project.styles.map((s) => s.name),
        sourceFiles: Object.keys(userSources),
      };
    },
  },
  {
    name: 'webrad_get_document',
    description: 'Read the component tree of a page or reusable component.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectFile: projectFileProperty, document: documentProperty },
      required: ['projectFile', 'document'],
    },
    handler: async (args) => {
      const { project } = await loadProjectFiles(projectFileArg(args));
      return findDocument(project, text(args, 'document'));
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
      const { userSources } = await loadProjectFiles(projectFileArg(args));
      const file = text(args, 'file');
      const content = userSources[file];
      if (content === undefined) throw new ToolInputError(`Source "${file}" not found.`);
      return content;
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
      const session = await loadProjectFiles(projectFileArg(args));
      const result = check(session, session.project);
      return { success: result.success, diagnostics: diagnosticLines(result.diagnostics) };
    },
  },
  {
    name: 'webrad_add_component',
    description:
      'Add a registered component to a page or reusable component. Unknown properties are rejected. Saves the project.',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        projectFile: projectFileProperty,
        document: documentProperty,
        type: { type: 'string', description: 'Registered type, for example WebButton.' },
        name: { type: 'string', description: 'TypeScript identifier. Generated when omitted.' },
        parentId: { type: 'string', description: 'Container ID. Defaults to the document root.' },
        props: { type: 'object', description: 'Initial property values.' },
      },
      required: ['projectFile', 'document', 'type'],
    },
    handler: (args) =>
      applyToDocument(
        args,
        (page) => {
          const type = text(args, 'type');
          const definition = componentRegistry.get(type);
          if (definition === undefined)
            throw new ToolInputError(`Unknown component type "${type}".`);
          const parentId = optionalText(args, 'parentId') ?? page.rootComponentId;
          const parent = findNode(page, parentId);
          if (!componentRegistry.require(parent.type).canHaveChildren) {
            throw new ToolInputError(`Component "${parentId}" cannot contain children.`);
          }
          const props = args.props;
          if (
            props !== undefined &&
            (typeof props !== 'object' || props === null || Array.isArray(props))
          ) {
            throw new ToolInputError('"props" must be an object.');
          }
          const known = new Set(publicProperties(type).map((p) => p.name));
          for (const key of Object.keys(props ?? {})) {
            if (!known.has(key)) throw new ToolInputError(`Unknown property "${key}" for ${type}.`);
          }
          const node = componentRegistry.createComponent(type, {
            parentId,
            name: optionalText(args, 'name'),
            existingNames: page.components.map((component) => component.name),
            props: props as Record<string, unknown> | undefined,
          });
          return new AddComponentCommand(node, { parentId }).execute(page);
        },
        (updated) => ({ components: updated.components.map((c) => ({ id: c.id, name: c.name })) }),
      ),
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
      applyToDocument(
        args,
        (page) => {
          const node = findNode(page, text(args, 'componentId'));
          const property = text(args, 'property');
          const definition = componentRegistry
            .require(node.type)
            .properties.find((p) => p.name === property);
          const publicNames = new Set(publicProperties(node.type).map((p) => p.name));
          if (
            definition === undefined ||
            !publicNames.has(property) ||
            definition.readOnly === true
          ) {
            throw new ToolInputError(`"${property}" is not a writable property of ${node.type}.`);
          }
          if (definition.validateValue?.(args.value) === false) {
            throw new ToolInputError(`Invalid value for "${property}".`);
          }
          return new ChangePropertyCommand(node.id, property, args.value).execute(page);
        },
        (updated) => ({ document: updated.name }),
      ),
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
      applyToDocument(
        args,
        (page) => new RemoveComponentCommand(text(args, 'componentId')).execute(page),
        (updated) => ({ components: updated.components.length }),
      ),
  },
];
