import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-window-light',
  name: 'Window Light at 45°',
  category: 'people',
  aspect: 'any',
  description:
    'Window-light setup guide for 45° side light, a face turn toward the window, and a fill hint on the shadow side.',
  tip: 'Put her about a metre from a large window at 45° to one side and turn her nose slightly toward the light. Keep her body toward the camera, soften the light with a sheer curtain, and bounce light onto the dark cheek with a white wall.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'lighting', 'window-light', 'side-light'],
  layers: [
    { type: 'circle', cx: 0.14, cy: 0.28, r: 0.09, role: 'keep-empty', label: 'Window light' },
    { type: 'line', x1: 0.22, y1: 0.3, x2: 0.39, y2: 0.33, role: 'guide' },
    { type: 'circle', cx: 0.53, cy: 0.34, r: 0.14, role: 'guide' },
    { type: 'circle', cx: 0.83, cy: 0.48, r: 0.07, role: 'keep-empty', label: 'Fill' },
    { type: 'line', x1: 0.77, y1: 0.45, x2: 0.67, y2: 0.39, role: 'guide' },
  ],
  spots: [
    {
      x: 0.45,
      y: 0.33,
      r: 0.04,
      label: 'Lit cheek toward window',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.61, y: 0.37, r: 0.035, label: 'Soft shadow side', kind: 'detail' },
  ],
};
