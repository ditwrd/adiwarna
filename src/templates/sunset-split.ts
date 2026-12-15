import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'sunset-split',
  name: 'Mountain / Sky Split (Sunset Rule)',
  category: 'fun',
  aspect: 'any',
  description:
    'Choose an upper or lower third horizon and place the sun or peak on a crossing point.',
  tip: 'Pick your dominant half — big sky or big ground — and put the sun or mountain peak on a crossing point, never dead center.',
  difficulty: 'beginner',
  tags: ['sunset', 'landscape', 'horizon', 'sky'],
  layers: [
    {
      type: 'line',
      x1: 0,
      y1: 1 / 3,
      x2: 1,
      y2: 1 / 3,
      role: 'guide',
      label: 'Big ground option',
    },
    {
      type: 'line',
      x1: 0,
      y1: 2 / 3,
      x2: 1,
      y2: 2 / 3,
      role: 'guide',
      label: 'Big sky option',
    },
  ],
  spots: [
    {
      x: 2 / 3,
      y: 1 / 3,
      r: 0.05,
      label: 'Sun or peak crossing',
      kind: 'subject',
      emphasis: true,
    },
    {
      x: 1 / 3,
      y: 2 / 3,
      r: 0.03,
      label: 'Crossing',
      kind: 'detail',
    },
  ],
};
