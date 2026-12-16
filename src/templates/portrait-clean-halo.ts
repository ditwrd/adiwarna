import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-clean-halo',
  name: 'Clean Background Halo',
  category: 'people',
  aspect: 'any',
  description:
    'Clean-halo guide around the head and shoulders with a separation cue to remove poles, bright patches, and clutter.',
  tip: 'Step her forward away from the background and check what sits behind her head and shoulders. Keep that halo plain and contrasting — shift your angle if a pole, bright patch, or strong line touches her outline.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'background', 'clutter', 'separation'],
  layers: [
    {
      type: 'rect',
      x: 0.24,
      y: 0.08,
      w: 0.52,
      h: 0.58,
      radius: 0.12,
      role: 'keep-empty',
      label: 'Keep halo clean',
    },
    { type: 'circle', cx: 0.5, cy: 0.3, r: 0.14, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.25, 0.66],
        [0.5, 0.56],
        [0.75, 0.66],
      ],
      role: 'guide',
    },
    { type: 'line', x1: 0.68, y1: 0.66, x2: 0.88, y2: 0.66, role: 'guide', label: 'Step forward' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.27,
      r: 0.045,
      label: 'Plain background behind head',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.24, y: 0.2, r: 0.035, label: 'No pole or bright blob', kind: 'avoid' },
    { x: 0.88, y: 0.66, r: 0.03, label: 'Space to background', kind: 'detail' },
  ],
};
