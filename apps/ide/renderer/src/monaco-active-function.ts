import { editor, type IDisposable, type IRange } from 'monaco-editor/editor';
import ts from 'typescript';

interface LineColumns {
  readonly start: number;
  readonly end: number;
}

function functionBlocks(model: editor.ITextModel): IRange[] {
  const blocks: IRange[] = [];
  const file = ts.createSourceFile(model.uri.path, model.getValue(), ts.ScriptTarget.Latest, true);
  const visit = (node: ts.Node): void => {
    // Check inner functions first so a multiline callback can have its own highlight.
    ts.forEachChild(node, visit);
    if (!ts.isFunctionLike(node) || !('body' in node) || node.body === undefined) return;

    const parent = node.parent;
    const startNode =
      (ts.isVariableDeclaration(parent) ||
        ts.isPropertyDeclaration(parent) ||
        ts.isPropertyAssignment(parent)) &&
      parent.initializer === node
        ? parent
        : node;
    const startLineNumber = file.getLineAndCharacterOfPosition(startNode.getStart(file)).line + 1;
    const endLineNumber = file.getLineAndCharacterOfPosition(node.end).line + 1;
    if (endLineNumber > startLineNumber) {
      blocks.push({ startLineNumber, startColumn: 1, endLineNumber, endColumn: 1 });
    }
  };
  visit(file);
  return blocks;
}

/** Highlight the multiline function under the caret with an editor-owned decoration. */
export function registerMonacoActiveFunction(target: editor.IStandaloneCodeEditor): IDisposable {
  const decorations = target.createDecorationsCollection();
  const measuredLines = new Map<number, LineColumns>();
  const horizontalPadding = 6;
  const verticalPadding = 4;
  let blocks: IRange[] = [];
  let refreshTimer: number | undefined;
  let activeBlock: IRange | undefined;
  let firstColumn = Number.POSITIVE_INFINITY;
  let lastColumn = 1;

  function updateHorizontalBounds(): void {
    if (activeBlock === undefined) return;
    const editorNode = target.getDomNode();
    if (editorNode === null) return;
    const { typicalHalfwidthCharacterWidth } = target.getOption(editor.EditorOption.fontInfo);
    const { contentWidth, verticalScrollbarWidth } = target.getLayoutInfo();
    const viewportWidth = contentWidth - verticalScrollbarWidth;
    const scrollLeft = target.getScrollLeft();
    const left = Math.floor((firstColumn - 1) * typicalHalfwidthCharacterWidth) - horizontalPadding;
    const right = Math.ceil((lastColumn - 1) * typicalHalfwidthCharacterWidth) + horizontalPadding;
    const visibleLeft = Math.min(viewportWidth, Math.max(0, left - scrollLeft));
    const visibleRight = Math.min(viewportWidth, Math.max(0, right - scrollLeft));
    editorNode.style.setProperty('--wr-monaco-active-function-left', visibleLeft + 'px');
    editorNode.style.setProperty(
      '--wr-monaco-active-function-width',
      Math.max(0, visibleRight - visibleLeft) + 'px',
    );
  }

  function measureLine(model: editor.ITextModel, lineNumber: number): LineColumns | undefined {
    const start = model.getLineFirstNonWhitespaceColumn(lineNumber);
    if (start === 0) return undefined;
    const end = model.getLineLastNonWhitespaceColumn(lineNumber);
    return {
      start: target.getVisibleColumnFromPosition({ lineNumber, column: start }),
      end: target.getVisibleColumnFromPosition({ lineNumber, column: end }),
    };
  }

  function expandBounds(columns: LineColumns): void {
    firstColumn = Math.min(firstColumn, columns.start);
    lastColumn = Math.max(lastColumn, columns.end);
  }

  function recalculateBounds(): void {
    firstColumn = Number.POSITIVE_INFINITY;
    lastColumn = 1;
    for (const columns of measuredLines.values()) expandBounds(columns);
  }

  function measureBlock(model: editor.ITextModel, range: IRange): void {
    measuredLines.clear();
    for (let lineNumber = range.startLineNumber; lineNumber <= range.endLineNumber; lineNumber++) {
      const columns = measureLine(model, lineNumber);
      if (columns !== undefined) measuredLines.set(lineNumber, columns);
    }
    recalculateBounds();
    updateHorizontalBounds();
  }

  function updateEditedLines(changes: readonly editor.IModelContentChange[]): void {
    const range = decorations.getRange(0);
    const model = target.getModel();
    if (range === null || model === null) return;

    if (
      changes.some(
        ({ range, text }) => range.startLineNumber !== range.endLineNumber || /[\r\n]/.test(text),
      )
    ) {
      measureBlock(model, range);
      return;
    }

    const previousFirstColumn = firstColumn;
    const previousLastColumn = lastColumn;
    let boundaryMovedInward = false;
    for (const change of changes) {
      const lineNumber = change.range.startLineNumber;
      if (lineNumber < range.startLineNumber || lineNumber > range.endLineNumber) continue;
      const previous = measuredLines.get(lineNumber);
      const columns = measureLine(model, lineNumber);
      if (
        (previous?.start === previousFirstColumn &&
          (columns === undefined || columns.start > previousFirstColumn)) ||
        (previous?.end === previousLastColumn &&
          (columns === undefined || columns.end < previousLastColumn))
      ) {
        boundaryMovedInward = true;
      }
      if (columns === undefined) {
        measuredLines.delete(lineNumber);
      } else {
        measuredLines.set(lineNumber, columns);
        expandBounds(columns);
      }
    }
    if (boundaryMovedInward) recalculateBounds();
    if (firstColumn !== previousFirstColumn || lastColumn !== previousLastColumn) {
      updateHorizontalBounds();
    }
  }

  function highlight(): void {
    if (refreshTimer !== undefined) return;
    const position = target.getPosition();
    const block =
      position === null
        ? undefined
        : blocks.find(
            ({ startLineNumber, endLineNumber }) =>
              startLineNumber <= position.lineNumber && position.lineNumber <= endLineNumber,
          );
    if (block === activeBlock) return;
    activeBlock = block;
    if (block === undefined) {
      measuredLines.clear();
      decorations.clear();
      return;
    }

    const current = decorations.getRange(0);
    if (
      current?.startLineNumber !== block.startLineNumber ||
      current.endLineNumber !== block.endLineNumber
    ) {
      const model = target.getModel();
      if (model !== null) measureBlock(model, block);
      decorations.set([
        {
          range: block,
          options: {
            blockClassName: 'wr-monaco-active-function',
            blockPadding: [verticalPadding, 0, verticalPadding, 0],
          },
        },
      ]);
    }
  }

  function scheduleRefresh(delay: number): void {
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => {
      refreshTimer = undefined;
      const model = target.getModel();
      blocks = model?.getLanguageId() === 'typescript' ? functionBlocks(model) : [];
      highlight();
    }, delay);
  }

  const subscriptions = [
    target.onDidLayoutChange(updateHorizontalBounds),
    target.onDidScrollChange(({ scrollLeftChanged }) => {
      if (scrollLeftChanged) updateHorizontalBounds();
    }),
    target.onDidChangeConfiguration((event) => {
      if (event.hasChanged(editor.EditorOption.fontInfo)) updateHorizontalBounds();
    }),
    target.onDidChangeModelOptions(() => {
      const model = target.getModel();
      const range = decorations.getRange(0);
      if (model !== null && range !== null) measureBlock(model, range);
    }),
    target.onDidChangeCursorSelection(highlight),
    target.onDidChangeModel(() => {
      activeBlock = undefined;
      measuredLines.clear();
      decorations.clear();
      scheduleRefresh(0);
    }),
    target.onDidChangeModelContent(({ changes }) => {
      // Resize from the tracked range while syntax refresh waits for a pause.
      updateEditedLines(changes);
      scheduleRefresh(120);
    }),
  ];
  scheduleRefresh(0);
  return {
    dispose() {
      window.clearTimeout(refreshTimer);
      subscriptions.forEach((subscription) => subscription.dispose());
      const style = target.getDomNode()?.style;
      style?.removeProperty('--wr-monaco-active-function-left');
      style?.removeProperty('--wr-monaco-active-function-width');
      decorations.clear();
    },
  };
}
