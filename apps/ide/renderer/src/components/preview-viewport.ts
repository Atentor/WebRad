import { DESIGNER_VIEWPORTS, type DesignerViewportName } from '@webrad/designer';
type Dimensions = Record<'width' | 'height', number | null>;
export type PreviewViewport = DesignerViewportName | Dimensions;
export function previewDimensions(viewport: PreviewViewport): Dimensions {
  return typeof viewport === 'string'
    ? { width: DESIGNER_VIEWPORTS[viewport].width, height: null }
    : viewport;
}
