/** Tap-to-focus coordinate mapping and best-effort focus constraint application. */

export function mapTapToTrack(
  clientX: number,
  clientY: number,
  videoRect: { left: number; top: number; width: number; height: number },
  videoSize: { width: number; height: number },
): { x: number; y: number } | null {
  const { left, top, width, height } = videoRect;
  const { width: videoW, height: videoH } = videoSize;
  if (
    !(width > 0) ||
    !(height > 0) ||
    !(videoW > 0) ||
    !(videoH > 0) ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY)
  ) {
    return null;
  }

  // Content box preserves the video's aspect inside the displayed rect
  // (letterboxed if aspects differ; equal to the rect when they match).
  const scale = Math.min(width / videoW, height / videoH);
  const contentW = videoW * scale;
  const contentH = videoH * scale;
  const contentLeft = left + (width - contentW) / 2;
  const contentTop = top + (height - contentH) / 2;

  if (
    clientX < contentLeft ||
    clientX > contentLeft + contentW ||
    clientY < contentTop ||
    clientY > contentTop + contentH
  ) {
    return null;
  }

  const x = (clientX - contentLeft) / contentW;
  const y = (clientY - contentTop) / contentH;
  return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
}

interface FocusCapabilities {
  focusMode?: string[];
  pointsOfInterest?: boolean;
}

function supportsTapToFocus(caps: FocusCapabilities | null): boolean {
  if (!caps) return false;
  if (caps.pointsOfInterest === true) return true;
  const modes = caps.focusMode;
  return Array.isArray(modes) && (modes.includes('single-shot') || modes.includes('continuous'));
}

export async function attemptTapToFocus(
  track: MediaStreamTrack,
  point: { x: number; y: number },
): Promise<boolean> {
  let caps: FocusCapabilities | null = null;
  try {
    if (typeof track.getCapabilities !== 'function') return false;
    const raw = track.getCapabilities();
    caps = raw && typeof raw === 'object' ? (raw as FocusCapabilities) : null;
  } catch {
    return false;
  }

  if (!supportsTapToFocus(caps)) return false;

  const x = Number.isFinite(point.x) ? Math.min(1, Math.max(0, point.x)) : 0.5;
  const y = Number.isFinite(point.y) ? Math.min(1, Math.max(0, point.y)) : 0.5;

  try {
    const constraints: unknown = {
      advanced: [
        {
          pointsOfInterest: [{ x, y }],
          focusMode: 'single-shot',
        },
      ],
    };
    const typedConstraints = constraints as MediaTrackConstraints;
    await track.applyConstraints(typedConstraints);
    return true;
  } catch {
    return false;
  }
}
