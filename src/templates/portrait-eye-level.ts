import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-eye-level',
  name: 'Eye-Level Headshot',
  category: 'people',
  aspect: 'any',
  description:
    'An eye-line, head oval, and clean shoulder crop guide for a flattering head-and-shoulders portrait.',
  tip: 'Raise the phone to her eye level and step back. Put her eyes on the upper third line, leave a small gap above her hair, and crop at mid-chest — never through her neck or chin.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'headshot', 'eye-level', 'headroom'],
  layers: [
    { type: 'line', x1: 0, y1: 1 / 3, x2: 1, y2: 1 / 3, role: 'guide', label: 'Eye line' },
    { type: 'rect', x: 0.06, y: 0.06, w: 0.88, h: 0.88, radius: 0.04, role: 'safe' },
    { type: 'circle', cx: 0.5, cy: 0.31, r: 0.15, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.28, 0.64],
        [0.37, 0.5],
        [0.63, 0.5],
        [0.72, 0.64],
      ],
      role: 'guide',
    },
    {
      type: 'line',
      x1: 0.16,
      y1: 0.82,
      x2: 0.84,
      y2: 0.82,
      role: 'guide',
      label: 'Mid-chest crop',
    },
  ],
  spots: [
    {
      x: 0.5,
      y: 1 / 3,
      r: 0.045,
      label: 'Eyes on upper third',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.5, y: 0.12, r: 0.028, label: 'Small gap above hair', kind: 'detail' },
  ],
};
