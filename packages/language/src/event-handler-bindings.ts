import ts from 'typescript';

type Handler = ts.MethodDeclaration | ts.ArrowFunction | ts.FunctionExpression;

function addBinding(names: Set<string>, binding: ts.BindingName): void {
  if (ts.isIdentifier(binding)) names.add(binding.text);
  else {
    for (const item of binding.elements) {
      if (ts.isBindingElement(item)) addBinding(names, item.name);
    }
  }
}

function collectDeclarations(names: Set<string>, statements: readonly ts.Statement[]): void {
  for (const statement of statements) {
    if (ts.isVariableStatement(statement)) {
      for (const item of statement.declarationList.declarations) addBinding(names, item.name);
    } else if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (clause?.name) names.add(clause.name.text);
      const bindings = clause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const item of bindings.elements) names.add(item.name.text);
      } else if (bindings) names.add(bindings.name.text);
    } else if (
      ts.isImportEqualsDeclaration(statement) ||
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isEnumDeclaration(statement) ||
      ts.isModuleDeclaration(statement)
    ) {
      if (statement.name) names.add(statement.name.text);
    }
  }
}

function reserve(names: Set<string>, preferred: string): string {
  let local = preferred;
  for (let n = 2; names.has(local); n++) local = preferred + String(n);
  names.add(local);
  return local;
}

function isKeyword(name: string): boolean {
  const token = ts
    .createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, name)
    .scan();
  return token >= ts.SyntaxKind.FirstKeyword && token <= ts.SyntaxKind.LastKeyword;
}

/** Inspect only the target handler and enclosing scopes. Bindings in sibling
 * handlers must not affect the names produced for a new handler. */
export function handlerBindings(
  declaration: ts.ClassDeclaration,
  signature: Handler | undefined,
  sender: string,
) {
  const inner = new Set<string>();
  const outer = new Set<string>();
  for (let node: ts.Node | undefined = signature ?? declaration; node; node = node.parent) {
    if (ts.isSourceFile(node)) collectDeclarations(outer, node.statements);
    if (ts.isModuleBlock(node) || ts.isBlock(node)) collectDeclarations(inner, node.statements);
    if (ts.isClassLike(node) || ts.isFunctionLike(node)) {
      for (const type of node.typeParameters ?? []) inner.add(type.name.text);
    }
    if (ts.isFunctionLike(node)) {
      for (const parameter of node.parameters) addBinding(inner, parameter.name);
    }
  }
  const visible = new Set([...inner, ...outer]);
  const locals = new Set([...visible, 'arguments', 'eval']);
  if (signature?.body && ts.isBlock(signature.body)) {
    collectDeclarations(locals, signature.body.statements);
    // A var in a nested block still belongs to the handler's function scope.
    const collectVar = (node: ts.Node): void => {
      if (ts.isFunctionLike(node) || ts.isClassLike(node)) return;
      if (ts.isVariableDeclarationList(node) && !(node.flags & ts.NodeFlags.BlockScoped)) {
        for (const variable of node.declarations) addBinding(locals, variable.name);
      }
      ts.forEachChild(node, collectVar);
    };
    collectVar(signature.body);
  }
  const event = reserve(locals, 'event');
  const row = reserve(locals, 'CurrentRow');
  const senderName = reserve(locals, sender);
  locals.add('currentRow');
  const details = new Map<string, string>();
  return {
    inner,
    visible,
    locals,
    event,
    row,
    sender: senderName,
    detail(key: string): string {
      const existing = details.get(key);
      if (existing) return existing;
      const local = reserve(locals, locals.has(key) || isKeyword(key) ? key + 'Detail' : key);
      details.set(key, local);
      return local;
    },
    nativeType(name: string, args?: readonly ts.TypeNode[]): ts.TypeReferenceNode {
      const reference = visible.has(name)
        ? ts.factory.createQualifiedName(ts.factory.createIdentifier('globalThis'), name)
        : name;
      return ts.factory.createTypeReferenceNode(reference, args);
    },
  };
}

export type HandlerBindings = ReturnType<typeof handlerBindings>;

export function importedLocalName(
  sourceFile: ts.SourceFile,
  importedName: string,
  moduleName = '@webrad/runtime',
  hidden?: ReadonlySet<string>,
): string | undefined {
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue;
    if (statement.moduleSpecifier.text !== moduleName) continue;
    const clause = statement.importClause;
    if (importedName === 'default' && clause?.name && !hidden?.has(clause.name.text))
      return clause.name.text;
    const bindings = clause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const specifier of bindings.elements) {
      if (
        (specifier.propertyName?.text ?? specifier.name.text) === importedName &&
        !hidden?.has(specifier.name.text)
      )
        return specifier.name.text;
    }
  }
  return undefined;
}

/** Reserve file-wide type names without capturing existing free references.
 * Import identity is the module and exported name, not the preferred alias. */
export function handlerImports(sourceFile: ts.SourceFile, bindings: HandlerBindings) {
  const names = new Set([
    ...bindings.locals,
    'Event',
    'CustomEvent',
    'Error',
    'Promise',
    'InputEvent',
    'MouseEvent',
    'KeyboardEvent',
    'FocusEvent',
    'globalThis',
  ]);
  const collect = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) names.add(node.text);
    ts.forEachChild(node, collect);
  };
  collect(sourceFile);
  const additions: ts.ImportDeclaration[] = [];
  const planned = new Map<string, string>();
  return {
    additions,
    requireType(imported: string, preferred: string, moduleName = '@webrad/runtime'): string {
      const key = JSON.stringify([moduleName, imported]);
      const previous =
        planned.get(key) ?? importedLocalName(sourceFile, imported, moduleName, bindings.inner);
      if (previous) return previous;
      const local = reserve(names, isKeyword(preferred) ? preferred + 'Type' : preferred);
      bindings.locals.add(local);
      planned.set(key, local);
      additions.push(
        ts.factory.createImportDeclaration(
          undefined,
          ts.factory.createImportClause(
            true,
            undefined,
            ts.factory.createNamedImports([
              ts.factory.createImportSpecifier(
                false,
                imported === local ? undefined : ts.factory.createIdentifier(imported),
                ts.factory.createIdentifier(local),
              ),
            ]),
          ),
          ts.factory.createStringLiteral(moduleName),
        ),
      );
      return local;
    },
  };
}
