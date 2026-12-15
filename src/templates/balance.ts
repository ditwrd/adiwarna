import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'balance',
  name: 'Balance',
  category: 'classic',
  aspect: 'any',
  description:
    'A center axis and two diagonally opposed weight zones show how a big subject needs a counterweight.',
  tip: 'A big subject on one side needs a smaller or lighter counterweight on the other side — check the frame is not heavy on just one edge.',
  difficulty: 'intermediate',
  tags: ['balance', 'weight', 'diagonal'],
  layers: [
    { type: 'line', x1: 0.5, y1: 0, x2: 0.5, y2: 1, role: 'guide' },
    {
      type: 'line',
      x1: 0.3,
      y1: 0.35,
      x2: 0.7,
      y2: 0.65,
      role: 'guide',
      label: 'Counterweight link',
    },
    { type: 'circle', cx: 0.3, cy: 0.35, r: 0.09, role: 'subject' },
    { type: 'circle', cx: 0.7, cy: 0.65, r: 0.06, role: 'subject' },
  ],
  spots: [
    {
      x: 0.3,
      y: 0.35,
      r: 0.05,
      label: 'Main subject',
      kind: 'subject',
      emphasis: true,
    },
    {
      x: 0.7,
      y: 0.65,
      r: 0.035,
      label: 'Counterweight',
      kind: 'detail',
    },
  ],
};
