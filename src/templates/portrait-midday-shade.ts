import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-midday-shade',
  name: 'Midday Open Shade',
  category: 'people',
  aspect: 'any',
  description:
    'Midday shade guide with an open-shade edge, a bright-side target, and a face guide to avoid harsh overhead light.',
  tip: 'At midday, move her just inside the edge of open shade with no leaf shadows on her face, then turn her to face the bright open side. Turn off nearby room lights so mixed color casts do not land on her skin.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'lighting', 'midday', 'shade'],
  layers: [
    { type: 'rect', x: 0, y: 0, w: 0.28, h: 1, role: 'dim', label: 'Deep shade' },
    {
      type: 'line',
      x1: 0.36,
      y1: 0.08,
      x2: 0.36,
      y2: 0.92,
      role: 'guide',
      label: 'Open shade edge',
    },
    {
      type: 'rect',
      x: 0.7,
      y: 0.1,
      w: 0.22,
      h: 0.8,
      radius: 0.04,
      role: 'keep-empty',
      label: 'Bright opening',
    },
    { type: 'circle', cx: 0.47, cy: 0.34, r: 0.14, role: 'guide' },
  ],
  spots: [
    {
      x: 0.48,
      y: 0.36,
      r: 0.045,
      label: 'Face the bright side',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.36, y: 0.54, r: 0.03, label: 'Just inside shade edge', kind: 'detail' },
    { x: 0.5, y: 0.08, r: 0.035, label: 'No overhead sun', kind: 'avoid' },
  ],
};
