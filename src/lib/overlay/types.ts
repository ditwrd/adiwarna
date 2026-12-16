/** Shared data model for composition overlay templates. */

export const TEMPLATE_CATEGORIES = ['classic', 'modern', 'fun', 'people'] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const TEMPLATE_ASPECTS = ['any', '1:1', '4:5', '3:4', '9:16', '4:3', '3:2', '16:9'] as const;

export type TemplateAspect = (typeof TEMPLATE_ASPECTS)[number];

export const OUTPUT_ASPECTS = ['auto', '1:1', '4:5', '3:4', '4:3', '16:9', '9:16'] as const;

export type OutputAspect = (typeof OUTPUT_ASPECTS)[number];

export type LayerRole = 'guide' | 'safe' | 'keep-empty' | 'dim' | 'subject';

export interface LayerStyle {
  stroke?: string;
  /** Stroke width as a fraction of the frame's shorter dimension. */
  strokeWidth?: number;
  strokeOpacity?: number;
  dash?: number[];
  fill?: string;
  fillOpacity?: number;
}

interface BaseLayer {
  role: LayerRole;
  style?: LayerStyle;
  label?: string;
}

export interface LineLayer extends BaseLayer {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PolylineLayer extends BaseLayer {
  type: 'polyline';
  points: [number, number][];
  closed?: boolean;
}

export interface RectLayer extends BaseLayer {
  type: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radius as a fraction of the shorter dimension. */
  radius?: number;
}

export interface CircleLayer extends BaseLayer {
  type: 'circle';
  cx: number;
  cy: number;
  r: number;
}

export interface PathLayer extends BaseLayer {
  type: 'path';
  /** SVG path data in normalized 0..1 user units (x is u, y is v). */
  d: string;
}

export type Layer = LineLayer | PolylineLayer | RectLayer | CircleLayer | PathLayer;

export type SpotKind = 'subject' | 'detail' | 'avoid' | 'ui-safe';

export interface Spot {
  x: number;
  y: number;
  /** Radius as a fraction of the frame's shorter dimension. */
  r?: number;
  label?: string;
  kind: SpotKind;
  emphasis?: boolean;
}

export interface AspectVariant {
  layers?: Layer[];
  spots?: Spot[];
  tip?: string;
}

export interface OverlayTemplate {
  schemaVersion: 1;
  id: string;
  name: string;
  category: TemplateCategory;
  aspect: TemplateAspect;
  description: string;
  /** One sentence, <= 280 characters. */
  tip: string;
  difficulty?: string;
  tags?: string[];
  layers: Layer[];
  spots: Spot[];
  aspectVariants?: Record<string, AspectVariant>;
}

export interface ResolvedOverlay {
  layers: Layer[];
  spots: Spot[];
  tip: string;
  aspect: string;
}
