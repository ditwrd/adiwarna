import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'food-45-plate',
  name: 'Food 45° Plate',
  category: 'fun',
  aspect: 'any',
  description:
    'A centered plate ring, 45-degree diagonal guide, and edge clearance marks frame food from above at an angle.',
  tip: 'Shoot from 45 degrees above with the plate centered and a little table showing around it — not straight down and not flat-on.',
  difficulty: 'beginner',
  tags: ['food', 'flatlay', 'diagonal'],
  layers: [
    { type: 'circle', cx: 0.5, cy: 0.5, r: 0.3, role: 'guide', label: 'Plate' },
    { type: 'line', x1: 0.15, y1: 0.85, x2: 0.85, y2: 0.15, role: 'guide', label: '45° line' },
    { type: 'rect', x: 0.06, y: 0.06, w: 0.88, h: 0.88, role: 'safe', label: 'Edge clearance' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.5,
      r: 0.06,
      label: 'Plate center',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
