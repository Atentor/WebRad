import type tsApi from 'typescript';
import {
  TypeScriptWorker,
  ts as services,
  type TypeScriptWorkerContext,
} from 'monaco-editor/languages/features/typescript/ts.worker.js';
import {
  analyzeComponentReferences,
  appendComponentReferenceDeclarations,
  authoredInstanceMembers,
  instanceInitializationDiagnostics,
  isInstanceInitializationDiagnostic,
  componentReferenceNamesAtPosition,
  isComponentReferencePosition,
  readComponentReferenceScope,
  type ComponentReferenceScope,
} from '@webrad/language/component-references';

const ts = services.typescript;
const MAX_CACHED_DOCUMENTS = 32;

/** Bound retained authored source when users open many documents during an IDE session. */
function rememberDocument<T>(cache: Map<string, T>, fileName: string, value: T): T {
  cache.delete(fileName);
  cache.set(fileName, value);
  if (cache.size > MAX_CACHED_DOCUMENTS) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  return value;
}

interface ComponentScopeSnapshot {
  readonly declaration: string;
  readonly scope: ComponentReferenceScope | undefined;
}

interface ComponentDocumentSnapshot {
  readonly version: string;
  readonly scope: ComponentReferenceScope;
  readonly snapshot: tsApi.IScriptSnapshot;
}

/** The worker sees module-local declarations; the editor model always stays authored. */
export class ComponentTypeScriptWorker extends TypeScriptWorker {
  private readonly scopeCache = new Map<string, ComponentScopeSnapshot>();
  private readonly snapshotCache = new Map<string, ComponentDocumentSnapshot>();
  private readonly mirrorModelIds = new WeakMap<object, number>();
  private nextMirrorModelId = 1;
  private fileIndex:
    | {
        readonly libraries: ReturnType<TypeScriptWorker['getExtraLibs']>;
        readonly files: readonly string[];
        readonly directories: ReadonlyMap<string, ReadonlySet<string>>;
        readonly packageAliases: ReadonlyMap<string, string>;
      }
    | undefined;

  public constructor(
    private readonly context: TypeScriptWorkerContext,
    data: unknown,
  ) {
    super(context, data);
  }

  /** Package files are a bounded main-process snapshot, never renderer filesystem access. */
  private packagePath(fileName: string): string {
    const marker = fileName.indexOf('/node_modules/');
    if (marker >= 0) return `file://${fileName.slice(marker)}`;
    return fileName.endsWith('/node_modules') ? 'file:///node_modules' : fileName;
  }

  private libraryIndex() {
    const libraries = this.getExtraLibs();
    if (this.fileIndex?.libraries === libraries) return this.fileIndex;
    const files: string[] = [];
    const directories = new Map<string, Set<string>>();
    const packageAliases = new Map<string, string>();
    for (const resource of Object.keys(libraries)) {
      // TypeScript constructs package paths from specifiers, while Monaco stores encoded URIs.
      const name = resource.startsWith('file:///node_modules/')
        ? decodeURIComponent(resource)
        : resource;
      if (name !== resource) packageAliases.set(name, resource);
      files.push(name);
      let child = name.slice(0, name.lastIndexOf('/'));
      if (!directories.has(child)) directories.set(child, new Set());
      while (child.lastIndexOf('/') >= 'file://'.length) {
        const slash = child.lastIndexOf('/');
        const parent = child.slice(0, slash);
        const children = directories.get(parent) ?? new Set<string>();
        children.add(child.slice(slash + 1));
        directories.set(parent, children);
        child = parent;
      }
    }
    this.fileIndex = { libraries, files, directories, packageAliases };
    return this.fileIndex;
  }

  private libraryPath(fileName: string): string {
    const path = this.packagePath(fileName);
    return this.libraryIndex().packageAliases.get(path) ?? path;
  }

  private directoryPath(directory: string): string {
    const path = this.packagePath(directory).replace(/\/$/, '');
    if (!path.startsWith('file:///node_modules/') || this.libraryIndex().directories.has(path))
      return path;
    if (!path.includes('%')) return path;
    try {
      return decodeURIComponent(path);
    } catch {
      return path;
    }
  }

  public override getScriptFileNames(): string[] {
    // package.json participates in resolution but must not be parsed as a TS root.
    return super.getScriptFileNames().filter((name) => !name.endsWith('.json'));
  }

  public override readFile(fileName: string): string | undefined {
    return super.readFile(this.libraryPath(fileName));
  }

  public override fileExists(fileName: string): boolean {
    return super.fileExists(this.libraryPath(fileName));
  }

  public directoryExists(directory: string): boolean {
    const path = this.directoryPath(directory);
    const prefix = `${path}/`;
    return (
      this.libraryIndex().directories.has(path) ||
      this.context.getMirrorModels().some((model) => model.uri.toString().startsWith(prefix))
    );
  }

  public getDirectories(directory: string): string[] {
    return [...(this.libraryIndex().directories.get(this.directoryPath(directory)) ?? [])];
  }

  public readDirectory(directory: string, extensions?: readonly string[]): string[] {
    const prefix = `${this.directoryPath(directory)}/`;
    return this.libraryIndex().files.filter(
      (name) =>
        name.startsWith(prefix) &&
        (!extensions || extensions.some((extension) => name.endsWith(extension))),
    );
  }

  public resolveModuleNames(
    moduleNames: string[],
    containingFile: string,
  ): (tsApi.ResolvedModule | undefined)[] {
    return moduleNames.map((name) => {
      const external = !name.startsWith('.') && !name.startsWith('/') && !name.startsWith('#');
      // An authored file can have a Windows, UNC or in-memory URI. The isolated
      // package tree has one stable URI on every host; nested package resolution
      // still begins at its actual declaration to preserve dependency versions.
      const origin =
        external && !containingFile.includes('/node_modules/')
          ? 'file:///__webrad_packages__.ts'
          : containingFile;
      const result = ts.resolveModuleName(name, origin, this.getCompilationSettings(), this);
      const resolved = result.resolvedModule;
      return (
        resolved && { ...resolved, resolvedFileName: this.libraryPath(resolved.resolvedFileName) }
      );
    });
  }

  private scope(fileName: string) {
    if (!fileName.endsWith('.ts') || fileName.endsWith('.d.ts')) return undefined;
    const declaration = this.getExtraLibs()[`${fileName.slice(0, -3)}.generated.d.ts`];
    if (declaration === undefined) {
      this.scopeCache.delete(fileName);
      this.snapshotCache.delete(fileName);
      return undefined;
    }
    const cached = this.scopeCache.get(fileName);
    if (cached?.declaration === declaration.content)
      return rememberDocument(this.scopeCache, fileName, cached).scope;
    return rememberDocument(this.scopeCache, fileName, {
      declaration: declaration.content,
      scope: readComponentReferenceScope(declaration.content),
    }).scope;
  }

  private generatedComponentField(
    declarationPath: string,
    scope: ComponentReferenceScope,
    name: string,
  ) {
    const sourceFile = this.getLanguageService().getProgram()?.getSourceFile(declarationPath);
    const classNode = sourceFile?.statements.find(
      (node) => ts.isClassDeclaration(node) && node.name?.text === scope.generatedClassName,
    );
    if (classNode === undefined || !ts.isClassDeclaration(classNode)) return undefined;
    const member = classNode.members.find(
      (node) =>
        ts.isPropertyDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name,
    );
    return member && ts.isPropertyDeclaration(member) && sourceFile
      ? { member, sourceFile }
      : undefined;
  }

  private authoredMember(fileName: string, name: string) {
    const scope = this.scope(fileName);
    const sourceFile = this.getLanguageService().getProgram()?.getSourceFile(fileName);
    const member = scope && sourceFile && authoredInstanceMembers(ts, sourceFile, scope).get(name);
    return member && sourceFile ? { member, sourceFile } : undefined;
  }

  /** Connect the native member symbol and its editor-only bare alias for references/rename. */
  private async memberPositions(fileName: string, position: number): Promise<readonly number[]> {
    const definitions = await super.getDefinitionAtPosition(fileName, position);
    const length = super.getScriptSnapshot(fileName)?.getLength();
    if (length === undefined) return [position];
    for (const definition of definitions ?? []) {
      if (definition.fileName !== fileName) continue;
      const field = this.authoredMember(fileName, definition.name);
      if (!field) continue;
      const start = field.member.name.getStart(field.sourceFile);
      if (definition.textSpan.start !== start && definition.textSpan.start < length) continue;
      const positions = [start];
      for (const statement of field.sourceFile.statements) {
        if (statement.getStart() < length || !ts.isVariableStatement(statement)) continue;
        for (const declaration of statement.declarationList.declarations)
          if (ts.isIdentifier(declaration.name) && declaration.name.text === definition.name)
            positions.push(declaration.name.getStart());
      }
      return positions;
    }
    return [position];
  }

  public override getScriptVersion(fileName: string): string {
    const version = this.getExtraLibs()[`${fileName.slice(0, -3)}.generated.d.ts`]?.version ?? '';
    const model = this.context
      .getMirrorModels()
      .find(
        (candidate) =>
          candidate.uri.toString() === fileName || candidate.uri.toString(true) === fileName,
      );
    if (model === undefined) return `${super.getScriptVersion(fileName)}:${version}`;
    let identity = this.mirrorModelIds.get(model);
    if (identity === undefined) {
      identity = this.nextMirrorModelId++;
      this.mirrorModelIds.set(model, identity);
    }
    // A reopened model can restart at version 1 without an intermediate worker request.
    return `${model.version}:${version}:${identity}`;
  }

  public override getScriptSnapshot(fileName: string): tsApi.IScriptSnapshot | undefined {
    const original = super.getScriptSnapshot(fileName);
    const scope = this.scope(fileName);
    if (original === undefined || scope === undefined) {
      this.snapshotCache.delete(fileName);
      return original;
    }
    const version = this.getScriptVersion(fileName);
    const cached = this.snapshotCache.get(fileName);
    if (cached?.version === version && cached.scope === scope)
      return rememberDocument(this.snapshotCache, fileName, cached).snapshot;
    const source = original.getText(0, original.getLength());
    const snapshot = ts.ScriptSnapshot.fromString(
      appendComponentReferenceDeclarations(ts, fileName, source, scope),
    );
    return rememberDocument(this.snapshotCache, fileName, { version, scope, snapshot }).snapshot;
  }

  public override async getSemanticDiagnostics(fileName: string) {
    const diagnostics = await super.getSemanticDiagnostics(fileName);
    const scope = this.scope(fileName);
    const sourceFile = this.getLanguageService().getProgram()?.getSourceFile(fileName);
    const original = super.getScriptSnapshot(fileName);
    const program = this.getLanguageService().getProgram();
    if (!scope || !sourceFile || !original || !program) return diagnostics;
    const analysis = analyzeComponentReferences(
      ts,
      sourceFile,
      program.getTypeChecker(),
      original.getLength(),
      scope,
    );
    const initialization = instanceInitializationDiagnostics(
      ts,
      program,
      sourceFile,
      analysis.edits,
      diagnostics,
    );
    return [
      ...diagnostics.filter(
        (diagnostic) =>
          (diagnostic.start === undefined || diagnostic.start < original.getLength()) &&
          (initialization === undefined || !isInstanceInitializationDiagnostic(diagnostic)),
      ),
      ...[...analysis.diagnostics, ...(initialization ?? [])].map((diagnostic) => ({
        ...diagnostic,
        file: { fileName },
        relatedInformation: undefined,
      })),
    ];
  }

  public override async getCompletionsAtPosition(fileName: string, position: number) {
    const info = await super.getCompletionsAtPosition(fileName, position);
    const scope = this.scope(fileName);
    const sourceFile = this.getLanguageService().getProgram()?.getSourceFile(fileName);
    const program = this.getLanguageService().getProgram();
    if (!info || !scope || !sourceFile) return info;
    const available = isComponentReferencePosition(ts, sourceFile, position, scope);

    const original = super.getScriptSnapshot(fileName);
    const names = new Set(
      program && original
        ? componentReferenceNamesAtPosition(
            ts,
            sourceFile,
            program.getTypeChecker(),
            original.getLength(),
            position,
            scope,
          )
        : [],
    );
    return {
      ...info,
      webradSupportsComponentReferences: available,
      entries:
        available || info.isMemberCompletion
          ? info.entries.map((entry) =>
              !info.isMemberCompletion && names.has(entry.name)
                ? { ...entry, sortText: `0000_${entry.name}` }
                : entry,
            )
          : info.entries.filter((entry) => !names.has(entry.name)),
    };
  }

  public override async getDefinitionAtPosition(fileName: string, position: number) {
    const definitions = await super.getDefinitionAtPosition(fileName, position);
    const scope = this.scope(fileName);
    const length = super.getScriptSnapshot(fileName)?.getLength();
    if (!scope || length === undefined) return definitions;
    // Bare names navigate to the real generated field, rather than an invisible declaration.
    return definitions?.flatMap((definition) => {
      if (definition.fileName !== fileName || definition.textSpan.start < length)
        return [definition];
      const authored = this.authoredMember(fileName, definition.name);
      if (authored)
        return [
          {
            ...definition,
            textSpan: {
              start: authored.member.name.getStart(authored.sourceFile),
              length: authored.member.name.getWidth(authored.sourceFile),
            },
          },
        ];
      const declarationPath = `${fileName.slice(0, -3)}.generated.d.ts`;
      const field = this.generatedComponentField(declarationPath, scope, definition.name);
      if (!field) return [];
      const { member, sourceFile } = field;
      return [
        {
          ...definition,
          fileName: declarationPath,
          textSpan: {
            start: member.name.getStart(sourceFile),
            length: member.name.getWidth(sourceFile),
          },
        },
      ];
    });
  }

  public override async getFormattingEditsForDocument(
    fileName: string,
    options: tsApi.FormatCodeSettings,
  ) {
    const edits = await super.getFormattingEditsForDocument(fileName, options);
    const length = super.getScriptSnapshot(fileName)?.getLength();
    return length === undefined
      ? edits
      : edits.filter((edit) => edit.span.start + edit.span.length <= length);
  }

  public override async getNavigationTree(fileName: string) {
    const tree = await super.getNavigationTree(fileName);
    const length = super.getScriptSnapshot(fileName)?.getLength();
    if (!tree || length === undefined) return tree;
    const trim = (item: tsApi.NavigationTree): tsApi.NavigationTree => ({
      ...item,
      spans: item.spans
        .filter((span) => span.start < length)
        .map((span) => ({ ...span, length: Math.min(span.length, length - span.start) })),
      childItems: item.childItems
        ?.filter((child) => child.spans.some((span) => span.start < length))
        .map(trim),
    });
    return trim(tree);
  }

  public override async getSuggestionDiagnostics(fileName: string) {
    const diagnostics = await super.getSuggestionDiagnostics(fileName);
    const length = super.getScriptSnapshot(fileName)?.getLength();
    return length === undefined
      ? diagnostics
      : diagnostics.filter(
          (diagnostic) => diagnostic.start === undefined || diagnostic.start < length,
        );
  }

  public override async getReferencesAtPosition(fileName: string, position: number) {
    const references = (
      await Promise.all(
        (await this.memberPositions(fileName, position)).map((offset) =>
          super.getReferencesAtPosition(fileName, offset),
        ),
      )
    ).flatMap((items) => items ?? []);
    const seen = new Set<string>();
    return references?.filter((reference) => {
      const length = super.getScriptSnapshot(reference.fileName)?.getLength();
      const key = `${reference.fileName}:${reference.textSpan.start}`;
      if (seen.has(key) || (length !== undefined && reference.textSpan.start >= length))
        return false;
      seen.add(key);
      return true;
    });
  }

  public override async findRenameLocations(
    fileName: string,
    position: number,
    findInStrings: boolean,
    findInComments: boolean,
    providePrefixAndSuffixTextForRename: boolean,
  ) {
    const locations = (
      await Promise.all(
        (await this.memberPositions(fileName, position)).map((offset) =>
          super.findRenameLocations(
            fileName,
            offset,
            findInStrings,
            findInComments,
            providePrefixAndSuffixTextForRename,
          ),
        ),
      )
    ).flatMap((items) => items ?? []);
    const seen = new Set<string>();
    return locations.filter((location) => {
      const length = super.getScriptSnapshot(location.fileName)?.getLength();
      const key = `${location.fileName}:${location.textSpan.start}`;
      if (seen.has(key) || (length !== undefined && location.textSpan.start >= length))
        return false;
      seen.add(key);
      return true;
    });
  }

  public override async getRenameInfo(
    fileName: string,
    position: number,
    options: tsApi.RenameInfoOptions,
  ) {
    const definitions = await super.getDefinitionAtPosition(fileName, position);
    const length = super.getScriptSnapshot(fileName)?.getLength();
    const positions = await this.memberPositions(fileName, position);
    if (positions.length > 1) return super.getRenameInfo(fileName, positions[0]!, options);
    const componentDefinition = definitions?.some((definition) => {
      if (
        length !== undefined &&
        definition.fileName === fileName &&
        definition.textSpan.start >= length
      )
        return true;
      const declaration = this.getExtraLibs()[definition.fileName];
      const scope = declaration && readComponentReferenceScope(declaration.content);
      if (!scope?.componentNames.includes(definition.name)) return false;
      const field = this.generatedComponentField(definition.fileName, scope, definition.name);
      return (
        field !== undefined &&
        definition.textSpan.start === field.member.name.getStart(field.sourceFile)
      );
    });
    if (componentDefinition) {
      return {
        canRename: false as const,
        localizedErrorMessage: 'Rename this component in the Designer.',
      };
    }
    return super.getRenameInfo(fileName, position, options);
  }

  public override async getCodeFixesAtPosition(
    fileName: string,
    start: number,
    end: number,
    errorCodes: number[],
    options: tsApi.FormatCodeSettings,
  ) {
    const fixes = await super.getCodeFixesAtPosition(fileName, start, end, errorCodes, options);
    return fixes.filter((fix) =>
      fix.changes.every((change) => {
        const length = super.getScriptSnapshot(change.fileName)?.getLength();
        return (
          length === undefined ||
          change.textChanges.every((edit) => edit.span.start + edit.span.length <= length)
        );
      }),
    );
  }
}
