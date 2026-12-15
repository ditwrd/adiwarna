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

export interface CameraSettings {
  width?: number;
  height?: number;
  frameRate?: number;
  facingMode?: string;
  torch?: boolean;
  zoom?: number;
  exposureCompensation?: number;
}

type CameraAdvancedConstraint = MediaTrackConstraintSet & {
  torch?: boolean;
  zoom?: number;
  exposureCompensation?: number;
};

function isFiniteNumber(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value);
}

function isNumber(value: number | undefined): value is number {
  return value !== undefined && Object.is(Number(value), value);
}

function isBoolean(value: boolean | undefined): value is boolean {
  return value === true || value === false;
}

function isStringValue(value: string | undefined): value is string {
  return value !== undefined && String(value) === value;
}

export function isCallable<T>(value: T): boolean {
  return Object.prototype.toString.call(value) === '[object Function]';
}

function toRange(range: MediaSettingsRangeLike | undefined, defaultStep: number): ZoomRange | null {
  if (!range) return null;
  const { min, max, step } = range;

  if (!isFiniteNumber(min) || !isFiniteNumber(max)) return null;

  if (max <= min) return null;

  const safeStep = isFiniteNumber(step) && step > 0 ? step : defaultStep;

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

  if (caps.pointsOfInterest === true) return true;
  const modes = caps.focusMode;

  if (Array.isArray(modes)) {
    return modes.includes('single-shot') || modes.includes('continuous');
  }

  return false;
}

function detectWakeLock(): boolean {
  if (typeof navigator === 'undefined') return false;

  if (!('wakeLock' in navigator)) return false;
  const wakeLock = navigator.wakeLock;

  if (wakeLock === undefined || wakeLock === null) return false;

  return isCallable(wakeLock.request);
}

function detectShare(): boolean {
  if (typeof navigator === 'undefined') return false;

  return isCallable(navigator.share) && isCallable(navigator.canShare);
}

export function getImageCaptureConstructor(): typeof ImageCapture | null {
  if (!('ImageCapture' in globalThis)) return null;
  const candidate = globalThis.ImageCapture;

  return isCallable(candidate) ? candidate : null;
}

export function deriveCapabilities(
  trackCaps?: ExtendedTrackCapabilities | null,
  photoCaps?: PhotoCapabilitiesLike | null,
  env?: CapabilityEnvironment,
): CameraCapabilities {
  const ext = trackCaps ?? {};
  const imageCapture = env?.hasImageCapture ?? getImageCaptureConstructor() !== null;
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
    const caps = track.getCapabilities();

    if (!caps) return {};

    return caps;
  } catch {
    return {};
  }
}

export async function probePhotoCapabilities(
  track: MediaStreamTrack,
): Promise<PhotoCapabilitiesLike | null> {
  const ImageCaptureCtor = getImageCaptureConstructor();

  if (!ImageCaptureCtor) return null;

  try {
    const capture = new ImageCaptureCtor(track);

    if (!isCallable(capture.getPhotoCapabilities)) return null;
    const result = await capture.getPhotoCapabilities();

    if (!result) return null;

    if (!('fillLightMode' in result)) return {};
    const fillLightMode = result.fillLightMode;

    if (Array.isArray(fillLightMode)) {
      const modes = fillLightMode.filter((mode) => String(mode) === mode);

      return { fillLightMode: modes };
    }

    return {};
  } catch {
    return null;
  }
}

async function applyAdvancedConstraint(
  track: MediaStreamTrack,
  constraint: CameraAdvancedConstraint,
): Promise<boolean> {
  try {
    const constraints: MediaTrackConstraints = { advanced: [constraint] };
    await track.applyConstraints(constraints);

    return true;
  } catch {
    return false;
  }
}

function readSettingsSafe(track: MediaStreamTrack): ExtendedTrackSettings | null {
  try {
    const settings = track.getSettings();

    if (!settings) return null;

    return settings;
  } catch {
    return null;
  }
}

export async function applyTorch(track: MediaStreamTrack, on: boolean): Promise<boolean> {
  const applied = await applyAdvancedConstraint(track, { torch: on });

  if (!applied) return false;
  const settings = readSettingsSafe(track);

  if (settings && isBoolean(settings.torch)) {
    return settings.torch === on;
  }

  return true;
}

export async function applyZoomConstraint(track: MediaStreamTrack, zoom: number): Promise<boolean> {
  if (!Number.isFinite(zoom)) return false;
  const applied = await applyAdvancedConstraint(track, { zoom });

  if (!applied) return false;
  const settings = readSettingsSafe(track);

  if (settings && isFiniteNumber(settings.zoom)) {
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

  if (settings && isFiniteNumber(settings.exposureCompensation)) {
    const tolerance = Math.max(0.25, Math.abs(ev) * 0.05);

    return Math.abs(settings.exposureCompensation - ev) <= tolerance;
  }

  return true;
}

export function readSettings(track: MediaStreamTrack): CameraSettings {
  const settings = readSettingsSafe(track);

  if (!settings) return {};

  const result: CameraSettings = {};

  if (isNumber(settings.width)) result.width = settings.width;

  if (isNumber(settings.height)) result.height = settings.height;

  if (isNumber(settings.frameRate)) result.frameRate = settings.frameRate;

  if (isStringValue(settings.facingMode)) result.facingMode = settings.facingMode;

  if (isBoolean(settings.torch)) result.torch = settings.torch;

  if (isNumber(settings.zoom)) result.zoom = settings.zoom;

  if (isNumber(settings.exposureCompensation)) {
    result.exposureCompensation = settings.exposureCompensation;
  }

  return result;
}
