import type { ReactElement, ReactNode } from 'react';
import { Icon } from './Icon';
import { useShortcuts } from '../shortcuts';

interface ActivityBarProps {
  canPreview: boolean;
  building: boolean;
  onPreview: () => void;
  stylesActive: boolean;
  restGoActive?: boolean;
  codexActive?: boolean;
  codexBusy?: boolean;
  projectActive: boolean;
  hasProject: boolean;
  outputVisible: boolean;
  onShowProject: () => void;
  onOpenStyles: () => void;
  onOpenSettings: () => void;
  onOpenRestGo?: () => void;
  onToggleCodex: () => void;
  onOpenExtensions: () => void;
  extensionsActive: boolean;
  missingExtensions: number;
  onToggleOutput: () => void;
  updateIndicator?: ReactNode;
}

export function ActivityBar(props: ActivityBarProps): ReactElement {
  const { title, aria } = useShortcuts();
  return (
    <nav className="wr-activity-bar" aria-label="Workspace navigation">
      <button
        type="button"
        aria-label={title('Build and run', 'run.run')}
        title={props.building ? 'Building Preview...' : title('Preview', 'run.run')}
        aria-busy={props.building}
        aria-keyshortcuts={aria('run.run')}
        disabled={!props.canPreview}
        onClick={props.onPreview}
      >
        <Icon name="play" />
      </button>
      <button
        type="button"
        aria-label="Project Explorer"
        title={title('Project Explorer', 'view.projectExplorer')}
        aria-pressed={props.projectActive}
        onClick={props.onShowProject}
      >
        <Icon name="folder-open" />
      </button>
      <button
        className="wr-project-tool-row"
        type="button"
        aria-label="Styles"
        title={title('Open Styles', 'view.styles')}
        aria-pressed={props.stylesActive}
        disabled={!props.hasProject}
        onClick={props.onOpenStyles}
      >
        <Icon name="palette" />
      </button>
      <button
        type="button"
        aria-label="RestGo integration"
        title={title('RestGo integration', 'view.restGo')}
        aria-pressed={props.restGoActive === true}
        disabled={!props.hasProject}
        onClick={props.onOpenRestGo}
      >
        <Icon name="database" />
      </button>
      <button
        className="wr-activity-extensions"
        type="button"
        aria-label="Extensions"
        title={title(
          props.missingExtensions
            ? `Extensions (${props.missingExtensions} missing)`
            : 'Extensions',
          'view.extensions',
        )}
        aria-keyshortcuts={aria('view.extensions')}
        aria-pressed={props.extensionsActive}
        aria-haspopup="dialog"
        onClick={props.onOpenExtensions}
      >
        <Icon name="blocks" />
        {props.missingExtensions > 0 && <span aria-hidden="true" />}
      </button>
      <span className="wr-activity-spacer" />
      {props.updateIndicator}
      <button
        type="button"
        aria-label="Codex assistant"
        title={
          props.codexBusy ? 'Codex is preparing a proposal' : title('Codex assistant', 'view.codex')
        }
        aria-pressed={props.codexActive === true}
        aria-busy={props.codexBusy === true}
        onClick={props.onToggleCodex}
      >
        <Icon name="openai" />
        {props.codexBusy && <span className="wr-codex-activity-dot" aria-hidden="true" />}
      </button>
      <button
        type="button"
        aria-label="Project Settings"
        title={title('Open Project Settings', 'project.settings')}
        aria-keyshortcuts={aria('project.settings')}
        disabled={!props.hasProject}
        onClick={props.onOpenSettings}
      >
        <Icon name="settings" />
      </button>
      <button
        type="button"
        aria-label="Toggle output"
        title={title('Output', 'view.output')}
        aria-pressed={props.outputVisible}
        onClick={props.onToggleOutput}
      >
        <Icon name="terminal" />
      </button>
    </nav>
  );
}
