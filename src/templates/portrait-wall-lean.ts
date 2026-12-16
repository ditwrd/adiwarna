import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-wall-lean',
  name: 'Wall Lean',
  category: 'people',
  aspect: 'any',
  description:
    'Uses a wall or railing line as support so the body relaxes into a gentle lean with one leg taking the weight.',
  tip: 'Lean her back or one shoulder lightly against a wall or railing, shift her weight onto one leg, and give one hand a job — pocket, behind her back, or on her hip. Keep a little space between her body and the wall.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'pose', 'wall', 'full-body'],
  layers: [
    {
      type: 'line',
      x1: 0.68,
      y1: 0.08,
      x2: 0.68,
      y2: 0.92,
      role: 'guide',
      label: 'Wall / railing',
    },
    { type: 'circle', cx: 0.47, cy: 0.22, r: 0.1, role: 'guide' },
    { type: 'line', x1: 0.36, y1: 0.36, x2: 0.58, y2: 0.32, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.48, 0.32],
        [0.43, 0.55],
        [0.48, 0.72],
        [0.52, 0.88],
      ],
      role: 'guide',
    },
    {
      type: 'polyline',
      points: [
        [0.43, 0.55],
        [0.57, 0.72],
        [0.64, 0.88],
      ],
      role: 'guide',
    },
  ],
  spots: [
    {
      x: 0.58,
      y: 0.32,
      r: 0.04,
      label: 'Shoulder lightly on wall',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.45, y: 0.54, r: 0.035, label: 'Hand behind / pocket', kind: 'detail' },
    { x: 0.51, y: 0.89, r: 0.035, label: 'Weight on one leg', kind: 'detail' },
  ],
};
