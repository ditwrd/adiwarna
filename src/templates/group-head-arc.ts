import type { OverlayTemplate } from '../lib/overlay/types';

const headCenters: [number, number][] = [
  [0.16, 0.37],
  [0.27, 0.34],
  [0.39, 0.325],
  [0.5, 0.32],
  [0.61, 0.325],
  [0.73, 0.34],
  [0.84, 0.37],
];

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'group-head-arc',
  name: 'Group Photo Head Arc',
  category: 'fun',
  aspect: 'any',
  description:
    'A shallow head arc, eye-line guide, and bottom body margin line up groups of 3, 5, or 7 people.',
  tip: 'Put every pair of eyes on the same shallow arc near the upper third, keep heads clear of the top edge, and keep bodies inside the bottom margin.',
  difficulty: 'intermediate',
  tags: ['group', 'portrait', 'arc', 'people'],
  layers: [
    { type: 'line', x1: 0, y1: 0.32, x2: 1, y2: 0.32, role: 'guide', label: 'Eye line' },
    {
      type: 'polyline',
      points: [
        [0.1, 0.4],
        [0.25, 0.35],
        [0.4, 0.325],
        [0.5, 0.32],
        [0.6, 0.325],
        [0.75, 0.35],
        [0.9, 0.4],
      ],
      role: 'guide',
      label: 'Head arc',
    },
    ...headCenters.map(([cx, cy]): OverlayTemplate['layers'][number] => ({
      type: 'circle',
      cx,
      cy,
      r: 0.05,
      role: 'guide',
    })),
    { type: 'rect', x: 0, y: 0.82, w: 1, h: 0.18, role: 'dim', label: 'Bottom body margin' },
  ],
  spots: [
    { x: 0.27, y: 0.34, r: 0.035, label: 'Head', kind: 'subject' },
    {
      x: 0.5,
      y: 0.32,
      r: 0.05,
      label: 'Eyes on the arc',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.73, y: 0.34, r: 0.035, label: 'Head', kind: 'subject' },
  ],
};
