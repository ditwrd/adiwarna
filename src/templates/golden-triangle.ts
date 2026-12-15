import type { OverlayTemplate } from '../lib/overlay/types';
import { buildGoldenTriangle } from '../lib/overlay/geometry';

const seed = buildGoldenTriangle(4 / 3);

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'golden-triangle',
  name: 'Golden Triangle',
  category: 'classic',
  aspect: 'any',
  description: 'A long diagonal and two perpendiculars split the frame into dynamic triangles.',
  tip: 'Line a real diagonal edge such as a road, roofline, or row of people up with the long diagonal, then place your subject in the largest triangle.',
  difficulty: 'intermediate',
  tags: ['diagonal', 'dynamic', 'landscape', 'street'],
  layers: seed.layers,
  spots: seed.spots,
};
