import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-three-quarter',
  name: '3/4 Turn & Jawline',
  category: 'people',
  aspect: 'any',
  description:
    'Angled shoulder line and face guide for a 3/4 body turn with the face returning to the camera and a relaxed jawline.',
  tip: 'Turn her body 30–45° away from the camera, then bring her face back toward you so both eyes show. Ask her to ease her forehead forward and lower her chin a touch — never tilt her chin up.',
  difficulty: 'intermediate',
  tags: ['portrait', 'people', 'pose', 'jawline', 'three-quarter'],
  layers: [
    { type: 'line', x1: 0.5, y1: 0.12, x2: 0.5, y2: 0.72, role: 'guide' },
    { type: 'circle', cx: 0.5, cy: 0.31, r: 0.15, role: 'guide' },
    {
      type: 'line',
      x1: 0.3,
      y1: 0.58,
      x2: 0.7,
      y2: 0.49,
      role: 'guide',
      label: 'Shoulders 30–45°',
    },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.31,
      r: 0.05,
      label: 'Both eyes visible',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.7, y: 0.49, r: 0.035, label: 'Back shoulder away', kind: 'detail' },
    { x: 0.5, y: 0.45, r: 0.03, label: 'Chin slightly down', kind: 'detail' },
    { x: 0.5, y: 0.53, r: 0.03, label: 'No chin lift', kind: 'avoid' },
  ],
};
