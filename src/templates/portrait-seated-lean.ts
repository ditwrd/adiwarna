import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-seated-lean',
  name: 'Seated Edge Lean',
  category: 'people',
  aspect: 'any',
  description:
    'Seated pose guide for the front edge of a chair, a slight forward lean, and legs angled to one side.',
  tip: 'Sit her near the front edge of the seat, lean her chest slightly toward you from the waist, and rest her hands or elbows on her knees or lap. Angle her legs to one side instead of pointing them straight at the lens.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'pose', 'seated', 'candid'],
  layers: [
    {
      type: 'line',
      x1: 0.18,
      y1: 0.62,
      x2: 0.82,
      y2: 0.62,
      role: 'guide',
      label: 'Front edge of seat',
    },
    { type: 'circle', cx: 0.5, cy: 0.24, r: 0.1, role: 'guide' },
    { type: 'line', x1: 0.5, y1: 0.33, x2: 0.53, y2: 0.59, role: 'guide' },
    { type: 'line', x1: 0.28, y1: 0.45, x2: 0.43, y2: 0.4, role: 'guide', label: 'Lean in' },
    {
      type: 'polyline',
      points: [
        [0.53, 0.59],
        [0.4, 0.68],
        [0.3, 0.86],
      ],
      role: 'guide',
    },
    {
      type: 'polyline',
      points: [
        [0.53, 0.59],
        [0.48, 0.72],
        [0.38, 0.89],
      ],
      role: 'guide',
    },
  ],
  spots: [
    {
      x: 0.44,
      y: 0.65,
      r: 0.04,
      label: 'Hands near knees / lap',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.55, y: 0.61, r: 0.03, label: 'Sit near front edge', kind: 'detail' },
    { x: 0.32, y: 0.87, r: 0.03, label: 'Angle legs to side', kind: 'detail' },
  ],
};
