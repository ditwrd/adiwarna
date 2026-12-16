import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-hands-purpose',
  name: 'Hands With Purpose',
  category: 'people',
  aspect: 'any',
  description:
    'Hand-target spots and an elbow-out line show relaxed places for hands instead of stiff arms at the sides.',
  tip: 'Give her hands a job: light fingertips at her hair or collarbone, one hand on her hip, or a thumb in a pocket. Keep the elbow slightly out, show the side of the hand, and never press a palm into her cheek.',
  difficulty: 'intermediate',
  tags: ['portrait', 'people', 'pose', 'hands', 'arms'],
  layers: [
    { type: 'circle', cx: 0.5, cy: 0.25, r: 0.115, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.27, 0.42],
        [0.5, 0.37],
        [0.73, 0.42],
      ],
      role: 'guide',
    },
    {
      type: 'polyline',
      points: [
        [0.27, 0.42],
        [0.19, 0.58],
        [0.34, 0.63],
      ],
      role: 'guide',
      label: 'Elbow out',
    },
  ],
  spots: [
    { x: 0.4, y: 0.21, r: 0.04, label: 'Hair / temple', kind: 'subject', emphasis: true },
    { x: 0.61, y: 0.4, r: 0.038, label: 'Collarbone', kind: 'detail' },
    { x: 0.34, y: 0.63, r: 0.04, label: 'Hand on hip', kind: 'detail' },
    { x: 0.65, y: 0.67, r: 0.038, label: 'Thumb in pocket', kind: 'detail' },
    { x: 0.51, y: 0.29, r: 0.055, label: 'No palm on cheek', kind: 'avoid' },
  ],
};
