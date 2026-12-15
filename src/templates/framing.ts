import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'framing',
  name: 'Framing (Frame Within Frame)',
  category: 'classic',
  aspect: 'any',
  description:
    'An inset window with a shaded outer band turns doorways, windows, and arches into a natural frame.',
  tip: 'Use a doorway, window, arch, or branches to surround your subject, and keep the opening roughly 10% in from the edges.',
  difficulty: 'beginner',
  tags: ['frame', 'depth', 'architecture'],
  layers: [
    { type: 'rect', x: 0, y: 0, w: 1, h: 0.11, role: 'dim' },
    { type: 'rect', x: 0, y: 0.89, w: 1, h: 0.11, role: 'dim' },
    { type: 'rect', x: 0, y: 0.11, w: 0.11, h: 0.78, role: 'dim' },
    { type: 'rect', x: 0.89, y: 0.11, w: 0.11, h: 0.78, role: 'dim' },
    { type: 'rect', x: 0.11, y: 0.11, w: 0.78, h: 0.78, role: 'guide', label: 'Frame opening' },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.5,
      r: 0.06,
      label: 'Subject inside frame',
      kind: 'subject',
      emphasis: true,
    },
  ],
};
