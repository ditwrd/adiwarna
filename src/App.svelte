<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import Viewfinder from './components/Viewfinder.svelte';
  import TemplatePicker from './components/TemplatePicker.svelte';
  import PreviewSheet, { type PreviewData } from './components/PreviewSheet.svelte';
  import Onboarding from './components/Onboarding.svelte';
  import HelpSheet from './components/HelpSheet.svelte';
  import TextGuide from './components/TextGuide.svelte';
  import PracticePhoto from './components/PracticePhoto.svelte';
  import ControlsSheet from './components/ControlsSheet.svelte';
  import GallerySheet from './components/GallerySheet.svelte';

  import { templates, getTemplate } from './templates';
  import type { OutputAspect, OverlayTemplate } from './lib/overlay/types';
  import { aspectRatio } from './lib/overlay/geometry';
  import { renderOverlaySvg } from './lib/overlay/render-svg';

  import {
    CameraError,
    checkCameraSupport,
    classifyCameraError,
    isStandalone,
    openCameraStream,
    releaseScreenWakeLock,
    requestScreenWakeLock,
    stopStream,
    waitForVideoReady,
  } from './lib/camera/stream';
  import type { CameraErrorCode, CameraFacingMode } from './lib/camera/stream';
  import {
    applyExposure,
    applyTorch,
    deriveCapabilities,
    getExposureRange,
    getZoomRange,
    probePhotoCapabilities,
    probeTrackCapabilities,
    readSettings,
  } from './lib/camera/capabilities';
  import type {
    CameraCapabilities,
    ExposureRange,
    ExtendedTrackCapabilities,
    ZoomRange,
  } from './lib/camera/capabilities';
  import { applyNativeZoom, clampZoom, normalizeDigitalZoom } from './lib/camera/zoom';
  import { captureFrame } from './lib/camera/capture';
  import { attemptTapToFocus } from './lib/camera/focus';

  import { isOutputAspect, loadSettings, resetSettings, saveSettings } from './lib/storage/settings';
  import type { Settings } from './lib/storage/settings';
  import { isGalleryAvailable } from './lib/storage/gallery';
  import { initPwa } from './lib/pwa';
  import type { PwaController } from './lib/pwa';

  type Mode = 'idle' | 'camera' | 'error';

  type AltView = 'none' | 'text-guide' | 'practice';

  type StopReason = 'user' | 'hidden' | 'pagehide' | 'update' | 'navigate' | 'teardown';

  interface ErrorState {
    code: CameraErrorCode;
    message: string;
  }

  interface TrackConfig {
    caps: CameraCapabilities;
    trackCaps: ExtendedTrackCapabilities;
    zoomRange: ZoomRange | null;
    exposureRange: ExposureRange | null;
    torchSupported: boolean;
    exposureSupported: boolean;
    negotiatedResolution: string;
    nativeZoom: number;
    exposureEv: number;
  }

  const EMPTY_CAPS: CameraCapabilities = {
    torch: false,
    zoom: false,
    focus: false,
    exposure: false,
    imageCapture: false,
    wakeLock: false,
    share: false,
  };

  const FALLBACK_ERROR: ErrorState = {
    code: 'unknown',
    message: 'The camera could not be opened. Please try again.',
  };

  const ERROR_COPY: Record<CameraErrorCode, { title: string; steps: string[] }> = {
    'insecure-context': {
      title: 'Camera needs a secure connection',
      steps: [
        'Open this page over HTTPS or on localhost.',
        'Reload the page after switching to a secure address, then tap Retry camera.',
      ],
    },
    unsupported: {
      title: 'This browser cannot open the camera',
      steps: [
        'Try the latest Safari, Chrome, Edge, or Firefox on a device with a camera.',
        'If you are in an in-app browser, open the page in your main browser instead.',
      ],
    },
    denied: {
      title: 'Camera permission was denied',
      steps: [
        'Allow camera access for this site in your browser settings.',
        'On iPhone, check Settings → Safari → Camera, or the Camera switch for this site.',
        'Reload the page, then tap Retry camera.',
      ],
    },
    'not-found': {
      title: 'No camera found',
      steps: [
        'Check that a camera is connected and not covered by a privacy shutter.',
        'Close other apps that may be using the camera and try again.',
      ],
    },
    busy: {
      title: 'The camera is busy',
      steps: [
        'Close other apps or tabs that are using the camera.',
        'Wait a moment and tap Retry camera.',
      ],
    },
    overconstrained: {
      title: 'The camera could not start with the requested settings',
      steps: [
        'Tap Retry camera. The app falls back to lower camera settings automatically.',
        'If it still fails, close and reopen the page.',
      ],
    },
    unknown: {
      title: 'The camera could not be opened',
      steps: ['Tap Retry camera.', 'If the problem continues, reload the page or try another browser.'],
    },
  };

  function loadInitialSettings(): Settings {
    const loaded = loadSettings();

    if (!getTemplate(loaded.templateId)) {
      const fallback = templates[0];

      if (fallback) loaded.templateId = fallback.id;
    }

    return loaded;
  }

  let settings = $state<Settings>(loadInitialSettings());
  let showOnboarding = $state(!settings.onboardingSeen);

  let mode = $state<Mode>('idle');
  let altView = $state<AltView>('none');
  let starting = $state(false);
  let errorState = $state<ErrorState | null>(null);
  let resumeHint = $state(false);
  let needRefresh = $state(false);
  let toastMessage = $state('');

  let cameraStream = $state<MediaStream | null>(null);
  let track = $state<MediaStreamTrack | null>(null);
  let videoEl: HTMLVideoElement | null = null;
  let videoSize = $state({ width: 0, height: 0 });
  let facingMode = $state<CameraFacingMode>('environment');
  let caps = $state<CameraCapabilities>({ ...EMPTY_CAPS });
  let trackCaps = $state<ExtendedTrackCapabilities | null>(null);
  let zoomRange = $state<ZoomRange | null>(null);
  let exposureRange = $state<ExposureRange | null>(null);
  let nativeZoom = $state(1);
  let digitalZoom = $state(1);
  let exposureEv = $state(0);
  let torchOn = $state(false);
  let torchSupported = $state(false);
  let exposureSupported = $state(false);
  let videoInputCount = $state<number | null>(null);
  let negotiatedResolution = $state('');
  let flipH = $state(false);
  let flipV = $state(false);

  let preview = $state<PreviewData | null>(null);
  let captureBusy = $state(false);

  let showPicker = $state(false);
  let showControls = $state(false);
  let showHelp = $state(false);
  let showGallery = $state(false);
  let practiceInitialFile = $state<File | null>(null);

  let wakeLock: WakeLockSentinel | null = null;
  let pwa: PwaController | null = null;
  let cameraToken = 0;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let lastFocusId: string | null = null;
  let pinchBase = 1;
  let pendingNativeZoom: number | null = null;
  let zoomApplyInFlight = false;
  let exposureSeq = 0;

  const standalone = isStandalone();
  const galleryAvailable = isGalleryAvailable();

  const activeTemplate = $derived(getTemplate(settings.templateId) ?? templates[0]);
  const shownError = $derived(errorState ?? FALLBACK_ERROR);

  const videoAspect = $derived(
    videoSize.width > 0 && videoSize.height > 0 ? videoSize.width / videoSize.height : 4 / 3,
  );

  function aspectNumber(aspect: OutputAspect, fallback: number): number {
    if (aspect === 'auto') return fallback;

    try {
      return aspectRatio(aspect);
    } catch {
      return fallback;
    }
  }

  const effectiveNumericAspect = $derived(aspectNumber(settings.aspect, videoAspect));

  const effectiveAspectString = $derived(
    settings.aspect === 'auto'
      ? videoSize.width > 0 && videoSize.height > 0
        ? `${videoSize.width}:${videoSize.height}`
        : '4:3'
      : settings.aspect,
  );

  const usingDigitalZoom = $derived(!(caps.zoom && zoomRange !== null));
  const showFlip = $derived(videoInputCount === null || videoInputCount >= 2);

  $effect(() => {
    saveSettings({
      templateId: settings.templateId,
      overlayVisible: settings.overlayVisible,
      opacity: settings.opacity,
      aspect: settings.aspect,
      coachMode: settings.coachMode,
      onboardingSeen: settings.onboardingSeen,
      burnOverlay: settings.burnOverlay,
      saveMirrored: settings.saveMirrored,
    });
  });

  function showToast(message: string, ms = 3200) {
    toastMessage = message;

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage = '';
      toastTimer = undefined;
    }, ms);
  }

  async function focusTestId(id: string | null) {
    if (!id) return;
    await tick();
    const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    el?.focus();
  }

  function closeAllSheets() {
    showPicker = false;
    showControls = false;
    showHelp = false;
    showGallery = false;
  }

  function openPicker() {
    lastFocusId = 'template-chip';
    closeAllSheets();
    showPicker = true;
  }

  function closePicker() {
    showPicker = false;
    void focusTestId(lastFocusId ?? 'template-chip');
  }

  function openControls() {
    lastFocusId = 'controls-toggle';
    closeAllSheets();
    showControls = true;
  }

  function closeControls() {
    showControls = false;
    void focusTestId(lastFocusId ?? 'controls-toggle');
  }

  function openHelp(target: string = 'help-button') {
    lastFocusId = target;
    closeAllSheets();
    showHelp = true;
  }

  function closeHelp() {
    showHelp = false;
    void focusTestId(lastFocusId ?? 'help-button');
  }

  function openGallery() {
    lastFocusId = 'controls-toggle';
    closeAllSheets();
    showGallery = true;
  }

  function closeGallery() {
    showGallery = false;
    void focusTestId(lastFocusId ?? 'controls-toggle');
  }

  function replayOnboarding() {
    closeAllSheets();
    showOnboarding = true;
  }

  function onboardingSkip() {
    settings.onboardingSeen = true;
    showOnboarding = false;
  }

  function onboardingNext() {
    settings.onboardingSeen = true;
  }

  function onboardingDone() {
    settings.onboardingSeen = true;
    showOnboarding = false;
  }

  function closePreview() {
    const current = preview;

    if (!current) return;
    preview = null;

    try {
      URL.revokeObjectURL(current.url);
    } catch {
      // Ignore revoke failures.
    }
  }

  async function retakePhoto() {
    closePreview();
    await tick();
    await focusTestId('shutter');
  }

  async function probeTrackConfig(
    videoTrack: MediaStreamTrack,
    dims: { width: number; height: number },
  ): Promise<TrackConfig> {
    const rawCaps = probeTrackCapabilities(videoTrack);
    const photoCaps = await probePhotoCapabilities(videoTrack);
    const derived = deriveCapabilities(rawCaps, photoCaps);
    const zoom = getZoomRange(rawCaps);
    const exposure = getExposureRange(rawCaps);
    const read = readSettings(videoTrack);
    const width = dims.width > 0 ? dims.width : (read.width ?? 0);
    const height = dims.height > 0 ? dims.height : (read.height ?? 0);
    const resolution = width > 0 && height > 0 ? `${width}x${height}` : 'Unknown';

    const initialZoom =
      zoom !== null
        ? read.zoom !== undefined
          ? clampZoom(read.zoom, zoom)
          : zoom.min
        : 1;

    const initialExposure =
      exposure !== null && read.exposureCompensation !== undefined
        ? read.exposureCompensation
        : 0;

    return {
      caps: derived,
      trackCaps: rawCaps,
      zoomRange: zoom,
      exposureRange: exposure,
      torchSupported: derived.torch,
      exposureSupported: derived.exposure && exposure !== null,
      negotiatedResolution: resolution,
      nativeZoom: initialZoom,
      exposureEv: initialExposure,
    };
  }

  function applyTrackConfig(config: TrackConfig) {
    caps = config.caps;
    trackCaps = config.trackCaps;
    zoomRange = config.zoomRange;
    exposureRange = config.exposureRange;
    torchSupported = config.torchSupported;
    exposureSupported = config.exposureSupported;
    negotiatedResolution = config.negotiatedResolution;
    nativeZoom = config.nativeZoom;
    exposureEv = config.exposureEv;
    digitalZoom = 1;
    pendingNativeZoom = null;
    zoomApplyInFlight = false;
  }

  async function refreshVideoInputCount(token: number) {
    try {
      const devices = await navigator.mediaDevices?.enumerateDevices?.();

      if (token !== cameraToken) return;

      if (!devices) {
        videoInputCount = null;

        return;
      }

      const count = devices.filter((device) => device.kind === 'videoinput').length;
      videoInputCount = count > 0 ? count : null;
    } catch {
      if (token === cameraToken) videoInputCount = null;
    }
  }

  function stopCamera(reason: StopReason = 'user') {
    cameraToken += 1;
    starting = false;
    const activeTrack = track;

    if (activeTrack && torchOn) {
      void applyTorch(activeTrack, false).catch(() => undefined);
    }

    if (wakeLock) {
      releaseScreenWakeLock(wakeLock);
      wakeLock = null;
    }

    if (cameraStream) stopStream(cameraStream);

    if (videoEl) {
      try {
        videoEl.srcObject = null;
      } catch {
        // Ignore srcObject reset failures.
      }

      videoEl = null;
    }

    cameraStream = null;
    track = null;
    videoSize = { width: 0, height: 0 };
    caps = { ...EMPTY_CAPS };
    trackCaps = null;
    zoomRange = null;
    exposureRange = null;
    nativeZoom = 1;
    digitalZoom = 1;
    exposureEv = 0;
    torchOn = false;
    torchSupported = false;
    exposureSupported = false;
    videoInputCount = null;
    negotiatedResolution = '';
    pendingNativeZoom = null;
    zoomApplyInFlight = false;
    captureBusy = false;
    facingMode = 'environment';
    closeAllSheets();
    closePreview();
    mode = 'idle';
    resumeHint = reason === 'hidden' || reason === 'pagehide';
  }

  async function startCamera() {
    if (starting) return;
    const support = checkCameraSupport();

    if (!support.ok) {
      errorState = {
        code: support.reason ?? 'unsupported',
        message: support.message ?? 'Camera is not available on this device.',
      };
      mode = 'error';

      return;
    }

    const token = ++cameraToken;
    starting = true;
    resumeHint = false;
    errorState = null;

    try {
      const stream = await openCameraStream(undefined, facingMode);

      if (token !== cameraToken) {
        stopStream(stream);

        return;
      }

      cameraStream = stream;
      mode = 'camera';
      await tick();
      const video = document.querySelector<HTMLVideoElement>('[data-testid="viewfinder-video"]');

      if (!video) throw new CameraError('unknown', 'The camera preview could not be prepared.');
      videoEl = video;
      const dims = await waitForVideoReady(video, stream);

      if (token !== cameraToken) {
        stopStream(stream);

        return;
      }

      const videoTrack = stream.getVideoTracks()[0];

      if (!videoTrack) throw new CameraError('not-found', 'The camera stream has no video track.');
      const config = await probeTrackConfig(videoTrack, dims);

      if (token !== cameraToken) return;
      track = videoTrack;
      videoSize = { width: dims.width, height: dims.height };
      applyTrackConfig(config);
      torchOn = false;

      const sentinel = await requestScreenWakeLock();

      if (token === cameraToken) {
        if (wakeLock) releaseScreenWakeLock(wakeLock);
        wakeLock = sentinel;
      } else {
        releaseScreenWakeLock(sentinel);
      }

      await refreshVideoInputCount(token);
    } catch (error) {
      if (token !== cameraToken) return;

      if (cameraStream) stopStream(cameraStream);
      cameraStream = null;
      track = null;
      videoSize = { width: 0, height: 0 };

      if (wakeLock) {
        releaseScreenWakeLock(wakeLock);
        wakeLock = null;
      }

      if (videoEl) {
        try {
          videoEl.srcObject = null;
        } catch {
          // Ignore srcObject reset failures.
        }

        videoEl = null;
      }

      mode = 'error';
      const code = error instanceof CameraError ? error.code : classifyCameraError(error);

      const message =
        error instanceof CameraError
          ? error.message
          : error instanceof Error && error.message
            ? error.message
            : 'The camera could not be opened. Please try again.';

      errorState = { code, message };
    } finally {
      starting = false;
    }
  }

  async function flipCamera() {
    if (mode !== 'camera' || starting) return;
    const token = cameraToken;
    const oldStream = cameraStream;
    const oldTrack = track;
    const nextFacing: CameraFacingMode = facingMode === 'user' ? 'environment' : 'user';

    try {
      const newStream = await openCameraStream(undefined, nextFacing);

      if (token !== cameraToken || mode !== 'camera') {
        stopStream(newStream);

        return;
      }

      const video =
        videoEl ?? document.querySelector<HTMLVideoElement>('[data-testid="viewfinder-video"]');

      if (!video) {
        stopStream(newStream);
        showToast('Could not switch camera. Try again.');

        return;
      }

      videoEl = video;

      let dims: { width: number; height: number };

      try {
        dims = await waitForVideoReady(video, newStream);
      } catch {
        if (token === cameraToken) {
          try {
            if (oldStream) {
              video.srcObject = oldStream;
              void video.play().catch(() => undefined);
            }
          } catch {
            // Ignore restore failures.
          }

          stopStream(newStream);
          showToast('Could not switch camera. Try again.');
        } else {
          stopStream(newStream);
        }

        return;
      }

      if (token !== cameraToken || mode !== 'camera') {
        stopStream(newStream);

        return;
      }

      const newTrack = newStream.getVideoTracks()[0];

      if (!newTrack) {
        stopStream(newStream);

        try {
          if (oldStream) {
            video.srcObject = oldStream;
            void video.play().catch(() => undefined);
          }
        } catch {
          // Ignore restore failures.
        }

        showToast('Could not switch camera. Try again.');

        return;
      }

      const config = await probeTrackConfig(newTrack, dims);

      if (token !== cameraToken || mode !== 'camera') {
        stopStream(newStream);

        return;
      }

      if (oldTrack && torchOn) {
        try {
          await applyTorch(oldTrack, false);
        } catch {
          // Ignore torch release failures.
        }
      }

      if (oldStream) stopStream(oldStream);

      cameraStream = newStream;
      track = newTrack;
      facingMode = nextFacing;
      videoSize = { width: dims.width, height: dims.height };
      torchOn = false;
      applyTrackConfig(config);
      // Wake lock stays held while streaming.
    } catch {
      if (token === cameraToken) {
        showToast('Could not switch camera. Try again.');
      }
    }
  }

  function requestNativeZoom(value: number) {
    if (!track || !zoomRange || usingDigitalZoom) return;
    const clamped = clampZoom(value, zoomRange);
    nativeZoom = clamped;
    pendingNativeZoom = clamped;

    if (!zoomApplyInFlight) void flushNativeZoom();
  }

  async function flushNativeZoom() {
    if (zoomApplyInFlight) return;
    zoomApplyInFlight = true;
    const token = cameraToken;

    try {
      while (pendingNativeZoom !== null) {
        const value = pendingNativeZoom;
        pendingNativeZoom = null;
        const activeTrack = track;

        if (!activeTrack || token !== cameraToken) break;
        // oxlint-disable-next-line eslint/no-await-in-loop -- zoom applies must be serialized
        const ok = await applyNativeZoom(activeTrack, value, trackCaps);

        if (token !== cameraToken) break;

        if (!ok) {
          pendingNativeZoom = null;
          showToast('Zoom is not supported on this camera.');
          break;
        }
      }
    } finally {
      zoomApplyInFlight = false;

      if (pendingNativeZoom !== null && token === cameraToken) void flushNativeZoom();
    }
  }

  function handlePinchStart() {
    pinchBase = usingDigitalZoom ? digitalZoom : nativeZoom;
  }

  function handlePinch(scale: number) {
    if (!Number.isFinite(scale) || scale <= 0) return;
    const target = pinchBase * scale;

    if (usingDigitalZoom) {
      digitalZoom = normalizeDigitalZoom(target);

      return;
    }

    const range = zoomRange;

    if (!range) return;
    const clamped = clampZoom(target, range);

    if (Math.abs(clamped - nativeZoom) > 1e-4) requestNativeZoom(clamped);
  }

  function handlePinchEnd() {
    pinchBase = usingDigitalZoom ? digitalZoom : nativeZoom;
  }

  async function handleTapFocus(point: { x: number; y: number }): Promise<boolean> {
    const activeTrack = track;

    if (!activeTrack) return false;
    const token = cameraToken;

    const trackPoint =
      facingMode === 'user' ? { x: 1 - point.x, y: point.y } : point;

    let ok = false;

    try {
      ok = await attemptTapToFocus(activeTrack, trackPoint);
    } catch {
      ok = false;
    }

    if (token !== cameraToken) return false;

    if (!ok) {
      showToast('Tap-to-focus not supported on this browser.');

      return false;
    }

    return true;
  }

  async function capturePhoto() {
    if (captureBusy || mode !== 'camera' || starting) return;
    const video = videoEl;
    const activeTrack = track;
    const template = activeTemplate;

    if (!video || !template || video.videoWidth <= 0 || videoSize.width <= 0) {
      showToast('Camera is still starting.');

      return;
    }

    const token = cameraToken;
    captureBusy = true;

    try {
      const burnSvg = settings.burnOverlay
        ? renderOverlaySvg(template, {
            aspect: effectiveAspectString,
            showSpots: true,
            flipH,
            flipV,
          })
        : null;

      const result = await captureFrame(video, activeTrack, {
        aspectRatio: effectiveNumericAspect,
        facingMode,
        saveMirrored: settings.saveMirrored,
        digitalZoom: usingDigitalZoom ? digitalZoom : 1,
        burnOverlaySvg: burnSvg,
      });

      const url = URL.createObjectURL(result.blob);

      if (token !== cameraToken) {
        URL.revokeObjectURL(url);

        return;
      }

      closePreview();
      preview = {
        url,
        blob: result.blob,
        width: result.width,
        height: result.height,
        templateId: template.id,
        burned: settings.burnOverlay,
      };
    } catch (error) {
      if (token === cameraToken) {
        showToast(
          error instanceof Error && error.message
            ? error.message
            : 'Could not take the photo. Please try again.',
        );
      }
    } finally {
      captureBusy = false;
    }
  }

  async function toggleTorch() {
    const activeTrack = track;

    if (!activeTrack || !torchSupported) return;
    const token = cameraToken;
    const next = !torchOn;
    const ok = await applyTorch(activeTrack, next);

    if (token !== cameraToken) return;

    if (!ok) {
      torchSupported = false;
      torchOn = false;
      showToast("This device/browser doesn't expose flash in the web camera");

      return;
    }

    torchOn = next;
  }

  async function setExposure(value: number) {
    const range = exposureRange;
    const activeTrack = track;

    if (!activeTrack || !range || !exposureSupported) return;
    const clamped = Math.min(range.max, Math.max(range.min, value));
    exposureEv = clamped;
    const token = cameraToken;
    const seq = ++exposureSeq;
    const ok = await applyExposure(activeTrack, clamped);

    if (token !== cameraToken || seq !== exposureSeq) return;

    if (!ok) {
      exposureSupported = false;
      showToast("Exposure adjustment isn't supported on this device in the browser.");
    }
  }

  function selectTemplate(template: OverlayTemplate) {
    settings.templateId = template.id;

    if (template.aspect !== 'any' && isOutputAspect(template.aspect)) {
      settings.aspect = template.aspect;
    }

    flipH = false;
    flipV = false;
    showPicker = false;
    void focusTestId('template-chip');
  }

  function handleResetSettings() {
    const fresh = resetSettings();
    settings.templateId = fresh.templateId;
    settings.overlayVisible = fresh.overlayVisible;
    settings.opacity = fresh.opacity;
    settings.aspect = fresh.aspect;
    settings.coachMode = fresh.coachMode;
    settings.onboardingSeen = fresh.onboardingSeen;
    settings.burnOverlay = fresh.burnOverlay;
    settings.saveMirrored = fresh.saveMirrored;
    flipH = false;
    flipV = false;
    digitalZoom = 1;
    exposureEv = 0;
    pendingNativeZoom = null;

    if (track && caps.zoom && zoomRange) {
      nativeZoom = clampZoom(zoomRange.min, zoomRange);
      void applyNativeZoom(track, nativeZoom).catch(() => undefined);
    }

    showToast('Settings reset to defaults.');
  }

  function openTextGuide() {
    if (mode === 'camera' || cameraStream) stopCamera('navigate');
    closeAllSheets();
    lastFocusId = 'text-guide-button';
    altView = 'text-guide';
  }

  function openPracticeView(file: File | null) {
    if (mode === 'camera' || cameraStream) stopCamera('navigate');
    closeAllSheets();
    lastFocusId = 'practice-photo-button';
    practiceInitialFile = file;
    altView = 'practice';
  }

  function openPractice() {
    openPracticeView(null);
  }

  function handleEntryPracticeFile(event: Event) {
    if (!(event.currentTarget instanceof HTMLInputElement)) return;
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = '';

    if (file) openPracticeView(file);
  }

  function closeAltView() {
    altView = 'none';
    practiceInitialFile = null;
    void focusTestId(lastFocusId ?? 'text-guide-button');
  }

  function handlePageHide() {
    if (mode === 'camera' || cameraStream) stopCamera('pagehide');
  }

  function handleVisibilityChange() {
    if (document.visibilityState === 'hidden') {
      if (mode === 'camera' || cameraStream) stopCamera('hidden');
    } else if (document.visibilityState === 'visible') {
      if (mode === 'camera' && !wakeLock) void reacquireWakeLock();
    }
  }

  async function reacquireWakeLock() {
    const token = cameraToken;
    const sentinel = await requestScreenWakeLock();

    if (token === cameraToken && mode === 'camera' && !wakeLock) {
      wakeLock = sentinel;
    } else {
      releaseScreenWakeLock(sentinel);
    }
  }

  function handleUpdateReload() {
    if (mode === 'camera' || cameraStream) stopCamera('update');
    pwa?.applyUpdate();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;

    if (showOnboarding) {
      onboardingSkip();

      return;
    }

    if (preview) {
      void retakePhoto();

      return;
    }

    if (showPicker) {
      closePicker();

      return;
    }

    if (showControls) {
      closeControls();

      return;
    }

    if (showHelp) {
      closeHelp();

      return;
    }

    if (showGallery) {
      closeGallery();

      return;
    }

    if (altView !== 'none') {
      altView = 'none';
    }
  }

  onMount(() => {
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('keydown', handleKeydown);
    pwa = initPwa({
      onNeedRefresh: () => {
        needRefresh = true;
      },
      onOfflineReady: () => {
        showToast('Ready to work offline');
      },
      onError: (error) => {
        console.warn('Adiwarna service worker error', error);
      },
    });

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('keydown', handleKeydown);
    };
  });

  onDestroy(() => {
    stopCamera('teardown');

    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = undefined;
    }
  });
</script>

{#if needRefresh}
  <div class="update-banner" data-testid="update-banner" role="status">
    <span class="update-text">New version available</span>
    <button type="button" class="btn btn-small btn-primary" data-testid="update-reload" onclick={handleUpdateReload}>
      Reload
    </button>
  </div>
{/if}

{#if altView === 'text-guide'}
  <TextGuide onBack={closeAltView} />
{:else if altView === 'practice'}
  <PracticePhoto initialTemplateId={settings.templateId} initialFile={practiceInitialFile} onBack={closeAltView} />
{:else if mode === 'camera' && activeTemplate}
  <Viewfinder
    activeTemplate={activeTemplate}
    aspectString={effectiveAspectString}
    aspectValue={effectiveNumericAspect}
    opacity={settings.opacity}
    overlayVisible={settings.overlayVisible}
    coachMode={settings.coachMode}
    facingMode={facingMode}
    flipH={flipH}
    flipV={flipV}
    digitalZoom={digitalZoom}
    usingDigitalZoom={usingDigitalZoom}
    showFlip={showFlip}
    starting={starting}
    videoWidth={videoSize.width}
    videoHeight={videoSize.height}
    onShutter={() => {
      void capturePhoto();
    }}
    onOpenPicker={openPicker}
    onToggleOverlay={() => {
      settings.overlayVisible = !settings.overlayVisible;
    }}
    onFlip={() => {
      void flipCamera();
    }}
    onOpenControls={openControls}
    onOpenHelp={() => openHelp('help-button')}
    onTapFocus={handleTapFocus}
    onPinchStart={handlePinchStart}
    onPinch={handlePinch}
    onPinchEnd={handlePinchEnd}
  />
{:else if mode === 'error'}
  {#if !showHelp && !showGallery}
    <main class="entry-screen" data-testid="camera-error">
      <header class="entry-brand">
        <span class="brand-mark" aria-hidden="true"></span>
        <h1>Adiwarna</h1>
      </header>

      <section class="error-card" role="alert">
        <p class="eyebrow">Camera not available</p>
        <h2>{ERROR_COPY[shownError.code].title}</h2>
        <p class="error-message">{shownError.message}</p>
        <ol class="error-steps">
          {#each ERROR_COPY[shownError.code].steps as step (step)}
            <li>{step}</li>
          {/each}
        </ol>
        <p class="recovery-hint">
          Using an installed Home Screen app on iPhone or iPad? iOS can ask for camera permission each launch. If the
          installed app cannot open the camera, open Adiwarna in Safari.
        </p>
        <button
          type="button"
          class="btn btn-primary retry-button"
          data-testid="retry-camera"
          disabled={starting}
          onclick={() => {
            void startCamera();
          }}
        >
          {starting ? 'Opening camera…' : 'Retry camera'}
        </button>
      </section>

      <nav class="alt-links" aria-label="Other ways to use Adiwarna">
        <button type="button" class="btn" data-testid="text-guide-button" onclick={openTextGuide}>
          Text guide
        </button>
        <button type="button" class="btn" data-testid="practice-photo-button" onclick={openPractice}>
          Practice with a photo
        </button>
        <button type="button" class="btn btn-ghost" data-testid="help-button" onclick={() => openHelp('help-button')}>
          How to use
        </button>
      </nav>
    </main>
  {/if}
{:else}
  {#if !showHelp && !showGallery}
    <main class="entry-screen">
      <header class="entry-brand">
        <span class="brand-mark" aria-hidden="true"></span>
        <h1>Adiwarna</h1>
      </header>

      <section class="entry-hero">
        <p class="value-line">
          Live composition guides that help you frame better photos, right from your browser.
        </p>
        <p class="privacy-line">Photos never leave your device.</p>
        <p class="privacy-sub">No account. No uploads. No analytics.</p>

        {#if resumeHint}
          <p class="resume-hint" role="status">Tap Allow camera to resume.</p>
        {/if}

        <button
          type="button"
          class="btn btn-primary allow-button"
          data-testid="allow-camera"
          disabled={starting}
          onclick={() => {
            void startCamera();
          }}
        >
          {starting ? 'Opening camera…' : 'Allow camera'}
        </button>
        <p class="permission-note">
          Your browser asks for camera permission after you tap the button. Camera access starts only when you ask.
        </p>
      </section>

      <nav class="alt-links" aria-label="Other ways to use Adiwarna">
        <button type="button" class="btn" data-testid="text-guide-button" onclick={openTextGuide}>
          Text guide
        </button>
        <button type="button" class="btn" data-testid="practice-photo-button" onclick={openPractice}>
          Practice with a photo
        </button>
        <button type="button" class="btn btn-ghost" data-testid="help-button" onclick={() => openHelp('help-button')}>
          How to use
        </button>
      </nav>

      {#if !standalone}
        <section class="install-hint" aria-label="Install hint">
          <h2>Add to Home Screen</h2>
          <p>
            Install Adiwarna for one-tap access and offline use. On iPhone or iPad, add it from Safari's Share menu. iOS
            may ask for camera permission each launch in a Home Screen app; if the installed app fails, try Safari.
          </p>
        </section>
      {/if}
    </main>
  {/if}
{/if}

{#if mode !== 'camera' && altView !== 'practice'}
  <input
    class="entry-file-input"
    data-testid="practice-photo-input"
    type="file"
    accept="image/*"
    aria-label="Choose a photo for practice"
    tabindex="-1"
    onchange={handleEntryPracticeFile}
  />
{/if}

{#if showPicker && activeTemplate}
  <TemplatePicker
    activeTemplate={activeTemplate}
    effectiveAspectString={effectiveAspectString}
    onSelect={selectTemplate}
    onClose={closePicker}
  />
{/if}

{#if showControls && activeTemplate}
  <ControlsSheet
    {settings}
    {caps}
    {usingDigitalZoom}
    {nativeZoom}
    {digitalZoom}
    {zoomRange}
    {exposureRange}
    {exposureEv}
    {exposureSupported}
    {torchOn}
    {torchSupported}
    {facingMode}
    resolution={negotiatedResolution}
    activeTemplateId={activeTemplate.id}
    {flipH}
    {flipV}
    {galleryAvailable}
    onClose={closeControls}
    onNativeZoom={requestNativeZoom}
    onDigitalZoom={(value) => {
      digitalZoom = normalizeDigitalZoom(value);
    }}
    onToggleTorch={() => {
      void toggleTorch();
    }}
    onExposure={(value) => {
      void setExposure(value);
    }}
    onReset={handleResetSettings}
    onFlipH={() => {
      flipH = !flipH;
    }}
    onFlipV={() => {
      flipV = !flipV;
    }}
    onOpenHelp={() => openHelp('controls-toggle')}
    onOpenGallery={openGallery}
    onUpdateSettings={(patch) => {
      Object.assign(settings, patch);
    }}
  />
{/if}

{#if showHelp}
  <HelpSheet
    resolution={negotiatedResolution}
    hasCamera={mode === 'camera'}
    {torchSupported}
    {exposureSupported}
    focusSupported={caps.focus}
    onClose={closeHelp}
    onOpenTextGuide={openTextGuide}
    onOpenPractice={openPractice}
    onReplayOnboarding={replayOnboarding}
    onResetSettings={handleResetSettings}
  />
{/if}

{#if showGallery}
  <GallerySheet onClose={closeGallery} />
{/if}

{#if preview}
  {#key preview.url}
    <PreviewSheet
      {preview}
      onRetake={() => {
        void retakePhoto();
      }}
      onToast={showToast}
    />
  {/key}
{/if}

{#if showOnboarding}
  <Onboarding onSkip={onboardingSkip} onNext={onboardingNext} onDone={onboardingDone} />
{/if}

<div
  class="toast"
  class:toast-visible={toastMessage.length > 0}
  data-testid="toast"
  role="status"
  aria-live="polite"
  aria-atomic="true"
>
  {toastMessage}
</div>

<style>
  .entry-file-input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  .entry-screen {
    min-height: 100dvh;
    max-width: 560px;
    margin: 0 auto;
    padding: calc(24px + env(safe-area-inset-top, 0px)) 20px calc(32px + env(safe-area-inset-bottom, 0px));
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .entry-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .entry-brand h1 {
    font-size: 1.9rem;
    letter-spacing: 0.01em;
    line-height: 1.1;
  }

  .brand-mark {
    width: 14px;
    height: 14px;
    border-radius: 999px;
    background: var(--amber);
    box-shadow: 0 0 0 5px rgba(242, 179, 61, 0.16);
  }

  .entry-hero {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 20px;
    border-radius: 20px;
    background: var(--bg-elev);
    border: 1px solid var(--line);
  }

  .value-line {
    font-size: 1.08rem;
    line-height: 1.4;
  }

  .privacy-line {
    font-weight: 700;
    color: var(--amber);
    font-size: 0.96rem;
  }

  .privacy-sub {
    font-size: 0.85rem;
    color: var(--muted);
  }

  .resume-hint {
    padding: 8px 12px;
    border-radius: 10px;
    background: rgba(143, 211, 255, 0.12);
    border: 1px solid rgba(143, 211, 255, 0.35);
    font-size: 0.9rem;
    color: #d8efff;
  }

  .allow-button {
    min-height: 54px;
    font-size: 1.05rem;
    margin-top: 6px;
  }

  .permission-note {
    font-size: 0.78rem;
    color: var(--muted);
  }

  .alt-links {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .alt-links :global(button) {
    width: 100%;
    justify-content: center;
  }

  .install-hint {
    padding: 14px 16px;
    border-radius: 14px;
    border: 1px dashed var(--line);
    background: rgba(21, 21, 24, 0.5);
  }

  .install-hint h2 {
    font-size: 0.92rem;
    margin-bottom: 4px;
  }

  .install-hint p {
    font-size: 0.82rem;
    color: var(--muted);
    line-height: 1.45;
  }

  .error-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 20px;
    border-radius: 20px;
    background: var(--bg-elev);
    border: 1px solid rgba(255, 131, 116, 0.4);
  }

  .eyebrow {
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--danger);
  }

  .error-card h2 {
    font-size: 1.25rem;
    line-height: 1.25;
  }

  .error-message {
    font-size: 0.92rem;
    color: var(--paper);
  }

  .error-steps {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.88rem;
    color: var(--muted);
  }

  .recovery-hint {
    font-size: 0.8rem;
    color: var(--muted);
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--bg-elev-2);
    border: 1px solid var(--line);
  }

  .retry-button {
    margin-top: 6px;
    min-height: 52px;
  }

  .update-banner {
    position: fixed;
    top: calc(10px + env(safe-area-inset-top, 0px));
    left: 50%;
    transform: translateX(-50%);
    z-index: 70;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 8px 6px 14px;
    border-radius: 999px;
    background: var(--bg-elev);
    border: 1px solid var(--amber);
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5);
    max-width: calc(100vw - 24px);
    pointer-events: none;
  }

  .update-banner button {
    pointer-events: auto;
  }

  .update-text {
    font-size: 0.86rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .toast {
    position: fixed;
    left: 50%;
    bottom: calc(96px + env(safe-area-inset-bottom, 0px));
    transform: translate(-50%, 8px);
    z-index: 95;
    max-width: calc(100vw - 32px);
    padding: 10px 14px;
    border-radius: 999px;
    background: rgba(21, 21, 24, 0.96);
    border: 1px solid var(--line);
    color: var(--paper);
    font-size: 0.86rem;
    text-align: center;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
      opacity 160ms ease,
      transform 160ms ease;
  }

  .toast.toast-visible {
    opacity: 1;
    visibility: visible;
    transform: translate(-50%, 0);
  }
</style>
