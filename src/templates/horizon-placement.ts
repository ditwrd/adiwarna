import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'horizon-placement',
  name: 'Horizon Placement',
  category: 'classic',
  aspect: 'any',
  description:
    'Horizon lines at the upper and lower thirds help you choose a big sky or a big foreground deliberately.',
  tip: 'Choose big sky by putting the horizon on the lower third, or big ground by raising it to the upper third — never split the frame in half unless the reflection is the point.',
  difficulty: 'beginner',
  tags: ['horizon', 'landscape', 'sky', 'ground'],
  layers: [
    {
      type: 'line',
      x1: 0,
      y1: 1 / 3,
      x2: 1,
      y2: 1 / 3,
      role: 'guide',
      label: 'Horizon — big ground',
    },
    {
      type: 'line',
      x1: 0,
      y1: 2 / 3,
      x2: 1,
      y2: 2 / 3,
      role: 'guide',
      label: 'Horizon — big sky',
    },
  ],
  spots: [
    {
      x: 1 / 3,
      y: 1 / 3,
      r: 0.03,
      label: 'Horizon option',
      kind: 'detail',
    },
    {
      x: 2 / 3,
      y: 2 / 3,
      r: 0.03,
      label: 'Horizon option',
      kind: 'detail',
    },
  ],
};
