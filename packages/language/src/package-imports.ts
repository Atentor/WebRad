import ts from 'typescript';

function importsInSource(name: string, source: string): ReadonlySet<string> {
  const imports = new Set<string>();
  const remember = (value: ts.Node | undefined): void => {
    if (value === undefined || !ts.isStringLiteralLike(value)) return;
    const name = value.text;
    if (
      !name ||
      name.startsWith('.') ||
      name.startsWith('/') ||
      name.startsWith('#') ||
      name === '@webrad/runtime' ||
      name.startsWith('@webrad/runtime/') ||
      name === '@webrad/restgo-sdk' ||
      name.startsWith('@webrad/restgo-sdk/')
    )
      return;
    imports.add(name);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
      remember(node.moduleSpecifier);
    else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    )
      remember(node.moduleReference.expression);
    else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
      remember(node.argument.literal);
    else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    )
      remember(node.arguments[0]);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(name, source, ts.ScriptTarget.Latest));
  return imports;
}

/** Retains only the current import list for each authored source path. */
export function createExternalPackageImportCollector(): typeof collectExternalPackageImports {
  const cache = new Map<string, { source: string; imports: ReadonlySet<string> }>();
  return (sources) => collectPackageImports(sources, cache);
}

/** Collect package roots/subpaths without treating comments, strings or relative Units as imports. */
export function collectExternalPackageImports(sources: Readonly<Record<string, string>>): string[] {
  return collectPackageImports(sources);
}

function collectPackageImports(
  sources: Readonly<Record<string, string>>,
  cache?: Map<string, { source: string; imports: ReadonlySet<string> }>,
): string[] {
  const imports = new Set<string>();
  if (cache !== undefined) {
    for (const name of cache.keys()) {
      if (!Object.hasOwn(sources, name)) cache.delete(name);
    }
  }
  for (const [name, source] of Object.entries(sources)) {
    const previous = cache?.get(name);
    const current =
      previous?.source === source ? previous : { source, imports: importsInSource(name, source) };
    if (current !== previous) cache?.set(name, current);
    for (const dependency of current.imports) imports.add(dependency);
  }
  return [...imports].sort();
}
