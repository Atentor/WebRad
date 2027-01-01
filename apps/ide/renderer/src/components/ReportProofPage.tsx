import { ProjectAssetsContext, resolveProjectImageSource } from '@webrad/components';
import { reportBarcodeSvg } from '@webrad/runtime/report-barcode';
import type { ReportPagePlacement } from '@webrad/runtime/report-pdf';
import { reportGroupAppearance } from '@webrad/runtime/report-template';
import { useContext, type ReactElement } from 'react';

const mm = 25.4 / 72;

function Mark({ placement }: { readonly placement: ReportPagePlacement }): ReactElement | null {
  const assets = useContext(ProjectAssetsContext);
  const { element, lines, value } = placement;
  const { width, height } = element;
  switch (element.type) {
    case 'text':
    case 'memo': {
      const size = element.fontSize * mm;
      const x = element.align === 'center' ? width / 2 : element.align === 'right' ? width : 0;
      return (
        <text
          fill={element.color}
          fontSize={size}
          fontWeight={element.bold ? 700 : 400}
          textAnchor={
            element.align === 'center' ? 'middle' : element.align === 'right' ? 'end' : 'start'
          }
          xmlSpace="preserve"
        >
          {lines?.map((line, index) => (
            <tspan key={index} x={x} y={size * (1 + 1.2 * index)}>
              {line}
            </tspan>
          ))}
        </text>
      );
    }
    case 'image': {
      if (!value) return null;
      const url = resolveProjectImageSource(value, assets);
      return /^(https?:\/\/|data:image\/(?:jpe?g|png);base64,)/iu.test(url) ? (
        <image width={width} height={height} href={url} />
      ) : (
        <text fontSize={3} fill="#ac382b">
          Image unavailable
        </text>
      );
    }
    case 'barcode': {
      let href: string;
      try {
        const svg = reportBarcodeSvg(element, value ?? '');
        href = 'data:image/svg+xml,' + encodeURIComponent(svg);
      } catch (error) {
        return (
          <text y={3} fontSize={3} fill="#ac382b">
            {error instanceof Error ? error.message : String(error)}
          </text>
        );
      }
      return <image width={width} height={height} href={href} />;
    }
    case 'line': {
      const vertical = element.orientation === 'vertical';
      return (
        <line
          stroke={element.color}
          strokeWidth={element.strokeWidth * mm}
          x1={vertical ? width / 2 : 0}
          x2={vertical ? width / 2 : width}
          y1={vertical ? 0 : height / 2}
          y2={vertical ? height : height / 2}
        />
      );
    }
    case 'group': {
      const paint = reportGroupAppearance(element);
      const stroke = Math.min(paint.borderWidth, width, height);
      return (
        <rect
          x={stroke / 2}
          y={stroke / 2}
          width={width - stroke}
          height={height - stroke}
          rx={Math.max(0, paint.borderRadius - stroke / 2)}
          fill={paint.backgroundColor ?? 'none'}
          stroke={paint.borderColor}
          strokeWidth={stroke}
          strokeDasharray={paint.borderStyle === 'dashed' ? '2 1' : undefined}
        />
      );
    }
    case 'frame': {
      const paint = element.appearance;
      const d = paint.borderWidth / 2;
      const side = height + (element.gapAfter ?? 0);
      const column = (width + element.columnGap) / element.columns;
      return (
        <>
          <rect width={width} height={height} fill={paint.backgroundColor ?? 'none'} />
          <g
            stroke={paint.borderColor}
            strokeWidth={paint.borderWidth}
            strokeDasharray={paint.borderStyle === 'dashed' ? '2 1' : undefined}
          >
            <line x1={d} x2={d} y2={side} />
            <line x1={width - d} x2={width - d} y2={side} />
            {element.top && <line y1={d} y2={d} x2={width} />}
            {element.bottom && <line y1={height - d} y2={height - d} x2={width} />}
          </g>
          <g stroke={paint.lineColor} strokeWidth={paint.lineWidth}>
            {!element.top && element.rowLine && paint.rowLines && <line x2={width} />}
            {paint.columnLines &&
              Array.from({ length: element.columns - 1 }, (_, index) => {
                const x = (index + 1) * column - element.columnGap / 2;
                return <line key={index} x1={x} x2={x} y2={side} />;
              })}
          </g>
        </>
      );
    }
  }
}

export function ReportProofPage({
  placements,
  width,
  height,
  scale,
}: {
  readonly placements: readonly ReportPagePlacement[];
  readonly width: number;
  readonly height: number;
  readonly scale: number;
}): ReactElement {
  return (
    <svg
      className="wr-report-proof-page"
      role="img"
      aria-label="Report preview page"
      viewBox={`0 0 ${width} ${height}`}
      width={width * scale}
      height={height * scale}
    >
      {placements.map((item, index) => (
        <g
          key={index}
          transform={`translate(${item.x} ${item.y})`}
          data-report-mark={item.element.type}
        >
          <Mark placement={item} />
        </g>
      ))}
    </svg>
  );
}
