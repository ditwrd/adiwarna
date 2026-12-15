import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'leading-lines',
  name: 'Leading Lines',
  category: 'classic',
  aspect: 'any',
  description:
    'Radial guides converge on a vanishing point so real scene lines can pull the viewer inward.',
  tip: 'Find a line in the scene — a road, railing, or wall edge — align its edge with a guide, and place your subject where the lines meet.',
  difficulty: 'beginner',
  tags: ['lines', 'depth', 'perspective'],
  layers: [
    { type: 'line', x1: 0, y1: 1, x2: 0.5, y2: 0.38, role: 'guide' },
    { type: 'line', x1: 1, y1: 1, x2: 0.5, y2: 0.38, role: 'guide' },
    { type: 'line', x1: 0, y1: 0.84, x2: 0.5, y2: 0.38, role: 'guide' },
    { type: 'line', x1: 1, y1: 0.84, x2: 0.5, y2: 0.38, role: 'guide' },
    { type: 'line', x1: 0.18, y1: 1, x2: 0.5, y2: 0.38, role: 'guide' },
    { type: 'line', x1: 0.82, y1: 1, x2: 0.5, y2: 0.38, role: 'guide' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.38,
      r: 0.045,
      label: 'Vanishing point',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
