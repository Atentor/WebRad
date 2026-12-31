import Editor, { loader } from '@monaco-editor/react';
import * as monacoApi from 'monaco-editor/editor';
import {
  conf as pgsqlLanguageConfiguration,
  language as pgsqlLanguage,
} from 'monaco-editor/languages/definitions/pgsql/pgsql';
import { useEffect, useRef, type ReactElement } from 'react';
import { configureMonaco, webradMonacoTheme } from '../monaco-setup';
import { useEditorFont } from '../font-preferences';
import { observeMonacoFontMetrics } from '../monaco-font-metrics';
import { EDITOR_COMMAND_ACTIONS, isEditorEditCommand } from '../workbench-commands';

loader.config({ monaco: monacoApi });

const sqlLanguageId = 'pgsql';
let sqlLanguageConfigured = false;

function configureRestGoSqlEditor(): void {
  configureMonaco();
  if (sqlLanguageConfigured) return;

  // Register the grammar before creating the first SQL model so its first render has syntax tokens.
  monacoApi.languages.register({
    id: sqlLanguageId,
    aliases: ['PostgreSQL', 'postgres', 'pg', 'postgre'],
  });
  monacoApi.languages.setLanguageConfiguration(sqlLanguageId, pgsqlLanguageConfiguration);
  monacoApi.languages.setMonarchTokensProvider(sqlLanguageId, pgsqlLanguage);
  sqlLanguageConfigured = true;
}

const editorOptions: monacoApi.editor.IStandaloneEditorConstructionOptions = {
  automaticLayout: true,
  bracketPairColorization: { enabled: true, independentColorPoolPerBracketType: true },
  lineNumbers: 'off',
  minimap: { enabled: false },
  overviewRulerLanes: 0,
  placeholder: 'SELECT * FROM customers WHERE id = :id;',
  renderLineHighlight: 'none',
  scrollBeyondLastLine: false,
  editContext: false,
  tabSize: 2,
};

interface RestGoSqlEditorProps {
  readonly label: string;
  readonly value: string;
  readonly theme: 'light' | 'dark';
  readonly readOnly: boolean;
  readonly onChange: (value: string) => void;
}

export function RestGoSqlEditor({
  label,
  value,
  theme,
  readOnly,
  onChange,
}: RestGoSqlEditorProps): ReactElement {
  const font = useEditorFont(12);
  const editorRef = useRef<monacoApi.editor.IStandaloneCodeEditor | null>(null);
  useEffect(() => {
    const handleCommand = (event: Event): void => {
      const editor = editorRef.current;
      const command: unknown = (event as CustomEvent<unknown>).detail;
      if (editor?.hasTextFocus() && isEditorEditCommand(command)) {
        editor.trigger('webrad', EDITOR_COMMAND_ACTIONS[command], null);
      }
    };
    window.addEventListener('webrad:editor-command', handleCommand);
    return () => window.removeEventListener('webrad:editor-command', handleCommand);
  }, []);

  return (
    <div className="wr-restgo-sql-input">
      <Editor
        beforeMount={configureRestGoSqlEditor}
        height="100%"
        language={sqlLanguageId}
        onMount={(editor) => {
          editorRef.current = editor;
          const metrics = observeMonacoFontMetrics(editor);
          editor.onDidDispose(() => {
            metrics.dispose();
            if (editorRef.current === editor) editorRef.current = null;
          });
          const colorizeShortScript = (): void => {
            const model = editor.getModel();
            if (model?.getLineCount() !== 1 || model.getValueLength() >= 2048) return;

            // Monaco's visible-range pass can leave a one-line model to the idle tokenizer.
            // This API tokenizes the live model synchronously and notifies its editor.
            monacoApi.editor.colorizeModelLine(model, 1);
          };
          colorizeShortScript();
          editor.onDidChangeModelContent(colorizeShortScript);
        }}
        options={{ ...editorOptions, ...font, ariaLabel: label, readOnly, domReadOnly: readOnly }}
        theme={webradMonacoTheme(theme)}
        value={value}
        onChange={(next) => {
          if (next !== undefined && next !== value) onChange(next);
        }}
      />
    </div>
  );
}
