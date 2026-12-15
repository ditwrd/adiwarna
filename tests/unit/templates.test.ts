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
];

describe('template catalog', () => {
  it('contains exactly 21 unique templates', () => {
    expect(templates.length).toBe(21);
    const ids = templates.map((template) => template.id);
    expect(new Set(ids).size).toBe(21);
  });

  it('contains every expected id in the right category', () => {
    for (const [id, category] of EXPECTED_IDS) {
      const template = getTemplate(id);
      expect(template, id).toBeDefined();
      expect(template?.category, id).toBe(category);
    }
  });

  it('has non-empty categories', () => {
    for (const category of TEMPLATE_CATEGORIES) {
      expect(getTemplatesByCategory(category).length, category).toBeGreaterThan(0);
    }
    expect(getTemplatesByCategory('classic').length).toBe(13);
    expect(getTemplatesByCategory('modern').length).toBe(4);
    expect(getTemplatesByCategory('fun').length).toBe(4);
  });

  it('gives every template non-empty copy, layers, spots, and a short tip', () => {
    for (const template of templates) {
      expect(template.name.trim().length, template.id).toBeGreaterThan(0);
      expect(template.description.trim().length, template.id).toBeGreaterThan(0);
      expect(template.tip.trim().length, template.id).toBeGreaterThan(0);
      expect(template.tip.length, template.id).toBeLessThanOrEqual(280);
      expect(template.layers.length, template.id).toBeGreaterThan(0);
      expect(template.spots.length, template.id).toBeGreaterThan(0);
    }
  });

  it('passes the hand-written validator', () => {
    expect(validateTemplates(templates)).toEqual([]);
  });
});
