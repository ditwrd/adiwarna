import type { Layer, OverlayTemplate, ResolvedOverlay, Spot } from './types';

interface Point {
  x: number;
  y: number;
}

interface SpiralArc {
  start: Point;
  mid: Point;
  end: Point;
}

export type SpiralCorner = 'tl' | 'tr' | 'bl' | 'br';

export type SpiralChirality = 1 | -1;

export interface GoldenSpiralOptions {
  corner?: SpiralCorner;
  chirality?: SpiralChirality;
}

export interface GoldenSpiralGeometry {
  paths: string[];
  eye: Point;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const PIXEL_WIDTH = 1000;
const SPIRAL_EYE_OFFSET = 0.27639320225;
const SPIRAL_CANONICAL_WIDTH = PHI;

function formatNumber(value: number): string {
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;

  return normalized.toFixed(6).replace(/\.?0+$/, '');
}

/** Convert an aspect ratio string such as "4:3" into W/H. Throws on invalid or "any". */
export function aspectRatio(aspect: string): number {
  const match = /^\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*$/.exec(aspect);

  if (!match) throw new Error(`Invalid aspect ratio: ${String(aspect)}`);
  const width = Number(match[1]);
  const height = Number(match[2]);

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error(`Invalid aspect ratio: ${String(aspect)}`);
  }

  return width / height;
}

/** Perpendicular feet of the golden triangle construction for a frame aspect W/H. */
export function goldenTriangleFeet(aspect: number): [Point, Point] {
  if (!Number.isFinite(aspect) || aspect <= 0) {
    throw new Error(`Invalid aspect value: ${String(aspect)}`);
  }

  const t = (aspect * aspect) / (aspect * aspect + 1);

  return [
    { x: t, y: t },
    { x: 1 - t, y: 1 - t },
  ];
}

function canonicalSpiralArcs(): SpiralArc[] {
  let x0 = 0;
  let x1 = SPIRAL_CANONICAL_WIDTH;
  let y0 = 0;
  let y1 = 1;
  const arcs: SpiralArc[] = [];

  for (let i = 0; i < 12; i += 1) {
    const w = x1 - x0;
    const h = y1 - y0;

    if (w <= 1e-7 || h <= 1e-7) break;
    const s = Math.min(w, h);

    if (s < 0.004) break;

    let center: Point;
    let start: Point;
    let end: Point;
    const side = i % 4;

    if (side === 0) {
      center = { x: x0, y: y1 };
      start = { x: x0, y: y0 };
      end = { x: x0 + s, y: y1 };
      x0 += s;
    } else if (side === 1) {
      center = { x: x1, y: y1 };
      start = { x: x0, y: y1 };
      end = { x: x1, y: y1 - s };
      y1 -= s;
    } else if (side === 2) {
      center = { x: x1, y: y0 };
      start = { x: x1, y: y1 };
      end = { x: x1 - s, y: y0 };
      x1 -= s;
    } else {
      center = { x: x0, y: y0 };
      start = { x: x1, y: y0 };
      end = { x: x0, y: y0 + s };
      y0 += s;
    }

    const ux = start.x - center.x;
    const uy = start.y - center.y;
    const vx = end.x - center.x;
    const vy = end.y - center.y;

    const mid: Point = {
      x: center.x + (ux + vx) / Math.SQRT2,
      y: center.y + (uy + vy) / Math.SQRT2,
    };

    arcs.push({
      start: { x: start.x / SPIRAL_CANONICAL_WIDTH, y: start.y },
      mid: { x: mid.x / SPIRAL_CANONICAL_WIDTH, y: mid.y },
      end: { x: end.x / SPIRAL_CANONICAL_WIDTH, y: end.y },
    });
  }

  return arcs;
}

const CANONICAL_ARCS = canonicalSpiralArcs();

function cornerTransform(point: Point, corner: SpiralCorner): Point {
  switch (corner) {
    case 'tr':
      return { x: point.x, y: point.y };
    case 'tl':
      return { x: 1 - point.x, y: point.y };
    case 'br':
      return { x: point.x, y: 1 - point.y };
    case 'bl':
      return { x: 1 - point.x, y: 1 - point.y };
  }
}

function chiralityTransform(point: Point, corner: SpiralCorner): Point {
  if (corner === 'tr' || corner === 'bl') return { x: 1 - point.y, y: 1 - point.x };

  return { x: point.y, y: point.x };
}

function spiralTransform(point: Point, corner: SpiralCorner, chirality: SpiralChirality): Point {
  const mirrored = cornerTransform(point, corner);

  return chirality === -1 ? chiralityTransform(mirrored, corner) : mirrored;
}

interface Circle {
  cx: number;
  cy: number;
  r: number;
}

function circleThroughPoints(a: Point, b: Point, c: Point): Circle | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));

  if (Math.abs(d) < 1e-9) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const r = Math.hypot(a.x - cx, a.y - cy);

  if (!Number.isFinite(r) || r <= 0) return null;

  return { cx, cy, r };
}

/**
 * Nested golden-spiral arcs. Arcs are true circles in the output frame's pixel
 * space (W=1000, H=1000/aspect), then written back as pre-corrected elliptical
 * arc commands in normalized 0..1 coordinates.
 */
export function goldenSpiralGeometry(
  aspect: number,
  opts: GoldenSpiralOptions = {},
): GoldenSpiralGeometry {
  if (!Number.isFinite(aspect) || aspect <= 0) {
    throw new Error(`Invalid aspect value: ${String(aspect)}`);
  }

  const corner = opts.corner ?? 'tr';
  const chirality = opts.chirality ?? 1;
  const frameWidth = PIXEL_WIDTH;
  const frameHeight = PIXEL_WIDTH / aspect;

  const paths: string[] = [];

  for (const arc of CANONICAL_ARCS) {
    const startNorm = spiralTransform(arc.start, corner, chirality);
    const midNorm = spiralTransform(arc.mid, corner, chirality);
    const endNorm = spiralTransform(arc.end, corner, chirality);

    const startPx = { x: startNorm.x * frameWidth, y: startNorm.y * frameHeight };
    const midPx = { x: midNorm.x * frameWidth, y: midNorm.y * frameHeight };
    const endPx = { x: endNorm.x * frameWidth, y: endNorm.y * frameHeight };

    const circle = circleThroughPoints(startPx, midPx, endPx);

    if (!circle) continue;

    const rx = circle.r / frameWidth;
    const ry = circle.r / frameHeight;

    const cross =
      (startPx.x - circle.cx) * (endPx.y - circle.cy) -
      (startPx.y - circle.cy) * (endPx.x - circle.cx);

    const sweep = cross > 0 ? 1 : 0;

    paths.push(
      `M ${formatNumber(startNorm.x)} ${formatNumber(startNorm.y)} ` +
        `A ${formatNumber(rx)} ${formatNumber(ry)} 0 0 ${sweep} ` +
        `${formatNumber(endNorm.x)} ${formatNumber(endNorm.y)}`,
    );
  }

  const baseEye: Point = { x: 1 - SPIRAL_EYE_OFFSET, y: SPIRAL_EYE_OFFSET };
  const eye = spiralTransform(baseEye, corner, chirality);

  return { paths, eye };
}

export interface BuiltGeometry {
  layers: Layer[];
  spots: Spot[];
}

export function buildGoldenTriangle(aspect: number): BuiltGeometry {
  const [footA, footB] = goldenTriangleFeet(aspect);
  const t = footA.x;

  const subject: Point =
    t >= 0.5 ? { x: (1 + t) / 3, y: t / 3 } : { x: (2 + t) / 3, y: (1 + t) / 3 };

  return {
    layers: [
      {
        type: 'line',
        x1: 0,
        y1: 0,
        x2: 1,
        y2: 1,
        role: 'guide',
        label: 'Long diagonal',
      },
      {
        type: 'line',
        x1: 1,
        y1: 0,
        x2: footA.x,
        y2: footA.y,
        role: 'guide',
      },
      {
        type: 'line',
        x1: 0,
        y1: 1,
        x2: footB.x,
        y2: footB.y,
        role: 'guide',
      },
    ],
    spots: [
      { ...footA, r: 0.04, label: 'Perpendicular foot', kind: 'detail' },
      { ...footB, r: 0.04, label: 'Perpendicular foot', kind: 'detail' },
      {
        ...subject,
        r: 0.06,
        label: 'Large triangle subject area',
        kind: 'subject',
        emphasis: true,
      },
    ],
  };
}

export function buildGoldenSpiral(
  aspect: number,
  opts: GoldenSpiralOptions = {},
): BuiltGeometry & { eye: Point } {
  const geometry = goldenSpiralGeometry(aspect, opts);

  return {
    eye: geometry.eye,
    layers: geometry.paths.map((d) => ({
      type: 'path',
      d,
      role: 'guide',
    })),
    spots: [
      {
        x: geometry.eye.x,
        y: geometry.eye.y,
        r: 0.04,
        label: 'Spiral eye',
        kind: 'subject',
        emphasis: true,
      },
    ],
  };
}

function effectiveAspectFor(template: OverlayTemplate, outputAspect: string): string {
  try {
    aspectRatio(outputAspect);

    return outputAspect;
  } catch {
    if (template.aspect !== 'any') {
      try {
        aspectRatio(template.aspect);

        return template.aspect;
      } catch {
        return '1:1';
      }
    }

    return '1:1';
  }
}

/**
 * Resolve the effective layers, spots, tip, and aspect for an output aspect.
 * Golden triangle and spiral geometry is generated from the actual aspect;
 * aspectVariants override base content when provided.
 */
export function resolveOverlay(template: OverlayTemplate, outputAspect: string): ResolvedOverlay {
  const effectiveAspect = effectiveAspectFor(template, outputAspect);
  const ratio = aspectRatio(effectiveAspect);

  let layers: Layer[];
  let spots: Spot[];

  if (template.id === 'golden-triangle') {
    const built = buildGoldenTriangle(ratio);
    layers = built.layers;
    spots = built.spots;
  } else if (template.id === 'golden-spiral') {
    const built = buildGoldenSpiral(ratio);
    layers = built.layers;
    spots = built.spots;
  } else {
    layers = template.layers;
    spots = template.spots;
  }

  let tip = template.tip;
  const variant = template.aspectVariants?.[effectiveAspect];

  if (variant) {
    if (variant.layers !== undefined) layers = variant.layers;

    if (variant.spots !== undefined) spots = variant.spots;

    if (variant.tip !== undefined) tip = variant.tip;
  }

  return {
    layers: [...layers],
    spots: [...spots],
    tip,
    aspect: effectiveAspect,
  };
}
