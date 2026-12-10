import {
  projectMessageDialogSettings,
  WEB_MESSAGE_DIALOG_BUTTON_SETS,
  type WebMessageDialogButton,
} from '@webrad/runtime/message-dialog';
import type { ReactElement } from 'react';
import type { ComponentViewProps } from './component-view.js';
import { LucideGraphic } from './lucide-graphic.js';

/** Static projection for the Styles workspace, using the browser dialog's visual treatment. */
export function MessageDialogPreview({ node, styleClassName }: ComponentViewProps): ReactElement {
  const settings = projectMessageDialogSettings(node.props);
  const icon = settings[`${settings.variant}Icon`];
  const buttons: readonly WebMessageDialogButton[] =
    WEB_MESSAGE_DIALOG_BUTTON_SETS[settings.buttonSet];
  const primary = buttons.includes('yes') ? 'yes' : buttons.includes('ok') ? 'ok' : buttons[0];
  const title = settings.title.trim();

  return (
    <div
      className={`wr-message-dialog-shell wr-message-dialog-preview ${styleClassName ?? ''}`}
      data-component-type={node.type}
      data-component-id={node.id}
      data-variant={settings.variant}
      aria-label="Message Dialog style preview"
    >
      <div className="wr-message-dialog-body">
        {settings.showIcon && icon !== '' && (
          <span className="wr-message-dialog-icon">
            <LucideGraphic icon={icon} />
          </span>
        )}
        <div className="wr-message-dialog-copy">
          {title !== '' && <h2 className="wr-message-dialog-title">{title}</h2>}
          <div className="wr-message-dialog-message">{settings.message}</div>
        </div>
      </div>
      {settings.showCloseButton && (
        <button
          type="button"
          className="wr-message-dialog-close"
          aria-label="Close dialog"
          tabIndex={-1}
        >
          <LucideGraphic icon="x" />
        </button>
      )}
      <div className="wr-message-dialog-actions">
        {buttons.map((button) => (
          <button
            key={button}
            type="button"
            className="wr-message-dialog-button"
            data-result={button}
            data-primary={String(button === primary)}
            tabIndex={-1}
          >
            {settings[`${button}Text`]}
          </button>
        ))}
      </div>
    </div>
  );
}
