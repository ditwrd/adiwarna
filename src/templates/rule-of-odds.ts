import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'rule-of-odds',
  name: 'Rule of Odds',
  category: 'classic',
  aspect: 'any',
  description:
    'Three slots with a larger center spot encourage odd-numbered groups instead of static pairs.',
  tip: 'Group an odd number of similar things — 3, 5, or 7 — and place the middle one at the emphasized center slot.',
  difficulty: 'beginner',
  tags: ['group', 'pattern', 'balance'],
  layers: [
    { type: 'line', x1: 0, y1: 0.5, x2: 1, y2: 0.5, role: 'guide' },
    { type: 'circle', cx: 0.2, cy: 0.5, r: 0.07, role: 'guide' },
    { type: 'circle', cx: 0.5, cy: 0.5, r: 0.11, role: 'guide' },
    { type: 'circle', cx: 0.8, cy: 0.5, r: 0.07, role: 'guide' },
  ],
  spots: [
    { x: 0.2, y: 0.5, r: 0.04, label: 'Side slot', kind: 'subject' },
    {
      x: 0.5,
      y: 0.5,
      r: 0.055,
      label: 'Center slot',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.8, y: 0.5, r: 0.04, label: 'Side slot', kind: 'subject' },
  ],
};
