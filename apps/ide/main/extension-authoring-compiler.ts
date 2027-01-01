import path from 'node:path';
import ts from 'typescript';
import { extensionComponentRuntimeSource, type CompileProjectResult } from '@webrad/compiler';
import { generateRuntimeTypings } from '@webrad/language';
import type { ComponentPackageManifest } from '@webrad/project-model';
import type { CompilerOperation } from './compiler-process-contracts';

function contractSource(manifest: ComponentPackageManifest): string {
  const lines = [
    "import * as components from './runtime.js';",
    "import type { WebComponent, WebNonvisualComponent, WebNonvisualComponentOptions } from '@webrad/runtime';",
    'declare const element: HTMLElement;',
    'declare const identity: WebNonvisualComponentOptions;',
  ];
  for (const [index, component] of manifest.components.entries()) {
    const base = component.visual ? 'WebComponent' : 'WebNonvisualComponent';
    // Check the host's actual parameter types. Preview's div and populated
    // identity are narrower and could otherwise hide an invalid constructor.
    const argument = component.visual ? 'element' : 'identity';
    const instance = 'component' + String(index);
    lines.push(
      `const ${instance} = new components.${component.runtime.export}(${argument}) satisfies ${base};`,
    );
    for (const property of component.properties) {
      lines.push(`${instance}.${property.name} = ${JSON.stringify(property.defaultValue)};`);
    }
    for (const event of component.events) {
      if (!event.detail) continue;
      const type = `components.${event.detail.type}`;
      lines.push(`type Event${index}${event.name} = ${type};`);
      for (const name of new Set(event.detail.properties)) {
        lines.push(`type Event${index}${event.name}_${name} = ${type}['${name}'];`);
      }
    }
  }
  return lines.join('\n');
}

function formatDiagnostic(diagnostic: ts.Diagnostic): string {
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
  if (!diagnostic.file || diagnostic.start === undefined) return message;
  const file = diagnostic.file;
  if (file.fileName.endsWith('contract.ts')) return 'Manifest contract: ' + message;
  const { line, character } = file.getLineAndCharacterOfPosition(diagnostic.start);
  return `${path.basename(file.fileName)} (${line + 1}, ${character + 1}) ${message}`;
}

/** The authoring SDK contains the base component classes, independent of a host project. */
function checkImports(file: ts.SourceFile, preview: boolean): void {
  const sdkValues = new Set([
    'WebComponent',
    'WebNonvisualComponent',
    'createNonvisualPackageComponent',
    'runtimeEventName',
  ]);
  for (const statement of file.statements) {
    if (ts.isExportDeclaration(statement) && statement.moduleSpecifier)
      throw new Error('Declare the exported component classes in runtime.ts.');
    if (!ts.isImportDeclaration(statement)) continue;
    const specifier = statement.moduleSpecifier;
    if (!ts.isStringLiteral(specifier)) throw new Error('Expected a module name.');
    if (preview && specifier.text === './runtime.js') continue;
    const clause = statement.importClause;
    const bindings = clause?.namedBindings;
    if (
      specifier.text !== '@webrad/runtime' ||
      !clause ||
      clause.name ||
      !bindings ||
      !ts.isNamedImports(bindings) ||
      bindings.elements.some(
        (binding) =>
          !clause.isTypeOnly &&
          !binding.isTypeOnly &&
          !sdkValues.has((binding.propertyName ?? binding.name).text),
      )
    ) {
      throw new Error(
        'Use named component SDK imports from @webrad/runtime. Preview can also import ./runtime.js.',
      );
    }
  }
}

/** Emit only in memory. Neither module resolution nor triple-slash references can read a project. */
export function compileExtensionSources(
  request: Extract<CompilerOperation, { kind: 'extension' }>,
): CompileProjectResult {
  const options: ts.CompilerOptions = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    lib: ['lib.dom.d.ts', 'lib.dom.iterable.d.ts', 'lib.es2022.d.ts'],
    declaration: true,
    types: [],
    strict: true,
    noImplicitOverride: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    verbatimModuleSyntax: true,
  };
  const root = path.resolve('__webrad_extension__');
  const sources = new Map([
    [path.join(root, 'runtime.ts'), request.files['runtime.ts']],
    [path.join(root, 'contract.ts'), contractSource(request.manifest)],
    [path.join(root, 'sdk.d.ts'), generateRuntimeTypings()],
  ]);
  if (request.preview) sources.set(path.join(root, 'preview.ts'), request.files['preview.ts']);
  const libraries = process.env.WEBRAD_TYPESCRIPT_LIB_PATH;
  if (!libraries) throw new Error('The TypeScript SDK is unavailable.');
  const host = ts.createCompilerHost(options);
  host.getDefaultLibLocation = () => libraries;
  host.getDefaultLibFileName = (target) => path.join(libraries, ts.getDefaultLibFileName(target));
  const isLibrary = (file: string): boolean =>
    path.dirname(file) === libraries && /^lib\.[\w.]+\.d\.ts$/u.test(path.basename(file));
  host.fileExists = (name) => {
    const file = path.resolve(name);
    return sources.has(file) || (isLibrary(file) && ts.sys.fileExists(file));
  };
  host.readFile = (name) => {
    const file = path.resolve(name);
    return sources.get(file) ?? (isLibrary(file) ? ts.sys.readFile(file) : undefined);
  };
  host.directoryExists = (name) => [root, libraries].includes(path.resolve(name));
  host.getDirectories = () => [];
  host.realpath = (name) => path.resolve(name);
  host.getSourceFile = (name, language) => {
    const source = host.readFile(name);
    return source === undefined ? undefined : ts.createSourceFile(name, source, language, true);
  };
  const program = ts.createProgram([...sources.keys()], options, host);
  const files: Record<string, string> = {};
  for (const file of program.getSourceFiles()) {
    const name = path.basename(file.fileName);
    if (name === 'runtime.ts' || name === 'preview.ts') checkImports(file, name === 'preview.ts');
  }
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length)
    throw new Error(diagnostics.slice(0, 10).map(formatDiagnostic).join('\n'));
  const result = program.emit(undefined, (name, content) => {
    files[path.basename(name)] = content;
  });
  if (result.emitSkipped || !files['runtime.js'] || !files['runtime.d.ts'])
    throw new Error('TypeScript could not emit the extension runtime and its declarations.');
  if (request.preview) {
    files['sdk.js'] = ts.transpileModule(extensionComponentRuntimeSource, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
  }
  return { success: true, outputDirectory: '', diagnostics: [], files };
}
