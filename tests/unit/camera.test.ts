import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  CameraError,
  CONSTRAINT_FALLBACKS,
  buildConstraintFallbacks,
  classifyCameraError,
  isStandalone,
  openCameraStream,
  stopStream,
} from '../../src/lib/camera/stream';
import {
  applyExposure,
  applyTorch,
  applyZoomConstraint,
  deriveCapabilities,
  getExposureRange,
  getZoomRange,
  readSettings,
  type ExtendedTrackCapabilities,
  type ExtendedTrackSettings,
} from '../../src/lib/camera/capabilities';
import {
  attemptImageCapture,
  chooseCapturePath,
  computeSourceRect,
} from '../../src/lib/camera/capture';
import {
  MAX_DIGITAL_ZOOM,
  applyNativeZoom,
  clampZoom,
  mapPinchToDigitalZoom,
  normalizeDigitalZoom,
} from '../../src/lib/camera/zoom';
import { attemptTapToFocus, mapTapToTrack } from '../../src/lib/camera/focus';

type GetUserMediaFunction = (constraints?: MediaStreamConstraints) => Promise<MediaStream>;

function namedError(name: string): Error {
  const error = new Error(name);
  error.name = name;

  return error;
}

interface MakeTrackOptions {
  caps?: ExtendedTrackCapabilities;
  getCapabilities?: () => ExtendedTrackCapabilities;
  settings?: ExtendedTrackSettings;
  getSettings?: () => ExtendedTrackSettings;
  applyConstraints?: (constraints: MediaTrackConstraints) => Promise<void>;
}

type ApplyConstraintsFunction = (constraints: MediaTrackConstraints) => Promise<void>;

interface MakeTrackResult {
  track: MediaStreamTrack;
  applyConstraints: Mock<ApplyConstraintsFunction>;
}

interface TrackFixture {
  getCapabilities(): ExtendedTrackCapabilities;
  getSettings(): ExtendedTrackSettings;
  applyConstraints(constraints: MediaTrackConstraints): Promise<void>;
}

function makeTrack(options: MakeTrackOptions = {}): MakeTrackResult {
  const applyConstraints = vi.fn<ApplyConstraintsFunction>(
    options.applyConstraints ?? (async () => undefined),
  );

  const fixture: TrackFixture = {
    getCapabilities: options.getCapabilities ?? (() => options.caps ?? {}),
    getSettings: options.getSettings ?? (() => options.settings ?? {}),
    applyConstraints: (constraints) => applyConstraints(constraints),
  };

  // SAFETY: Camera helpers under test invoke only getCapabilities, getSettings and applyConstraints on this fixture.
  const track = fixture as MediaStreamTrack;

  return { track, applyConstraints };
}

interface StreamFixture {
  readonly id?: string;
  readonly getTracks?: () => ReadonlyArray<{ stop(): void }>;
}

function asMediaStream(fixture: StreamFixture): MediaStream {
  // SAFETY: Tests use this fixture only for stream identity and track stop assertions.
  return fixture as MediaStream;
}

type TakePhotoImplementation = (photoSettings?: PhotoSettings) => Promise<Blob>;

interface ImageCaptureInstallation {
  calls: PhotoSettings[][];
}

function installImageCapture(takePhoto: TakePhotoImplementation): ImageCaptureInstallation {
  const calls: PhotoSettings[][] = [];

  class FakeImageCapture {
    takePhoto(photoSettings?: PhotoSettings): Promise<Blob> {
      if (photoSettings === undefined) {
        calls.push([]);

        return takePhoto();
      }

      calls.push([photoSettings]);

      return takePhoto(photoSettings);
    }
  }

  Object.defineProperty(globalThis, 'ImageCapture', {
    value: FakeImageCapture,
    configurable: true,
    writable: true,
  });

  return { calls };
}

describe('stream constraint fallback', () => {
  beforeEach(() => {
    Reflect.deleteProperty(globalThis, 'ImageCapture');
  });

  it('exposes exactly three fallback steps without exact constraints', () => {
    expect(CONSTRAINT_FALLBACKS).toHaveLength(3);
    const serialized = JSON.stringify(CONSTRAINT_FALLBACKS);
    expect(serialized).not.toContain('exact');
    expect(serialized).not.toContain('3840');
    expect(serialized).not.toContain('2160');
    expect(CONSTRAINT_FALLBACKS[0]).toEqual({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 60, max: 60 },
      },
    });
    expect(CONSTRAINT_FALLBACKS[1]).toEqual({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
    expect(CONSTRAINT_FALLBACKS[2]).toEqual({ audio: false, video: true });
  });

  it('tries all three constraint sets on OverconstrainedError and stops on success', async () => {
    const stream = asMediaStream({ id: 'mock-stream' });

    const getUserMedia = vi
      .fn<GetUserMediaFunction>()
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockResolvedValueOnce(stream);

    const result = await openCameraStream({ getUserMedia });
    expect(result).toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(3);
    expect(getUserMedia).toHaveBeenNthCalledWith(1, CONSTRAINT_FALLBACKS[0]);
    expect(getUserMedia).toHaveBeenNthCalledWith(2, CONSTRAINT_FALLBACKS[1]);
    expect(getUserMedia).toHaveBeenNthCalledWith(3, CONSTRAINT_FALLBACKS[2]);
  });

  it('stops immediately on NotAllowedError and throws denied CameraError', async () => {
    const getUserMedia = vi
      .fn<GetUserMediaFunction>()
      .mockRejectedValue(namedError('NotAllowedError'));

    await expect(openCameraStream({ getUserMedia })).rejects.toMatchObject({
      name: 'CameraError',
      code: 'denied',
    });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('builds user-facing fallbacks with ideal user facingMode and generic final step', () => {
    const fallbacks = buildConstraintFallbacks('user');
    expect(fallbacks).toHaveLength(3);
    const serialized = JSON.stringify(fallbacks);
    expect(serialized).not.toContain('exact');
    expect(serialized).not.toContain('3840');
    expect(serialized).not.toContain('2160');
    expect(fallbacks[0]).toEqual({
      audio: false,
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 60, max: 60 },
      },
    });
    expect(fallbacks[1]).toEqual({
      audio: false,
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
    expect(fallbacks[2]).toEqual({ audio: false, video: true });
    expect(buildConstraintFallbacks()).toEqual(CONSTRAINT_FALLBACKS);
  });

  it('tries user-facing constraints and falls back to generic video on OverconstrainedError', async () => {
    const stream = asMediaStream({ id: 'front-stream' });

    const getUserMedia = vi
      .fn<GetUserMediaFunction>()
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockResolvedValueOnce(stream);

    const result = await openCameraStream({ getUserMedia }, 'user');
    expect(result).toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(3);
    expect(getUserMedia).toHaveBeenNthCalledWith(1, {
      audio: false,
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 60, max: 60 },
      },
    });
    expect(getUserMedia).toHaveBeenNthCalledWith(2, {
      audio: false,
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
    expect(getUserMedia).toHaveBeenNthCalledWith(3, { audio: false, video: true });
  });

  it('throws overconstrained when every fallback is overconstrained', async () => {
    const getUserMedia = vi
      .fn<GetUserMediaFunction>()
      .mockRejectedValue(namedError('OverconstrainedError'));

    let caught: Error | null = null;

    try {
      await openCameraStream({ getUserMedia });
    } catch (error) {
      caught = error instanceof Error ? error : null;
    }

    expect(caught).toBeInstanceOf(CameraError);
    expect(caught).toMatchObject({ code: 'overconstrained' });
    expect(getUserMedia).toHaveBeenCalledTimes(3);
  });

  it('classifies camera errors', () => {
    expect(classifyCameraError(namedError('NotAllowedError'))).toBe('denied');
    expect(classifyCameraError(namedError('SecurityError'))).toBe('denied');
    expect(classifyCameraError(namedError('NotFoundError'))).toBe('not-found');
    expect(classifyCameraError(namedError('DevicesNotFoundError'))).toBe('not-found');
    expect(classifyCameraError(namedError('NotReadableError'))).toBe('busy');
    expect(classifyCameraError(namedError('TrackStartError'))).toBe('busy');
    expect(classifyCameraError(namedError('OverconstrainedError'))).toBe('overconstrained');
    expect(classifyCameraError(namedError('SomethingElse'))).toBe('unknown');
    expect(classifyCameraError(null)).toBe('unknown');
  });

  it('stops all tracks in a stream', () => {
    const stopA = vi.fn<() => void>();
    const stopB = vi.fn<() => void>();

    const stream = asMediaStream({
      getTracks: () => [{ stop: stopA }, { stop: stopB }],
    });

    stopStream(stream);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
    expect(() => stopStream(null)).not.toThrow();
  });

  it('isStandalone handles missing browser globals', () => {
    expect(isStandalone()).toBeTypeOf('boolean');
  });
});

describe('capability derivation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('derives torch true only when capability is strictly true', () => {
    const env = { hasImageCapture: false, hasWakeLock: false, canShare: false };
    expect(deriveCapabilities({ torch: true }, null, env).torch).toBe(true);
    expect(deriveCapabilities({ torch: false }, null, env).torch).toBe(false);
    expect(deriveCapabilities({}, null, env).torch).toBe(false);
    expect(deriveCapabilities(null, null, env).torch).toBe(false);
  });

  it('gates zoom, focus and exposure on usable capabilities', () => {
    const env = { hasImageCapture: false, hasWakeLock: false, canShare: false };

    const caps: ExtendedTrackCapabilities = {
      zoom: { min: 1, max: 10, step: 0.1 },
      focusMode: ['single-shot'],
      exposureCompensation: { min: -2, max: 2, step: 0.5 },
    };

    const derived = deriveCapabilities(caps, null, env);
    expect(derived.zoom).toBe(true);
    expect(derived.focus).toBe(true);
    expect(derived.exposure).toBe(true);

    expect(deriveCapabilities({ zoom: { min: 2, max: 2 } }, null, env).zoom).toBe(false);
    expect(deriveCapabilities({ pointsOfInterest: true }, null, env).focus).toBe(true);
    expect(deriveCapabilities({ focusMode: ['manual'] }, null, env).focus).toBe(false);
    expect(
      deriveCapabilities({ exposureCompensation: { min: 0, max: 0, step: 1 } }, null, env).exposure,
    ).toBe(false);
  });

  it('uses environment flags for imageCapture, wakeLock and share', () => {
    expect(
      deriveCapabilities({}, null, { hasImageCapture: true, hasWakeLock: true, canShare: true }),
    ).toMatchObject({ imageCapture: true, wakeLock: true, share: true });
    expect(
      deriveCapabilities({}, null, { hasImageCapture: false, hasWakeLock: false, canShare: false }),
    ).toMatchObject({ imageCapture: false, wakeLock: false, share: false });
  });

  it('returns null ranges when capabilities are absent or invalid', () => {
    expect(getZoomRange(null)).toBeNull();
    expect(getZoomRange({})).toBeNull();
    expect(getZoomRange({ zoom: { min: 1, max: 10 } })).toEqual({
      min: 1,
      max: 10,
      step: 0.1,
    });
    expect(getExposureRange(null)).toBeNull();
    expect(getExposureRange({})).toBeNull();
    expect(
      getExposureRange({
        exposureCompensation: { min: -2, max: 2, step: 0.5 },
      }),
    ).toEqual({ min: -2, max: 2, step: 0.5 });
  });

  it('applies torch and verifies settings when exposed', async () => {
    const { track, applyConstraints } = makeTrack({ settings: { torch: true } });
    await expect(applyTorch(track, true)).resolves.toBe(true);
    expect(applyConstraints).toHaveBeenCalledWith({
      advanced: [{ torch: true }],
    });

    const mismatch = makeTrack({ settings: { torch: false } });
    await expect(applyTorch(mismatch.track, true)).resolves.toBe(false);

    const noSettings = makeTrack({ settings: {} });
    await expect(applyTorch(noSettings.track, true)).resolves.toBe(true);

    const rejecting = makeTrack({
      applyConstraints: async () => {
        throw namedError('OverconstrainedError');
      },
    });

    await expect(applyTorch(rejecting.track, true)).resolves.toBe(false);
  });

  it('applies zoom and exposure constraints with resolve/reject handling', async () => {
    const zoomOk = makeTrack({ settings: { zoom: 2 } });
    await expect(applyZoomConstraint(zoomOk.track, 2)).resolves.toBe(true);
    expect(zoomOk.applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 2 }] });

    const zoomReject = makeTrack({
      applyConstraints: async () => {
        throw namedError('NotSupportedError');
      },
    });

    await expect(applyZoomConstraint(zoomReject.track, 2)).resolves.toBe(false);

    const exposureOk = makeTrack({ settings: { exposureCompensation: -1 } });
    await expect(applyExposure(exposureOk.track, -1)).resolves.toBe(true);
    expect(exposureOk.applyConstraints).toHaveBeenCalledWith({
      advanced: [{ exposureCompensation: -1 }],
    });

    const exposureReject = makeTrack({
      applyConstraints: async () => {
        throw namedError('OverconstrainedError');
      },
    });

    await expect(applyExposure(exposureReject.track, -1)).resolves.toBe(false);
  });

  it('reads settings safely', () => {
    const { track } = makeTrack({
      settings: { width: 1920, height: 1080, frameRate: 30, facingMode: 'environment' },
    });

    expect(readSettings(track)).toEqual({
      width: 1920,
      height: 1080,
      frameRate: 30,
      facingMode: 'environment',
    });

    const broken = makeTrack({
      getSettings: () => {
        throw new Error('boom');
      },
    });

    expect(readSettings(broken.track)).toEqual({});
  });
});

describe('capture helpers', () => {
  beforeEach(() => {
    Reflect.deleteProperty(globalThis, 'ImageCapture');
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'ImageCapture');
  });

  it('computes centered crop rects for landscape and portrait targets', () => {
    const landscape = computeSourceRect(4000, 3000, 16 / 9);
    expect(landscape.sx).toBeCloseTo(0);
    expect(landscape.sy).toBeCloseTo(375);
    expect(landscape.sw).toBeCloseTo(4000);
    expect(landscape.sh).toBeCloseTo(2250);
    const portrait = computeSourceRect(4000, 3000, 3 / 4);
    expect(portrait.sw).toBeCloseTo(2250);
    expect(portrait.sh).toBeCloseTo(3000);
    expect(portrait.sx).toBeCloseTo(875);
    expect(portrait.sy).toBeCloseTo(0);
  });

  it('shrinks the crop rect by the digital zoom factor without upscaling', () => {
    const base = computeSourceRect(4000, 3000, 4 / 3, 1);
    expect(base.sx).toBeCloseTo(0);
    expect(base.sy).toBeCloseTo(0);
    expect(base.sw).toBeCloseTo(4000);
    expect(base.sh).toBeCloseTo(3000);
    const zoomed = computeSourceRect(4000, 3000, 4 / 3, 2);
    expect(zoomed.sx).toBeCloseTo(1000);
    expect(zoomed.sy).toBeCloseTo(750);
    expect(zoomed.sw).toBeCloseTo(2000);
    expect(zoomed.sh).toBeCloseTo(1500);
    const clamped = computeSourceRect(4000, 3000, 4 / 3, 0.5);
    expect(clamped.sx).toBeCloseTo(0);
    expect(clamped.sy).toBeCloseTo(0);
    expect(clamped.sw).toBeCloseTo(4000);
    expect(clamped.sh).toBeCloseTo(3000);
  });

  it('chooses image-capture only when both conditions hold', () => {
    expect(chooseCapturePath({ hasImageCapture: true, takePhotoAvailable: true })).toBe(
      'image-capture',
    );
    expect(chooseCapturePath({ hasImageCapture: true, takePhotoAvailable: false })).toBe('canvas');
    expect(chooseCapturePath({ hasImageCapture: false, takePhotoAvailable: true })).toBe('canvas');
  });

  it('returns null from attemptImageCapture when ImageCapture is missing', async () => {
    const { track } = makeTrack();
    await expect(attemptImageCapture(track)).resolves.toBeNull();
  });

  it('returns null when takePhoto throws', async () => {
    installImageCapture(async () => {
      throw new Error('takePhoto failed');
    });
    const { track } = makeTrack();
    await expect(attemptImageCapture(track)).resolves.toBeNull();
  });

  it('returns the blob on takePhoto success and never passes a MIME string', async () => {
    const photo = new Blob(['pixels'], { type: 'image/jpeg' });
    const { calls } = installImageCapture(async () => photo);
    const { track } = makeTrack();
    const result = await attemptImageCapture(track);
    expect(result).toBe(photo);
    expect(calls[0]).toEqual([]);

    const settings: PhotoSettings = { fillLightMode: 'flash' };
    const withSettings = await attemptImageCapture(track, settings);
    expect(withSettings).toBe(photo);
    expect(calls[1]).toEqual([settings]);
    expect(calls[1]?.[0]).toBe(settings);
  });
});

describe('tap to focus', () => {
  it('maps center, edges and rejects out-of-bounds taps', () => {
    const rect = { left: 10, top: 20, width: 400, height: 300 };
    const size = { width: 4000, height: 3000 };
    expect(mapTapToTrack(210, 170, rect, size)).toEqual({ x: 0.5, y: 0.5 });
    const topLeft = mapTapToTrack(10, 20, rect, size);
    expect(topLeft?.x).toBeCloseTo(0);
    expect(topLeft?.y).toBeCloseTo(0);
    const bottomRight = mapTapToTrack(410, 320, rect, size);
    expect(bottomRight?.x).toBeCloseTo(1);
    expect(bottomRight?.y).toBeCloseTo(1);
    expect(mapTapToTrack(5, 20, rect, size)).toBeNull();
    expect(mapTapToTrack(10, 400, rect, size)).toBeNull();
  });

  it('returns false when capability is absent or getCapabilities throws', async () => {
    const noCaps = makeTrack({ caps: {} });
    await expect(attemptTapToFocus(noCaps.track, { x: 0.5, y: 0.5 })).resolves.toBe(false);
    expect(noCaps.applyConstraints).not.toHaveBeenCalled();

    const focusModeOnlyManual = makeTrack({ caps: { focusMode: ['manual'] } });
    await expect(attemptTapToFocus(focusModeOnlyManual.track, { x: 0.5, y: 0.5 })).resolves.toBe(
      false,
    );

    const throwingCaps = makeTrack({
      getCapabilities: () => {
        throw new Error('boom');
      },
    });

    await expect(attemptTapToFocus(throwingCaps.track, { x: 0.5, y: 0.5 })).resolves.toBe(false);
  });

  it('applies focus constraint and returns true on resolve, false on reject', async () => {
    const supported = makeTrack({ caps: { focusMode: ['single-shot'] } });
    await expect(attemptTapToFocus(supported.track, { x: 0.25, y: 0.75 })).resolves.toBe(true);
    expect(supported.applyConstraints).toHaveBeenCalledWith({
      advanced: [
        {
          pointsOfInterest: [{ x: 0.25, y: 0.75 }],
          focusMode: 'single-shot',
        },
      ],
    });

    const poiSupported = makeTrack({ caps: { pointsOfInterest: true } });
    await expect(attemptTapToFocus(poiSupported.track, { x: 0.5, y: 0.5 })).resolves.toBe(true);

    const rejecting = makeTrack({
      caps: { focusMode: ['continuous'] },
      applyConstraints: async () => {
        throw namedError('OverconstrainedError');
      },
    });

    await expect(attemptTapToFocus(rejecting.track, { x: 0.5, y: 0.5 })).resolves.toBe(false);
  });
});

describe('zoom helpers', () => {
  it('clamps zoom to a range (non-finite -> min)', () => {
    const range = { min: 1, max: 10, step: 0.1 };
    expect(clampZoom(5, range)).toBe(5);
    expect(clampZoom(0.5, range)).toBe(1);
    expect(clampZoom(12, range)).toBe(10);
    expect(clampZoom(Number.NaN, range)).toBe(1);
  });

  it('normalizes digital zoom to 1..MAX', () => {
    expect(normalizeDigitalZoom(0.5)).toBe(1);
    expect(normalizeDigitalZoom(2.5)).toBe(2.5);
    expect(normalizeDigitalZoom(99)).toBe(MAX_DIGITAL_ZOOM);
    expect(normalizeDigitalZoom(Number.NaN)).toBe(1);
    expect(normalizeDigitalZoom(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('maps pinch scale relative to the start zoom', () => {
    expect(mapPinchToDigitalZoom(2, 1.5)).toBe(3);
    expect(mapPinchToDigitalZoom(3, 2)).toBe(MAX_DIGITAL_ZOOM);
    expect(mapPinchToDigitalZoom(1, 0.5)).toBe(1);
    expect(mapPinchToDigitalZoom(2, Number.NaN)).toBe(2);
  });

  it('delegates native zoom with clamping and rejects unsupported caps', async () => {
    const { track, applyConstraints } = makeTrack({
      caps: { zoom: { min: 1, max: 5, step: 0.1 } },
      settings: { zoom: 5 },
    });

    await expect(applyNativeZoom(track, 99)).resolves.toBe(true);
    expect(applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 5 }] });

    const unsupported = makeTrack({ caps: {} });
    await expect(applyNativeZoom(unsupported.track, 2)).resolves.toBe(false);
    expect(unsupported.applyConstraints).not.toHaveBeenCalled();
  });
});
