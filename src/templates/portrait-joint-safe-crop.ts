import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-joint-safe-crop',
  name: 'Joint-Safe Crop',
  category: 'people',
  aspect: 'any',
  description:
    'Green safe crop lines and red dashed joint warnings for waist-up, mid-thigh, and full-body portrait crops.',
  tip: 'Crop between joints, never through them: stop at mid-chest, waist, or mid-thigh. Keep her chin, ears, and whole hands in frame, and watch wrists, elbows, knees, and ankles at the edges.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'framing', 'crop', 'full-body'],
  layers: [
    { type: 'circle', cx: 0.5, cy: 0.18, r: 0.075, role: 'guide' },
    { type: 'line', x1: 0.1, y1: 0.42, x2: 0.9, y2: 0.42, role: 'safe', label: 'Mid-chest' },
    { type: 'line', x1: 0.1, y1: 0.56, x2: 0.9, y2: 0.56, role: 'safe', label: 'Waist' },
    { type: 'line', x1: 0.1, y1: 0.68, x2: 0.9, y2: 0.68, role: 'safe', label: 'Mid-thigh' },
    {
      type: 'line',
      x1: 0.1,
      y1: 0.29,
      x2: 0.9,
      y2: 0.29,
      role: 'guide',
      style: { dash: [6, 4], stroke: '#ff8a80' },
    },
    {
      type: 'line',
      x1: 0.1,
      y1: 0.77,
      x2: 0.9,
      y2: 0.77,
      role: 'guide',
      style: { dash: [6, 4], stroke: '#ff8a80' },
    },
    {
      type: 'line',
      x1: 0.1,
      y1: 0.92,
      x2: 0.9,
      y2: 0.92,
      role: 'guide',
      style: { dash: [6, 4], stroke: '#ff8a80' },
    },
  ],
  spots: [
    { x: 0.5, y: 0.29, r: 0.035, label: 'No neck crop', kind: 'avoid', emphasis: true },
    { x: 0.26, y: 0.58, r: 0.035, label: 'No wrist crop', kind: 'avoid' },
    { x: 0.4, y: 0.77, r: 0.035, label: 'No knee crop', kind: 'avoid' },
    { x: 0.45, y: 0.92, r: 0.035, label: 'No ankle crop', kind: 'avoid' },
  ],
};
