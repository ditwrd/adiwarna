import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-look-back',
  name: 'Look Back Over Shoulder',
  category: 'people',
  aspect: 'any',
  description:
    'Over-the-shoulder pose guide with a tall spine line, leading shoulder cue, and a safe waist-up crop.',
  tip: 'Stand her side-on or slightly away, keep her spine tall, and have her turn her head back over the leading shoulder toward you. Keep her hands loose or one in a pocket, and watch for neck creases.',
  difficulty: 'intermediate',
  tags: ['portrait', 'people', 'pose', 'over-the-shoulder', 'candid'],
  layers: [
    { type: 'line', x1: 0.53, y1: 0.32, x2: 0.53, y2: 0.72, role: 'guide', label: 'Spine tall' },
    { type: 'line', x1: 0.38, y1: 0.36, x2: 0.64, y2: 0.41, role: 'guide' },
    { type: 'circle', cx: 0.57, cy: 0.24, r: 0.1, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.63, 0.19],
        [0.68, 0.24],
        [0.63, 0.29],
      ],
      role: 'guide',
    },
    { type: 'line', x1: 0.18, y1: 0.8, x2: 0.82, y2: 0.8, role: 'guide', label: 'Waist crop' },
  ],
  spots: [
    {
      x: 0.57,
      y: 0.25,
      r: 0.04,
      label: 'Turn face over shoulder',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.64, y: 0.41, r: 0.03, label: 'Leading shoulder', kind: 'detail' },
    { x: 0.45, y: 0.56, r: 0.03, label: 'Loose hand / pocket', kind: 'detail' },
  ],
};
