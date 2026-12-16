import type { OverlayTemplate } from '../lib/overlay/types';

export const template: OverlayTemplate = {
  schemaVersion: 1,
  id: 'portrait-step-back-zoom',
  name: 'Step Back & Zoom (2×–3×)',
  category: 'people',
  aspect: 'any',
  description:
    'Phone-portrait framing guide for stepping back with 2×–3× zoom and sizing the head to flattering proportions.',
  tip: 'Back up and use 2× or 3× instead of leaning in at 0.5× or 1×. Aim for her head and hair to fill about a third to half of the frame height, keep both eyes sharp, and leave a little space around her hair.',
  difficulty: 'beginner',
  tags: ['portrait', 'people', 'phone', 'zoom', 'focal-length'],
  layers: [
    {
      type: 'rect',
      x: 0.06,
      y: 0.05,
      w: 0.88,
      h: 0.9,
      radius: 0.04,
      role: 'safe',
      label: 'Head + shoulders safe',
    },
    {
      type: 'path',
      d: 'M 0.5 0.15 C 0.61 0.15 0.70 0.25 0.70 0.38 C 0.70 0.51 0.61 0.61 0.5 0.61 C 0.39 0.61 0.30 0.51 0.30 0.38 C 0.30 0.25 0.39 0.15 0.5 0.15 Z',
      role: 'guide',
    },
    {
      type: 'line',
      x1: 0.06,
      y1: 0.34,
      x2: 0.94,
      y2: 0.34,
      role: 'guide',
      label: 'Eyes on upper third',
    },
  ],
  spots: [
    {
      x: 0.5,
      y: 0.34,
      r: 0.045,
      label: 'Near eye sharp',
      kind: 'subject',
      emphasis: true,
    },
    { x: 0.5, y: 0.6, r: 0.035, label: 'Head 1/3–1/2 tall', kind: 'detail' },
  ],
};
