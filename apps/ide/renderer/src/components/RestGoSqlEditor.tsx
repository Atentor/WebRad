import Editor, { loader } from '@monaco-editor/react';
import * as monacoApi from 'monaco-editor/editor';
import 'monaco-editor/languages/definitions/pgsql/register';
import { useEffect, useRef, type ReactElement } from 'react';
import { configureMonaco, webradMonacoTheme } from '../monaco-setup';
import { EDITOR_COMMAND_ACTIONS, isEditorEditCommand } from '../workbench-commands';

loader.config({ monaco: monacoApi });

const editorOptions: monacoApi.editor.IStandaloneEditorConstructionOptions = {
  automaticLayout: true,
  bracketPairColorization: { enabled: true, independentColorPoolPerBracketType: true },
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 12,
  fontWeight: '300',
  lineHeight: 20,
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
        beforeMount={configureMonaco}
        height="100%"
        language="pgsql"
        onMount={(editor) => {
          editorRef.current = editor;
        }}
        options={{ ...editorOptions, ariaLabel: label, readOnly, domReadOnly: readOnly }}
        theme={webradMonacoTheme(theme)}
        value={value}
        onChange={(next) => {
          if (next !== undefined && next !== value) onChange(next);
        }}
      />
    </div>
  );
}
