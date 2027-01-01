import { Icon } from './Icon';
import { useShortcuts } from '../shortcuts';
import { useEditorFont } from '../font-preferences';
import Editor, { loader } from '@monaco-editor/react';
import * as monacoApi from 'monaco-editor/editor';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import tsWorker from '../typescript.worker?worker';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useRef,
  useSyncExternalStore,
  type ReactElement,
} from 'react';
import { PackageDefinitionDialog, type PackageDefinitionTarget } from './PackageDefinitionDialog';
import { observeMonacoFontMetrics } from '../monaco-font-metrics';
import { registerMonacoActiveFunction } from '../monaco-active-function';
import { registerMonacoContextEnter } from '../monaco-context-enter';
import { synchronizeMonacoModel } from '../monaco-model-sync';
import { restoreMonacoViewState } from '../monaco-view-state';
import { createDebugHoverProvider, type DebugHoverContext } from '../debugger-hover';
import { EDITOR_COMMAND_ACTIONS, isEditorEditCommand } from '../workbench-commands';
import type {
  DebugBreakpoint,
  DebugLocation,
  ResolvedDebugBreakpoint,
} from '../../../shared/debugger-contracts';
import '../debugger.css';
import type { EditorProblem } from '../editor-problems';
import {
  pageComponentCompletionSymbols,
  type PageComponentSymbol,
} from '../page-component-completions';
import { canonicalMonacoResource as canonicalResource } from '../monaco-resource';
import {
  configureMonaco,
  isTypeScriptThisExpressionPosition,
  synchronizeMonacoExtraLibraries,
  webradMonacoTheme,
} from '../monaco-setup';

self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string): Worker {
    return label === 'typescript' || label === 'javascript' ? new tsWorker() : new editorWorker();
  },
};

loader.config({ monaco: monacoApi });

export interface EditorCursorStatus {
  readonly line: number;
  readonly column: number;
  readonly selectionLength: number;
}

export interface EditorNavigationTarget {
  readonly resource: string;
  readonly line: number;
  readonly column?: number;
  readonly endLine?: number;
  readonly endColumn?: number;
  readonly requestId: number;
}

interface CodeEditorProps {
  readonly path: string;
  readonly value: string;
  readonly theme: 'dark' | 'light';
  readonly breadcrumb: readonly string[];
  readonly extraLibraries: Readonly<Record<string, string>>;
  readonly projectSources: Readonly<Record<string, string>>;
  readonly projectSourceUri?: (sourceKey: string) => string;
  readonly pageComponents: readonly PageComponentSymbol[];
  readonly buildProblems: readonly EditorProblem[];
  readonly navigateTo?: EditorNavigationTarget | null;
  readonly sourcePath?: string;
  readonly debugBreakpoints?: readonly ResolvedDebugBreakpoint[];
  readonly debugLocation?: DebugLocation | null;
  readonly debugging?: boolean;
  readonly debugHoverContext?: DebugHoverContext | null;
  readonly onToggleBreakpoint?: (path: string, line: number) => void;
  readonly onBreakpointsMoved?: (breakpoints: readonly DebugBreakpoint[]) => void;
  readonly onSourceChange: (resource: string, value: string) => void;
  readonly onMarkersChange: (markers: readonly monacoApi.editor.IMarker[]) => void;
  readonly onCursorChange?: (status: EditorCursorStatus) => void;
  readonly onSave: () => void;
}

const BUILD_MARKER_OWNER = 'webrad-build';
const managedModelUris = new Set<string>();
const buildMarkerUris = new Set<string>();
const ACTIVE_FUNCTION_HIGHLIGHT_KEY = 'webrad:ide:active-function-highlight';

const modelViewStates = new Map<string, monacoApi.editor.ICodeEditorViewState>();
let appliedNavigationRequest: { readonly resource: string; readonly requestId: number } | null =
  null;

interface ModelSubscription {
  readonly model: monacoApi.editor.ITextModel;
  readonly disposable: monacoApi.IDisposable;
  content: string;
}

/** Navigation is scoped to one declaration snapshot and creates no Monaco models. */
class PackageDefinitionNavigation {
  readonly #libraries: ReadonlyMap<string, string>;
  readonly #listeners = new Set<() => void>();
  #target: PackageDefinitionTarget | null = null;
  constructor(libraries: Readonly<Record<string, string>>) {
    this.#libraries = new Map(
      Object.entries(libraries).map(([uri, source]) => [canonicalResource(uri), source]),
    );
  }
  readonly getSnapshot = (): PackageDefinitionTarget | null => this.#target;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
  readonly close = (): void => {
    this.#target = null;
    for (const listener of this.#listeners) listener();
  };
  open(resource: string, selection?: monacoApi.IRange | monacoApi.IPosition): boolean {
    const content = this.#libraries.get(resource);
    if (
      content === undefined ||
      !resource.startsWith('file:///node_modules/') ||
      !/\.d\.[cm]?ts$/.test(resource)
    )
      return false;
    this.#target = { resource, content, selection };
    for (const listener of this.#listeners) listener();
    return true;
  }
}

function markerSeverity(category: EditorProblem['category']): monacoApi.MarkerSeverity {
  if (category === 'error') return monacoApi.MarkerSeverity.Error;
  if (category === 'warning') return monacoApi.MarkerSeverity.Warning;
  return monacoApi.MarkerSeverity.Info;
}

function disposeManagedModel(resource: string): void {
  const model = monacoApi.editor.getModel(monacoApi.Uri.parse(resource));
  if (model !== null && !model.isDisposed()) model.dispose();
  managedModelUris.delete(resource);
  modelViewStates.delete(resource);
}

function rememberViewState(editor: monacoApi.editor.IStandaloneCodeEditor): void {
  const model = editor.getModel();
  if (model === null || model.isDisposed() || !managedModelUris.has(model.uri.toString())) return;
  const state = editor.saveViewState();
  if (state !== null) modelViewStates.set(model.uri.toString(), state);
}

function clearBuildMarkers(): void {
  for (const resource of buildMarkerUris) {
    const model = monacoApi.editor.getModel(monacoApi.Uri.parse(resource));
    if (model !== null && !model.isDisposed()) {
      monacoApi.editor.setModelMarkers(model, BUILD_MARKER_OWNER, []);
    }
  }
  buildMarkerUris.clear();
}

/** Releases models only when the project itself changes or closes, never on a view switch. */
// The workbench owns this lifecycle boundary alongside the editor component.
// eslint-disable-next-line react-refresh/only-export-components
export function releaseMonacoWorkspace(): void {
  window.dispatchEvent(new Event('webrad:release-monaco-workspace'));
  clearBuildMarkers();
  for (const resource of [...managedModelUris]) disposeManagedModel(resource);
  modelViewStates.clear();
  appliedNavigationRequest = null;
  synchronizeMonacoExtraLibraries({});
}

function synchronizeBuildMarkers(problems: readonly EditorProblem[]): void {
  const markersByResource = new Map<string, monacoApi.editor.IMarkerData[]>();
  for (const problem of problems) {
    if (problem.resource === undefined || problem.range === undefined) continue;
    const resource = canonicalResource(problem.resource);
    const model = monacoApi.editor.getModel(monacoApi.Uri.parse(resource));
    if (model === null || model.isDisposed()) continue;
    const markers = markersByResource.get(resource) ?? [];
    markers.push({
      code: problem.code === undefined ? undefined : String(problem.code),
      endColumn: problem.range.endColumn,
      endLineNumber: problem.range.endLineNumber,
      message: problem.message,
      severity: markerSeverity(problem.category),
      source: problem.source,
      startColumn: problem.range.startColumn,
      startLineNumber: problem.range.startLineNumber,
    });
    markersByResource.set(resource, markers);
  }

  for (const resource of buildMarkerUris) {
    if (markersByResource.has(resource)) continue;
    const model = monacoApi.editor.getModel(monacoApi.Uri.parse(resource));
    if (model !== null && !model.isDisposed()) {
      monacoApi.editor.setModelMarkers(model, BUILD_MARKER_OWNER, []);
    }
  }
  buildMarkerUris.clear();
  for (const [resource, markers] of markersByResource) {
    const model = monacoApi.editor.getModel(monacoApi.Uri.parse(resource));
    if (model === null || model.isDisposed()) continue;
    monacoApi.editor.setModelMarkers(model, BUILD_MARKER_OWNER, markers);
    buildMarkerUris.add(resource);
  }
}

function editorOptions(label: string): monacoApi.editor.IStandaloneEditorConstructionOptions {
  return {
    acceptSuggestionOnCommitCharacter: true,
    acceptSuggestionOnEnter: 'on',
    accessibilitySupport: 'auto',
    ariaLabel: `TypeScript editor — ${label}`,
    autoClosingBrackets: 'always',
    autoClosingComments: 'always',
    autoClosingDelete: 'always',
    autoClosingOvertype: 'always',
    autoClosingQuotes: 'always',
    autoDetectHighContrast: true,
    autoIndent: 'full',
    automaticLayout: true,
    bracketPairColorization: {
      enabled: true,
      independentColorPoolPerBracketType: true,
    },
    codeLens: true,
    colorDecorators: true,
    contextmenu: true,
    cursorBlinking: 'blink',
    cursorSmoothCaretAnimation: 'off',
    detectIndentation: false,
    dragAndDrop: true,
    emptySelectionClipboard: true,
    find: {
      addExtraSpaceOnTop: false,
      autoFindInSelection: 'multiline',
      seedSearchStringFromSelection: 'selection',
    },
    fixedOverflowWidgets: true,
    // Standalone theme variables cannot reach Monaco's fixed body-level shadow menus.
    useShadowDOM: false,
    folding: true,
    foldingHighlight: true,
    foldingImportsByDefault: true,
    foldingStrategy: 'auto',
    fontVariations: false,
    formatOnPaste: true,
    formatOnType: true,
    glyphMargin: true,
    guides: {
      bracketPairs: false,
      bracketPairsHorizontal: false,
      highlightActiveBracketPair: false,
      highlightActiveIndentation: false,
      indentation: false,
    },
    hover: { above: false, delay: 300, enabled: 'on', sticky: true },
    inlayHints: { enabled: 'off' },
    inlineSuggest: { enabled: true, showToolbar: 'onHover' },
    insertSpaces: true,
    lightbulb: { enabled: monacoApi.editor.ShowLightbulbIconMode.On },
    lineDecorationsWidth: 12,
    letterSpacing: 0,
    lineNumbers: 'on',
    lineNumbersMinChars: 3,
    links: true,
    matchBrackets: 'always',
    minimap: {
      enabled: true,
      maxColumn: 100,
      renderCharacters: false,
      showSlider: 'mouseover',
      size: 'proportional',
    },
    mouseWheelZoom: true,
    occurrencesHighlight: 'multiFile',
    overviewRulerBorder: false,
    padding: { bottom: 20, top: 8 },
    parameterHints: { cycle: true, enabled: true },
    quickSuggestions: { comments: 'off', other: 'on', strings: 'on' },
    quickSuggestionsDelay: 100,
    renderFinalNewline: 'on',
    renderLineHighlight: 'none',
    renderValidationDecorations: 'on',
    renderWhitespace: 'selection',
    screenReaderAnnounceInlineSuggestion: true,
    scrollBeyondLastLine: false,
    // Cached line widths can change on remount; keep vertical geometry independent of them.
    scrollbar: { ignoreHorizontalScrollbarInContentHeight: true, useShadows: false },
    selectionHighlight: true,
    'semanticHighlighting.enabled': true,
    showDeprecated: true,
    showFoldingControls: 'mouseover',
    showUnused: true,
    smoothScrolling: false,
    snippetSuggestions: 'inline',
    stickyScroll: { enabled: false },
    suggest: {
      insertMode: 'replace',
      localityBonus: true,
      preview: true,
      previewMode: 'subwordSmart',
      showInlineDetails: true,
      showStatusBar: true,
    },
    suggestOnTriggerCharacters: true,
    suggestSelection: 'recentlyUsedByPrefix',
    tabCompletion: 'on',
    tabSize: 2,
    unicodeHighlight: {
      ambiguousCharacters: true,
      invisibleCharacters: true,
      nonBasicASCII: false,
    },
    wordBasedSuggestions: 'matchingDocuments',
    wordWrap: 'off',
  };
}

export function CodeEditor({
  path,
  value,
  theme,
  breadcrumb,
  extraLibraries,
  projectSources,
  projectSourceUri,
  pageComponents,
  buildProblems,
  navigateTo,
  sourcePath,
  debugBreakpoints = [],
  debugLocation,
  debugging = false,
  debugHoverContext,
  onToggleBreakpoint,
  onBreakpointsMoved,
  onSourceChange,
  onMarkersChange,
  onCursorChange,
  onSave,
}: CodeEditorProps): ReactElement {
  const shortcuts = useShortcuts();
  const breakpointKey = shortcuts.key('code.breakpoint');
  const [highlightActiveFunction, setHighlightActiveFunction] = useState(() => {
    try {
      return window.localStorage.getItem(ACTIVE_FUNCTION_HIGHLIGHT_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const highlightEnabledRef = useRef(highlightActiveFunction);
  const activeFunctionHighlightRef = useRef<monacoApi.IDisposable | null>(null);

  function updateActiveFunctionHighlight(
    editor: monacoApi.editor.IStandaloneCodeEditor | null,
    enabled: boolean,
  ): void {
    activeFunctionHighlightRef.current?.dispose();
    activeFunctionHighlightRef.current =
      editor !== null && enabled ? registerMonacoActiveFunction(editor) : null;
  }

  const editorRef = useRef<monacoApi.editor.IStandaloneCodeEditor | null>(null);
  const definitionEditorRef = useRef<monacoApi.editor.IStandaloneCodeEditor | null>(null);
  const definitionNavigation = useMemo(
    () => new PackageDefinitionNavigation(extraLibraries),
    [extraLibraries],
  );
  const definitionNavigationRef = useRef(definitionNavigation);
  const definitionTarget = useSyncExternalStore(
    definitionNavigation.subscribe,
    definitionNavigation.getSnapshot,
    definitionNavigation.getSnapshot,
  );
  useLayoutEffect(() => {
    definitionNavigationRef.current = definitionNavigation;
  }, [definitionNavigation]);
  const acceptDefinitionEditor = useCallback(
    (editor: monacoApi.editor.IStandaloneCodeEditor | null): void => {
      definitionEditorRef.current = editor;
    },
    [],
  );
  const closeDefinition = useCallback((): void => {
    definitionNavigation.close();
    editorRef.current?.focus();
  }, [definitionNavigation]);
  const viewRestorationRef = useRef<monacoApi.IDisposable | null>(null);
  const hoverContextRef = useRef<DebugHoverContext | null>(null);
  const editorDisposablesRef = useRef<monacoApi.IDisposable[]>([]);
  const modelDisposablesRef = useRef(new Map<string, ModelSubscription>());
  const synchronizingModelsRef = useRef(new Set<string>());
  const projectSourceUrisRef = useRef(new Set<string>());
  const projectSourceKeysRef = useRef(new Set<string>());
  const projectSourceResourcesRef = useRef(new Map<string, string>());
  const completionResourceRef = useRef(canonicalResource(path));
  const projectSourcesRef = useRef(projectSources);
  const projectSourceUriRef = useRef(projectSourceUri);
  const synchronizedUriRef = useRef<typeof projectSourceUri | null>(null);
  const extraLibrariesRef = useRef(extraLibraries);
  const buildProblemsRef = useRef(buildProblems);
  const completionSessionRef = useRef(0);
  const switchingModelRef = useRef(false);
  const pageComponentsRef = useRef(pageComponents);
  const onSourceChangeRef = useRef(onSourceChange);
  const onMarkersChangeRef = useRef(onMarkersChange);
  const publishedMarkersSnapshotRef = useRef<string | null>(null);
  const onCursorChangeRef = useRef(onCursorChange);
  const onSaveRef = useRef(onSave);
  const navigateToRef = useRef<EditorNavigationTarget | null | undefined>(navigateTo);
  const debugRef = useRef({
    sourcePath: sourcePath ?? path,
    debugBreakpoints,
    debugLocation,
    onToggleBreakpoint,
    onBreakpointsMoved,
  });
  const debugDecorationsRef = useRef(
    new Map<
      string,
      {
        readonly model: monacoApi.editor.ITextModel;
        readonly path: string;
        ids: string[];
        breakpoints: { readonly id: string; readonly breakpoint: DebugBreakpoint }[];
      }
    >(),
  );

  useLayoutEffect(() => {
    const nextHover = debugHoverContext?.path === (sourcePath ?? path) ? debugHoverContext : null;
    if (hoverContextRef.current !== nextHover) {
      hoverContextRef.current = nextHover;
      editorRef.current?.trigger('debugger', 'editor.action.hideHover', undefined);
    }
    debugRef.current = {
      sourcePath: sourcePath ?? path,
      debugBreakpoints,
      debugLocation,
      onToggleBreakpoint,
      onBreakpointsMoved,
    };
  }, [
    sourcePath,
    path,
    debugBreakpoints,
    debugLocation,
    debugHoverContext,
    onToggleBreakpoint,
    onBreakpointsMoved,
  ]);

  const synchronizeDebuggerDecorations = useCallback((): void => {
    const activeModel = editorRef.current?.getModel();
    if (activeModel !== undefined && activeModel !== null && !activeModel.isDisposed()) {
      const resource = activeModel.uri.toString();
      if (!debugDecorationsRef.current.has(resource)) {
        debugDecorationsRef.current.set(resource, {
          model: activeModel,
          path: debugRef.current.sourcePath,
          ids: [],
          breakpoints: [],
        });
      }
    }
    for (const [resource, entry] of debugDecorationsRef.current) {
      if (entry.model.isDisposed()) {
        debugDecorationsRef.current.delete(resource);
        continue;
      }
      const breakpoints = debugRef.current.debugBreakpoints.filter(
        (breakpoint) => breakpoint.path === entry.path,
      );
      const decorations: monacoApi.editor.IModelDeltaDecoration[] = breakpoints.map(
        (breakpoint) => ({
          range: new monacoApi.Range(
            breakpoint.actualLine ?? breakpoint.line,
            1,
            breakpoint.actualLine ?? breakpoint.line,
            1,
          ),
          options: {
            glyphMarginClassName: `wr-debug-breakpoint${!breakpoint.enabled ? ' wr-debug-breakpoint-disabled' : !breakpoint.verified ? ' wr-debug-breakpoint-pending' : ''}${breakpoint.condition ? ' wr-debug-breakpoint-conditional' : ''}`,
            glyphMarginHoverMessage: {
              value: `${breakpoint.enabled ? 'Breakpoint' : 'Disabled breakpoint'}${breakpoint.condition ? `: ${breakpoint.condition}` : ''}${breakpoint.message ? ` — ${breakpoint.message}` : !breakpoint.verified ? ' — waiting for executable code' : ''}\n\nClick to remove.${breakpointKey ? ` ${breakpointKey} to toggle.` : ''}`,
            },
            stickiness: monacoApi.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        }),
      );
      const location = debugRef.current.debugLocation;
      if (location?.path === entry.path)
        decorations.push({
          range: new monacoApi.Range(location.line, 1, location.line, 1),
          options: {
            isWholeLine: true,
            className: 'wr-debug-execution-line',
            glyphMarginClassName: 'wr-debug-execution-arrow',
            glyphMarginHoverMessage: { value: 'Execution paused here' },
          },
        });
      if (entry.ids.length === 0 && decorations.length === 0) continue;
      entry.ids = entry.model.deltaDecorations(entry.ids, decorations);
      entry.breakpoints = breakpoints.flatMap((breakpoint, index) => {
        const id = entry.ids[index];
        return id === undefined ? [] : [{ id, breakpoint }];
      });
    }
  }, [breakpointKey]);

  useLayoutEffect(() => {
    onSourceChangeRef.current = onSourceChange;
    onMarkersChangeRef.current = onMarkersChange;
    onCursorChangeRef.current = onCursorChange;
    onSaveRef.current = onSave;
  }, [onCursorChange, onMarkersChange, onSave, onSourceChange]);

  useLayoutEffect(() => {
    navigateToRef.current = navigateTo;
  }, [navigateTo]);

  useLayoutEffect(() => {
    completionResourceRef.current = canonicalResource(path);
    pageComponentsRef.current = pageComponents;
  }, [pageComponents, path]);

  useLayoutEffect(() => {
    projectSourcesRef.current = projectSources;
    projectSourceUriRef.current = projectSourceUri;
    extraLibrariesRef.current = extraLibraries;
    buildProblemsRef.current = buildProblems;
  }, [buildProblems, extraLibraries, projectSources, projectSourceUri]);

  const publishMarkers = useCallback((): void => {
    const markers = [...projectSourceUrisRef.current].flatMap((resource) =>
      monacoApi.editor
        .getModelMarkers({ resource: monacoApi.Uri.parse(resource) })
        .filter((marker) => marker.owner !== BUILD_MARKER_OWNER),
    );
    const snapshot = JSON.stringify(
      markers.map((marker) => ({
        owner: marker.owner,
        resource: marker.resource.toString(),
        severity: marker.severity,
        code:
          typeof marker.code === 'object'
            ? { value: marker.code.value, target: marker.code.target.toString() }
            : marker.code,
        message: marker.message,
        source: marker.source,
        startLineNumber: marker.startLineNumber,
        startColumn: marker.startColumn,
        endLineNumber: marker.endLineNumber,
        endColumn: marker.endColumn,
        modelVersionId: marker.modelVersionId,
        relatedInformation: marker.relatedInformation?.map((related) => ({
          resource: related.resource.toString(),
          message: related.message,
          startLineNumber: related.startLineNumber,
          startColumn: related.startColumn,
          endLineNumber: related.endLineNumber,
          endColumn: related.endColumn,
        })),
        tags: marker.tags,
        origin: marker.origin,
      })),
    );
    // Source acknowledgements must not enqueue unchanged Problems state on every key.
    if (publishedMarkersSnapshotRef.current === snapshot) return;
    publishedMarkersSnapshotRef.current = snapshot;
    onMarkersChangeRef.current(markers);
  }, []);

  const synchronizeProjectModels = useCallback((): boolean => {
    // Effects can synchronize project sources while the React editor loader is
    // still pending. Install the grammar before creating the first model, not
    // only from the editor's later beforeMount callback.
    const sources = projectSourcesRef.current;
    const toUri = projectSourceUriRef.current;
    configureMonaco();
    const sourceKeys = Object.keys(sources);
    const previousKeys = projectSourceKeysRef.current;
    let resourcesChanged = false;
    if (
      synchronizedUriRef.current !== toUri ||
      sourceKeys.length !== previousKeys.size ||
      sourceKeys.some((key) => !previousKeys.has(key))
    ) {
      const sourceKeysByResource = new Map(
        sourceKeys.map((key) => [canonicalResource(toUri?.(key) ?? key), key] as const),
      );
      const nextResources = new Set(sourceKeysByResource.keys());
      const previousResources = projectSourceUrisRef.current;
      resourcesChanged =
        nextResources.size !== previousResources.size ||
        [...nextResources].some((resource) => !previousResources.has(resource));
      projectSourceKeysRef.current = new Set(sourceKeys);
      projectSourceResourcesRef.current = sourceKeysByResource;
      projectSourceUrisRef.current = nextResources;
      for (const resource of [...managedModelUris]) {
        if (nextResources.has(resource)) continue;
        modelDisposablesRef.current.get(resource)?.disposable.dispose();
        modelDisposablesRef.current.delete(resource);
        disposeManagedModel(resource);
      }
    }

    for (const [resource, sourceKey] of projectSourceResourcesRef.current) {
      const content = sources[sourceKey];
      if (content === undefined) continue;
      const current = modelDisposablesRef.current.get(resource);
      // Changes from this model are already present by the time React acknowledges them.
      if (current?.content === content && !current.model.isDisposed()) continue;
      const uri = monacoApi.Uri.parse(resource);
      let model = monacoApi.editor.getModel(uri);
      if (model === null) {
        model = monacoApi.editor.createModel(content, 'typescript', uri);
      } else {
        if (model.getLanguageId() !== 'typescript') {
          monacoApi.editor.setModelLanguage(model, 'typescript');
        }
        if (current?.model !== model || current.content !== content) {
          synchronizingModelsRef.current.add(resource);
          try {
            synchronizeMonacoModel(model, model.getValue(), content, editorRef.current);
          } finally {
            synchronizingModelsRef.current.delete(resource);
          }
        }
      }
      managedModelUris.add(resource);
      if (current?.model !== model) {
        current?.disposable.dispose();
        const subscription: ModelSubscription = {
          model,
          content,
          disposable: model.onDidChangeContent(() => {
            if (synchronizingModelsRef.current.has(resource)) return;
            const decorationEntry = debugDecorationsRef.current.get(resource);
            if (
              decorationEntry !== undefined &&
              debugRef.current.onBreakpointsMoved !== undefined
            ) {
              const moved = new Map(
                decorationEntry.breakpoints.map(({ id, breakpoint }) => [
                  breakpoint,
                  model.getDecorationRange(id)?.startLineNumber ?? breakpoint.line,
                ]),
              );
              if ([...moved].some(([breakpoint, line]) => breakpoint.line !== line)) {
                debugRef.current.onBreakpointsMoved(
                  debugRef.current.debugBreakpoints.map((breakpoint) => {
                    const line = moved.get(breakpoint);
                    return {
                      path: breakpoint.path,
                      line: line ?? breakpoint.line,
                      column: breakpoint.column,
                      enabled: breakpoint.enabled,
                      condition: breakpoint.condition,
                    };
                  }),
                );
              }
            }
            subscription.content = model.getValue();
            onSourceChangeRef.current(
              projectSourceResourcesRef.current.get(resource) ?? resource,
              subscription.content,
            );
          }),
        };
        modelDisposablesRef.current.set(resource, subscription);
      } else {
        current.content = content;
      }
    }

    synchronizedUriRef.current = toUri;
    return resourcesChanged;
  }, []);

  const synchronizeProjectLibraries = useCallback((): void => {
    const toUri = projectSourceUriRef.current;
    const keys = Object.keys(projectSourcesRef.current);
    synchronizeMonacoExtraLibraries(extraLibrariesRef.current, toUri ? keys.map(toUri) : keys);
  }, []);

  const publishCursor = useCallback((editor: monacoApi.editor.IStandaloneCodeEditor): void => {
    const position = editor.getPosition();
    if (position === null) return;
    const selection = editor.getSelection();
    const model = editor.getModel();
    const selectionLength =
      selection === null || model === null ? 0 : model.getValueLengthInRange(selection);
    const domNode = editor.getDomNode();
    if (domNode !== null) {
      domNode.dataset.cursorPosition = `Line ${String(position.lineNumber)}, column ${String(position.column)}`;
      domNode.dataset.selectionLength = String(selectionLength);
    }
    onCursorChangeRef.current?.({
      line: position.lineNumber,
      column: position.column,
      selectionLength,
    });
  }, []);

  const applyNavigation = useCallback(
    (
      editor: monacoApi.editor.IStandaloneCodeEditor,
      target: EditorNavigationTarget | null | undefined,
    ): boolean => {
      if (target === null || target === undefined) return false;
      const model = editor.getModel();
      if (model === null || model.uri.toString() !== canonicalResource(target.resource))
        return false;
      const resource = model.uri.toString();
      if (
        appliedNavigationRequest?.requestId === target.requestId &&
        appliedNavigationRequest.resource === resource
      )
        return false;

      viewRestorationRef.current?.dispose();
      viewRestorationRef.current = null;
      const range = model.validateRange(
        new monacoApi.Range(
          target.line,
          target.column ?? 1,
          target.endLine ?? target.line,
          target.endColumn ?? target.column ?? 1,
        ),
      );
      editor.setSelection(range);
      editor.revealRangeInCenter(range);
      editor.focus();
      appliedNavigationRequest = { resource, requestId: target.requestId };
      return true;
    },
    [],
  );

  const activateProjectModel = useCallback(
    (editor: monacoApi.editor.IStandaloneCodeEditor, restoreCurrent = false): void => {
      const resource = completionResourceRef.current;
      const model = monacoApi.editor.getModel(monacoApi.Uri.parse(resource));
      if (model === null || model.isDisposed()) return;
      if (editor.getModel() === model && !restoreCurrent) return;
      viewRestorationRef.current?.dispose();
      viewRestorationRef.current = null;
      if (editor.getModel() !== model) {
        rememberViewState(editor);
        switchingModelRef.current = true;
        try {
          editor.setModel(model);
        } finally {
          switchingModelRef.current = false;
        }
      }
      const state = modelViewStates.get(resource);
      if (state !== undefined) viewRestorationRef.current = restoreMonacoViewState(editor, state);
      const navigated = applyNavigation(editor, navigateToRef.current);
      publishCursor(editor);
      if (!navigated) editor.focus();
    },
    [applyNavigation, publishCursor],
  );

  const beforeMount = (): void => {
    configureMonaco();
    synchronizeProjectLibraries();
    synchronizeProjectModels();
  };

  const onMount = (editor: monacoApi.editor.IStandaloneCodeEditor): void => {
    editorRef.current = editor;
    const completionSession = ++completionSessionRef.current;
    for (const disposable of editorDisposablesRef.current) disposable.dispose();
    editorDisposablesRef.current = [
      monacoApi.editor.registerEditorOpener({
        openCodeEditor(source, resource, selection) {
          if (source !== editorRef.current && source !== definitionEditorRef.current) return false;
          const key = canonicalResource(resource.toString());
          return definitionNavigationRef.current.open(key, selection);
        },
      }),
      { dispose: () => updateActiveFunctionHighlight(null, false) },
      registerMonacoContextEnter(editor),
      observeMonacoFontMetrics(editor),
      monacoApi.languages.registerHoverProvider(
        'typescript',
        createDebugHoverProvider(
          () => hoverContextRef.current,
          () => editorRef.current?.getModel(),
        ),
      ),
      monacoApi.languages.registerCompletionItemProvider('typescript', {
        provideCompletionItems: async (model, position, _context, token) => {
          if (token.isCancellationRequested || model.isDisposed()) return { suggestions: [] };
          const version = model.getVersionId();
          const pageComponentSnapshot = pageComponentsRef.current;
          const word = model.getWordUntilPosition(position);
          const requestedResource = canonicalResource(model.uri.toString());
          const wordPrefix = word.word.toLowerCase();
          if (
            requestedResource !== completionResourceRef.current ||
            !pageComponentSnapshot.some((component) =>
              component.name.toLowerCase().startsWith(wordPrefix),
            )
          ) {
            return { suggestions: [] };
          }
          const supportsThisExpression = await isTypeScriptThisExpressionPosition(
            requestedResource,
            model.getOffsetAt(position),
          );
          if (
            token.isCancellationRequested ||
            model.isDisposed() ||
            model.getVersionId() !== version ||
            completionSessionRef.current !== completionSession ||
            pageComponentsRef.current !== pageComponentSnapshot ||
            completionResourceRef.current !== requestedResource
          )
            return { suggestions: [] };
          const matchingComponents = pageComponentSnapshot.filter((component) =>
            component.name.toLowerCase().startsWith(wordPrefix),
          );
          const components = pageComponentCompletionSymbols(matchingComponents, {
            activeResource: completionResourceRef.current,
            requestedResource,
            supportsThisExpression,
          });
          return {
            suggestions: components.map((component) => ({
              commitCharacters: ['.'],
              detail: `${component.type} - WebRAD component`,
              filterText: component.name,
              insertText: component.name,
              kind: monacoApi.languages.CompletionItemKind.Field,
              label: component.name,
              sortText: `0000_${component.name}`,
              range: {
                startLineNumber: position.lineNumber,
                startColumn: word.startColumn,
                endLineNumber: position.lineNumber,
                endColumn: word.endColumn,
              },
            })),
          };
        },
      }),
      editor.onDidChangeCursorSelection(() => {
        viewRestorationRef.current?.dispose();
        viewRestorationRef.current = null;
        publishCursor(editor);
      }),
      editor.onDidChangeModel(() => {
        viewRestorationRef.current?.dispose();
        viewRestorationRef.current = null;
        synchronizeDebuggerDecorations();
        if (!switchingModelRef.current) applyNavigation(editor, navigateToRef.current);
        publishCursor(editor);
        publishMarkers();
      }),
      editor.onMouseDown((event) => {
        if (
          event.target.type !== monacoApi.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
          event.target.position === null ||
          !event.event.leftButton
        )
          return;
        const clickedLine = event.target.position.lineNumber;
        const existing = debugRef.current.debugBreakpoints.find(
          (breakpoint) =>
            breakpoint.path === debugRef.current.sourcePath &&
            (breakpoint.actualLine ?? breakpoint.line) === clickedLine,
        );
        debugRef.current.onToggleBreakpoint?.(
          debugRef.current.sourcePath,
          existing?.line ?? clickedLine,
        );
      }),
      monacoApi.editor.onDidChangeMarkers((resources) => {
        if (resources.some((resource) => projectSourceUrisRef.current.has(resource.toString()))) {
          publishMarkers();
        }
      }),
      editor.addAction({
        id: 'webrad.toggle-breakpoint',
        label: 'Toggle Breakpoint',
        contextMenuGroupId: 'navigation',
        contextMenuOrder: 2,
        run: () => {
          const position = editor.getPosition();
          if (position !== null) {
            const existing = debugRef.current.debugBreakpoints.find(
              (breakpoint) =>
                breakpoint.path === debugRef.current.sourcePath &&
                (breakpoint.actualLine ?? breakpoint.line) === position.lineNumber,
            );
            debugRef.current.onToggleBreakpoint?.(
              debugRef.current.sourcePath,
              existing?.line ?? position.lineNumber,
            );
          }
        },
      }),
      editor.addAction({
        id: 'webrad.save-project',
        label: 'Save Project',
        contextMenuGroupId: 'navigation',
        contextMenuOrder: 1,
        run: () => onSaveRef.current(),
      }),
    ];
    synchronizeProjectModels();
    synchronizeProjectLibraries();
    synchronizeBuildMarkers(buildProblemsRef.current);
    activateProjectModel(editor, true);
    updateActiveFunctionHighlight(editor, highlightEnabledRef.current);
    synchronizeDebuggerDecorations();
    publishMarkers();
  };

  useEffect(() => {
    synchronizeDebuggerDecorations();
  }, [debugBreakpoints, debugLocation, path, sourcePath, synchronizeDebuggerDecorations]);

  useEffect(() => {
    const resourcesChanged = synchronizeProjectModels();
    const editor = editorRef.current;
    if (editor !== null) activateProjectModel(editor);
    // Diagnostic changes are delivered by Monaco's marker events, not source commits.
    if (resourcesChanged) publishMarkers();
  }, [
    activateProjectModel,
    path,
    projectSources,
    projectSourceUri,
    publishMarkers,
    synchronizeProjectModels,
  ]);

  useEffect(() => {
    synchronizeProjectLibraries();
  }, [extraLibraries, projectSourceUri, synchronizeProjectLibraries]);

  useEffect(() => {
    const release = definitionNavigation.close;
    window.addEventListener('webrad:release-monaco-workspace', release);
    return () => window.removeEventListener('webrad:release-monaco-workspace', release);
  }, [definitionNavigation]);

  useEffect(() => {
    synchronizeBuildMarkers(buildProblems);
  }, [buildProblems]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor === null || !applyNavigation(editor, navigateTo)) return;
    publishCursor(editor);
  }, [applyNavigation, navigateTo, path, publishCursor]);

  useEffect(() => {
    const applyEditorCommand = (event: Event): void => {
      if (!(event instanceof CustomEvent)) return;
      const command: unknown = event.detail;
      const editor = editorRef.current;
      if (editor === null) return;
      const actions = {
        'code.suggest': 'editor.action.triggerSuggest',
        'code.nextProblem': 'editor.action.marker.nextInFiles',
        'code.format': 'editor.action.formatDocument',
        'code.breakpoint': 'webrad.toggle-breakpoint',
      };
      if (typeof command === 'string' && Object.hasOwn(actions, command)) {
        void editor.getAction(actions[command as keyof typeof actions])?.run();
        return;
      }
      if (!isEditorEditCommand(command)) return;
      editor.focus();
      editor.trigger('webrad', EDITOR_COMMAND_ACTIONS[command], null);
    };
    window.addEventListener('webrad:editor-command', applyEditorCommand);
    return () => window.removeEventListener('webrad:editor-command', applyEditorCommand);
  }, []);

  useEffect(() => {
    const openFind = (): void => {
      void editorRef.current?.getAction('actions.find')?.run();
    };
    window.addEventListener('webrad:find', openFind);
    return () => window.removeEventListener('webrad:find', openFind);
  }, []);

  useEffect(
    () => () => {
      viewRestorationRef.current?.dispose();
      viewRestorationRef.current = null;
      const editor = editorRef.current;
      if (editor !== null) rememberViewState(editor);
      completionSessionRef.current += 1;
      for (const disposable of editorDisposablesRef.current) disposable.dispose();
      editorDisposablesRef.current = [];
      for (const subscription of modelDisposablesRef.current.values()) {
        subscription.disposable.dispose();
      }
      modelDisposablesRef.current.clear();
      for (const entry of debugDecorationsRef.current.values()) {
        if (!entry.model.isDisposed() && entry.ids.length > 0)
          entry.model.deltaDecorations(entry.ids, []);
      }
      debugDecorationsRef.current.clear();
      projectSourceResourcesRef.current.clear();
      synchronizedUriRef.current = null;
      editorRef.current = null;
    },
    [],
  );

  const label = breadcrumb.at(-1) ?? 'source';
  const font = useEditorFont();
  const options = useMemo(
    () => ({
      ...editorOptions(label),
      ...font,
      readOnly: debugging,
      readOnlyMessage: { value: 'Stop debugging to edit the source.' },
    }),
    [debugging, label, font],
  );
  return (
    <section className="wr-code-workspace" aria-label={`${label} code workspace`}>
      <div className="wr-code-breadcrumb">
        <nav aria-label="Source path">
          {breadcrumb.map((segment, index) => (
            <span key={`${segment}-${String(index)}`}>
              {index > 0 && (
                <span aria-hidden="true">
                  <Icon name="chevron-right" />
                </span>
              )}
              {segment}
            </span>
          ))}
        </nav>
        <label className="wr-code-block-highlight">
          <input
            type="checkbox"
            checked={highlightActiveFunction}
            onChange={(event) => {
              const enabled = event.currentTarget.checked;
              highlightEnabledRef.current = enabled;
              setHighlightActiveFunction(enabled);
              updateActiveFunctionHighlight(editorRef.current, enabled);
              try {
                window.localStorage.setItem(ACTIVE_FUNCTION_HIGHLIGHT_KEY, enabled ? 'on' : 'off');
              } catch {
                // The control still works when browser storage is unavailable.
              }
            }}
          />
          Highlight block
        </label>
        <span className="wr-code-shortcuts" aria-label="Editor shortcuts">
          {shortcuts.map['code.suggest'] && (
            <>
              <kbd>{shortcuts.key('code.suggest')}</kbd> IntelliSense
            </>
          )}
          {shortcuts.map['code.nextProblem'] && (
            <>
              <kbd>{shortcuts.key('code.nextProblem')}</kbd> Next problem
            </>
          )}
          {breakpointKey && (
            <>
              <kbd>{breakpointKey}</kbd> Breakpoint
            </>
          )}
          {shortcuts.map['code.format'] && (
            <>
              <kbd>{shortcuts.key('code.format')}</kbd> Format
            </>
          )}
        </span>
      </div>
      <div className="wr-monaco-host">
        <Editor
          beforeMount={beforeMount}
          defaultLanguage="typescript"
          height="100%"
          keepCurrentModel
          language="typescript"
          loading={<div className="wr-monaco-loading">Starting TypeScript IntelliSense…</div>}
          onMount={onMount}
          onValidate={publishMarkers}
          options={options}
          defaultPath={path}
          saveViewState={false}
          theme={webradMonacoTheme(theme)}
          defaultValue={value}
        />
      </div>
      {definitionTarget && (
        <PackageDefinitionDialog
          target={definitionTarget}
          theme={theme}
          onClose={closeDefinition}
          onEditorMount={acceptDefinitionEditor}
        />
      )}
    </section>
  );
}
