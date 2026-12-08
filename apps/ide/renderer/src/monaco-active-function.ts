import { type editor, type IDisposable, type IRange } from 'monaco-editor/editor';
import ts from 'typescript';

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
  const verticalPadding = 4;
  let blocks: IRange[] = [];
  let refreshTimer: number | undefined;
  let activeBlock: IRange | undefined;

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
      decorations.clear();
      return;
    }

    const current = decorations.getRange(0);
    if (
      current?.startLineNumber !== block.startLineNumber ||
      current.endLineNumber !== block.endLineNumber
    ) {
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
    target.onDidChangeCursorSelection(highlight),
    target.onDidChangeModel(() => {
      activeBlock = undefined;
      decorations.clear();
      scheduleRefresh(0);
    }),
    target.onDidChangeModelContent(() => scheduleRefresh(120)),
  ];
  scheduleRefresh(0);
  return {
    dispose() {
      window.clearTimeout(refreshTimer);
      subscriptions.forEach((subscription) => subscription.dispose());
      decorations.clear();
    },
  };
}
