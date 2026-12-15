import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'reels-safe-frame',
  name: 'Reels / TikTok Safe Frame',
  category: 'modern',
  aspect: '9:16',
  description:
    'Shaded top, bottom, and side bands plus a derived clear box protect faces and captions from short-video app UI.',
  tip: 'Keep faces and captions inside the clear middle band and let the scene fill the outer edges — the bands are derived guidance, not a platform spec.',
  difficulty: 'beginner',
  tags: ['vertical', 'social', 'safe-zone', '9:16'],
  layers: [
    { type: 'rect', x: 0, y: 0, w: 1, h: 0.14, role: 'dim', label: 'Top UI band' },
    { type: 'rect', x: 0, y: 0.65, w: 1, h: 0.35, role: 'dim', label: 'Bottom UI band' },
    { type: 'rect', x: 0, y: 0, w: 0.06, h: 1, role: 'dim', label: 'Side UI band' },
    { type: 'rect', x: 0.94, y: 0, w: 0.06, h: 1, role: 'dim', label: 'Side UI band' },
    {
      type: 'rect',
      x: 0.72,
      y: 0.14,
      w: 0.22,
      h: 0.51,
      role: 'dim',
      label: 'Action rail reserve',
      style: { fill: '#000000', fillOpacity: 0.18 },
    },
    { type: 'rect', x: 0.11, y: 0.15, w: 0.61, h: 0.5, role: 'safe', label: 'Clear safe area' },
  ],
  spots: [
    {
      x: 0.42,
      y: 0.38,
      r: 0.08,
      label: 'Face in clear band',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.5, y: 0.82, r: 0.05, label: 'Bottom UI covers this', kind: 'ui-safe' },
    { x: 0.83, y: 0.45, r: 0.05, label: 'Right action rail', kind: 'avoid' },
  ],
};
