import * as monacoApi from 'monaco-editor/editor';
// Monaco's aggregate `features/register.all` entrypoint pulls every editor contribution into
// the renderer (including diff, GPU, color-picker, quick-access, and mobile-only features). That
// exceeds the production renderer's 4 GB build budget. These public granular entrypoints retain
// the complete code-editing experience while keeping unrelated contributions out of the bundle.
import 'monaco-editor/features/bracketMatching/register';
import 'monaco-editor/features/clipboard/register';
import 'monaco-editor/features/codeAction/register';
import 'monaco-editor/features/codeEditor/register';
import 'monaco-editor/features/codelens/register';
import 'monaco-editor/features/codicon/register';
import 'monaco-editor/features/comment/register';
import 'monaco-editor/features/contextmenu/register';
import 'monaco-editor/features/documentSymbols/register';
// Register its shared service before the lazy TypeScript worker can add editor contributions.
import 'monaco-editor/features/dropOrPasteInto/register';
import 'monaco-editor/features/find/register';
import 'monaco-editor/features/folding/register';
import 'monaco-editor/features/format/register';
import 'monaco-editor/features/gotoError/register';
import 'monaco-editor/features/gotoLine/register';
import 'monaco-editor/features/gotoSymbol/register';
import 'monaco-editor/features/hover/register';
import 'monaco-editor/features/indentation/register';
// Monaco 0.56's inline-completions contribution owns the classic suggest controller/widget too.
// `features/suggest/register` alone only registers the inline suggestion source.
import 'monaco-editor/features/inlineCompletions/register';
import 'monaco-editor/features/linesOperations/register';
import 'monaco-editor/features/links/register';
import 'monaco-editor/features/multicursor/register';
import 'monaco-editor/features/parameterHints/register';
import 'monaco-editor/features/referenceSearch/register';
import 'monaco-editor/features/rename/register';
import 'monaco-editor/features/snippet/register';
import 'monaco-editor/features/stickyScroll/register';
import 'monaco-editor/features/suggest/register';
import 'monaco-editor/features/tokenization/register';
import 'monaco-editor/features/unicodeHighlighter/register';
import 'monaco-editor/features/wordHighlighter/register';
import {
  conf as typeScriptLanguageConfiguration,
  language as typeScriptLanguage,
} from 'monaco-editor/languages/definitions/typescript/typescript';
import * as typescriptApi from 'monaco-editor/languages/features/typescript/register';
import { supportsTypeScriptThisExpression } from './page-component-completions';
import { canonicalMonacoResource } from './monaco-resource';
import { installMonacoLucideIcons } from './monaco-icons';

installMonacoLucideIcons(document);

export const WEBRAD_MONACO_DARK_THEME = 'webrad-dark';
export const WEBRAD_MONACO_LIGHT_THEME = 'webrad-light';

export type WebRadMonacoTheme = typeof WEBRAD_MONACO_DARK_THEME | typeof WEBRAD_MONACO_LIGHT_THEME;

interface ExtraLibraryRegistration {
  readonly content: string;
  readonly disposable: monacoApi.IDisposable;
}

const extraLibraryRegistrations = new Map<string, ExtraLibraryRegistration>();
let configured = false;
let typeScriptWorkerFactoryPromise:
  ReturnType<typeof typescriptApi.getTypeScriptWorker> | undefined;

// Monaco 0.58 embeds TypeScript 5.9.3, but its public compatibility enums stop at ES2020/NodeJs.
// These are the TypeScript enum values for ScriptTarget.ES2022 and ModuleResolutionKind.Bundler.
const SCRIPT_TARGET_ES2022 = 9 as typescriptApi.ScriptTarget;
const MODULE_RESOLUTION_BUNDLER = 100 as typescriptApi.ModuleResolutionKind;

const COMPLETE_MODE_CONFIGURATION: typescriptApi.ModeConfiguration = {
  codeActions: true,
  completionItems: true,
  definitions: true,
  diagnostics: true,
  documentHighlights: true,
  documentRangeFormattingEdits: true,
  documentSymbols: true,
  hovers: true,
  inlayHints: false,
  onTypeFormattingEdits: true,
  references: true,
  rename: true,
  signatureHelp: true,
};

const DARK_THEME: monacoApi.editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'C586C0' },
    { token: 'type.identifier', foreground: '4EC9B0' },
    { token: 'string', foreground: 'CE9178' },
    { token: 'number', foreground: 'B5CEA8' },
    { token: 'regexp', foreground: 'D16969' },
    { token: 'delimiter', foreground: 'D4D4D4' },
    { token: 'operator.sql', foreground: 'C586C0' },
    { token: 'predefined.sql', foreground: 'E6CD8C', fontStyle: '' },
    { token: 'identifier.sql', foreground: 'A6D5B5' },
    { token: 'identifier.quote.sql', foreground: 'A6D5B5' },
    { token: 'string.sql', foreground: 'CE9178' },
  ],
  colors: {
    'editor.background': '#1E1E1E',
    'editor.foreground': '#D4D4D4',
    'editor.findMatchBackground': '#F0BD5666',
    'editor.findMatchHighlightBackground': '#F0BD5633',
    'editor.focusedStackFrameHighlightBackground': '#66D19E24',
    'editor.inactiveSelectionBackground': '#3A3D41',
    'editor.lineHighlightBackground': '#FFFFFF0A',
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': '#264F78',
    'editor.stackFrameHighlightBackground': '#F0BD5624',
    'editor.wordHighlightBackground': '#49A6FF24',
    'editor.wordHighlightStrongBackground': '#49A6FF3D',
    'editorBracketHighlight.foreground1': '#49A6FF',
    'editorBracketHighlight.foreground2': '#C586C0',
    'editorBracketHighlight.foreground3': '#66D19E',
    'editorBracketHighlight.foreground4': '#F0BD56',
    'editorBracketHighlight.foreground5': '#CE9178',
    'editorBracketHighlight.foreground6': '#4EC9B0',
    'editorBracketHighlight.unexpectedBracket.foreground': '#FF6B78',
    'editorCursor.foreground': '#AEAFAD',
    'editorError.foreground': '#FF6B78',
    'editorGutter.background': '#1E1E1E',
    'editorHint.foreground': '#66D19E',
    'editorHoverWidget.background': '#252526',
    'editorHoverWidget.border': '#454545',
    'editorIndentGuide.activeBackground1': '#707070',
    'editorIndentGuide.background1': '#404040',
    'editorInfo.foreground': '#49A6FF',
    'editorLineNumber.activeForeground': '#C6C6C6',
    'editorLineNumber.foreground': '#858585',
    'editorLink.activeForeground': '#70BAFF',
    'editorMarkerNavigation.background': '#252526',
    'editorOverviewRuler.border': '#00000000',
    'editorSuggestWidget.background': '#252526',
    'editorSuggestWidget.border': '#454545',
    'editorSuggestWidget.focusHighlightForeground': '#FFFFFF',
    'editorSuggestWidget.foreground': '#D4D4D4',
    'editorSuggestWidget.highlightForeground': '#70BAFF',
    'editorSuggestWidget.selectedBackground': '#094771',
    'editorWarning.foreground': '#F0BD56',
    'editorWhitespace.foreground': '#404040',
    'editorWidget.background': '#252526',
    'editorWidget.border': '#454545',
    focusBorder: '#007ACC',
    'minimap.background': '#1E1E1E',
    'scrollbarSlider.activeBackground': '#BFBFBF66',
    'scrollbarSlider.background': '#79797966',
    'scrollbarSlider.hoverBackground': '#646464B3',
  },
};

const LIGHT_THEME: monacoApi.editor.IStandaloneThemeData = {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '008000', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'AF00DB' },
    { token: 'type.identifier', foreground: '267F99' },
    { token: 'string', foreground: 'A31515' },
    { token: 'number', foreground: '098658' },
    { token: 'regexp', foreground: '811F3F' },
    { token: 'delimiter', foreground: '383A42' },
    { token: 'operator.sql', foreground: 'AF00DB' },
    { token: 'predefined.sql', foreground: '785600', fontStyle: '' },
    { token: 'identifier.sql', foreground: '286345' },
    { token: 'identifier.quote.sql', foreground: '286345' },
    { token: 'string.sql', foreground: 'A31515' },
  ],
  colors: {
    'editor.background': '#FFFFFF',
    'editor.foreground': '#202936',
    'editor.findMatchBackground': '#F0BD5680',
    'editor.findMatchHighlightBackground': '#F0BD5645',
    'editor.focusedStackFrameHighlightBackground': '#18865624',
    'editor.inactiveSelectionBackground': '#1479D326',
    'editor.lineHighlightBackground': '#1479D30A',
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': '#1479D34D',
    'editor.stackFrameHighlightBackground': '#A66A0024',
    'editor.wordHighlightBackground': '#1479D31F',
    'editor.wordHighlightStrongBackground': '#1479D338',
    'editorBracketHighlight.foreground1': '#1479D3',
    'editorBracketHighlight.foreground2': '#AF00DB',
    'editorBracketHighlight.foreground3': '#188656',
    'editorBracketHighlight.foreground4': '#A66A00',
    'editorBracketHighlight.foreground5': '#A31515',
    'editorBracketHighlight.foreground6': '#267F99',
    'editorBracketHighlight.unexpectedBracket.foreground': '#C93748',
    'editorCursor.foreground': '#1479D3',
    'editorError.foreground': '#C93748',
    'editorGutter.background': '#FFFFFF',
    'editorHint.foreground': '#188656',
    'editorHoverWidget.background': '#F9FAFC',
    'editorHoverWidget.border': '#9DA9B8',
    'editorIndentGuide.activeBackground1': '#1479D380',
    'editorIndentGuide.background1': '#CBD2DCB3',
    'editorInfo.foreground': '#1479D3',
    'editorLineNumber.activeForeground': '#202936',
    'editorLineNumber.foreground': '#8290A3',
    'editorLink.activeForeground': '#005FB8',
    'editorMarkerNavigation.background': '#F9FAFC',
    'editorOverviewRuler.border': '#00000000',
    'editorSuggestWidget.background': '#F9FAFC',
    'editorSuggestWidget.border': '#9DA9B8',
    'editorSuggestWidget.focusHighlightForeground': '#FFFFFF',
    'editorSuggestWidget.foreground': '#202936',
    'editorSuggestWidget.highlightForeground': '#005FB8',
    'editorSuggestWidget.selectedBackground': '#1479D3',
    'editorWarning.foreground': '#A66A00',
    'editorWhitespace.foreground': '#9DA9B880',
    'editorWidget.background': '#F9FAFC',
    'editorWidget.border': '#9DA9B8',
    focusBorder: '#1479D3',
    'minimap.background': '#FFFFFF',
    'scrollbarSlider.activeBackground': '#65718466',
    'scrollbarSlider.background': '#65718433',
    'scrollbarSlider.hoverBackground': '#65718452',
  },
};

export function webradMonacoTheme(theme: 'dark' | 'light'): WebRadMonacoTheme {
  return theme === 'dark' ? WEBRAD_MONACO_DARK_THEME : WEBRAD_MONACO_LIGHT_THEME;
}

export function configureMonaco(): void {
  if (configured) return;

  // Register the metadata without a second, lazy exclusive tokenizer factory.
  // Keep one synchronous owner for syntax tokens; semantic services stay lazy.
  monacoApi.languages.register({
    id: 'typescript',
    extensions: ['.ts', '.tsx', '.cts', '.mts'],
    aliases: ['TypeScript', 'ts', 'typescript'],
    mimetypes: ['text/typescript'],
  });

  monacoApi.editor.defineTheme(WEBRAD_MONACO_DARK_THEME, DARK_THEME);
  monacoApi.editor.defineTheme(WEBRAD_MONACO_LIGHT_THEME, LIGHT_THEME);

  // The editor's first model must have syntax tokens immediately. Keep Monaco's
  // official Monarch grammar eager; only the semantic TypeScript service is lazy.
  monacoApi.languages.setLanguageConfiguration('typescript', typeScriptLanguageConfiguration);
  monacoApi.languages.setMonarchTokensProvider('typescript', typeScriptLanguage);

  typescriptApi.typescriptDefaults.setCompilerOptions({
    allowNonTsExtensions: true,
    allowSyntheticDefaultImports: true,
    customConditions: ['browser'],
    esModuleInterop: true,
    forceConsistentCasingInFileNames: true,
    jsx: typescriptApi.JsxEmit.ReactJSX,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    module: typescriptApi.ModuleKind.ESNext,
    moduleResolution: MODULE_RESOLUTION_BUNDLER,
    noEmit: true,
    noImplicitOverride: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    strict: true,
    target: SCRIPT_TARGET_ES2022,
    types: [],
    useUnknownInCatchVariables: true,
    verbatimModuleSyntax: true,
  });
  typescriptApi.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSuggestionDiagnostics: false,
    noSyntaxValidation: false,
    onlyVisible: false,
  });
  typescriptApi.typescriptDefaults.setModeConfiguration(COMPLETE_MODE_CONFIGURATION);
  typescriptApi.typescriptDefaults.setEagerModelSync(true);
  typescriptApi.typescriptDefaults.setInlayHintsOptions({
    includeInlayEnumMemberValueHints: false,
    includeInlayFunctionLikeReturnTypeHints: false,
    includeInlayFunctionParameterTypeHints: false,
    includeInlayParameterNameHints: 'none',
    includeInlayParameterNameHintsWhenArgumentMatchesName: false,
    includeInlayPropertyDeclarationTypeHints: false,
    includeInlayVariableTypeHints: false,
  });

  configured = true;
}

type ExtraLibraryModelChange =
  | {
      readonly kind: 'update';
      readonly model: monacoApi.editor.ITextModel;
      readonly content: string;
    }
  | { readonly kind: 'dispose'; readonly model: monacoApi.editor.ITextModel };

function planExtraLibraryModelChange(
  path: string,
  previousContent: string | undefined,
  nextContent: string | undefined,
): ExtraLibraryModelChange | null {
  const model = monacoApi.editor.getModel(monacoApi.Uri.parse(path));
  if (model === null || model.isDisposed()) return null;

  const content = model.getValue();
  if (nextContent === undefined) {
    if (previousContent !== undefined && content === previousContent)
      return { kind: 'dispose', model };
    throw new Error(`A Monaco model conflicts with the removed TypeScript declaration at ${path}.`);
  }
  if (content === nextContent) return null;
  if (previousContent !== undefined && content === previousContent) {
    return { kind: 'update', model, content: nextContent };
  }
  throw new Error(`A Monaco model conflicts with the TypeScript declaration at ${path}.`);
}

export function synchronizeMonacoExtraLibraries(
  libraries: Readonly<Record<string, string>>,
  projectSourceResources: readonly string[] = [],
): void {
  configureMonaco();
  const canonicalLibraries = new Map(
    Object.entries(libraries).map(([path, content]) => [canonicalMonacoResource(path), content]),
  );
  const nextPaths = new Set(canonicalLibraries.keys());
  const projectSourcePaths = new Set(projectSourceResources.map(canonicalMonacoResource));
  const modelChanges = new Map<string, ExtraLibraryModelChange>();

  for (const path of new Set([...extraLibraryRegistrations.keys(), ...nextPaths])) {
    if (projectSourcePaths.has(path)) {
      throw new Error(
        `A project source model conflicts with the TypeScript declaration at ${path}.`,
      );
    }
  }
  for (const [path, registration] of extraLibraryRegistrations) {
    const nextContent = canonicalLibraries.get(path);
    if (nextContent === registration.content) continue;
    const change = planExtraLibraryModelChange(path, registration.content, nextContent);
    if (change !== null) modelChanges.set(path, change);
  }
  for (const [path, content] of canonicalLibraries) {
    if (extraLibraryRegistrations.has(path)) continue;
    const change = planExtraLibraryModelChange(path, undefined, content);
    if (change !== null) modelChanges.set(path, change);
  }

  for (const change of modelChanges.values()) {
    if (change.kind === 'dispose') change.model.dispose();
    else change.model.setValue(change.content);
  }

  for (const [path, registration] of extraLibraryRegistrations) {
    if (nextPaths.has(path)) continue;
    registration.disposable.dispose();
    extraLibraryRegistrations.delete(path);
  }

  for (const [path, content] of canonicalLibraries) {
    const current = extraLibraryRegistrations.get(path);
    if (current?.content === content) continue;
    current?.disposable.dispose();
    extraLibraryRegistrations.delete(path);
    extraLibraryRegistrations.set(path, {
      content,
      disposable: typescriptApi.typescriptDefaults.addExtraLib(content, path),
    });
  }
}

/** Uses the same TypeScript parser as Monaco to reject non-expression completion positions. */
export async function isTypeScriptThisExpressionPosition(
  resource: string,
  offset: number,
): Promise<boolean> {
  const uri = monacoApi.Uri.parse(resource);
  const workerFactoryPromise =
    typeScriptWorkerFactoryPromise ??
    (typeScriptWorkerFactoryPromise = typescriptApi.getTypeScriptWorker());
  try {
    const workerFactory = await workerFactoryPromise;
    const worker = await workerFactory(uri);
    const completionInfo: unknown = await worker.getCompletionsAtPosition(uri.toString(), offset);
    return supportsTypeScriptThisExpression(completionInfo);
  } catch {
    if (typeScriptWorkerFactoryPromise === workerFactoryPromise) {
      typeScriptWorkerFactoryPromise = undefined;
    }
    return false;
  }
}

/** Clears module-owned state so unit tests remain isolated. Not for application lifecycle use. */
export function resetMonacoSetupForTests(): void {
  for (const registration of extraLibraryRegistrations.values()) {
    registration.disposable.dispose();
  }
  extraLibraryRegistrations.clear();
  typeScriptWorkerFactoryPromise = undefined;
  configured = false;
}
