<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { resolveOverlay } from '../lib/overlay/geometry';
  import { renderOverlaySvg } from '../lib/overlay/render-svg';
  import type { OverlayTemplate } from '../lib/overlay/types';
  import type { CameraFacingMode } from '../lib/camera/stream';
  import { mapTapToTrack } from '../lib/camera/focus';

  interface Props {
    activeTemplate: OverlayTemplate;
    aspectString: string;
    aspectValue: number;
    opacity: number;
    overlayVisible: boolean;
    coachMode: boolean;
    facingMode: CameraFacingMode;
    flipH: boolean;
    flipV: boolean;
    digitalZoom: number;
    usingDigitalZoom: boolean;
    showFlip: boolean;
    starting: boolean;
    videoWidth: number;
    videoHeight: number;
    onShutter: () => void;
    onOpenPicker: () => void;
    onToggleOverlay: () => void;
    onFlip: () => void;
    onOpenControls: () => void;
    onOpenHelp: () => void;
    onTapFocus: (point: { x: number; y: number }) => Promise<boolean>;
    onPinchStart: () => void;
    onPinch: (scale: number) => void;
    onPinchEnd: () => void;
  }

  let {
    activeTemplate,
    aspectString,
    aspectValue,
    opacity,
    overlayVisible,
    coachMode,
    facingMode,
    flipH,
    flipV,
    digitalZoom,
    usingDigitalZoom,
    showFlip,
    starting,
    videoWidth,
    videoHeight,
    onShutter,
    onOpenPicker,
    onToggleOverlay,
    onFlip,
    onOpenControls,
    onOpenHelp,
    onTapFocus,
    onPinchStart,
    onPinch,
    onPinchEnd,
  }: Props = $props();

  let stageEl = $state<HTMLDivElement | null>(null);
  let videoEl = $state<HTMLVideoElement | null>(null);
  let frameEl = $state<HTMLDivElement | null>(null);
  let gestureEl = $state<HTMLDivElement | null>(null);
  let reticleEl = $state<HTMLDivElement | null>(null);

  let tipVisible = $state(true);
  let reticle = $state<{ x: number; y: number; key: number } | null>(null);
  let reticleTimer: ReturnType<typeof setTimeout> | undefined;

  const tipText = $derived(resolveOverlay(activeTemplate, aspectString).tip);

  const overlaySvg = $derived(
    renderOverlaySvg(activeTemplate, {
      aspect: aspectString,
      showSpots: true,
      flipH,
      flipV,
    }),
  );

  $effect(() => {
    const currentId = activeTemplate.id;
    const coach = coachMode;
    tipVisible = true;

    const timer = setTimeout(() => {
      if (activeTemplate.id === currentId && coachMode === coach) tipVisible = false;
    }, 6000);

    return () => clearTimeout(timer);
  });

  $effect(() => {
    const ratio = aspectValue;
    const stage = stageEl;
    const frame = frameEl;

    if (!stage || !frame) return;

    frame.style.setProperty('--frame-aspect', String(ratio));

    const layout = () => {
      const rect = stage.getBoundingClientRect();
      const maxW = rect.width;
      const maxH = rect.height;

      if (!(maxW > 0 && maxH > 0) || !(ratio > 0)) return;
      let width = maxW;
      let height = maxW / ratio;

      if (height > maxH) {
        height = maxH;
        width = maxH * ratio;
      }

      frame.style.setProperty('--frame-width', `${Math.floor(width)}px`);
      frame.style.setProperty('--frame-height', `${Math.floor(height)}px`);
    };

    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(stage);
    window.addEventListener('resize', layout);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', layout);
    };
  });

  $effect(() => {
    const el = frameEl;

    if (!el) return;
    el.style.setProperty('--overlay-opacity', String(opacity));
  });

  $effect(() => {
    const video = videoEl;

    if (!video) return;
    video.muted = true;
    video.playsInline = true;
    video.style.setProperty('--digital-zoom', String(usingDigitalZoom ? digitalZoom : 1));
  });

  $effect(() => {
    const el = reticleEl;
    const current = reticle;

    if (!el || !current) return;
    el.style.setProperty('--reticle-x', `${current.x}px`);
    el.style.setProperty('--reticle-y', `${current.y}px`);
  });

  onDestroy(() => {
    if (reticleTimer) clearTimeout(reticleTimer);
  });

  interface PointerSample {
    x: number;
    y: number;
  }

  const pointers = new Map<number, PointerSample>();
  let pinchActive = false;
  let pinchStartDistance = 0;
  let tapCandidate: { id: number; x: number; y: number; time: number } | null = null;

  function pointerDistance(): number {
    const samples = [...pointers.values()];
    const first = samples[0];
    const second = samples[1];

    if (!first || !second) return 0;

    return Math.hypot(first.x - second.x, first.y - second.y);
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    if (pointers.size >= 2 && !pointers.has(event.pointerId)) return;
    event.preventDefault();

    try {
      gestureEl?.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail on some emulated touches; gestures still work within the element.
    }

    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1) {
      tapCandidate = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
      };
      pinchActive = false;
      pinchStartDistance = 0;
    } else if (pointers.size === 2) {
      tapCandidate = null;
      pinchActive = true;
      pinchStartDistance = pointerDistance();

      if (pinchStartDistance > 4) onPinchStart();
    }
  }

  function handlePointerMove(event: PointerEvent) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pinchActive) {
      const distance = pointerDistance();

      if (distance > 0 && pinchStartDistance > 0) {
        onPinch(distance / pinchStartDistance);
      }
    }
  }

  function handlePointerUp(event: PointerEvent) {
    if (!pointers.has(event.pointerId)) return;
    const candidate = tapCandidate;

    const wasTap =
      candidate !== null &&
      candidate.id === event.pointerId &&
      pointers.size === 1 &&
      Math.hypot(event.clientX - candidate.x, event.clientY - candidate.y) <= 12 &&
      performance.now() - candidate.time <= 650;

    pointers.delete(event.pointerId);
    const remainingPointers = pointers.size;

    try {
      gestureEl?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release failures.
    }

    if (pinchActive && remainingPointers < 2) {
      pinchActive = false;
      pinchStartDistance = 0;
      onPinchEnd();
    }

    if (wasTap && remainingPointers === 0) {
      tapCandidate = null;
      void handleTap(event.clientX, event.clientY);
    }

    if (remainingPointers === 0) tapCandidate = null;
  }

  function handlePointerCancel(event: PointerEvent) {
    pointers.delete(event.pointerId);

    try {
      gestureEl?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release failures.
    }

    if (pinchActive && pointers.size < 2) {
      pinchActive = false;
      pinchStartDistance = 0;
      onPinchEnd();
    }

    if (pointers.size === 0) tapCandidate = null;
  }

  function showReticle(x: number, y: number) {
    if (reticleTimer) clearTimeout(reticleTimer);
    reticle = { x, y, key: performance.now() + Math.random() };
    reticleTimer = setTimeout(() => {
      reticle = null;
      reticleTimer = undefined;
    }, 800);
  }

  async function handleTap(clientX: number, clientY: number) {
    const frame = frameEl;

    if (!frame) return;
    const rect = frame.getBoundingClientRect();

    const point = mapTapToTrack(clientX, clientY, rect, {
      width: videoWidth,
      height: videoHeight,
    });

    if (!point) return;
    const screenX = Math.min(rect.width, Math.max(0, clientX - rect.left));
    const screenY = Math.min(rect.height, Math.max(0, clientY - rect.top));
    let focused = false;

    try {
      focused = await onTapFocus(point);
    } catch {
      focused = false;
    }

    if (focused) showReticle(screenX, screenY);
  }

  function preventContextMenu(event: Event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    if (!target.closest('[data-testid="viewfinder"], [data-testid="shutter"]')) return;
    event.preventDefault();
  }

  onMount(() => {
    window.addEventListener('contextmenu', preventContextMenu);

    return () => window.removeEventListener('contextmenu', preventContextMenu);
  });
</script>

<div class="camera-screen">
  <header class="top-bar">
    <button
      type="button"
      class="icon-button template-chip"
      data-testid="template-chip"
      aria-haspopup="dialog"
      aria-label={`Change composition guide. Current guide: ${activeTemplate.name}`}
      onclick={onOpenPicker}
    >
      <span class="chip-dot" aria-hidden="true"></span>
      <span class="chip-name">{activeTemplate.name}</span>
    </button>

    <div class="top-actions">
      <button
        type="button"
        class="icon-button"
        data-testid="overlay-toggle"
        aria-pressed={overlayVisible}
        aria-label={overlayVisible ? 'Hide guide overlay' : 'Show guide overlay'}
        onclick={onToggleOverlay}
      >
        <span aria-hidden="true">{overlayVisible ? '◉' : '○'}</span>
        <span>Guide</span>
      </button>
      {#if showFlip}
        <button type="button" class="icon-button" data-testid="flip-camera" aria-label="Switch camera" onclick={onFlip}>
          <span aria-hidden="true">⇄</span>
          <span>Flip</span>
        </button>
      {/if}
    </div>
  </header>

  <div class="stage" bind:this={stageEl}>
    <div class="frame" data-testid="viewfinder" bind:this={frameEl}>
      <video
        bind:this={videoEl}
        class="video"
        class:mirrored={facingMode === 'user'}
        class:zoomed={usingDigitalZoom && digitalZoom !== 1}
        data-testid="viewfinder-video"
        playsinline
        muted
        autoplay
      ></video>

      {#if overlayVisible}
        <div class="overlay" data-testid="overlay">
          {@html overlaySvg}
        </div>
      {/if}

      <div
        class="gesture-surface"
        bind:this={gestureEl}
        aria-hidden="true"
        onpointerdown={handlePointerDown}
        onpointermove={handlePointerMove}
        onpointerup={handlePointerUp}
        onpointercancel={handlePointerCancel}
      ></div>

      {#if reticle}
        {#key reticle.key}
          <div class="reticle" aria-hidden="true" bind:this={reticleEl}></div>
        {/key}
      {/if}
    </div>
  </div>

  <footer class="bottom-area">
    <div class="tip-card" class:tip-hidden={!tipVisible} data-testid="tip-card">
      <div class="tip-text" data-testid="template-tip" aria-live="polite" aria-atomic="true">
        <strong>{activeTemplate.name}:</strong>
        {tipText}
      </div>
      <button
        type="button"
        class="tip-dismiss"
        aria-label="Dismiss tip"
        onclick={() => {
          tipVisible = false;
        }}
      >
        ×
      </button>
    </div>

    <div class="primary-row">
      <button type="button" class="icon-button" data-testid="help-button" aria-label="How to use and help" onclick={onOpenHelp}>
        <span aria-hidden="true">?</span>
        <span>Help</span>
      </button>

      <button
        type="button"
        class="shutter"
        data-testid="shutter"
        aria-label="Take photo"
        disabled={starting}
        onclick={onShutter}
      >
        <span class="shutter-inner" aria-hidden="true"></span>
      </button>

      <button
        type="button"
        class="icon-button"
        data-testid="controls-toggle"
        aria-label="Camera controls"
        aria-haspopup="dialog"
        onclick={onOpenControls}
      >
        <span aria-hidden="true">☰</span>
        <span>Controls</span>
      </button>
    </div>
  </footer>
</div>

<style>
  .camera-screen {
    position: fixed;
    inset: 0;
    height: 100dvh;
    overflow: hidden;
    overscroll-behavior: none;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    padding: calc(10px + env(safe-area-inset-top, 0px)) calc(12px + env(safe-area-inset-right, 0px))
      calc(12px + env(safe-area-inset-bottom, 0px)) calc(12px + env(safe-area-inset-left, 0px));
    gap: 10px;
  }

  .top-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex: 0 0 auto;
  }

  .top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 0 auto;
  }

  .template-chip {
    min-width: 0;
    max-width: 100%;
    flex: 0 1 auto;
    justify-content: flex-start;
  }

  .chip-dot {
    flex: 0 0 auto;
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--amber);
  }

  .chip-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 42vw;
  }

  .stage {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #000;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid rgba(242, 239, 230, 0.08);
  }

  .frame {
    position: relative;
    width: var(--frame-width, 100%);
    height: var(--frame-height, 100%);
    max-width: 100%;
    max-height: 100%;
    background: #000;
    overflow: hidden;
    flex: 0 0 auto;
  }

  .video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    background: #000;
    transform-origin: center center;
  }

  .video.zoomed {
    transform: scale(var(--digital-zoom, 1));
  }

  .video.mirrored {
    transform: scaleX(-1);
  }

  .video.mirrored.zoomed {
    transform: scaleX(-1) scale(var(--digital-zoom, 1));
  }

  .overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: var(--overlay-opacity, 0.5);
  }

  .gesture-surface {
    position: absolute;
    inset: 0;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    cursor: pointer;
  }

  .reticle {
    position: absolute;
    left: var(--reticle-x, 0px);
    top: var(--reticle-y, 0px);
    width: 58px;
    height: 58px;
    margin: -29px 0 0 -29px;
    border: 2px solid var(--amber);
    border-radius: 8px;
    pointer-events: none;
    box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.35);
    animation: reticle-pop 720ms ease-out forwards;
  }

  @keyframes reticle-pop {
    0% {
      opacity: 0;
      transform: scale(1.35);
    }
    20% {
      opacity: 1;
      transform: scale(1);
    }
    100% {
      opacity: 0;
      transform: scale(0.9);
    }
  }

  .bottom-area {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: center;
  }

  .tip-card {
    width: min(100%, 480px);
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 14px;
    background: rgba(21, 21, 24, 0.94);
    border: 1px solid var(--line);
    max-height: 9em;
    opacity: 1;
    overflow: hidden;
    transition: opacity 180ms ease;
  }

  .tip-card.tip-hidden {
    opacity: 0;
    max-height: 0;
    padding-top: 0;
    padding-bottom: 0;
    border-width: 0;
    pointer-events: none;
  }

  .tip-text {
    flex: 1;
    font-size: 0.85rem;
    line-height: 1.4;
    color: var(--paper);
  }

  .tip-dismiss {
    flex: 0 0 auto;
    width: 32px;
    height: 32px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--bg-elev-2);
    color: var(--paper);
    font-size: 1.1rem;
    line-height: 1;
  }

  .primary-row {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
  }

  .primary-row > :first-child {
    justify-self: start;
  }

  .primary-row > :last-child {
    justify-self: end;
  }

  .shutter {
    width: 78px;
    height: 78px;
    min-width: 72px;
    min-height: 72px;
    border-radius: 999px;
    border: 3px solid var(--paper);
    background: rgba(242, 239, 230, 0.16);
    padding: 5px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
  }

  .shutter-inner {
    width: 100%;
    height: 100%;
    border-radius: 999px;
    background: var(--paper);
    transition: transform 120ms ease;
  }

  .shutter:active:not(:disabled) .shutter-inner {
    transform: scale(0.92);
  }

  .primary-row .icon-button {
    flex: 0 0 auto;
  }
</style>
