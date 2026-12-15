import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'wide-selfie',
  name: '0.5× Wide Selfie',
  category: 'modern',
  aspect: 'any',
  description:
    'An upper-center face ring, arm-length edge marks, and a bottom clearance band guide the wide-angle selfie look.',
  tip: 'Hold the phone high and wide, keep your face upper-center in the ring, and leave the bottom clear of app UI.',
  difficulty: 'beginner',
  tags: ['selfie', 'wide', 'portrait', 'social'],
  layers: [
    { type: 'circle', cx: 0.5, cy: 0.4, r: 0.14, role: 'guide', label: 'Face placement' },
    {
      type: 'polyline',
      points: [
        [0.02, 0.3],
        [0.07, 0.4],
        [0.02, 0.5],
      ],
      role: 'guide',
      label: "Arm's-length edge",
    },
    {
      type: 'polyline',
      points: [
        [0.98, 0.3],
        [0.93, 0.4],
        [0.98, 0.5],
      ],
      role: 'guide',
    },
    { type: 'rect', x: 0, y: 0.78, w: 1, h: 0.22, role: 'dim', label: 'Bottom UI clearance' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.4,
      r: 0.1,
      label: 'Face upper-center',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.5, y: 0.89, r: 0.045, label: 'Keep clear of UI', kind: 'ui-safe' },
  ],
};
