import type { WebReportElement } from '@webrad/runtime/report-template';
import type { IconName } from './Icon';
export const reportTools = {
  text: { title: 'Label', icon: 'type', description: 'Fixed frame with value formatting' },
  memo: {
    title: 'Memo',
    icon: 'notepad-text',
    description: 'Multiline text with automatic height',
  },
  image: { title: 'Image', icon: 'image', description: 'Fit an image proportionally' },
  barcode: { title: 'BarCode', icon: 'barcode', description: 'Barcodes and QR codes' },
  line: { title: 'Line', icon: 'minus', description: 'Horizontal or vertical rule' },
  group: { title: 'Group', icon: 'square', description: 'Arrange components in a shared frame' },
  repeater: { title: 'Repeater', icon: 'repeat', description: 'Repeat a layout for each record' },
} satisfies Record<
  WebReportElement['type'],
  { title: string; icon: IconName; description: string }
>;
