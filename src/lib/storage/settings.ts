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

function isOutputAspect(value: unknown): value is OutputAspect {
  return typeof value === 'string' && (OUTPUT_ASPECTS as readonly string[]).includes(value);
}

function clampOpacity(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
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

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return settings;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return settings;
  const data: Record<string, unknown> = parsed as Record<string, unknown>;

  if (typeof data.templateId === 'string' && data.templateId.trim().length > 0) {
    settings.templateId = data.templateId;
  }
  if (typeof data.overlayVisible === 'boolean') {
    settings.overlayVisible = data.overlayVisible;
  }
  const opacity = clampOpacity(data.opacity);
  if (opacity !== undefined) {
    settings.opacity = opacity;
  }
  if (isOutputAspect(data.aspect)) {
    settings.aspect = data.aspect;
  }
  if (typeof data.coachMode === 'boolean') {
    settings.coachMode = data.coachMode;
  }
  if (typeof data.onboardingSeen === 'boolean') {
    settings.onboardingSeen = data.onboardingSeen;
  }
  if (typeof data.burnOverlay === 'boolean') {
    settings.burnOverlay = data.burnOverlay;
  }
  if (typeof data.saveMirrored === 'boolean') {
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
