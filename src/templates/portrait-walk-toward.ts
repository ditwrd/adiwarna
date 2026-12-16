import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-walk-toward',
  name: 'Walking Candid',
  category: 'people',
  aspect: 'any',
  description:
    'Mid-stride pose guide for a candid walking portrait with foot placement, arm swing, and full-body margins.',
  tip: 'Ask her to walk slowly toward you while doing something natural — fixing her hair, holding a jacket, or swinging her arms. Shoot several frames mid-stride with her whole body inside the frame.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'pose', 'candid', 'walking', 'full-body'],
  layers: [
    {
      type: 'rect',
      x: 0.06,
      y: 0.04,
      w: 0.88,
      h: 0.92,
      radius: 0.04,
      role: 'safe',
      label: 'Full body safe',
    },
    { type: 'circle', cx: 0.5, cy: 0.16, r: 0.075, role: 'guide' },
    { type: 'line', x1: 0.5, y1: 0.24, x2: 0.5, y2: 0.47, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.44, 0.29],
        [0.36, 0.38],
      ],
      role: 'guide',
    },
    {
      type: 'polyline',
      points: [
        [0.56, 0.29],
        [0.64, 0.39],
      ],
      role: 'guide',
    },
    {
      type: 'polyline',
      points: [
        [0.49, 0.47],
        [0.43, 0.68],
        [0.39, 0.88],
      ],
      role: 'guide',
    },
    {
      type: 'polyline',
      points: [
        [0.51, 0.47],
        [0.55, 0.68],
        [0.61, 0.85],
      ],
      role: 'guide',
    },
  ],
  spots: [
    {
      x: 0.39,
      y: 0.88,
      r: 0.035,
      label: 'Mid-stride front foot',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.61, y: 0.85, r: 0.03, label: 'Rear heel lifting', kind: 'detail' },
    { x: 0.64, y: 0.39, r: 0.03, label: 'Natural arm swing', kind: 'detail' },
  ],
};
