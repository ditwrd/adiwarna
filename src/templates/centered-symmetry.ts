import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'centered-symmetry',
  name: 'Centered Symmetry',
  category: 'classic',
  aspect: 'any',
  description:
    'Center axes and a target ring help you place a subject dead center and keep both halves balanced.',
  tip: 'Split the frame into equal halves and keep your subject dead center — use this only when the scene on both sides really mirrors.',
  difficulty: 'beginner',
  tags: ['symmetry', 'centered', 'architecture'],
  layers: [
    { type: 'line', x1: 0.5, y1: 0, x2: 0.5, y2: 1, role: 'guide' },
    { type: 'line', x1: 0, y1: 0.5, x2: 1, y2: 0.5, role: 'guide' },
    { type: 'circle', cx: 0.5, cy: 0.5, r: 0.08, role: 'guide' },
    { type: 'circle', cx: 0.5, cy: 0.5, r: 0.03, role: 'guide' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.5,
      r: 0.055,
      label: 'Center',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
