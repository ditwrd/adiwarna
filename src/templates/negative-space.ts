import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'negative-space',
  name: 'Negative Space',
  category: 'classic',
  aspect: 'any',
  description:
    'A small subject sits at a thirds crossing while a large tinted zone protects empty space and caption room.',
  tip: 'Keep your subject small in one corner third and let the rest be simple sky or wall — the empty space is the picture.',
  difficulty: 'intermediate',
  tags: ['minimal', 'space', 'caption'],
  layers: [
    { type: 'rect', x: 0.4, y: 0, w: 0.6, h: 1, role: 'keep-empty', label: 'Keep empty' },
    { type: 'rect', x: 0.46, y: 0.6, w: 0.44, h: 0.22, role: 'safe', label: 'Caption space' },
  ],
  spots: [
    {
      x: 0.33,
      y: 0.62,
      r: 0.035,
      label: 'Small subject',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
