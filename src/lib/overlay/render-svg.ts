import { aspectRatio, resolveOverlay } from './geometry';
import type { Layer, OverlayTemplate, Spot, SpotKind } from './types';

export interface RenderOverlayOptions {
  aspect: string;
  showSpots?: boolean;
  thumbnail?: boolean;
  className?: string;
  flipH?: boolean;
  flipV?: boolean;
}

interface Dimensions {
  width: number;
  height: number;
  minDim: number;
  thumb: boolean;
}

interface Paint {
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  dash?: number[];
  fill?: string;
  fillOpacity?: number;
}

const FULL_OVERLAY_WIDTH = 1.75;
const THUMB_OVERLAY_WIDTH = 1;

function formatNumber(value: number): string {
  const rounded = Math.round(value * 10_000) / 10_000;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;

  return normalized.toFixed(4).replace(/\.?0+$/, '');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function guidePaints(layer: Layer, dims: Dimensions): Paint[] {
  const style = layer.style;
  const width = dims.thumb ? THUMB_OVERLAY_WIDTH : FULL_OVERLAY_WIDTH;

  return [
    {
      stroke: '#000000',
      strokeWidth: width * 2.6,
      strokeOpacity: 0.45,
      dash: style?.dash,
      fill: undefined,
    },
    {
      stroke: style?.stroke ?? '#ffffff',
      strokeWidth: width,
      strokeOpacity: style?.strokeOpacity ?? 0.9,
      dash: style?.dash,
      fill: undefined,
    },
  ];
}

function rolePaint(layer: Layer, dims: Dimensions): Paint {
  const style = layer.style;
  const width = dims.thumb ? THUMB_OVERLAY_WIDTH : FULL_OVERLAY_WIDTH;
  const role = layer.role;

  if (role === 'safe') {
    return {
      stroke: style?.stroke ?? '#9be7a1',
      strokeWidth: width,
      strokeOpacity: style?.strokeOpacity ?? 0.85,
      dash: style?.dash,
      fill: style?.fill ?? '#9be7a1',
      fillOpacity: style?.fillOpacity ?? 0.08,
    };
  }

  if (role === 'keep-empty') {
    return {
      stroke: style?.stroke ?? '#8fd3ff',
      strokeWidth: width,
      strokeOpacity: style?.strokeOpacity ?? 0.75,
      dash: style?.dash,
      fill: style?.fill ?? '#8fd3ff',
      fillOpacity: style?.fillOpacity ?? 0.12,
    };
  }

  if (role === 'dim') {
    return {
      stroke: style?.stroke,
      strokeWidth: width,
      strokeOpacity: style?.strokeOpacity,
      dash: style?.dash,
      fill: style?.fill ?? '#000000',
      fillOpacity: style?.fillOpacity ?? 0.28,
    };
  }

  if (role === 'subject') {
    return {
      stroke: style?.stroke ?? '#ffd54f',
      strokeWidth: width,
      strokeOpacity: style?.strokeOpacity ?? 0.95,
      dash: style?.dash,
      fill: style?.fill ?? '#ffd54f',
      fillOpacity: style?.fillOpacity ?? 0.14,
    };
  }

  return {
    stroke: style?.stroke ?? '#ffffff',
    strokeWidth: width,
    strokeOpacity: style?.strokeOpacity ?? 0.9,
    dash: style?.dash,
    fill: style?.fill,
    fillOpacity: style?.fillOpacity,
  };
}

function paintAttributes(paint: Paint): string {
  const parts: string[] = [];

  if (paint.fill !== undefined) {
    parts.push(`fill="${escapeXml(paint.fill)}"`);

    if (paint.fillOpacity !== undefined) {
      parts.push(`fill-opacity="${formatNumber(paint.fillOpacity)}"`);
    }
  } else {
    parts.push('fill="none"');
  }

  if (paint.stroke !== undefined) {
    parts.push(`stroke="${escapeXml(paint.stroke)}"`);
    parts.push(`stroke-width="${formatNumber(paint.strokeWidth ?? FULL_OVERLAY_WIDTH)}"`);

    if (paint.strokeOpacity !== undefined) {
      parts.push(`stroke-opacity="${formatNumber(paint.strokeOpacity)}"`);
    }

    if (paint.dash && paint.dash.length > 0) {
      parts.push(`stroke-dasharray="${paint.dash.map((value) => formatNumber(value)).join(' ')}"`);
    }

    parts.push('stroke-linecap="round"');
    parts.push('stroke-linejoin="round"');
    parts.push('vector-effect="non-scaling-stroke"');
  }

  return parts.join(' ');
}

function geometryFor(layer: Layer, paint: Paint, dims: Dimensions): string {
  const { width, height, minDim } = dims;
  const paintText = paintAttributes(paint);

  switch (layer.type) {
    case 'line':
      return (
        `<line x1="${formatNumber(layer.x1 * width)}" y1="${formatNumber(layer.y1 * height)}" ` +
        `x2="${formatNumber(layer.x2 * width)}" y2="${formatNumber(layer.y2 * height)}" ` +
        `${paintText}/>`
      );
    case 'polyline': {
      const points = layer.points
        .map(([u, v]) => `${formatNumber(u * width)},${formatNumber(v * height)}`)
        .join(' ');

      if (layer.closed) {
        return `<polygon points="${points}" ${paintText}/>`;
      }

      const openPaint = { ...paint, fill: undefined };

      return `<polyline points="${points}" ${paintAttributes(openPaint)}/>`;
    }

    case 'rect': {
      const radius =
        layer.radius !== undefined
          ? ` rx="${formatNumber(layer.radius * minDim)}" ry="${formatNumber(layer.radius * minDim)}"`
          : '';

      return (
        `<rect x="${formatNumber(layer.x * width)}" y="${formatNumber(layer.y * height)}" ` +
        `width="${formatNumber(layer.w * width)}" height="${formatNumber(layer.h * height)}"` +
        `${radius} ${paintText}/>`
      );
    }

    case 'circle':
      return (
        `<circle cx="${formatNumber(layer.cx * width)}" cy="${formatNumber(layer.cy * height)}" ` +
        `r="${formatNumber(layer.r * minDim)}" ${paintText}/>`
      );
    case 'path':
      return (
        `<g transform="scale(${formatNumber(width)} ${formatNumber(height)})">` +
        `<path d="${escapeXml(layer.d)}" ${paintText}/>` +
        '</g>'
      );
  }
}

interface TextPoint {
  x: number;
  y: number;
  anchor: 'start' | 'middle';
}

function labelPointFor(layer: Layer, dims: Dimensions): TextPoint {
  const { width, height } = dims;

  switch (layer.type) {
    case 'line':
      return {
        x: ((layer.x1 + layer.x2) / 2) * width,
        y: ((layer.y1 + layer.y2) / 2) * height - 7,
        anchor: 'middle',
      };
    case 'polyline': {
      const first = layer.points[0];

      return {
        x: first ? first[0] * width : 0,
        y: first ? first[1] * height - 7 : 0,
        anchor: 'start',
      };
    }

    case 'rect':
      return {
        x: layer.x * width + 8,
        y: layer.y * height + 18,
        anchor: 'start',
      };
    case 'circle':
      return {
        x: layer.cx * width,
        y: layer.cy * height - layer.r * dims.minDim - 7,
        anchor: 'middle',
      };
    case 'path':
      return { x: 12, y: 22, anchor: 'start' };
  }
}

function textElement(label: string, point: TextPoint, fontSize: number, dims: Dimensions): string {
  const strokeWidth = dims.thumb ? 1.5 : 2.5;

  return (
    `<text x="${formatNumber(point.x)}" y="${formatNumber(point.y)}" ` +
    `text-anchor="${point.anchor}" ` +
    `fill="#ffffff" stroke="#000000" stroke-width="${formatNumber(strokeWidth)}" ` +
    `stroke-opacity="0.78" paint-order="stroke" stroke-linejoin="round" ` +
    `font-family="system-ui, -apple-system, sans-serif" font-size="${formatNumber(fontSize)}">` +
    `${escapeXml(label)}</text>`
  );
}

function renderLayer(layer: Layer, dims: Dimensions): string {
  const paints = layer.role === 'guide' ? guidePaints(layer, dims) : [rolePaint(layer, dims)];
  let output = '';

  for (const paint of paints) {
    output += geometryFor(layer, paint, dims);
  }

  if (layer.label) {
    output += textElement(layer.label, labelPointFor(layer, dims), dims.thumb ? 9 : 13, dims);
  }

  return output;
}

const SPOT_COLORS: Record<SpotKind, string> = {
  subject: '#ffd54f',
  detail: '#4fc3f7',
  avoid: '#ff5252',
  'ui-safe': '#81c784',
};

function renderSpot(spot: Spot, dims: Dimensions): string {
  const color = SPOT_COLORS[spot.kind];
  const cx = spot.x * dims.width;
  const cy = spot.y * dims.height;
  const radius = (spot.r ?? 0.03) * dims.minDim;
  const strokeWidth = dims.thumb ? 1 : spot.emphasis ? 2.25 : 1.75;
  const dash = spot.kind === 'avoid' ? ' stroke-dasharray="5 4"' : '';
  const fillOpacity = spot.kind === 'avoid' ? 0.1 : 0.14;

  let output =
    `<circle cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" r="${formatNumber(radius)}" ` +
    `fill="${color}" fill-opacity="${formatNumber(fillOpacity)}" stroke="${color}" ` +
    `stroke-opacity="0.95" stroke-width="${formatNumber(strokeWidth)}"${dash} ` +
    'vector-effect="non-scaling-stroke"/>';

  if (spot.emphasis) {
    output +=
      `<circle cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" ` +
      `r="${formatNumber(radius * 1.45)}" fill="none" stroke="${color}" ` +
      `stroke-opacity="0.55" stroke-width="${formatNumber(dims.thumb ? 1 : 1.25)}" ` +
      'vector-effect="non-scaling-stroke"/>';
  }

  if (spot.label) {
    const fontSize = dims.thumb ? 9 : 12;
    const labelX = Math.min(dims.width - 4, cx + radius + (dims.thumb ? 4 : 6));
    const labelY = Math.max(fontSize + 2, Math.min(dims.height - 4, cy + fontSize / 3));
    output += textElement(spot.label, { x: labelX, y: labelY, anchor: 'start' }, fontSize, dims);
  }

  return output;
}

/**
 * Render an overlay template as a standalone inline SVG string.
 * All styling uses SVG presentation attributes (no inline style attributes).
 */
export function renderOverlaySvg(template: OverlayTemplate, options: RenderOverlayOptions): string {
  const overlay = resolveOverlay(template, options.aspect);
  const ratio = aspectRatio(overlay.aspect);
  const height = 1000 / ratio;

  const dims: Dimensions = {
    width: 1000,
    height,
    minDim: Math.min(1000, height),
    thumb: Boolean(options.thumbnail),
  };

  const showSpots = options.showSpots ?? true;

  let content = '';

  for (const layer of overlay.layers) {
    content += renderLayer(layer, dims);
  }

  if (showSpots) {
    for (const spot of overlay.spots) {
      content += renderSpot(spot, dims);
    }
  }

  let flipTransform = '';

  if (options.flipH && options.flipV) {
    flipTransform = `translate(${formatNumber(dims.width)} ${formatNumber(height)}) scale(-1 -1)`;
  } else if (options.flipH) {
    flipTransform = `translate(${formatNumber(dims.width)} 0) scale(-1 1)`;
  } else if (options.flipV) {
    flipTransform = `translate(0 ${formatNumber(height)}) scale(1 -1)`;
  }

  const body = flipTransform ? `<g transform="${flipTransform}">${content}</g>` : content;

  const classes = ['overlay-svg'];

  if (dims.thumb) classes.push('overlay-svg--thumbnail');

  if (options.className) classes.push(options.className);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${formatNumber(height)}" ` +
    `class="${escapeXml(classes.join(' '))}" aria-hidden="true" focusable="false" ` +
    `pointer-events="none" data-template="${escapeXml(template.id)}" ` +
    `data-aspect="${escapeXml(overlay.aspect)}">${body}</svg>`
  );
}
