import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'fill-the-frame',
  name: 'Fill the Frame',
  category: 'classic',
  aspect: 'any',
  description:
    'A tight inset and a large subject zone push you closer until one shape owns the whole frame.',
  tip: 'Move closer until your subject or pattern runs off the edges and cuts out clutter — let one shape own the frame.',
  difficulty: 'beginner',
  tags: ['close-up', 'minimal', 'detail'],
  layers: [
    { type: 'rect', x: 0.06, y: 0.06, w: 0.88, h: 0.88, role: 'guide', label: 'Edge inset' },
    { type: 'rect', x: 0.08, y: 0.08, w: 0.84, h: 0.84, role: 'subject', label: 'Subject zone' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.5,
      r: 0.05,
      label: 'Subject fills frame',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
