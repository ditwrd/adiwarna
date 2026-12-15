import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'golden-ratio-grid',
  name: 'Golden Ratio Grid (Phi)',
  category: 'classic',
  aspect: 'any',
  description: 'A phi grid with lines closer to center than thirds, for calm and layered scenes.',
  tip: 'Place your subject a little closer to center than with thirds — the golden ratio feels ordered and gentle, ideal for calm layered scenes.',
  difficulty: 'beginner',
  tags: ['grid', 'phi', 'golden-ratio'],
  layers: [
    { type: 'line', x1: 0.382, y1: 0, x2: 0.382, y2: 1, role: 'guide' },
    { type: 'line', x1: 0.618, y1: 0, x2: 0.618, y2: 1, role: 'guide' },
    { type: 'line', x1: 0, y1: 0.382, x2: 1, y2: 0.382, role: 'guide' },
    { type: 'line', x1: 0, y1: 0.618, x2: 1, y2: 0.618, role: 'guide' },
  ],
  spots: [
    { x: 0.382, y: 0.382, r: 0.03, label: 'Phi point', kind: 'subject' },
    { x: 0.618, y: 0.382, r: 0.03, label: 'Phi point', kind: 'subject' },
    { x: 0.382, y: 0.618, r: 0.03, label: 'Phi point', kind: 'subject' },
    { x: 0.618, y: 0.618, r: 0.03, label: 'Phi point', kind: 'subject' },
  ],
};
