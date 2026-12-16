import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-lead-room',
  name: 'Look Room (Lead Room)',
  category: 'people',
  aspect: 'any',
  description:
    'Places the face on one third with open space in the direction of the gaze for a three-quarter or profile portrait.',
  tip: 'For a three-quarter or profile view, put her face on the left third and leave the right side open in the direction she is looking. Mirror it if she looks left, and keep more space in front of her nose than behind her head.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'composition', 'lead-room', 'thirds'],
  layers: [
    {
      type: 'line',
      x1: 1 / 3,
      y1: 0.06,
      x2: 1 / 3,
      y2: 0.94,
      role: 'guide',
      label: 'Face on third',
    },
    { type: 'line', x1: 0.06, y1: 1 / 3, x2: 0.94, y2: 1 / 3, role: 'guide' },
    {
      type: 'rect',
      x: 0.48,
      y: 0.1,
      w: 0.44,
      h: 0.78,
      radius: 0.05,
      role: 'keep-empty',
      label: 'Open look room',
    },
    { type: 'circle', cx: 0.33, cy: 0.32, r: 0.12, role: 'guide' },
  ],
  spots: [
    {
      x: 1 / 3,
      y: 1 / 3,
      r: 0.045,
      label: 'Face on left third',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.72, y: 0.34, r: 0.035, label: 'Space in front of gaze', kind: 'detail' },
  ],
};
