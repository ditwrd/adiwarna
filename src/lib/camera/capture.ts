/** Photo capture: ImageCapture with canvas fallback, crop/zoom/mirror and optional overlay burn-in. */

import { readSettings } from './capabilities';

export interface CaptureOptions {
  aspectRatio: number;
  facingMode?: string;
  saveMirrored?: boolean;
  digitalZoom?: number;
  burnOverlaySvg?: string | null;
  maxLongEdge?: number;
  jpegQuality?: number;
}

export interface CaptureResult {
  blob: Blob;
  width: number;
  height: number;
  source: 'image-capture' | 'canvas';
}

const DEFAULT_MAX_LONG_EDGE = 4096;
const DEFAULT_JPEG_QUALITY = 0.92;

export function computeSourceRect(
  srcW: number,
  srcH: number,
  targetAspect: number,
  digitalZoom = 1,
): { sx: number; sy: number; sw: number; sh: number } {
  if (!(srcW > 0) || !(srcH > 0)) {
    return { sx: 0, sy: 0, sw: 0, sh: 0 };
  }
  const aspect = targetAspect > 0 && Number.isFinite(targetAspect) ? targetAspect : srcW / srcH;
  const zoom = Number.isFinite(digitalZoom) && digitalZoom > 1 ? digitalZoom : 1;

  let baseW: number;
  let baseH: number;
  if (srcW / srcH > aspect) {
    baseH = srcH;
    baseW = srcH * aspect;
  } else {
    baseW = srcW;
    baseH = srcW / aspect;
  }

  const sw = baseW / zoom;
  const sh = baseH / zoom;
  const sx = (srcW - sw) / 2;
  const sy = (srcH - sh) / 2;
  return { sx, sy, sw, sh };
}

export function chooseCapturePath(opts: {
  hasImageCapture: boolean;
  takePhotoAvailable: boolean;
}): 'image-capture' | 'canvas' {
  return opts.hasImageCapture && opts.takePhotoAvailable ? 'image-capture' : 'canvas';
}

function isTakePhotoAvailable(): boolean {
  if (typeof ImageCapture !== 'function') return false;
  const proto: { takePhoto?: unknown } | undefined =
    typeof ImageCapture.prototype === 'object' ? ImageCapture.prototype : undefined;
  return !!proto && typeof proto.takePhoto === 'function';
}

export async function attemptImageCapture(
  track: MediaStreamTrack,
  photoSettings?: PhotoSettings,
): Promise<Blob | null> {
  if (typeof ImageCapture !== 'function' || !isTakePhotoAvailable()) return null;
  try {
    const capture = new ImageCapture(track);
    const blob = photoSettings ? await capture.takePhoto(photoSettings) : await capture.takePhoto();
    if (blob && typeof blob === 'object' && typeof blob.size === 'number') {
      return blob;
    }
    return null;
  } catch {
    return null;
  }
}

function renderCanvas(
  video: HTMLVideoElement,
  bitmap: ImageBitmap | null,
  rect: { sx: number; sy: number; sw: number; sh: number },
  outW: number,
  outH: number,
  mirror: boolean,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available.');

  try {
    if (mirror) {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    if (bitmap) {
      ctx.drawImage(bitmap, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, outW, outH);
    } else {
      ctx.drawImage(video, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, outW, outH);
    }
  } catch (error) {
    throw new Error(
      error instanceof Error ? error.message : 'Could not draw the camera frame to canvas.',
      { cause: error },
    );
  }
  return canvas;
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const { promise, resolve, reject } = Promise.withResolvers<Blob>();
  try {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode the captured photo.'));
      },
      'image/jpeg',
      quality,
    );
  } catch (error) {
    reject(error instanceof Error ? error : new Error('Could not encode the captured photo.'));
  }
  return promise;
}

async function burnOverlay(
  canvas: HTMLCanvasElement,
  svg: string,
  width: number,
  height: number,
): Promise<void> {
  let url = '';
  try {
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    url = URL.createObjectURL(blob);
    const img = new Image();
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => reject(new Error('Overlay image failed to load.')), {
      once: true,
    });
    img.src = url;
    await promise;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not available.');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(img, 0, 0, width, height);
    ctx.restore();
  } catch {
    throw new Error('Could not render overlay burn-in');
  } finally {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revoke failures.
      }
    }
  }
}

function closeBitmap(bitmap: ImageBitmap | null): void {
  if (!bitmap) return;
  try {
    if (typeof bitmap.close === 'function') bitmap.close();
  } catch {
    // Ignore bitmap close failures.
  }
}

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export async function captureFrame(
  video: HTMLVideoElement,
  track: MediaStreamTrack | null,
  options: CaptureOptions,
): Promise<CaptureResult> {
  const settings = track ? readSettings(track) : {};
  const srcW = video.videoWidth > 0 ? video.videoWidth : (settings.width ?? 0);
  const srcH = video.videoHeight > 0 ? video.videoHeight : (settings.height ?? 0);
  if (!(srcW > 0) || !(srcH > 0)) {
    throw new Error('Camera frame is not ready.');
  }

  const targetAspect =
    Number.isFinite(options.aspectRatio) && options.aspectRatio > 0
      ? options.aspectRatio
      : srcW / srcH;
  const zoom =
    options.digitalZoom !== undefined &&
    Number.isFinite(options.digitalZoom) &&
    options.digitalZoom > 1
      ? options.digitalZoom
      : 1;
  const maxLongEdge = positiveOr(options.maxLongEdge, DEFAULT_MAX_LONG_EDGE);
  const quality =
    typeof options.jpegQuality === 'number' &&
    Number.isFinite(options.jpegQuality) &&
    options.jpegQuality > 0 &&
    options.jpegQuality <= 1
      ? options.jpegQuality
      : DEFAULT_JPEG_QUALITY;
  const mirror = options.facingMode === 'user' && options.saveMirrored === true;

  const videoRect = computeSourceRect(srcW, srcH, targetAspect, zoom);
  const scale = Math.min(1, maxLongEdge / Math.max(videoRect.sw, videoRect.sh));
  const outW = Math.max(1, Math.round(videoRect.sw * scale));
  const outH = Math.max(1, Math.round(videoRect.sh * scale));

  let source: CaptureResult['source'] = 'canvas';
  let bitmap: ImageBitmap | null = null;

  if (
    track &&
    chooseCapturePath({
      hasImageCapture: typeof ImageCapture === 'function',
      takePhotoAvailable: isTakePhotoAvailable(),
    }) === 'image-capture'
  ) {
    const blob = await attemptImageCapture(track);
    if (blob) {
      try {
        bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        if (bitmap.width > 0 && bitmap.height > 0) {
          source = 'image-capture';
        } else {
          closeBitmap(bitmap);
          bitmap = null;
        }
      } catch {
        bitmap = null;
      }
    }
  }

  try {
    let canvas: HTMLCanvasElement | null = null;
    try {
      if (bitmap) {
        const bitmapRect = computeSourceRect(bitmap.width, bitmap.height, targetAspect, zoom);
        canvas = renderCanvas(video, bitmap, bitmapRect, outW, outH, mirror);
      } else {
        canvas = renderCanvas(video, null, videoRect, outW, outH, mirror);
      }
    } catch {
      if (bitmap) {
        closeBitmap(bitmap);
        bitmap = null;
        source = 'canvas';
        try {
          canvas = renderCanvas(video, null, videoRect, outW, outH, mirror);
        } catch {
          throw new Error('Could not capture the camera frame.');
        }
      } else {
        throw new Error('Could not capture the camera frame.');
      }
    }

    if (!canvas) {
      throw new Error('Could not capture the camera frame.');
    }

    if (options.burnOverlaySvg) {
      await burnOverlay(canvas, options.burnOverlaySvg, outW, outH);
    }

    const blob = await canvasToJpeg(canvas, quality);
    return { blob, width: outW, height: outH, source };
  } finally {
    closeBitmap(bitmap);
  }
}
