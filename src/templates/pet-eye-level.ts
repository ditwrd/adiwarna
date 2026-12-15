import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'pet-eye-level',
  name: 'Pet Eye-Level',
  category: 'fun',
  aspect: 'any',
  description:
    'A low horizon, eye-level ring, and body crop guide help you photograph pets from their eye height.',
  tip: "Get down to your pet's eye height so their eyes sit on the upper third, not at the top of the frame, and keep their body inside the crop guide.",
  difficulty: 'beginner',
  tags: ['pet', 'portrait', 'eye-level'],
  layers: [
    { type: 'line', x1: 0, y1: 0.65, x2: 1, y2: 0.65, role: 'guide', label: 'Low horizon' },
    { type: 'circle', cx: 0.5, cy: 0.38, r: 0.09, role: 'guide', label: 'Eye level' },
    { type: 'rect', x: 0.2, y: 0.24, w: 0.6, h: 0.66, role: 'safe', label: 'Body crop' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.38,
      r: 0.055,
      label: 'Pet eyes on upper third',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
