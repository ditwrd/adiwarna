import { describe, expect, it } from 'vitest';
import { validateTemplates } from '../../src/lib/overlay/schema';
import { TEMPLATE_CATEGORIES } from '../../src/lib/overlay/types';
import type { TemplateCategory } from '../../src/lib/overlay/types';
import { getTemplate, getTemplatesByCategory, templates } from '../../src/templates';

const EXPECTED_IDS: Array<[string, TemplateCategory]> = [
  ['rule-of-thirds', 'classic'],
  ['golden-ratio-grid', 'classic'],
  ['golden-spiral', 'classic'],
  ['golden-triangle', 'classic'],
  ['diagonal-method', 'classic'],
  ['centered-symmetry', 'classic'],
  ['leading-lines', 'classic'],
  ['framing', 'classic'],
  ['fill-the-frame', 'classic'],
  ['rule-of-odds', 'classic'],
  ['negative-space', 'classic'],
  ['balance', 'classic'],
  ['horizon-placement', 'classic'],
  ['reels-safe-frame', 'modern'],
  ['feed-crop-safe', 'modern'],
  ['wide-selfie', 'modern'],
  ['photo-dump-border', 'modern'],
  ['pet-eye-level', 'fun'],
  ['sunset-split', 'fun'],
  ['food-45-plate', 'fun'],
  ['group-head-arc', 'fun'],
  ['portrait-eye-level', 'people'],
  ['portrait-lead-room', 'people'],
  ['portrait-three-quarter', 'people'],
  ['portrait-hands-purpose', 'people'],
  ['portrait-weight-shift', 'people'],
  ['portrait-wall-lean', 'people'],
  ['portrait-seated-lean', 'people'],
  ['portrait-look-back', 'people'],
  ['portrait-walk-toward', 'people'],
  ['portrait-window-light', 'people'],
  ['portrait-golden-backlight', 'people'],
  ['portrait-clean-halo', 'people'],
  ['portrait-step-back-zoom', 'people'],
  ['portrait-joint-safe-crop', 'people'],
  ['portrait-midday-shade', 'people'],
];

describe('template catalog', () => {
  it('contains exactly 36 unique templates', () => {
    expect(templates.length).toBe(36);
    const ids = templates.map((template) => template.id);
    expect(new Set(ids).size).toBe(36);
  });

  it('contains every expected id in the right category', () => {
    for (const [id, category] of EXPECTED_IDS) {
      const template = getTemplate(id);
      expect(template).toBeDefined();
      expect(template?.category).toBe(category);
    }
  });

  it('has non-empty categories', () => {
    for (const category of TEMPLATE_CATEGORIES) {
      expect(getTemplatesByCategory(category).length).toBeGreaterThan(0);
    }

    expect(getTemplatesByCategory('classic').length).toBe(13);
    expect(getTemplatesByCategory('modern').length).toBe(4);
    expect(getTemplatesByCategory('fun').length).toBe(4);
    expect(getTemplatesByCategory('people').length).toBe(15);
  });

  it('gives every template non-empty copy, layers, spots, and a short tip', () => {
    for (const template of templates) {
      expect(template.name.trim().length).toBeGreaterThan(0);
      expect(template.description.trim().length).toBeGreaterThan(0);
      expect(template.tip.trim().length).toBeGreaterThan(0);
      expect(template.tip.length).toBeLessThanOrEqual(280);
      expect(template.layers.length).toBeGreaterThan(0);
      expect(template.spots.length).toBeGreaterThan(0);
    }
  });

  it('passes the hand-written validator', () => {
    expect(validateTemplates(templates)).toEqual([]);
  });
});
