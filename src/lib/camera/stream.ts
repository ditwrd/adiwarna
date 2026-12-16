/** Camera stream lifecycle: support checks, constraint fallback, preview readiness, wake lock. */

import { isCallable } from './capabilities';

export type CameraErrorCode =
  | 'insecure-context'
  | 'unsupported'
  | 'denied'
  | 'not-found'
  | 'busy'
  | 'overconstrained'
  | 'unknown';

const CAMERA_ERROR_MESSAGES: Record<CameraErrorCode, string> = {
  'insecure-context': 'Camera needs a secure connection (HTTPS or localhost).',
  unsupported: 'This browser does not support camera access.',
  denied:
    'Camera permission was denied. Allow camera access in your browser settings, then try again.',
  'not-found': 'No camera was found on this device.',
  busy: 'The camera is busy or unavailable. Close other apps using it and try again.',
  overconstrained: 'This camera could not be opened with the requested settings.',
  unknown: 'The camera could not be opened. Please try again.',
};

export class CameraError extends Error {
  readonly code: CameraErrorCode;

  constructor(code: CameraErrorCode, message?: string) {
    super(message ?? CAMERA_ERROR_MESSAGES[code]);
    this.name = 'CameraError';
    this.code = code;
  }
}

export interface CameraSupportResult {
  ok: boolean;
  reason?: CameraErrorCode;
  message?: string;
}

export function checkCameraSupport(): CameraSupportResult {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    return {
      ok: false,
      reason: 'insecure-context',
      message: CAMERA_ERROR_MESSAGES['insecure-context'],
    };
  }

  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    !isCallable(navigator.mediaDevices.getUserMedia)
  ) {
    return {
      ok: false,
      reason: 'unsupported',
      message: CAMERA_ERROR_MESSAGES.unsupported,
    };
  }

  return { ok: true };
}

function errorName<T>(error: T): string {
  if (error === null || error === undefined || isCallable(error)) return '';

  const boxed = Object(error);

  if (!('name' in boxed)) return '';

  const name = boxed.name;

  return String(name) === name ? String(name) : '';
}

export function classifyCameraError<T>(error: T): CameraErrorCode {
  switch (errorName(error)) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'not-found';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'busy';
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'overconstrained';
    default:
      return 'unknown';
  }
}

export type CameraFacingMode = 'environment' | 'user';

export function buildConstraintFallbacks(
  facingMode: CameraFacingMode = 'environment',
): MediaStreamConstraints[] {
  return [
    {
      audio: false,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 60, max: 60 },
      },
    },
    {
      audio: false,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    },
    {
      audio: false,
      video: true,
    },
  ];
}

export const CONSTRAINT_FALLBACKS: MediaStreamConstraints[] =
  buildConstraintFallbacks('environment');

export async function openCameraStream(
  mediaDevices?: Pick<MediaDevices, 'getUserMedia'>,
  facingMode: CameraFacingMode = 'environment',
): Promise<MediaStream> {
  const devices =
    mediaDevices ?? (typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined);

  if (!devices || !isCallable(devices.getUserMedia)) {
    throw new CameraError('unsupported');
  }

  let lastCode: CameraErrorCode = 'overconstrained';
  const fallbacks = buildConstraintFallbacks(facingMode);

  for (const constraints of fallbacks) {
    try {
      // oxlint-disable-next-line eslint/no-await-in-loop -- fallbacks must be tried in order
      return await devices.getUserMedia(constraints);
    } catch (error) {
      const code = classifyCameraError(error);
      lastCode = code;

      if (code === 'overconstrained') {
        continue;
      }

      throw new CameraError(code);
    }
  }

  throw new CameraError(lastCode, CAMERA_ERROR_MESSAGES[lastCode]);
}

export function stopStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;

  try {
    for (const track of stream.getTracks()) {
      try {
        track.stop();
      } catch {
        // Ignore individual track stop failures.
      }
    }
  } catch {
    // Ignore malformed stream objects.
  }
}

export function waitForVideoReady(
  video: HTMLVideoElement,
  stream?: MediaStream,
): Promise<{ width: number; height: number }> {
  if (stream) {
    try {
      video.srcObject = stream;
    } catch (error) {
      return Promise.reject(error);
    }
  }

  const { promise, resolve, reject } = Promise.withResolvers<{ width: number; height: number }>();
  let settled = false;
  let rafHandle = 0;
  let frameHandle: number | null = null;

  const hasVideoFrameCallback = 'requestVideoFrameCallback' in video;
  const hasCancelFrameCallback = 'cancelVideoFrameCallback' in video;

  const cleanup = () => {
    clearTimeout(timer);
    video.removeEventListener('loadedmetadata', onMetadata);
    video.removeEventListener('loadeddata', onFrame);
    video.removeEventListener('error', onError);

    if (rafHandle && isCallable(globalThis.cancelAnimationFrame)) {
      globalThis.cancelAnimationFrame(rafHandle);
    }

    if (
      frameHandle !== null &&
      hasCancelFrameCallback &&
      isCallable(video.cancelVideoFrameCallback)
    ) {
      video.cancelVideoFrameCallback(frameHandle);
    }
  };

  const fail = (error: Error | null) => {
    if (settled) return;
    settled = true;
    cleanup();
    reject(error ?? new Error('Video preview failed to start.'));
  };

  const finish = () => {
    if (settled) return;
    const width = video.videoWidth;
    const height = video.videoHeight;

    if (!(width > 0 && height > 0)) return;
    settled = true;
    cleanup();
    resolve({ width, height });
  };

  const waitForFrame = () => {
    if (settled) return;

    if (video.videoWidth > 0 && video.videoHeight > 0) {
      finish();

      return;
    }

    if (hasVideoFrameCallback && isCallable(video.requestVideoFrameCallback)) {
      frameHandle = video.requestVideoFrameCallback(() => {
        frameHandle = null;
        finish();

        if (!settled) waitForFrame();
      });
    } else if (isCallable(globalThis.requestAnimationFrame)) {
      rafHandle = globalThis.requestAnimationFrame(() => {
        rafHandle = 0;
        waitForFrame();
      });
    } else {
      finish();
    }
  };

  const onMetadata = () => {
    waitForFrame();
  };

  const onFrame = () => {
    finish();
  };

  const onError = () => {
    fail(new Error('Video preview failed to start.'));
  };

  const timer = setTimeout(() => {
    fail(new Error('Timed out waiting for the camera preview.'));
  }, 10000);

  video.addEventListener('loadedmetadata', onMetadata);
  video.addEventListener('loadeddata', onFrame);
  video.addEventListener('error', onError);

  try {
    const playResult = video.play();

    if (playResult && isCallable(playResult.catch)) {
      playResult.catch((reason) => {
        fail(reason instanceof Error ? reason : null);
      });
    }
  } catch (error) {
    fail(error instanceof Error ? error : null);

    return promise;
  }

  if (video.readyState >= 1 && video.videoWidth > 0 && video.videoHeight > 0) {
    finish();
  } else {
    waitForFrame();
  }

  return promise;
}

export function isStandalone(): boolean {
  try {
    if (typeof window !== 'undefined' && isCallable(window.matchMedia)) {
      if (window.matchMedia('(display-mode: standalone)').matches) return true;
    }

    if (typeof navigator !== 'undefined' && 'standalone' in navigator) {
      if (navigator.standalone === true) return true;
    }
  } catch {
    // Fall through to false.
  }

  return false;
}

interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinel>;
}

function getWakeLock(): WakeLockLike | null {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return null;
  const candidate = navigator.wakeLock;

  if (candidate === undefined || candidate === null) return null;

  if (!isCallable(candidate.request)) return null;

  return candidate;
}

export async function requestScreenWakeLock(): Promise<WakeLockSentinel | null> {
  try {
    const wakeLock = getWakeLock();

    if (!wakeLock) return null;

    return await wakeLock.request('screen');
  } catch {
    return null;
  }
}

export function releaseScreenWakeLock(sentinel: WakeLockSentinel | null | undefined): void {
  try {
    if (!sentinel) return;
    const result = sentinel.release();

    if (result && isCallable(result.catch)) {
      result.catch(() => undefined);
    }
  } catch {
    // Ignore wake lock release failures.
  }
}
