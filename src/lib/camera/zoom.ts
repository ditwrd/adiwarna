/** Zoom math and native zoom constraint application. */

import {
  applyZoomConstraint,
  getZoomRange,
  probeTrackCapabilities,
  type ZoomRange,
} from './capabilities';

export const MAX_DIGITAL_ZOOM = 4;
export const MIN_DIGITAL_ZOOM = 1;

export function clampZoom(value: number, range: ZoomRange): number {
  if (!Number.isFinite(value)) return range.min;

  if (value < range.min) return range.min;

  if (value > range.max) return range.max;

  return value;
}

export function normalizeDigitalZoom(value: number): number {
  if (!Number.isFinite(value)) return MIN_DIGITAL_ZOOM;

  if (value < MIN_DIGITAL_ZOOM) return MIN_DIGITAL_ZOOM;

  if (value > MAX_DIGITAL_ZOOM) return MAX_DIGITAL_ZOOM;

  return value;
}

export function mapPinchToDigitalZoom(startZoom: number, scaleFactor: number): number {
  if (!Number.isFinite(scaleFactor) || scaleFactor <= 0) {
    return normalizeDigitalZoom(startZoom);
  }

  return normalizeDigitalZoom(normalizeDigitalZoom(startZoom) * scaleFactor);
}

export async function applyNativeZoom(
  track: MediaStreamTrack,
  value: number,
  caps?: Partial<MediaTrackCapabilities> | null,
): Promise<boolean> {
  const effectiveCaps = caps === undefined ? probeTrackCapabilities(track) : caps;
  const range = getZoomRange(effectiveCaps);

  if (!range) return false;

  return applyZoomConstraint(track, clampZoom(value, range));
}
