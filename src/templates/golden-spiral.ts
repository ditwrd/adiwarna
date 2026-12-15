import type { OverlayTemplate } from '../lib/overlay/types';
import { buildGoldenSpiral } from '../lib/overlay/geometry';

const seed = buildGoldenSpiral(4 / 3);

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'golden-spiral',
  name: 'Golden Spiral',
  category: 'classic',
  aspect: 'any',
  description: 'Nested golden-rectangle arcs that draw the eye inward toward a single focal point.',
  tip: 'Put the center of action at the spiral eye and let the curve lead the eye inward — ideal for stairs, waves, smoke, or curls.',
  difficulty: 'intermediate',
  tags: ['spiral', 'flow', 'golden-ratio'],
  layers: seed.layers,
  spots: seed.spots,
};
