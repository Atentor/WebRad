import { createApiClientDeclarations } from './api-client-declarations.mjs';
import { createFontSources } from './font-sources.mjs';
import { createLucideSources } from './lucide-sources.mjs';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { format, resolveConfig } from 'prettier';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runtimeRoot = path.join(repositoryRoot, 'packages', 'runtime', 'src');
const lucide = await createLucideSources(repositoryRoot);
const outputPath = path.join(repositoryRoot, 'packages', 'compiler', 'src', 'runtime-sources.json');
const sdkRoot = path.join(repositoryRoot, 'packages', 'restgo-sdk', 'src');
const sdkOutputPath = path.join(
  repositoryRoot,
  'packages',
  'compiler',
  'src',
  'restgo-sources.json',
);
const sdkTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'restgo-typings.generated.json',
);
const apiClientTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'api-client-typings.generated.json',
);
const apiClientTypings =
  JSON.stringify(createApiClientDeclarations(repositoryRoot), null, 2) + '\n';
const fileDownloadTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'file-download-typings.generated.json',
);
const fileDownloadTypings =
  JSON.stringify(createApiClientDeclarations(repositoryRoot, ['file-download.ts']), null, 2) + '\n';
const videoTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'video-upload-typings.generated.json',
);
const videoTypings =
  JSON.stringify(
    createApiClientDeclarations(
      repositoryRoot,
      ['video-file-selection.ts', 'video-upload.ts'],
      (name) => name.startsWith('WebVideo'),
    ),
    null,
    2,
  ) + '\n';
const playerTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'video-player-typings.generated.json',
);
const playerTypings =
  JSON.stringify(
    createApiClientDeclarations(
      repositoryRoot,
      ['video-player-types.ts', 'video-player.ts'],
      (name) => name.startsWith('WebVideoPlayer'),
    ),
    null,
    2,
  ) + '\n';

const repeatingGroupTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'repeating-group-typings.generated.json',
);
const repeatingGroupTypings =
  JSON.stringify(createApiClientDeclarations(repositoryRoot, ['repeating-group.ts']), null, 2) +
  '\n';

const chartsTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'charts-typings.generated.json',
);
const chartsTypings =
  JSON.stringify(
    createApiClientDeclarations(repositoryRoot, [
      'charts-data.ts',
      'charts-render.ts',
      'charts.ts',
    ]),
    null,
    2,
  ) + '\n';

const reportBuilderTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'report-builder-typings.generated.json',
);
const reportSourceNames = [
  'report-template.ts',
  'report-format.ts',
  'report-barcode.ts',
  'report-pdf-layout.ts',
  'report-pdf.ts',
  'report-builder.ts',
];
const reportBuilderTypings =
  JSON.stringify(
    createApiClientDeclarations(repositoryRoot, [
      'report-template.ts',
      'report-format.ts',
      'report-builder.ts',
    ]),
    null,
    2,
  ) + '\n';

const timerTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'timer-typings.generated.json',
);
const timerTypings =
  JSON.stringify(
    { source: createApiClientDeclarations(repositoryRoot, ['timer.ts']).source },
    null,
    2,
  ) + '\n';

const messageDialogTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'message-dialog-typings.generated.json',
);
const messageDialogTypings =
  JSON.stringify(createApiClientDeclarations(repositoryRoot, ['message-dialog.ts']), null, 2) +
  '\n';

const crudToolbarTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'crud-toolbar-typings.generated.json',
);
const crudToolbarTypings =
  JSON.stringify(
    createApiClientDeclarations(
      repositoryRoot,
      ['crud-toolbar-model.ts', 'crud-toolbar-source.ts', 'crud-toolbar.ts'],
      (name) => name !== 'CrudToolbarSource' && name !== 'parseCrudToolbarPage',
    ),
    null,
    2,
  ) + '\n';

const paymentsTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'payments-typings.generated.json',
);
const paymentsTypings =
  JSON.stringify(
    createApiClientDeclarations(repositoryRoot, ['payments-types.ts', 'payments.ts'], (name) =>
      name.startsWith('WebPayments'),
    ),
    null,
    2,
  ) + '\n';

const graphqlTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'graphql-typings.generated.json',
);
const graphqlTypings =
  JSON.stringify(
    createApiClientDeclarations(
      repositoryRoot,
      ['graphql.ts', 'data-grid-graphql.ts'],
      (name) =>
        ![
          'DataGridGraphQL',
          'DataGridGraphQLRow',
          'DataGridGraphQLSourceConfiguration',
          'GridGraphQLEvents',
        ].includes(name),
    ),
    null,
    2,
  ) + '\n';

const htmlTypingsPath = path.join(
  repositoryRoot,
  'packages',
  'language',
  'src',
  'html-typings.generated.json',
);
const htmlTypings = await format(
  JSON.stringify(createApiClientDeclarations(repositoryRoot, ['html.ts']), null, 2),
  { ...(await resolveConfig(htmlTypingsPath)), filepath: htmlTypingsPath },
);

const sourceFiles = [
  'menu.ts',
  'floating-menu-model.ts',
  'floating-menu.ts',
  'menu-events.ts',
  'menu-layout.ts',
  'menu-popovers.ts',
  'reusable-menu-layout.ts',
  'menu-reservation.ts',
  'reserved-space.ts',
  'menu-model.ts',
  'menu-restgo.ts',
  'menu-user-settings.ts',
  'menu-user-settings-i18n.ts',
  'menu-user-settings-css.ts',
  'menu-dom.ts',
  'menu-css.ts',
  'login.ts',
  'login-model.ts',
  'login-css.ts',
  'login-recovery.ts',
  'api-client.ts',
  'api-client-authorization.ts',
  'api-client-inputs.ts',
  'api-client-accessors.ts',
  'api-client-store.ts',
  'api-client-selection.ts',
  'api-client-template.ts',
  'component.ts',
  'page-parameters.ts',
  'combo-box-data.ts',
  'charts-data.ts',
  'charts-render.ts',
  'charts.ts',
  'fonts.ts',
  'data-grid.ts',
  'crud-toolbar-model.ts',
  'crud-toolbar-source.ts',
  'crud-toolbar.ts',
  'data-grid-labels.ts',
  'data-grid-request.ts',
  'data-grid-graphql.ts',
  'data-grid-graphql-controls.ts',
  'data-grid-editor-choices.ts',
  'graphql.ts',
  'graphql-editor-choice.ts',
  'repeating-group.ts',
  ...reportSourceNames,
  'timer.ts',
  'payments-types.ts',
  'payments-checkpoint.ts',
  'payments-observation.ts',
  'payments-storage.ts',
  'payments-actions.ts',
  'payments.ts',
  'toast.ts',
  'toast-css.ts',
  'message-dialog.ts',
  'message-dialog-css.ts',
  'theme.ts',
  'file-upload.ts',
  'file-download.ts',
  'video-file-selection.ts',
  'video-upload.ts',
  'video-player-types.ts',
  'video-player-shaka.ts',
  'video-player.ts',
  'controls.ts',
  'edit.ts',
  'edit-mask.ts',
  'date.ts',
  'date-value.ts',
  'date-calendar.ts',
  'line.ts',
  'progress-bar.ts',
  'icon.ts',
  'html.ts',
  'lucide-icons.generated.ts',
  'panel-progress.ts',
  'page.ts',
  'page-event-hooks.ts',
  'page-router.ts',
  'page-host.ts',
  'page-tabs.ts',
  'globals.ts',
  'icons.ts',
  'image-display.ts',
  'image-resampling.ts',
  'index.ts',
  'layout.ts',
  'fit-content-refresh.ts',
  'render.ts',
  'restgo.ts',
  'restgo-page-events.ts',
  'restgo-email-confirmation.ts',
  'visual.ts',
];

const sources = Object.fromEntries(
  await Promise.all(
    sourceFiles.map(async (fileName) => [
      fileName,
      fileName === 'lucide-icons.generated.ts'
        ? lucide.source
        : await fs.readFile(path.join(runtimeRoot, fileName), 'utf8'),
    ]),
  ),
);
const expected = `${JSON.stringify(sources, null, 2)}\n`;

async function collectTypeScriptSources(directory, prefix = '') {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const relative = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) {
      result.push(...(await collectTypeScriptSources(path.join(directory, entry.name), relative)));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      result.push(relative);
    }
  }
  return result;
}

const sdkFileNames = await collectTypeScriptSources(sdkRoot);
const sdkSources = Object.fromEntries(
  await Promise.all(
    sdkFileNames.map(async (fileName) => [
      fileName,
      await fs.readFile(path.join(sdkRoot, fileName), 'utf8'),
    ]),
  ),
);

function collectDeclarationStatements(fileName, contents, declaredNames) {
  const source = ts.createSourceFile(fileName, contents, ts.ScriptTarget.Latest, true);
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const clause = statement.importClause;
    if (
      clause?.name ||
      (clause?.namedBindings && !ts.isNamedImports(clause.namedBindings)) ||
      (clause?.namedBindings &&
        ts.isNamedImports(clause.namedBindings) &&
        clause.namedBindings.elements.some((item) =>
          item.propertyName === undefined ? false : item.name.text !== item.propertyName.text,
        ))
    ) {
      throw new Error(
        `RestGO declaration roll-up does not support aliased imports in ${fileName}.`,
      );
    }
  }
  const declarations = source.statements.filter(
    (statement) => !ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement),
  );
  for (const statement of declarations) {
    const names = ts.isVariableStatement(statement)
      ? statement.declarationList.declarations.map((declaration) => declaration.name)
      : [statement.name];
    for (const name of names) {
      if (!name || !ts.isIdentifier(name)) continue;
      const previousFile = declaredNames.get(name.text);
      if (previousFile && previousFile !== fileName) {
        throw new Error(
          `RestGO declaration name ${name.text} is duplicated in ${previousFile} and ${fileName}.`,
        );
      }
      declaredNames.set(name.text, fileName);
    }
  }
  const transformed = ts.transform(source, [
    (context) => {
      const visit = (node) => {
        if (
          node.kind === ts.SyntaxKind.DeclareKeyword ||
          node.kind === ts.SyntaxKind.ExportKeyword ||
          node.kind === ts.SyntaxKind.DefaultKeyword ||
          ts.isImportDeclaration(node) ||
          ts.isExportDeclaration(node)
        ) {
          return undefined;
        }
        if (ts.isImportTypeNode(node)) {
          throw new Error(`RestGO declaration roll-up requires named type imports in ${fileName}.`);
        }
        return ts.visitEachChild(node, visit, context);
      };
      return (node) => ts.visitNode(node, visit);
    },
  ]);
  try {
    return ts
      .createPrinter({ newLine: ts.NewLineKind.LineFeed })
      .printFile(transformed.transformed[0]);
  } finally {
    transformed.dispose();
  }
}

const declarationRoot = path.join(repositoryRoot, 'packages');
const declarationOutput = path.join(repositoryRoot, '.embedded-declaration-virtual');
const declarationOptions = {
  declaration: true,
  emitDeclarationOnly: true,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  newLine: ts.NewLineKind.LineFeed,
  noEmitOnError: true,
  noImplicitOverride: true,
  noUncheckedIndexedAccess: true,
  outDir: declarationOutput,
  rootDir: declarationRoot,
  skipLibCheck: true,
  strict: true,
  target: ts.ScriptTarget.ES2022,
  types: [],
  verbatimModuleSyntax: true,
};
const embeddedLibraries = [
  { root: runtimeRoot, sources, directory: '__runtime' },
  { root: sdkRoot, sources: sdkSources, directory: '__restgo' },
];
const declarationHost = ts.createCompilerHost(declarationOptions);
const canonicalFileName = (fileName) =>
  declarationHost.getCanonicalFileName(path.normalize(fileName));
const declarationInputs = embeddedLibraries.flatMap(({ root, sources }) =>
  Object.entries(sources).map(([fileName, text]) => [path.join(root, fileName), text]),
);
const declarationSourceText = new Map(
  declarationInputs.map(([fileName, text]) => [canonicalFileName(fileName), text]),
);
const diskReadFile = declarationHost.readFile;
const diskFileExists = declarationHost.fileExists;
declarationHost.readFile = (fileName) =>
  declarationSourceText.get(canonicalFileName(fileName)) ?? diskReadFile(fileName);
declarationHost.fileExists = (fileName) =>
  declarationSourceText.has(canonicalFileName(fileName)) || diskFileExists(fileName);
const declarationProgram = ts.createProgram(
  declarationInputs.map(([fileName]) => fileName),
  declarationOptions,
  declarationHost,
);
const emittedDeclarations = new Map();
const declarationEmit = declarationProgram.emit(undefined, (fileName, text) => {
  const relative = path.relative(declarationOutput, fileName).replaceAll('\\', '/');
  emittedDeclarations.set(relative, text);
});
if (declarationEmit.emitSkipped) {
  throw new Error(
    ts.formatDiagnosticsWithColorAndContext(declarationEmit.diagnostics, {
      getCanonicalFileName: (fileName) => fileName,
      getCurrentDirectory: () => repositoryRoot,
      getNewLine: () => '\n',
    }),
  );
}
const embeddedDeclarations = Object.fromEntries(
  embeddedLibraries.flatMap(({ root, sources, directory }) => {
    const relativeRoot = path.relative(declarationRoot, root).replaceAll('\\', '/');
    return Object.keys(sources).map((sourceName) => {
      const fileName = sourceName.slice(0, -'.ts'.length) + '.d.ts';
      const text = emittedDeclarations.get(`${relativeRoot}/${fileName}`);
      if (text === undefined) {
        throw new Error(`Missing embedded declaration ${directory}/${fileName}`);
      }
      return [`${directory}/${fileName}`, text];
    });
  }),
);
const declaredNames = new Map();
const rolledUpDeclarations = Object.entries(embeddedDeclarations)
  .filter(([fileName]) => fileName.startsWith('__restgo/'))
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([fileName, contents]) => collectDeclarationStatements(fileName, contents, declaredNames))
  .join('\n');
const sdkEntrySource = declarationProgram.getSourceFile(path.join(sdkRoot, 'index.ts'));
const checker = declarationProgram.getTypeChecker();
const sdkEntrySymbol = sdkEntrySource && checker.getSymbolAtLocation(sdkEntrySource);
if (!sdkEntrySymbol) throw new Error('RestGO SDK entry module could not be resolved.');
const publicExports = checker
  .getExportsOfModule(sdkEntrySymbol)
  .sort((left, right) => left.name.localeCompare(right.name))
  .map((symbol) => {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    return ts.factory.createExportSpecifier(
      !(target.flags & ts.SymbolFlags.Value),
      target.name === symbol.name ? undefined : ts.factory.createIdentifier(target.name),
      ts.factory.createIdentifier(symbol.name),
    );
  });
const publicExportStatement = ts.factory.createExportDeclaration(
  undefined,
  false,
  ts.factory.createNamedExports(publicExports),
  undefined,
);
const publicExportDeclaration = ts
  .createPrinter({ newLine: ts.NewLineKind.LineFeed })
  .printNode(
    ts.EmitHint.Unspecified,
    publicExportStatement,
    ts.createSourceFile('restgo.d.ts', '', ts.ScriptTarget.Latest),
  );
const sdkTypings = `declare module '@webrad/restgo-sdk' {\n${rolledUpDeclarations}\n${publicExportDeclaration}\n}\n`;

const outputs = [
  [
    path.join(repositoryRoot, 'packages', 'language', 'src', 'edit-typings.generated.json'),
    JSON.stringify(
      createApiClientDeclarations(repositoryRoot, ['edit-mask.ts', 'edit.ts']),
      null,
      2,
    ) + '\n',
  ],
  [
    path.join(repositoryRoot, 'packages', 'language', 'src', 'date-typings.generated.json'),
    JSON.stringify(
      createApiClientDeclarations(
        repositoryRoot,
        ['date-value.ts', 'date.ts'],
        (name) =>
          name.startsWith('WebDate') || name === 'configureWebDate' || name === 'isWebDateValue',
      ),
      null,
      2,
    ) + '\n',
  ],
  [
    path.join(repositoryRoot, 'packages', 'language', 'src', 'login-typings.generated.json'),
    JSON.stringify(
      createApiClientDeclarations(
        repositoryRoot,
        ['login-model.ts', 'login.ts'],
        (name) =>
          name.startsWith('WebLogin') ||
          name.startsWith('createDefaultWebLogin') ||
          name === 'parseWebLoginConfiguration' ||
          name === 'WEB_LOGIN_STYLE_SLOTS',
      ),
      null,
      2,
    ) + '\n',
  ],
  [
    path.join(repositoryRoot, 'packages', 'language', 'src', 'theme-typings.generated.json'),
    JSON.stringify(createApiClientDeclarations(repositoryRoot, ['theme.ts']), null, 2) + '\n',
  ],
  [
    path.join(repositoryRoot, 'packages', 'language', 'src', 'menu-typings.generated.json'),
    JSON.stringify(
      createApiClientDeclarations(
        repositoryRoot,
        ['menu-model.ts', 'menu.ts'],
        (name) =>
          name.startsWith('WebMenu') ||
          [
            'createDefaultWebMenuConfiguration',
            'createProjectWebMenuAppearance',
            'isWebMenuLink',
            'parseWebMenuConfiguration',
            'webMenuItemPath',
          ].includes(name),
      ),
      null,
      2,
    ) + '\n',
  ],
  [
    path.join(
      repositoryRoot,
      'packages',
      'language',
      'src',
      'floating-menu-typings.generated.json',
    ),
    JSON.stringify(
      createApiClientDeclarations(
        repositoryRoot,
        ['floating-menu-model.ts', 'floating-menu.ts'],
        (name) =>
          name.startsWith('WebFloatingMenu') ||
          name === 'createDefaultWebFloatingMenuConfiguration' ||
          name === 'parseWebFloatingMenuConfiguration',
      ),
      null,
      2,
    ) + '\n',
  ],
  [path.join(runtimeRoot, 'lucide-icons.generated.ts'), lucide.source],
  [path.join(repositoryRoot, 'licenses', 'Lucide.txt'), lucide.license],
  [
    path.join(repositoryRoot, 'packages', 'compiler', 'src', 'lucide-sources.generated.json'),
    lucide.metadata,
  ],
  [
    path.join(repositoryRoot, 'packages', 'compiler', 'src', 'font-sources.generated.json'),
    await createFontSources(repositoryRoot),
  ],
  [reportBuilderTypingsPath, reportBuilderTypings],
  [repeatingGroupTypingsPath, repeatingGroupTypings],
  [chartsTypingsPath, chartsTypings],
  [playerTypingsPath, playerTypings],
  [
    path.join(repositoryRoot, 'packages', 'compiler', 'src', 'shaka-sources.generated.json'),
    JSON.stringify(
      {
        version: JSON.parse(
          await fs.readFile(
            path.join(repositoryRoot, 'node_modules', 'shaka-player', 'package.json'),
            'utf8',
          ),
        ).version,
        javascript: await fs.readFile(
          path.join(repositoryRoot, 'node_modules', 'shaka-player', 'dist', 'shaka-player.ui.js'),
          'utf8',
        ),
        declarations: await fs.readFile(
          path.join(repositoryRoot, 'node_modules', 'shaka-player', 'dist', 'shaka-player.ui.d.ts'),
          'utf8',
        ),
        css: await fs.readFile(
          path.join(repositoryRoot, 'node_modules', 'shaka-player', 'dist', 'controls.css'),
          'utf8',
        ),
        license: await fs.readFile(
          path.join(repositoryRoot, 'node_modules', 'shaka-player', 'LICENSE'),
          'utf8',
        ),
      },
      null,
      2,
    ) + '\n',
  ],
  [timerTypingsPath, timerTypings],
  [messageDialogTypingsPath, messageDialogTypings],
  [crudToolbarTypingsPath, crudToolbarTypings],
  [paymentsTypingsPath, paymentsTypings],
  [graphqlTypingsPath, graphqlTypings],
  [htmlTypingsPath, htmlTypings],
  [fileDownloadTypingsPath, fileDownloadTypings],
  [videoTypingsPath, videoTypings],
  [outputPath, expected],
  [
    path.join(
      repositoryRoot,
      'packages',
      'compiler',
      'src',
      'embedded-declarations.generated.json',
    ),
    `${JSON.stringify(embeddedDeclarations, null, 2)}\n`,
  ],
  [apiClientTypingsPath, apiClientTypings],
  [sdkOutputPath, `${JSON.stringify(sdkSources, null, 2)}\n`],
  [sdkTypingsPath, `${JSON.stringify(sdkTypings, null, 2)}\n`],
];

async function collectVendorDeclarations(directory, prefix = '') {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const relative = path.posix.join(prefix, entry.name);
    if (entry.isDirectory())
      result.push(...(await collectVendorDeclarations(path.join(directory, entry.name), relative)));
    else if (entry.name.endsWith('.d.ts'))
      result.push([relative, await fs.readFile(path.join(directory, entry.name), 'utf8')]);
  }
  return result;
}

const pdfLibraryRoot = path.join(repositoryRoot, 'node_modules', 'pdf-lib');
const barcodeRoot = path.join(repositoryRoot, 'node_modules', '@bwip-js', 'browser');
const barcodeSource = await fs.readFile(path.join(barcodeRoot, 'dist', 'bwip-js.mjs'), 'utf8');
const barcodeNotices = [
  barcodeSource.slice(0, barcodeSource.indexOf('"use strict"')),
  barcodeSource.slice(
    barcodeSource.indexOf('// JavaScript implementation of stb_truetype.h'),
    barcodeSource.indexOf('var STBTT ='),
  ),
]
  .map((notice) => notice.replace(/^\/\/ ?/gm, '').trim())
  .join('\n\n');
const barcodeBundle = await (
  await import('esbuild')
).build({
  entryPoints: [path.join(barcodeRoot, 'dist', 'bwip-js.mjs')],
  platform: 'browser',
  format: 'esm',
  bundle: true,
  minify: true,
  write: false,
});
const pdfSources = {
  barcode: {
    javascript: barcodeBundle.outputFiles[0].text,
    declarations: await fs.readFile(path.join(barcodeRoot, 'dist', 'bwip-js.d.ts'), 'utf8'),
    license: barcodeNotices,
  },
  version: JSON.parse(await fs.readFile(path.join(pdfLibraryRoot, 'package.json'), 'utf8')).version,
  javascript: await fs.readFile(path.join(pdfLibraryRoot, 'dist', 'pdf-lib.esm.min.js'), 'utf8'),
  license: await fs.readFile(path.join(pdfLibraryRoot, 'LICENSE.md'), 'utf8'),
  dependencyLicenses: Object.fromEntries(
    await Promise.all(
      [
        [
          'standard-fonts-MIT.txt',
          path.join(repositoryRoot, 'node_modules', '@pdf-lib', 'standard-fonts', 'LICENSE.md'),
        ],
        ['upng-MIT.txt', path.join(repositoryRoot, 'node_modules', '@pdf-lib', 'upng', 'LICENSE')],
        ['pako-MIT-Zlib.txt', path.join(repositoryRoot, 'node_modules', 'pako', 'LICENSE')],
        ['tslib-0BSD.txt', path.join(pdfLibraryRoot, 'node_modules', 'tslib', 'LICENSE.txt')],
      ].map(async ([name, licensePath]) => [name, await fs.readFile(licensePath, 'utf8')]),
    ),
  ),
  declarations: Object.fromEntries(
    await collectVendorDeclarations(path.join(pdfLibraryRoot, 'es')),
  ),
  standardFontDeclarations: Object.fromEntries(
    await collectVendorDeclarations(
      path.join(repositoryRoot, 'node_modules', '@pdf-lib', 'standard-fonts', 'es'),
    ),
  ),
};
outputs.push([
  path.join(repositoryRoot, 'packages', 'compiler', 'src', 'pdf-lib-sources.generated.json'),
  JSON.stringify(pdfSources, null, 2) + '\n',
]);
outputs.push([
  path.join(repositoryRoot, 'packages', 'compiler', 'src', 'license-sources.generated.json'),
  JSON.stringify(
    { webrad: await fs.readFile(path.join(repositoryRoot, 'LICENSE'), 'utf8') },
    null,
    2,
  ) + '\n',
]);

for (const output of outputs) {
  const [fileName, contents] = output;
  if (path.extname(fileName) !== '.json') continue;
  output[1] = await format(contents, {
    ...(await resolveConfig(fileName)),
    filepath: fileName,
  });
}

if (globalThis.process.argv.includes('--check')) {
  for (const [fileName, contents] of outputs) {
    const actual = await fs.readFile(fileName, 'utf8').catch(() => '');
    if (actual !== contents) {
      throw new Error(
        'Embedded runtime or RestGO sources and typings are stale. Run npm run runtime:sources.',
      );
    }
  }
} else {
  for (const [fileName, contents] of outputs) {
    await fs.writeFile(fileName, contents, 'utf8');
  }
}
