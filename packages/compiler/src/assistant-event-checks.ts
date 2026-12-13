import { componentPackageSpecifier, defaultComponentRegistry } from '@webrad/component-registry';
import { currentRowHandlerType, ensureEventHandler } from '@webrad/language';
import { menuSourcePath, pageClassName, type WebRadProject } from '@webrad/project-model';
import { virtualAbsolutePath } from './source-graph.js';
import type { CheckProjectTypesOptions, CompileDiagnostic } from './types.js';

/** Check proposed event bindings with the real Inspector handler signatures. */
export function assistantEventCheckSources(
  input: ReadonlyMap<string, string>,
  project: WebRadProject,
  bindingsByFile: CheckProjectTypesOptions['assistantEvents'],
  registry = defaultComponentRegistry,
): {
  readonly sources: ReadonlyMap<string, string>;
  readonly describeDiagnostic: (diagnostic: CompileDiagnostic) => CompileDiagnostic;
} {
  const sources = new Map(input);
  const checkLinesByFile = new Map<string, ReadonlyMap<number, string>>();
  for (const [fileName, bindings] of Object.entries(bindingsByFile ?? {})) {
    const document =
      project.pages.find((page) => fileName === `pages/${page.name}.ts`) ??
      project.reusableElements.find((page) => fileName === `reusables/${page.name}.ts`) ??
      project.menus?.find((menu) => fileName === menuSourcePath(menu));
    const absolutePath = virtualAbsolutePath(fileName);
    let authored = sources.get(absolutePath);
    if (!document || authored === undefined) {
      throw new Error('Event checks require an authored visual document.');
    }
    const className = pageClassName(document.name);
    const checks: { readonly context: string; readonly lines: readonly string[] }[] = [];
    for (const [index, binding] of bindings.entries()) {
      const node = document.components.find((item) => item.id === binding.componentId);
      if (!node) throw new Error('The event component was removed from this proposal.');
      const definition = registry.require(node.type);
      const events =
        definition.eventsForNode?.(node, {
          document,
          reusableElements: project.reusableElements,
        }) ?? definition.events;
      const event = events.find((item) => item.name === binding.eventName);
      if (!event) throw new Error('The proposal contains an unregistered event binding.');
      let expected = `__WebRadCodexEvent${index}`;
      while (authored.includes(expected)) expected += '_';
      // The method and assignment exist only in the type-checker's virtual copy.
      authored = ensureEventHandler(authored, {
        className,
        fileName,
        componentName: node.name,
        componentType: node.type,
        componentModule: definition.packageRuntime
          ? componentPackageSpecifier(node.type)
          : undefined,
        componentExport: definition.packageRuntime?.export,
        eventName: event.name,
        handlerName: expected,
        eventType: event.eventType,
        eventDetailType: event.eventDetailType,
        eventDetailProperties: event.eventDetailProperties,
        eventDetailContextProperties: event.eventDetailContextProperties,
        eventDetailTypeArgument: event.eventDetailTypeArgumentSuffix
          ? `${node.name}${event.eventDetailTypeArgumentSuffix}`
          : undefined,
        currentRowType: currentRowHandlerType(document, node.id),
        async: event.async,
      }).sourceText;
      const handler = `${expected}Document[${JSON.stringify(binding.method)}]`;
      const parameters = `Parameters<${className}[${JSON.stringify(expected)}]>`;
      const result =
        event.async === false
          ? 'void'
          : 'ReturnType<import("@webrad/runtime").WebComponentEventHandler>';
      const lines = [
        `declare const ${expected}Document: ${className};`,
        `const ${expected}Check: (...args: ${parameters}) => ${result} = ${handler};`,
      ];
      if (event.async === false) {
        // A function returning void can discard any result. Check the actual
        // return value separately so asynchronous methods cannot bind to sync events.
        lines.push(
          `const ${expected}Handler = ${handler};`,
          `declare const ${expected}Result: ReturnType<typeof ${expected}Handler>;`,
          `const ${expected}SyncCheck: void = ${expected}Result;`,
        );
      }
      checks.push({ context: `${node.name}.${event.name} handler ${binding.method}`, lines });
    }
    if (checks.length === 0) continue;
    const checkLines = new Map<number, string>();
    const checkPrefix = `${authored}\n`;
    let lineNumber = checkPrefix.split(/\r\n|[\r\n\u2028\u2029]/u).length;
    const checkSource = checks.flatMap(({ context, lines }) =>
      lines.map((line) => {
        checkLines.set(lineNumber++, context);
        return line;
      }),
    );
    checkLinesByFile.set(fileName, checkLines);
    sources.set(absolutePath, `${checkPrefix}${checkSource.join('\n')}\n`);
  }
  return {
    sources,
    describeDiagnostic(diagnostic) {
      const { file, line } = diagnostic;
      if (file === undefined || line === undefined) return diagnostic;
      const context = checkLinesByFile.get(file)?.get(line);
      if (!context) return diagnostic;
      // Synthetic assertions have no corresponding line in the authored source.
      return {
        ...diagnostic,
        line: undefined,
        column: undefined,
        length: undefined,
        message: `${context}: ${diagnostic.message}`,
      };
    },
  };
}
