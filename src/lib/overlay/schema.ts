import { TEMPLATE_ASPECTS, TEMPLATE_CATEGORIES } from './types';
import type { LayerRole, OverlayTemplate, SpotKind } from './types';

const LAYER_ROLES: readonly LayerRole[] = ['guide', 'safe', 'keep-empty', 'dim', 'subject'];
const SPOT_KINDS: readonly SpotKind[] = ['subject', 'detail', 'avoid', 'ui-safe'];
const CONCRETE_ASPECTS = TEMPLATE_ASPECTS.filter((aspect) => aspect !== 'any');
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PATH_DATA = /^[0-9eE+\-.,\sMmLlHhVvCcSsQqTtAaZz]+$/;
const EPSILON = 1e-9;

type JsonPrimitive = string | number | boolean | null;

type JsonObject = { [key: string]: JsonValue };

type JsonArray = JsonValue[];

type JsonValue = JsonPrimitive | JsonArray | JsonObject;

type CandidateValue = JsonValue | undefined;

export type TemplateInput = string | JsonValue | OverlayTemplate;

export interface TemplateValidationResult {
  valid: boolean;
  errors: string[];
}

function isStringValue(value: CandidateValue | OverlayTemplate): value is string {
  return Object.prototype.toString.call(value) === '[object String]';
}

function isFiniteNumber(value: CandidateValue): value is number {
  return Number.isFinite(value);
}

function isBooleanValue(value: CandidateValue): value is boolean {
  return value === true || value === false;
}

function isJsonArray(value: CandidateValue): value is JsonArray {
  return Array.isArray(value);
}

function isJsonObject(value: CandidateValue): value is JsonObject {
  return (
    value !== null &&
    value !== undefined &&
    !isJsonArray(value) &&
    Object.prototype.toString.call(value) === '[object Object]'
  );
}

function isOneOf<const T extends string>(value: CandidateValue, allowed: readonly T[]): value is T {
  return isStringValue(value) && allowed.some((entry) => entry === value);
}

function objectFields(value: CandidateValue): JsonObject | null {
  return isJsonObject(value) ? value : null;
}

function isUnit(value: CandidateValue): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1;
}

function isNonEmptyString(value: CandidateValue): value is string {
  return isStringValue(value) && value.trim().length > 0;
}

function validateStyle(rawStyle: CandidateValue, path: string, errors: string[]): void {
  if (rawStyle === undefined) return;
  const style = objectFields(rawStyle);

  if (!style) {
    errors.push(`${path}: expected an object`);

    return;
  }

  if (style.stroke !== undefined && !isStringValue(style.stroke)) {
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
    if (!isJsonArray(style.dash)) {
      errors.push(`${path}.dash: expected an array of numbers`);
    } else if (style.dash.some((value) => !isFiniteNumber(value) || value < 0)) {
      errors.push(`${path}.dash: expected non-negative numbers`);
    }
  }

  if (style.fill !== undefined && !isStringValue(style.fill)) {
    errors.push(`${path}.fill: expected a string`);
  }

  if (style.fillOpacity !== undefined && !isUnit(style.fillOpacity)) {
    errors.push(`${path}.fillOpacity: expected a number between 0 and 1`);
  }
}

function validateLayer(rawLayer: CandidateValue, path: string, errors: string[]): void {
  const layer = objectFields(rawLayer);

  if (!layer) {
    errors.push(`${path}: expected an object`);

    return;
  }

  const layerType = layer.type;

  if (!isStringValue(layerType)) {
    errors.push(`${path}.type: expected a string`);

    return;
  }

  if (!isOneOf(layer.role, LAYER_ROLES)) {
    errors.push(`${path}.role: expected one of ${LAYER_ROLES.join(', ')}`);
  }

  if (layer.label !== undefined && !isStringValue(layer.label)) {
    errors.push(`${path}.label: expected a string`);
  }

  validateStyle(layer.style, `${path}.style`, errors);

  switch (layerType) {
    case 'line': {
      for (const key of ['x1', 'y1', 'x2', 'y2'] as const) {
        if (!isUnit(layer[key])) {
          errors.push(`${path}.${key}: expected a normalized coordinate between 0 and 1`);
        }
      }

      break;
    }

    case 'polyline': {
      if (!isJsonArray(layer.points) || layer.points.length < 2) {
        errors.push(`${path}.points: expected an array of at least two [x, y] points`);
      } else {
        layer.points.forEach((point, index) => {
          if (!isJsonArray(point) || point.length !== 2 || !isUnit(point[0]) || !isUnit(point[1])) {
            errors.push(`${path}.points[${index}]: expected [x, y] between 0 and 1`);
          }
        });
      }

      if (layer.closed !== undefined && !isBooleanValue(layer.closed)) {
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
      errors.push(`${path}.type: unsupported layer type "${layerType}"`);
  }
}

function validateSpot(rawSpot: CandidateValue, path: string, errors: string[]): void {
  const spot = objectFields(rawSpot);

  if (!spot) {
    errors.push(`${path}: expected an object`);

    return;
  }

  if (!isUnit(spot.x)) errors.push(`${path}.x: expected a normalized coordinate between 0 and 1`);

  if (!isUnit(spot.y)) errors.push(`${path}.y: expected a normalized coordinate between 0 and 1`);

  if (!isOneOf(spot.kind, SPOT_KINDS)) {
    errors.push(`${path}.kind: expected one of ${SPOT_KINDS.join(', ')}`);
  }

  if (spot.r !== undefined && (!isFiniteNumber(spot.r) || spot.r <= 0)) {
    errors.push(`${path}.r: expected a positive number when set`);
  }

  if (spot.label !== undefined && !isStringValue(spot.label)) {
    errors.push(`${path}.label: expected a string`);
  }

  if (spot.emphasis !== undefined && !isBooleanValue(spot.emphasis)) {
    errors.push(`${path}.emphasis: expected a boolean`);
  }
}

function validateTip(value: CandidateValue, path: string, errors: string[]): void {
  if (!isNonEmptyString(value)) {
    errors.push(`${path}: expected a non-empty string`);
  } else if (value.length > 280) {
    errors.push(`${path}: must be 280 characters or fewer`);
  }
}

function validateVariant(rawVariant: CandidateValue, path: string, errors: string[]): void {
  const variant = objectFields(rawVariant);

  if (!variant) {
    errors.push(`${path}: expected an object`);

    return;
  }

  if (variant.layers !== undefined) {
    if (!isJsonArray(variant.layers)) {
      errors.push(`${path}.layers: expected an array`);
    } else {
      variant.layers.forEach((layer, index) =>
        validateLayer(layer, `${path}.layers[${index}]`, errors),
      );
    }
  }

  if (variant.spots !== undefined) {
    if (!isJsonArray(variant.spots)) {
      errors.push(`${path}.spots: expected an array`);
    } else {
      variant.spots.forEach((spot, index) => validateSpot(spot, `${path}.spots[${index}]`, errors));
    }
  }

  if (variant.tip !== undefined) validateTip(variant.tip, `${path}.tip`, errors);
}

function validateParsedTemplate(input: CandidateValue, errors: string[]): void {
  const template = objectFields(input);

  if (!template) {
    errors.push('template: expected an object');

    return;
  }

  if (template.schemaVersion !== 1) {
    errors.push('schemaVersion: expected 1');
  }

  const id = template.id;

  if (!isStringValue(id) || !KEBAB_CASE.test(id)) {
    errors.push('id: expected a kebab-case string');
  }

  if (!isNonEmptyString(template.name)) errors.push('name: expected a non-empty string');

  if (!isNonEmptyString(template.description)) {
    errors.push('description: expected a non-empty string');
  }

  validateTip(template.tip, 'tip', errors);

  if (!isOneOf(template.category, TEMPLATE_CATEGORIES)) {
    errors.push(`category: expected one of ${TEMPLATE_CATEGORIES.join(', ')}`);
  }

  if (!isOneOf(template.aspect, TEMPLATE_ASPECTS)) {
    errors.push(`aspect: expected one of ${TEMPLATE_ASPECTS.join(', ')}`);
  }

  if (template.difficulty !== undefined && !isStringValue(template.difficulty)) {
    errors.push('difficulty: expected a string');
  }

  if (template.tags !== undefined) {
    if (!isJsonArray(template.tags) || template.tags.some((tag) => !isStringValue(tag))) {
      errors.push('tags: expected an array of strings');
    }
  }

  if (!isJsonArray(template.layers)) {
    errors.push('layers: expected an array');
  } else {
    template.layers.forEach((layer, index) => validateLayer(layer, `layers[${index}]`, errors));
  }

  if (!isJsonArray(template.spots)) {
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
        if (!isOneOf(aspect, CONCRETE_ASPECTS)) {
          errors.push(`aspectVariants.${aspect}: invalid aspect key`);
        }

        validateVariant(variant, `aspectVariants.${aspect}`, errors);
      }
    }
  }
}

function parseSerializedTemplate(input: string): JsonValue | undefined {
  try {
    // SAFETY: JSON.parse only yields JSON primitives, arrays, and plain objects, which is JsonValue.
    return JSON.parse(input) as JsonValue;
  } catch {
    return undefined;
  }
}

function parseTemplateInput(input: TemplateInput): JsonValue | undefined {
  if (isStringValue(input)) return parseSerializedTemplate(input);

  // SAFETY: OverlayTemplate is a plain data record whose fields are JSON-compatible values or absent optional fields.
  return input as JsonValue;
}

/**
 * Validate a single overlay template record against the shared data model.
 * Hand-written so validation has no runtime dependency on Ajv.
 */
export function validateTemplate(input: TemplateInput): TemplateValidationResult {
  const parsed = parseTemplateInput(input);

  if (parsed === undefined) {
    return { valid: false, errors: ['template: expected valid JSON'] };
  }

  const errors: string[] = [];

  validateParsedTemplate(parsed, errors);

  return { valid: errors.length === 0, errors };
}

/** Validate many templates and return one flat list of errors (empty when all valid). */
export function validateTemplates(inputs: readonly TemplateInput[]): string[] {
  const allErrors: string[] = [];

  inputs.forEach((input, index) => {
    const parsed = parseTemplateInput(input);

    if (parsed === undefined) {
      allErrors.push(`templates[${index}]: template: expected valid JSON`);

      return;
    }

    const errors: string[] = [];

    validateParsedTemplate(parsed, errors);

    if (errors.length === 0) return;

    const template = objectFields(parsed);
    const idValue = template?.id;
    const id = isStringValue(idValue) && idValue.length > 0 ? ` (${idValue})` : '';

    for (const error of errors) {
      allErrors.push(`templates[${index}]${id}: ${error}`);
    }
  });

  return allErrors;
}
