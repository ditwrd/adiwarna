import { OUTPUT_ASPECTS } from '../overlay/types';
import type { OutputAspect } from '../overlay/types';

export interface Settings {
  templateId: string;
  overlayVisible: boolean;
  opacity: number;
  aspect: OutputAspect;
  coachMode: boolean;
  onboardingSeen: boolean;
  burnOverlay: boolean;
  saveMirrored: boolean;
}

export const SETTINGS_STORAGE_KEY = 'adiwarna.settings.v1';

export const DEFAULT_SETTINGS: Settings = {
  templateId: 'rule-of-thirds',
  overlayVisible: true,
  opacity: 0.5,
  aspect: 'auto',
  coachMode: false,
  onboardingSeen: false,
  burnOverlay: false,
  saveMirrored: false,
};

const MIN_OPACITY = 0.15;
const MAX_OPACITY = 1;

interface JsonObject {
  [key: string]: JsonValue;
}

type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

function isStringValue(value: JsonValue | undefined): value is string {
  return String(value) === value;
}

function isBooleanValue(value: JsonValue | undefined): value is boolean {
  return value === true || value === false;
}

function isFiniteNumber(value: JsonValue | undefined): value is number {
  const numeric = Number(value);

  return Number.isFinite(numeric) && numeric === value;
}

function isJsonObject(value: JsonValue): value is JsonObject {
  return value instanceof Object && !Array.isArray(value);
}

export function isOutputAspect(value: string): value is OutputAspect {
  return OUTPUT_ASPECTS.some((aspect) => aspect === value);
}

function clampOpacity(value: JsonValue | undefined): number | undefined {
  if (!isFiniteNumber(value)) return undefined;

  return Math.min(MAX_OPACITY, Math.max(MIN_OPACITY, value));
}

function getDefaultStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined') return null;

    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readRawSettings(storage?: Pick<Storage, 'getItem'>): string | null {
  try {
    const store = storage ?? getDefaultStorage();

    if (!store) return null;

    return store.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function loadSettings(storage?: Pick<Storage, 'getItem'>): Settings {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  const raw = readRawSettings(storage);

  if (!raw) return settings;

  let parsed: JsonValue;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return settings;
  }

  if (!isJsonObject(parsed)) return settings;

  const data = parsed;

  if (isStringValue(data.templateId) && data.templateId.trim().length > 0) {
    settings.templateId = data.templateId;
  }

  if (isBooleanValue(data.overlayVisible)) {
    settings.overlayVisible = data.overlayVisible;
  }

  const opacity = clampOpacity(data.opacity);

  if (opacity !== undefined) {
    settings.opacity = opacity;
  }

  if (isStringValue(data.aspect) && isOutputAspect(data.aspect)) {
    settings.aspect = data.aspect;
  }

  if (isBooleanValue(data.coachMode)) {
    settings.coachMode = data.coachMode;
  }

  if (isBooleanValue(data.onboardingSeen)) {
    settings.onboardingSeen = data.onboardingSeen;
  }

  if (isBooleanValue(data.burnOverlay)) {
    settings.burnOverlay = data.burnOverlay;
  }

  if (isBooleanValue(data.saveMirrored)) {
    settings.saveMirrored = data.saveMirrored;
  }

  return settings;
}

export function saveSettings(settings: Settings, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    const store = storage ?? getDefaultStorage();

    if (!store) return false;
    store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));

    return true;
  } catch {
    return false;
  }
}

export function resetSettings(storage?: Pick<Storage, 'removeItem'>): Settings {
  try {
    const store = storage ?? getDefaultStorage();

    if (store) store.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore storage failures; the caller still gets clean defaults.
  }

  return { ...DEFAULT_SETTINGS };
}
