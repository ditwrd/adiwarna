import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'feed-crop-safe',
  name: '4:5 Feed / 3:4 Crop Safe',
  category: 'modern',
  aspect: '3:4',
  description:
    'A highlighted 4:5 crop box inside a 3:4 or 9:16 viewfinder keeps the subject safe for feed posts.',
  tip: 'Shoot 3:4 full frame but keep your subject inside the 4:5 inner box so it posts cleanly either way.',
  difficulty: 'beginner',
  tags: ['crop', 'instagram', 'feed', 'vertical'],
  layers: [
    { type: 'rect', x: 0, y: 0, w: 1, h: 0.059375, role: 'dim' },
    { type: 'rect', x: 0, y: 0.940625, w: 1, h: 0.059375, role: 'dim' },
    {
      type: 'rect',
      x: 0.03,
      y: 0.059375,
      w: 0.94,
      h: 0.88125,
      role: 'safe',
      label: '4:5 crop box',
    },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.5,
      r: 0.08,
      label: 'Subject inside 4:5 box',
      kind: 'subject',
      emphasis: true,
    },
  ],
  aspectVariants: {
    '9:16': {
      layers: [
        { type: 'rect', x: 0, y: 0, w: 1, h: 0.1625, role: 'dim' },
        { type: 'rect', x: 0, y: 0.8375, w: 1, h: 0.1625, role: 'dim' },
        {
          type: 'rect',
          x: 0.02,
          y: 0.1625,
          w: 0.96,
          h: 0.675,
          role: 'safe',
          label: '4:5 crop box',
        },
      ],
      spots: [
        {
          x: 0.5,
          y: 0.5,
          r: 0.07,
          label: 'Subject inside 4:5 box',
          kind: 'subject',
          emphasis: true,
        },
      ],
      tip: 'Shoot 9:16 for the tall canvas but keep your subject inside the 4:5 inner box so it also posts cleanly to the feed.',
    },
  },
};
