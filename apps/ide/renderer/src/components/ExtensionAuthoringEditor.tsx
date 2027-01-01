import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import * as monaco from 'monaco-editor/editor';
import { generateRuntimeTypings } from '@webrad/language';
import {
  extensionFiles,
  type ExtensionFile,
  type ExtensionWorkspace,
} from '../../../shared/extension-authoring-contracts';
import { useEditorFont } from '../font-preferences';
import { observeMonacoFontMetrics } from '../monaco-font-metrics';
import { canonicalMonacoResource } from '../monaco-resource';
import { configureMonaco, webradMonacoTheme } from '../monaco-setup';
import { typescriptDefaults } from 'monaco-editor/languages/features/typescript/register';
import { EDITOR_COMMAND_ACTIONS, isEditorEditCommand } from '../workbench-commands';

interface Models {
  readonly editor: monaco.editor.IStandaloneCodeEditor;
  readonly files: Map<ExtensionFile, monaco.editor.ITextModel>;
  readonly views: Map<monaco.editor.ITextModel, monaco.editor.ICodeEditorViewState>;
}

interface Props {
  readonly workspace: ExtensionWorkspace;
  readonly file: ExtensionFile;
  readonly theme: 'dark' | 'light';
  readonly busy: boolean;
  readonly active: boolean;
  readonly onChange: (file: ExtensionFile, value: string) => void;
}

export function ExtensionAuthoringEditor({
  workspace,
  file,
  theme,
  busy,
  active,
  onChange,
}: Props): ReactElement {
  const host = useRef<HTMLDivElement>(null);
  const models = useRef<Models | null>(null);
  const linked = useRef(!!workspace.publisher);
  const applyingLink = useRef(false);
  const font = useEditorFont();
  // Parent keys this editor by workspace.id so a save preserves the undo stack.
  const [initial] = useState(workspace);
  useLayoutEffect(() => {
    if (!host.current) return;
    configureMonaco();
    const sdk = canonicalMonacoResource('file:///node_modules/@webrad/runtime/index.d.ts');
    const registration = typescriptDefaults.getExtraLibs()[sdk]
      ? undefined
      : typescriptDefaults.addExtraLib(generateRuntimeTypings(), sdk);
    const files = new Map<ExtensionFile, monaco.editor.ITextModel>();
    for (const name of extensionFiles) {
      const uri = monaco.Uri.parse(`file:///__webrad-extension/${initial.id}/${name}`);
      const model = monaco.editor.createModel(
        initial.files[name],
        name.endsWith('.ts') ? 'typescript' : 'plaintext',
        uri,
      );
      model.updateOptions({ tabSize: 2, insertSpaces: true });
      model.onDidChangeContent(() => {
        if (!applyingLink.current) onChange(name, model.getValue(undefined, true));
      });
      files.set(name, model);
    }
    const editor = monaco.editor.create(host.current, {
      model: null,
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      editContext: false,
      fixedOverflowWidgets: true,
      lineNumbersMinChars: 3,
      tabSize: 2,
    });
    const metrics = observeMonacoFontMetrics(editor);
    models.current = { editor, files, views: new Map() };
    const edit = (event: Event): void => {
      const command: unknown = (event as CustomEvent<unknown>).detail;
      if (editor.hasTextFocus() && isEditorEditCommand(command))
        editor.trigger('webrad', EDITOR_COMMAND_ACTIONS[command], null);
    };
    window.addEventListener('webrad:extension-edit', edit);
    return () => {
      window.removeEventListener('webrad:extension-edit', edit);
      metrics.dispose();
      editor.dispose();
      for (const model of files.values()) model.dispose();
      registration?.dispose();
      models.current = null;
    };
  }, [initial, onChange]);

  // Linking is an explicit metadata rewrite. An ordinary save must keep all
  // existing models, including their edits, selections and undo histories.
  useLayoutEffect(() => {
    if (linked.current || !workspace.publisher) return;
    linked.current = true;
    applyingLink.current = true;
    try {
      models.current?.files.get('package.json')?.setValue(workspace.files['package.json']);
    } finally {
      applyingLink.current = false;
    }
  }, [workspace]);

  useLayoutEffect(() => {
    const active = models.current;
    if (!active) return;
    const { editor, views, files } = active;
    const next = files.get(file);
    const previous = editor.getModel();
    if (!next || next === previous) return;
    const view = editor.saveViewState();
    if (previous && view) views.set(previous, view);
    editor.setModel(next);
    editor.restoreViewState(views.get(next) ?? null);
  }, [file]);

  useLayoutEffect(() => {
    if (!active) return;
    models.current?.editor.layout();
    models.current?.editor.focus();
  }, [active, file]);

  useLayoutEffect(() => {
    monaco.editor.setTheme(webradMonacoTheme(theme));
    models.current?.editor.updateOptions({
      ...font,
      ariaLabel: file,
      readOnly: busy,
      domReadOnly: busy,
    });
  }, [busy, file, font, theme]);

  return <div className="wr-extension-code" ref={host} data-extension-source={file} />;
}
