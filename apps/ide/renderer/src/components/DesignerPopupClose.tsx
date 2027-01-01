import type { Bounds } from '@webrad/project-model';
import type { ReactElement } from 'react';
import { Icon } from './Icon';

interface DesignerPopupCloseProps {
  popup: Bounds;
  viewport: Bounds | undefined;
  scale: number;
  resizing: boolean;
  onClose: () => void;
}

const edge = 6;
const handleGap = 14;
const buttonSize = 28;
const buttonWidth = 144;

/** The button lives outside the zoomed page, in visible canvas coordinates. */
export function DesignerPopupClose({
  popup,
  viewport,
  scale,
  resizing,
  onClose,
}: DesignerPopupCloseProps): ReactElement {
  const width = (viewport?.width ?? 0) * scale;
  const height = (viewport?.height ?? 0) * scale;
  const top = (height - popup.height * scale) / 2;
  const right = (width + popup.width * scale) / 2;
  // Leave the resize handles and the selection label accessible at every zoom.
  const sharesLabelRow = popup.width * scale >= 180 * scale + buttonWidth + edge;
  const gap = sharesLabelRow ? handleGap : Math.max(handleGap, 26 * scale);
  const above = top >= gap + buttonSize + edge;
  const beside = !above && width - right >= handleGap + buttonSize + edge;
  const placement = above ? 'above' : beside ? 'beside' : 'docked';
  const position = above
    ? { left: Math.min(width - edge, Math.max(buttonWidth + edge, right)), top: top - gap }
    : beside
      ? { left: right + handleGap, top: Math.max(edge, top) }
      : { right: edge, top: edge };
  return (
    <button
      type="button"
      className="wr-designer-popup-close"
      data-placement={viewport && placement}
      aria-label="Close popup editor"
      aria-keyshortcuts="Escape"
      title="Close popup editor (Esc)"
      style={{
        ...position,
        height: buttonSize,
        width: beside ? buttonSize : buttonWidth,
        visibility: resizing ? 'hidden' : undefined,
      }}
      onClick={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        onClose();
      }}
    >
      <Icon name="close" />
      {!beside && (
        <>
          Close popup
          <kbd aria-hidden="true">Esc</kbd>
        </>
      )}
    </button>
  );
}
