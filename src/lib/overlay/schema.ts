import { TEMPLATE_ASPECTS, TEMPLATE_CATEGORIES } from './types';
import type { LayerRole, SpotKind } from './types';

const LAYER_ROLES: readonly LayerRole[] = ['guide', 'safe', 'keep-empty', 'dim', 'subject'];
const SPOT_KINDS: readonly SpotKind[] = ['subject', 'detail', 'avoid', 'ui-safe'];
const CONCRETE_ASPECTS = TEMPLATE_ASPECTS.filter((aspect) => aspect !== 'any');
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PATH_DATA = /^[0-9eE+\-.,\sMmLlHhVvCcSsQqTtAaZz]+$/;
const EPSILON = 1e-9;

type Dict = Record<string, unknown>;

function objectFields(value: unknown): Dict | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Dict;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isUnit(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateStyle(rawStyle: unknown, path: string, errors: string[]): void {
  if (rawStyle === undefined) return;
  const style = objectFields(rawStyle);
  if (!style) {
    errors.push(`${path}: expected an object`);
    return;
  }
  if (style.stroke !== undefined && typeof style.stroke !== 'string') {
    errors.push(`${path}.stroke: expected a string`);
  }
  if (style.strokeWidth !== undefined) {
    if (!isFiniteNumber(style.strokeWidth) || style.strokeWidth <= 0) {
      errors.push(`${path}.strokeWidth: expected a positive number`);
    }
  }
  if (style.strokeOpacity !== undefined && !isUnit(style.strokeOpacity)) {
    errors.push(`${path}.strokeOpacity: expected a number between 0 and 1`);
  }
  if (style.dash !== undefined) {
    if (!Array.isArray(style.dash)) {
      errors.push(`${path}.dash: expected an array of numbers`);
    } else if (style.dash.some((value) => !isFiniteNumber(value) || value < 0)) {
      errors.push(`${path}.dash: expected non-negative numbers`);
    }
  }
  if (style.fill !== undefined && typeof style.fill !== 'string') {
    errors.push(`${path}.fill: expected a string`);
  }
  if (style.fillOpacity !== undefined && !isUnit(style.fillOpacity)) {
    errors.push(`${path}.fillOpacity: expected a number between 0 and 1`);
  }
}

function validateLayer(rawLayer: unknown, path: string, errors: string[]): void {
  const layer = objectFields(rawLayer);
  if (!layer) {
    errors.push(`${path}: expected an object`);
    return;
  }
  if (typeof layer.type !== 'string') {
    errors.push(`${path}.type: expected a string`);
    return;
  }
  if (!LAYER_ROLES.includes(layer.role as LayerRole)) {
    errors.push(`${path}.role: expected one of ${LAYER_ROLES.join(', ')}`);
  }
  if (layer.label !== undefined && typeof layer.label !== 'string') {
    errors.push(`${path}.label: expected a string`);
  }
  validateStyle(layer.style, `${path}.style`, errors);

  switch (layer.type) {
    case 'line': {
      for (const key of ['x1', 'y1', 'x2', 'y2'] as const) {
        if (!isUnit(layer[key])) {
          errors.push(`${path}.${key}: expected a normalized coordinate between 0 and 1`);
        }
      }
      break;
    }
    case 'polyline': {
      if (!Array.isArray(layer.points) || layer.points.length < 2) {
        errors.push(`${path}.points: expected an array of at least two [x, y] points`);
      } else {
        layer.points.forEach((point, index) => {
          if (
            !Array.isArray(point) ||
            point.length !== 2 ||
            !isUnit(point[0]) ||
            !isUnit(point[1])
          ) {
            errors.push(`${path}.points[${index}]: expected [x, y] between 0 and 1`);
          }
        });
      }
      if (layer.closed !== undefined && typeof layer.closed !== 'boolean') {
        errors.push(`${path}.closed: expected a boolean`);
      }
      break;
    }
    case 'rect': {
      if (!isUnit(layer.x))
        errors.push(`${path}.x: expected a normalized coordinate between 0 and 1`);
      if (!isUnit(layer.y))
        errors.push(`${path}.y: expected a normalized coordinate between 0 and 1`);
      if (!isFiniteNumber(layer.w) || layer.w <= 0) {
        errors.push(`${path}.w: expected a positive number`);
      }
      if (!isFiniteNumber(layer.h) || layer.h <= 0) {
        errors.push(`${path}.h: expected a positive number`);
      }
      if (isUnit(layer.x) && isFiniteNumber(layer.w) && layer.x + layer.w > 1 + EPSILON) {
        errors.push(`${path}: rect x + w must be between 0 and 1`);
      }
      if (isUnit(layer.y) && isFiniteNumber(layer.h) && layer.y + layer.h > 1 + EPSILON) {
        errors.push(`${path}: rect y + h must be between 0 and 1`);
      }
      if (layer.radius !== undefined && (!isFiniteNumber(layer.radius) || layer.radius <= 0)) {
        errors.push(`${path}.radius: expected a positive number`);
      }
      break;
    }
    case 'circle': {
      if (!isUnit(layer.cx))
        errors.push(`${path}.cx: expected a normalized coordinate between 0 and 1`);
      if (!isUnit(layer.cy))
        errors.push(`${path}.cy: expected a normalized coordinate between 0 and 1`);
      if (!isFiniteNumber(layer.r) || layer.r <= 0) {
        errors.push(`${path}.r: expected a positive number`);
      }
      break;
    }
    case 'path': {
      if (!isNonEmptyString(layer.d)) {
        errors.push(`${path}.d: expected non-empty SVG path data`);
      } else if (!PATH_DATA.test(layer.d)) {
        errors.push(`${path}.d: contains invalid SVG path characters`);
      }
      break;
    }
    default:
      errors.push(`${path}.type: unsupported layer type "${layer.type}"`);
  }
}

function validateSpot(rawSpot: unknown, path: string, errors: string[]): void {
  const spot = objectFields(rawSpot);
  if (!spot) {
    errors.push(`${path}: expected an object`);
    return;
  }
  if (!isUnit(spot.x)) errors.push(`${path}.x: expected a normalized coordinate between 0 and 1`);
  if (!isUnit(spot.y)) errors.push(`${path}.y: expected a normalized coordinate between 0 and 1`);
  if (!SPOT_KINDS.includes(spot.kind as SpotKind)) {
    errors.push(`${path}.kind: expected one of ${SPOT_KINDS.join(', ')}`);
  }
  if (spot.r !== undefined && (!isFiniteNumber(spot.r) || spot.r <= 0)) {
    errors.push(`${path}.r: expected a positive number when set`);
  }
  if (spot.label !== undefined && typeof spot.label !== 'string') {
    errors.push(`${path}.label: expected a string`);
  }
  if (spot.emphasis !== undefined && typeof spot.emphasis !== 'boolean') {
    errors.push(`${path}.emphasis: expected a boolean`);
  }
}

function validateTip(value: unknown, path: string, errors: string[]): void {
  if (!isNonEmptyString(value)) {
    errors.push(`${path}: expected a non-empty string`);
  } else if (value.length > 280) {
    errors.push(`${path}: must be 280 characters or fewer`);
  }
}

function validateVariant(rawVariant: unknown, path: string, errors: string[]): void {
  const variant = objectFields(rawVariant);
  if (!variant) {
    errors.push(`${path}: expected an object`);
    return;
  }
  if (variant.layers !== undefined) {
    if (!Array.isArray(variant.layers)) {
      errors.push(`${path}.layers: expected an array`);
    } else {
      variant.layers.forEach((layer, index) =>
        validateLayer(layer, `${path}.layers[${index}]`, errors),
      );
    }
  }
  if (variant.spots !== undefined) {
    if (!Array.isArray(variant.spots)) {
      errors.push(`${path}.spots: expected an array`);
    } else {
      variant.spots.forEach((spot, index) => validateSpot(spot, `${path}.spots[${index}]`, errors));
    }
  }
  if (variant.tip !== undefined) validateTip(variant.tip, `${path}.tip`, errors);
}

/**
 * Validate a single overlay template record against the shared data model.
 * Hand-written so validation has no runtime dependency on Ajv.
 */
export function validateTemplate(input: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const template = objectFields(input);
  if (!template) {
    return { valid: false, errors: ['template: expected an object'] };
  }

  if (template.schemaVersion !== 1) {
    errors.push('schemaVersion: expected 1');
  }
  if (typeof template.id !== 'string' || !KEBAB_CASE.test(template.id)) {
    errors.push('id: expected a kebab-case string');
  }
  if (!isNonEmptyString(template.name)) errors.push('name: expected a non-empty string');
  if (!isNonEmptyString(template.description)) {
    errors.push('description: expected a non-empty string');
  }
  validateTip(template.tip, 'tip', errors);

  if (!TEMPLATE_CATEGORIES.includes(template.category as (typeof TEMPLATE_CATEGORIES)[number])) {
    errors.push(`category: expected one of ${TEMPLATE_CATEGORIES.join(', ')}`);
  }
  if (!TEMPLATE_ASPECTS.includes(template.aspect as (typeof TEMPLATE_ASPECTS)[number])) {
    errors.push(`aspect: expected one of ${TEMPLATE_ASPECTS.join(', ')}`);
  }
  if (template.difficulty !== undefined && typeof template.difficulty !== 'string') {
    errors.push('difficulty: expected a string');
  }
  if (template.tags !== undefined) {
    if (!Array.isArray(template.tags) || template.tags.some((tag) => typeof tag !== 'string')) {
      errors.push('tags: expected an array of strings');
    }
  }

  if (!Array.isArray(template.layers)) {
    errors.push('layers: expected an array');
  } else {
    template.layers.forEach((layer, index) => validateLayer(layer, `layers[${index}]`, errors));
  }
  if (!Array.isArray(template.spots)) {
    errors.push('spots: expected an array');
  } else {
    template.spots.forEach((spot, index) => validateSpot(spot, `spots[${index}]`, errors));
  }

  if (template.aspectVariants !== undefined) {
    const variants = objectFields(template.aspectVariants);
    if (!variants) {
      errors.push('aspectVariants: expected an object');
    } else {
      for (const [aspect, variant] of Object.entries(variants)) {
        if (!CONCRETE_ASPECTS.includes(aspect as (typeof CONCRETE_ASPECTS)[number])) {
          errors.push(`aspectVariants.${aspect}: invalid aspect key`);
        }
        validateVariant(variant, `aspectVariants.${aspect}`, errors);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/** Validate many templates and return one flat list of errors (empty when all valid). */
export function validateTemplates(inputs: unknown[]): string[] {
  const allErrors: string[] = [];
  inputs.forEach((input, index) => {
    const result = validateTemplate(input);
    if (result.valid) return;
    const template = objectFields(input);
    const id =
      template && typeof template.id === 'string' && template.id.length > 0
        ? ` (${template.id})`
        : '';
    for (const error of result.errors) {
      allErrors.push(`templates[${index}]${id}: ${error}`);
    }
  });
  return allErrors;
}
