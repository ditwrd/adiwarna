import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-golden-backlight',
  name: 'Golden Hour Backlight',
  category: 'people',
  aspect: 'any',
  description:
    'Backlight guide with the sun behind the subject, a rim-light arc, and a face-exposure target for golden hour.',
  tip: 'Put the low golden-hour sun behind her or just behind one shoulder, not behind you. Tap her face and lower exposure until skin keeps detail, and turn her toward a bright wall or open sky if her face goes too dark.',
  difficulty: 'intermediate',
  tags: ['portrait', 'people', 'lighting', 'backlight', 'golden-hour'],
  layers: [
    { type: 'circle', cx: 0.68, cy: 0.16, r: 0.055, role: 'guide', label: 'Low sun behind' },
    { type: 'circle', cx: 0.44, cy: 0.37, r: 0.14, role: 'guide' },
    {
      type: 'polyline',
      points: [
        [0.3, 0.34],
        [0.34, 0.29],
        [0.44, 0.26],
        [0.54, 0.29],
        [0.58, 0.33],
      ],
      role: 'guide',
      label: 'Rim light',
    },
    { type: 'line', x1: 0.64, y1: 0.2, x2: 0.56, y2: 0.26, role: 'guide' },
    { type: 'circle', cx: 0.84, cy: 0.54, r: 0.07, role: 'keep-empty', label: 'Fill' },
  ],
  spots: [
    {
      x: 0.45,
      y: 0.39,
      r: 0.045,
      label: 'Tap face; lower exposure',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.54, y: 0.28, r: 0.03, label: 'Rim on hair', kind: 'detail' },
    { x: 0.68, y: 0.18, r: 0.03, label: 'Sun behind subject', kind: 'detail' },
  ],
};
