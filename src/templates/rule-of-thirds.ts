import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'rule-of-thirds',
  name: 'Rule of Thirds',
  category: 'classic',
  aspect: 'any',
  description:
    'The classic 3x3 grid that puts your subject off-center at one of four strong points.',
  tip: "Put your subject's eyes or main edge on a crossing point — not dead center — and keep the horizon on a horizontal line.",
  difficulty: 'beginner',
  tags: ['grid', 'portrait', 'landscape', 'starter'],
  layers: [
    { type: 'line', x1: 1 / 3, y1: 0, x2: 1 / 3, y2: 1, role: 'guide' },
    { type: 'line', x1: 2 / 3, y1: 0, x2: 2 / 3, y2: 1, role: 'guide' },
    { type: 'line', x1: 0, y1: 1 / 3, x2: 1, y2: 1 / 3, role: 'guide' },
    { type: 'line', x1: 0, y1: 2 / 3, x2: 1, y2: 2 / 3, role: 'guide' },
  ],
  spots: [
    { x: 1 / 3, y: 1 / 3, r: 0.035, label: 'Crossing', kind: 'subject' },
    { x: 2 / 3, y: 1 / 3, r: 0.035, label: 'Crossing', kind: 'subject' },
    { x: 1 / 3, y: 2 / 3, r: 0.035, label: 'Crossing', kind: 'subject' },
    { x: 2 / 3, y: 2 / 3, r: 0.035, label: 'Crossing', kind: 'subject' },
  ],
};
