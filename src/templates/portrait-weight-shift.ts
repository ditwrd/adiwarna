import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-weight-shift',
  name: 'Weight Shift S-Curve',
  category: 'people',
  aspect: 'any',
  description:
    'Full-body guide for shifting weight onto one leg, offsetting the hips, and relaxing the front knee into a gentle S-curve.',
  tip: 'For a full-body pose, put her weight on her back leg, soften her front knee, and shift one hip slightly out. Angle her shoulders a little and leave a small gap above her hair and below her shoes.',
  difficulty: 'intermediate',
  tags: ['portrait', 'people', 'pose', 'full-body', 'weight-shift'],
  layers: [
    { type: 'rect', x: 0.05, y: 0.04, w: 0.9, h: 0.92, radius: 0.03, role: 'safe' },
    { type: 'circle', cx: 0.48, cy: 0.14, r: 0.075, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.46, 0.26],
        [0.5, 0.4],
        [0.56, 0.5],
      ],
      role: 'guide',
    },
    {
      type: 'line',
      x1: 0.37,
      y1: 0.27,
      x2: 0.59,
      y2: 0.25,
      role: 'guide',
      label: 'Angle shoulders',
    },
    { type: 'line', x1: 0.56, y1: 0.5, x2: 0.56, y2: 0.9, role: 'guide', label: 'Weight leg' },
    {
      type: 'polyline',
      points: [
        [0.55, 0.5],
        [0.43, 0.68],
        [0.5, 0.9],
      ],
      role: 'guide',
    },
  ],
  spots: [
    { x: 0.56, y: 0.5, r: 0.04, label: 'Hip shifts out', kind: 'subject', emphasis: true },
    { x: 0.43, y: 0.68, r: 0.035, label: 'Relax front knee', kind: 'detail' },
    { x: 0.56, y: 0.9, r: 0.035, label: 'Weight foot planted', kind: 'detail' },
    { x: 0.5, y: 0.9, r: 0.03, label: 'Front toe light', kind: 'detail' },
  ],
};
