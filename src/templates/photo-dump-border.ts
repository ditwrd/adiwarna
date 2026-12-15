import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'photo-dump-border',
  name: 'Photo Dump Film Border',
  category: 'modern',
  aspect: 'any',
  description:
    'An inner safe margin leaves room for a film or instant-photo border added after capture.',
  tip: 'Keep heads and hands inside the inner box — the film border goes outside it, so nothing important gets cropped later.',
  difficulty: 'beginner',
  tags: ['border', 'photo-dump', 'safe-zone'],
  layers: [
    { type: 'rect', x: 0, y: 0, w: 1, h: 0.09, role: 'dim' },
    { type: 'rect', x: 0, y: 0.91, w: 1, h: 0.09, role: 'dim' },
    { type: 'rect', x: 0, y: 0.09, w: 0.09, h: 0.82, role: 'dim' },
    { type: 'rect', x: 0.91, y: 0.09, w: 0.09, h: 0.82, role: 'dim' },
    { type: 'rect', x: 0.09, y: 0.09, w: 0.82, h: 0.82, role: 'safe', label: 'Inner safe box' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.45,
      r: 0.08,
      label: 'Keep heads and hands inside',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
