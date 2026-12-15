import { describe, expect, it } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';
import overlaySchema from '../../schemas/overlay-template.schema.json';
import {
  aspectRatio,
  goldenSpiralGeometry,
  goldenTriangleFeet,
  resolveOverlay,
} from '../../src/lib/overlay/geometry';
import { renderOverlaySvg } from '../../src/lib/overlay/render-svg';
import { validateTemplate, validateTemplates } from '../../src/lib/overlay/schema';
import type { SpiralChirality, SpiralCorner } from '../../src/lib/overlay/geometry';
import type { Layer, OverlayTemplate, TemplateCategory } from '../../src/lib/overlay/types';
import { getTemplate, templates } from '../../src/templates';

function requireTemplate(id: string): OverlayTemplate {
  const template = getTemplate(id);
  if (!template) throw new Error(`Missing template ${id}`);
  return template;
}

function cloneRecord(template: OverlayTemplate): Record<string, unknown> {
  return JSON.parse(JSON.stringify(template)) as Record<string, unknown>;
}

function assertLayerInBounds(layer: Layer, context: string): void {
  switch (layer.type) {
    case 'line':
      for (const value of [layer.x1, layer.y1, layer.x2, layer.y2]) {
        expect(value, context).toBeGreaterThanOrEqual(0);
        expect(value, context).toBeLessThanOrEqual(1);
      }
      break;
    case 'polyline':
      expect(layer.points.length, context).toBeGreaterThanOrEqual(2);
      for (const [u, v] of layer.points) {
        expect(u, context).toBeGreaterThanOrEqual(0);
        expect(u, context).toBeLessThanOrEqual(1);
        expect(v, context).toBeGreaterThanOrEqual(0);
        expect(v, context).toBeLessThanOrEqual(1);
      }
      break;
    case 'rect':
      expect(layer.x, context).toBeGreaterThanOrEqual(0);
      expect(layer.y, context).toBeGreaterThanOrEqual(0);
      expect(layer.w, context).toBeGreaterThan(0);
      expect(layer.h, context).toBeGreaterThan(0);
      expect(layer.x + layer.w, context).toBeLessThanOrEqual(1 + 1e-9);
      expect(layer.y + layer.h, context).toBeLessThanOrEqual(1 + 1e-9);
      break;
    case 'circle':
      expect(layer.cx, context).toBeGreaterThanOrEqual(0);
      expect(layer.cx, context).toBeLessThanOrEqual(1);
      expect(layer.cy, context).toBeGreaterThanOrEqual(0);
      expect(layer.cy, context).toBeLessThanOrEqual(1);
      expect(layer.r, context).toBeGreaterThan(0);
      break;
    case 'path':
      expect(layer.d.length, context).toBeGreaterThan(0);
      break;
  }
}

describe('template schema', () => {
  it('accepts all 21 templates', () => {
    expect(templates.length).toBe(21);
    for (const template of templates) {
      const result = validateTemplate(template);
      expect(result.errors, template.id).toEqual([]);
      expect(result.valid, template.id).toBe(true);
    }
  });

  it('rejects malformed template records', () => {
    const cases: [string, (record: Record<string, unknown>) => void][] = [
      ['wrong schemaVersion', (r) => (r.schemaVersion = 2)],
      ['bad id', (r) => (r.id = 'Rule Of Thirds')],
      ['empty name', (r) => (r.name = '')],
      ['empty description', (r) => (r.description = '   ')],
      ['empty tip', (r) => (r.tip = '')],
      ['long tip', (r) => (r.tip = 'x'.repeat(281))],
      ['bad category', (r) => (r.category = 'experimental')],
      ['bad aspect', (r) => (r.aspect = '21:9')],
      ['layers not array', (r) => (r.layers = 'nope')],
      [
        'line coordinate out of range',
        (r) => {
          const layers = r.layers as Record<string, unknown>[];
          const first = layers[0];
          if (first) first.x1 = 1.2;
        },
      ],
      [
        'invalid role',
        (r) => {
          const layers = r.layers as Record<string, unknown>[];
          const first = layers[0];
          if (first) first.role = 'decorative';
        },
      ],
      [
        'circle radius zero',
        (r) => {
          r.layers = [{ type: 'circle', cx: 0.5, cy: 0.5, r: 0, role: 'guide' }];
        },
      ],
      [
        'rect overflows frame',
        (r) => {
          r.layers = [{ type: 'rect', x: 0.8, y: 0, w: 0.4, h: 0.2, role: 'dim' }];
        },
      ],
      [
        'empty path data',
        (r) => {
          r.layers = [{ type: 'path', d: '', role: 'guide' }];
        },
      ],
      [
        'bad spot kind',
        (r) => {
          const spots = r.spots as Record<string, unknown>[];
          const first = spots[0];
          if (first) first.kind = 'spotlight';
        },
      ],
      [
        'spot coordinate out of range',
        (r) => {
          const spots = r.spots as Record<string, unknown>[];
          const first = spots[0];
          if (first) first.x = -0.1;
        },
      ],
      ['invalid aspectVariants key', (r) => (r.aspectVariants = { '5:4': { tip: 'x' } })],
      [
        'invalid nested variant layer',
        (r) => {
          r.aspectVariants = {
            '4:3': { layers: [{ type: 'line', x1: 2, y1: 0, x2: 1, y2: 1, role: 'guide' }] },
          };
        },
      ],
    ];

    for (const [name, mutate] of cases) {
      const record = cloneRecord(requireTemplate('rule-of-thirds'));
      mutate(record);
      const result = validateTemplate(record);
      expect(result.valid, name).toBe(false);
      expect(result.errors.length, name).toBeGreaterThan(0);
    }
  });

  it('returns a flat error list for invalid inputs', () => {
    const good = requireTemplate('rule-of-thirds');
    const bad = cloneRecord(good);
    bad.id = 'Bad_Id';
    expect(validateTemplates([good])).toEqual([]);
    const errors = validateTemplates([good, bad]);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((error) => typeof error === 'string')).toBe(true);
  });

  it('validates every template against the JSON Schema with Ajv', () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    const validate = ajv.compile(overlaySchema);
    for (const template of templates) {
      const ok = validate(template);
      expect(ok, `${template.id}: ${JSON.stringify(validate.errors)}`).toBe(true);
    }
  });
});

describe('template geometry', () => {
  it('places rule-of-thirds lines at 1/3 and 2/3', () => {
    const resolved = resolveOverlay(requireTemplate('rule-of-thirds'), '4:3');
    const vertical: number[] = [];
    const horizontal: number[] = [];
    for (const layer of resolved.layers) {
      if (layer.type !== 'line') continue;
      if (layer.x1 === layer.x2) vertical.push(layer.x1);
      if (layer.y1 === layer.y2) horizontal.push(layer.y1);
    }
    vertical.sort((a, b) => a - b);
    horizontal.sort((a, b) => a - b);
    expect(vertical.length).toBe(2);
    expect(horizontal.length).toBe(2);
    expect(vertical[0] ?? NaN).toBeCloseTo(1 / 3, 5);
    expect(vertical[1] ?? NaN).toBeCloseTo(2 / 3, 5);
    expect(horizontal[0] ?? NaN).toBeCloseTo(1 / 3, 5);
    expect(horizontal[1] ?? NaN).toBeCloseTo(2 / 3, 5);
  });

  it('places phi grid lines at 0.382 and 0.618', () => {
    const resolved = resolveOverlay(requireTemplate('golden-ratio-grid'), '3:4');
    const vertical: number[] = [];
    const horizontal: number[] = [];
    for (const layer of resolved.layers) {
      if (layer.type !== 'line') continue;
      if (layer.x1 === layer.x2) vertical.push(layer.x1);
      if (layer.y1 === layer.y2) horizontal.push(layer.y1);
    }
    vertical.sort((a, b) => a - b);
    horizontal.sort((a, b) => a - b);
    expect(vertical.length).toBe(2);
    expect(horizontal.length).toBe(2);
    expect(vertical[0] ?? NaN).toBeCloseTo(0.382, 3);
    expect(vertical[1] ?? NaN).toBeCloseTo(0.618, 3);
    expect(horizontal[0] ?? NaN).toBeCloseTo(0.382, 3);
    expect(horizontal[1] ?? NaN).toBeCloseTo(0.618, 3);
  });

  it('matches golden triangle feet to t = a^2/(a^2+1) for 4:3 and 3:4', () => {
    const template = requireTemplate('golden-triangle');
    for (const aspect of ['4:3', '3:4']) {
      const ratio = aspectRatio(aspect);
      const t = (ratio * ratio) / (ratio * ratio + 1);
      const feet = goldenTriangleFeet(ratio);
      expect(feet[0].x).toBeCloseTo(t, 10);
      expect(feet[0].y).toBeCloseTo(t, 10);
      expect(feet[1].x).toBeCloseTo(1 - t, 10);
      expect(feet[1].y).toBeCloseTo(1 - t, 10);
      expect(t).toBeCloseTo(aspect === '4:3' ? 0.64 : 0.36, 10);

      const resolved = resolveOverlay(template, aspect);
      const feetSpots = resolved.spots.filter((spot) => spot.kind === 'detail');
      expect(feetSpots.length).toBe(2);
      for (const target of feet) {
        const found = feetSpots.some(
          (spot) => Math.abs(spot.x - target.x) < 1e-9 && Math.abs(spot.y - target.y) < 1e-9,
        );
        expect(found, `${aspect} foot ${target.x},${target.y}`).toBe(true);
      }
      const lineLayers = resolved.layers.filter((layer) => layer.type === 'line');
      expect(lineLayers.length).toBe(3);
    }
  });

  it('puts the spiral eye about 0.276 from every chosen corner and yields 8 distinct variants', () => {
    const corners: SpiralCorner[] = ['tl', 'tr', 'bl', 'br'];
    const chiralities: SpiralChirality[] = [1, -1];
    const seen = new Set<string>();
    for (const corner of corners) {
      for (const chirality of chiralities) {
        const geometry = goldenSpiralGeometry(4 / 3, { corner, chirality });
        const fromLeft = corner === 'tl' || corner === 'bl';
        const fromTop = corner === 'tl' || corner === 'tr';
        const expectedX = fromLeft ? 0.2764 : 1 - 0.2764;
        const expectedY = fromTop ? 0.2764 : 1 - 0.2764;
        expect(geometry.eye.x).toBeCloseTo(expectedX, 3);
        expect(geometry.eye.y).toBeCloseTo(expectedY, 3);
        expect(geometry.paths.length).toBeGreaterThan(3);
        for (const path of geometry.paths) {
          expect(path.startsWith('M ')).toBe(true);
          expect(path).toContain(' A ');
        }
        seen.add(JSON.stringify(geometry));
      }
    }
    expect(seen.size).toBe(8);
  });

  it('keeps every layer coordinate and spot within [0,1] at 3:4 and 16:9', () => {
    for (const template of templates) {
      for (const aspect of ['3:4', '16:9']) {
        const resolved = resolveOverlay(template, aspect);
        expect(resolved.layers.length, `${template.id}@${aspect}`).toBeGreaterThan(0);
        expect(resolved.spots.length, `${template.id}@${aspect}`).toBeGreaterThan(0);
        resolved.layers.forEach((layer, index) =>
          assertLayerInBounds(layer, `${template.id}@${aspect} layer ${index}`),
        );
        for (const spot of resolved.spots) {
          expect(spot.x, `${template.id}@${aspect} spot x`).toBeGreaterThanOrEqual(0);
          expect(spot.x, `${template.id}@${aspect} spot x`).toBeLessThanOrEqual(1);
          expect(spot.y, `${template.id}@${aspect} spot y`).toBeGreaterThanOrEqual(0);
          expect(spot.y, `${template.id}@${aspect} spot y`).toBeLessThanOrEqual(1);
          if (spot.r !== undefined) {
            expect(spot.r, `${template.id}@${aspect} spot r`).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

describe('SVG renderer', () => {
  it('renders a valid standalone SVG with dual-stroke guides and no inline styles', () => {
    const svg = renderOverlaySvg(requireTemplate('rule-of-thirds'), { aspect: '4:3' });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('viewBox="0 0 1000 750"');
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('focusable="false"');
    expect(svg).not.toContain('style=');
    expect(svg).not.toContain('preserveAspectRatio="none"');
    expect(svg).toContain('vector-effect="non-scaling-stroke"');
    expect(svg.match(/vector-effect="non-scaling-stroke"/g)?.length ?? 0).toBeGreaterThan(0);
    const lineCount = svg.match(/<line /g)?.length ?? 0;
    expect(lineCount).toBe(8);
  });

  it('renders deterministic thumbnails from the same template definition', () => {
    const template = requireTemplate('rule-of-thirds');
    const full = renderOverlaySvg(template, { aspect: '4:3' });
    const thumb = renderOverlaySvg(template, { aspect: '4:3', thumbnail: true });
    const again = renderOverlaySvg(template, { aspect: '4:3', thumbnail: true });
    expect(thumb).toBe(again);
    expect(thumb).toContain('overlay-svg--thumbnail');
    expect(thumb).toContain('viewBox="0 0 1000 750"');
    expect(thumb.match(/<line /g)?.length ?? 0).toBe(full.match(/<line /g)?.length ?? 0);
  });

  it('selects aspectVariants for the output aspect', () => {
    const custom: OverlayTemplate = {
      schemaVersion: 1,
      id: 'variant-test',
      name: 'Variant Test',
      category: 'classic' as TemplateCategory,
      aspect: 'any',
      description: 'Variant test template.',
      tip: 'Base tip.',
      layers: [{ type: 'line', x1: 0.25, y1: 0, x2: 0.25, y2: 1, role: 'guide' }],
      spots: [{ x: 0.25, y: 0.5, kind: 'subject' }],
      aspectVariants: {
        '4:3': {
          layers: [{ type: 'line', x1: 0.75, y1: 0, x2: 0.75, y2: 1, role: 'guide' }],
          spots: [{ x: 0.75, y: 0.5, kind: 'subject' }],
          tip: 'Variant tip.',
        },
      },
    };
    const resolved43 = resolveOverlay(custom, '4:3');
    expect(resolved43.tip).toBe('Variant tip.');
    expect(resolved43.spots[0]?.x).toBe(0.75);
    const resolved169 = resolveOverlay(custom, '16:9');
    expect(resolved169.tip).toBe('Base tip.');
    expect(resolved169.spots[0]?.x).toBe(0.25);

    const svg43 = renderOverlaySvg(custom, { aspect: '4:3' });
    expect(svg43).toContain('viewBox="0 0 1000 750"');
    expect(svg43).toContain('x1="750"');
    expect(svg43).not.toContain('x1="250"');
  });

  it('toggles spots with showSpots', () => {
    const template: OverlayTemplate = {
      schemaVersion: 1,
      id: 'spot-toggle-test',
      name: 'Spot Toggle Test',
      category: 'fun',
      aspect: 'any',
      description: 'Spot toggle test template.',
      tip: 'Spot toggle test tip.',
      layers: [{ type: 'line', x1: 0, y1: 0.5, x2: 1, y2: 0.5, role: 'guide' }],
      spots: [
        {
          x: 0.5,
          y: 0.5,
          r: 0.05,
          label: 'UNIQUE_SPOT_LABEL <&>',
          kind: 'subject',
        },
      ],
    };
    const shown = renderOverlaySvg(template, { aspect: '1:1', showSpots: true });
    expect(shown).toContain('UNIQUE_SPOT_LABEL &lt;&amp;&gt;');
    const defaulted = renderOverlaySvg(template, { aspect: '1:1' });
    expect(defaulted).toContain('UNIQUE_SPOT_LABEL');
    const hidden = renderOverlaySvg(template, { aspect: '1:1', showSpots: false });
    expect(hidden).not.toContain('UNIQUE_SPOT_LABEL');
    expect(hidden).not.toContain('stroke-dasharray');
  });

  it('applies flips through a group transform', () => {
    const template = requireTemplate('centered-symmetry');
    const normal = renderOverlaySvg(template, { aspect: '4:3' });
    const flipped = renderOverlaySvg(template, { aspect: '4:3', flipH: true });
    expect(flipped).not.toBe(normal);
    expect(flipped).toContain('transform="translate(1000 0) scale(-1 1)"');
    const flippedBoth = renderOverlaySvg(template, {
      aspect: '4:3',
      flipH: true,
      flipV: true,
    });
    expect(flippedBoth).toContain('scale(-1 -1)');
  });

  it('escapes labels, ids, and class names', () => {
    const template: OverlayTemplate = {
      schemaVersion: 1,
      id: 'escape-test',
      name: 'Escape Test',
      category: 'classic',
      aspect: 'any',
      description: 'Escape test template.',
      tip: 'Escape test tip.',
      layers: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: 1,
          y2: 1,
          role: 'guide',
          label: 'Layer <b>&"',
        },
      ],
      spots: [{ x: 0.5, y: 0.5, r: 0.04, label: 'Spot <script>&"', kind: 'subject' }],
    };
    const svg = renderOverlaySvg(template, {
      aspect: '1:1',
      className: 'custom"class<&>',
    });
    expect(svg).toContain('Layer &lt;b&gt;&amp;&quot;');
    expect(svg).toContain('Spot &lt;script&gt;&amp;&quot;');
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('class="overlay-svg custom&quot;class&lt;&amp;&gt;"');
  });

  it('uses the aspect-correct viewBox for vertical frames', () => {
    const svg = renderOverlaySvg(requireTemplate('reels-safe-frame'), { aspect: '9:16' });
    expect(svg).toContain('viewBox="0 0 1000 1777.7778"');
    expect(svg).not.toContain('style=');
  });
});
