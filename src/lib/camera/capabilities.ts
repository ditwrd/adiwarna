/** Runtime camera capability probing and constraint application helpers. */

export interface CameraCapabilities {
  torch: boolean;
  zoom: boolean;
  focus: boolean;
  exposure: boolean;
  imageCapture: boolean;
  wakeLock: boolean;
  share: boolean;
}

export interface ZoomRange {
  min: number;
  max: number;
  step: number;
}

export interface ExposureRange {
  min: number;
  max: number;
  step: number;
}

type MediaSettingsRangeLike = {
  min?: number;
  max?: number;
  step?: number;
};

export interface ExtendedTrackCapabilities extends Partial<MediaTrackCapabilities> {
  torch?: boolean;
  zoom?: MediaSettingsRangeLike;
  exposureCompensation?: MediaSettingsRangeLike;
  focusMode?: string[];
  pointsOfInterest?: boolean;
  fillLightMode?: string[];
}

export type ExtendedTrackSettings = Partial<MediaTrackSettings> & {
  torch?: boolean;
  zoom?: number;
  exposureCompensation?: number;
  facingMode?: string;
};

export interface PhotoCapabilitiesLike {
  fillLightMode?: string[];
}

export interface CapabilityEnvironment {
  hasImageCapture?: boolean;
  hasWakeLock?: boolean;
  canShare?: boolean;
}

function toRange(
  range: MediaSettingsRangeLike | undefined,
  defaultStep: number,
): { min: number; max: number; step: number } | null {
  if (!range || typeof range !== 'object') return null;
  const { min, max, step } = range;
  if (typeof min !== 'number' || typeof max !== 'number') return null;
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  if (max <= min) return null;
  const safeStep =
    typeof step === 'number' && Number.isFinite(step) && step > 0 ? step : defaultStep;
  return { min, max, step: safeStep };
}

export function getZoomRange(caps: ExtendedTrackCapabilities | null | undefined): ZoomRange | null {
  if (!caps) return null;
  return toRange(caps.zoom, 0.1);
}

export function getExposureRange(
  caps: ExtendedTrackCapabilities | null | undefined,
): ExposureRange | null {
  if (!caps) return null;
  return toRange(caps.exposureCompensation, 0.1);
}

function supportsFocus(caps: ExtendedTrackCapabilities | null | undefined): boolean {
  if (!caps) return false;
  const ext: ExtendedTrackCapabilities = caps;
  if (ext.pointsOfInterest === true) return true;
  const modes = ext.focusMode;
  if (Array.isArray(modes)) {
    return modes.includes('single-shot') || modes.includes('continuous');
  }
  return false;
}

function detectWakeLock(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (!('wakeLock' in navigator)) return false;
  const wakeLock = navigator.wakeLock;
  if (!wakeLock || typeof wakeLock !== 'object') return false;
  return 'request' in wakeLock && typeof wakeLock.request === 'function';
}

function detectShare(): boolean {
  if (typeof navigator === 'undefined') return false;
  return typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

export function deriveCapabilities(
  trackCaps?: ExtendedTrackCapabilities | null,
  photoCaps?: PhotoCapabilitiesLike | null,
  env?: CapabilityEnvironment,
): CameraCapabilities {
  const ext: ExtendedTrackCapabilities = trackCaps ?? {};
  const imageCapture = env?.hasImageCapture ?? typeof ImageCapture === 'function';
  const wakeLock = env?.hasWakeLock ?? detectWakeLock();
  const share = env?.canShare ?? detectShare();
  void photoCaps;

  return {
    torch: ext.torch === true,
    zoom: getZoomRange(trackCaps ?? null) !== null,
    focus: supportsFocus(trackCaps ?? null),
    exposure: getExposureRange(trackCaps ?? null) !== null,
    imageCapture,
    wakeLock,
    share,
  };
}

export function probeTrackCapabilities(track: MediaStreamTrack): ExtendedTrackCapabilities {
  try {
    const caps: unknown = track.getCapabilities?.();
    if (caps && typeof caps === 'object') {
      const extended = caps as ExtendedTrackCapabilities;
      return extended;
    }
    return {};
  } catch {
    return {};
  }
}

export async function probePhotoCapabilities(
  track: MediaStreamTrack,
): Promise<PhotoCapabilitiesLike | null> {
  if (typeof ImageCapture !== 'function') return null;
  try {
    const capture = new ImageCapture(track);
    if (!capture || typeof capture.getPhotoCapabilities !== 'function') return null;
    const result: unknown = await capture.getPhotoCapabilities();
    if (!result || typeof result !== 'object') return null;
    if (!('fillLightMode' in result)) return {};
    const fillLightMode = result.fillLightMode;
    if (Array.isArray(fillLightMode)) {
      const modes = fillLightMode.filter(
        (mode: unknown): mode is string => typeof mode === 'string',
      );
      return { fillLightMode: modes };
    }
    return {};
  } catch {
    return null;
  }
}

async function applyAdvancedConstraint(
  track: MediaStreamTrack,
  constraint: Record<string, unknown>,
): Promise<boolean> {
  try {
    const constraints: unknown = { advanced: [constraint] };
    const typedConstraints = constraints as MediaTrackConstraints;
    await track.applyConstraints(typedConstraints);
    return true;
  } catch {
    return false;
  }
}

function readSettingsSafe(track: MediaStreamTrack): ExtendedTrackSettings | null {
  try {
    if (typeof track.getSettings !== 'function') return null;
    const settings = track.getSettings();
    if (!settings || typeof settings !== 'object') return null;
    return settings as ExtendedTrackSettings;
  } catch {
    return null;
  }
}

export async function applyTorch(track: MediaStreamTrack, on: boolean): Promise<boolean> {
  const applied = await applyAdvancedConstraint(track, { torch: on });
  if (!applied) return false;
  const settings = readSettingsSafe(track);
  if (settings && typeof settings.torch === 'boolean') {
    return settings.torch === on;
  }
  return true;
}

export async function applyZoomConstraint(track: MediaStreamTrack, zoom: number): Promise<boolean> {
  if (!Number.isFinite(zoom)) return false;
  const applied = await applyAdvancedConstraint(track, { zoom });
  if (!applied) return false;
  const settings = readSettingsSafe(track);
  if (settings && typeof settings.zoom === 'number' && Number.isFinite(settings.zoom)) {
    const tolerance = Math.max(0.1, Math.abs(zoom) * 0.02);
    return Math.abs(settings.zoom - zoom) <= tolerance;
  }
  return true;
}

export async function applyExposure(track: MediaStreamTrack, ev: number): Promise<boolean> {
  if (!Number.isFinite(ev)) return false;
  const applied = await applyAdvancedConstraint(track, { exposureCompensation: ev });
  if (!applied) return false;
  const settings = readSettingsSafe(track);
  if (
    settings &&
    typeof settings.exposureCompensation === 'number' &&
    Number.isFinite(settings.exposureCompensation)
  ) {
    const tolerance = Math.max(0.25, Math.abs(ev) * 0.05);
    return Math.abs(settings.exposureCompensation - ev) <= tolerance;
  }
  return true;
}

export function readSettings(track: MediaStreamTrack): {
  width?: number;
  height?: number;
  frameRate?: number;
  facingMode?: string;
  torch?: boolean;
  zoom?: number;
  exposureCompensation?: number;
} {
  const settings = readSettingsSafe(track);
  if (!settings) return {};
  const result: {
    width?: number;
    height?: number;
    frameRate?: number;
    facingMode?: string;
    torch?: boolean;
    zoom?: number;
    exposureCompensation?: number;
  } = {};
  if (typeof settings.width === 'number') result.width = settings.width;
  if (typeof settings.height === 'number') result.height = settings.height;
  if (typeof settings.frameRate === 'number') result.frameRate = settings.frameRate;
  if (typeof settings.facingMode === 'string') result.facingMode = settings.facingMode;
  if (typeof settings.torch === 'boolean') result.torch = settings.torch;
  if (typeof settings.zoom === 'number') result.zoom = settings.zoom;
  if (typeof settings.exposureCompensation === 'number') {
    result.exposureCompensation = settings.exposureCompensation;
  }
  return result;
}
