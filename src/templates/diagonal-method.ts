import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'diagonal-method',
  name: 'Diagonal Method',
  category: 'classic',
  aspect: 'any',
  description:
    'Corner-to-corner diagonals and 45-degree lines mark where precise details catch the eye.',
  tip: 'Put the one precise detail that matters — an eye, a hand, or a product logo — exactly on a diagonal line.',
  difficulty: 'beginner',
  tags: ['diagonal', 'detail', 'geometry'],
  layers: [
    { type: 'line', x1: 0, y1: 0, x2: 1, y2: 1, role: 'guide' },
    { type: 'line', x1: 1, y1: 0, x2: 0, y2: 1, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.5, 0],
        [1, 0.5],
        [0.5, 1],
        [0, 0.5],
      ],
      closed: true,
      role: 'guide',
    },
  ],
  spots: [
    { x: 0.25, y: 0.25, r: 0.02, label: 'Diagonal point', kind: 'detail' },
    { x: 0.75, y: 0.25, r: 0.02, label: 'Diagonal point', kind: 'detail' },
    { x: 0.25, y: 0.75, r: 0.02, label: 'Diagonal point', kind: 'detail' },
    { x: 0.75, y: 0.75, r: 0.02, label: 'Diagonal point', kind: 'detail' },
  ],
};
