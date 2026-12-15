<script lang="ts">
  import { OUTPUT_ASPECTS } from '../lib/overlay/types';
  import type { OutputAspect } from '../lib/overlay/types';
  import { isOutputAspect } from '../lib/storage/settings';
  import { normalizeDigitalZoom } from '../lib/camera/zoom';
  import type { CameraFacingMode } from '../lib/camera/stream';
  import type {
    CameraCapabilities,
    ExposureRange,
    ZoomRange,
  } from '../lib/camera/capabilities';
  import type { Settings } from '../lib/storage/settings';

  interface Props {
    settings: Settings;
    caps: CameraCapabilities;
    usingDigitalZoom: boolean;
    nativeZoom: number;
    digitalZoom: number;
    zoomRange: ZoomRange | null;
    exposureRange: ExposureRange | null;
    exposureEv: number;
    exposureSupported: boolean;
    torchOn: boolean;
    torchSupported: boolean;
    facingMode: CameraFacingMode;
    resolution: string;
    activeTemplateId: string;
    flipH: boolean;
    flipV: boolean;
    galleryAvailable: boolean;
    onClose: () => void;
    onNativeZoom: (value: number) => void;
    onDigitalZoom: (value: number) => void;
    onToggleTorch: () => void;
    onExposure: (value: number) => void;
    onReset: () => void;
    onFlipH: () => void;
    onFlipV: () => void;
    onOpenHelp: () => void;
    onOpenGallery: () => void;
    onUpdateSettings: (patch: Partial<Settings>) => void;
  }

  let {
    settings,
    caps,
    usingDigitalZoom,
    nativeZoom,
    digitalZoom,
    zoomRange,
    exposureRange,
    exposureEv,
    exposureSupported,
    torchOn,
    torchSupported,
    facingMode,
    resolution,
    activeTemplateId,
    flipH,
    flipV,
    galleryAvailable,
    onClose,
    onNativeZoom,
    onDigitalZoom,
    onToggleTorch,
    onExposure,
    onReset,
    onFlipH,
    onFlipV,
    onOpenHelp,
    onOpenGallery,
    onUpdateSettings,
  }: Props = $props();

  const aspectLabels: Record<OutputAspect, string> = {
    auto: 'Auto (camera shape)',
    '1:1': '1:1 Square',
    '4:5': '4:5 Portrait post',
    '3:4': '3:4 Portrait',
    '4:3': '4:3 Landscape',
    '16:9': '16:9 Wide',
    '9:16': '9:16 Tall video',
  };

  let panelEl = $state<HTMLDivElement | null>(null);

  const nativeZoomAvailable = $derived(caps.zoom && zoomRange !== null);
  const torchVisible = $derived(caps.torch && torchSupported);
  const exposureVisible = $derived(caps.exposure && exposureRange !== null && exposureSupported);

  const guideCanFlip = $derived(
    activeTemplateId === 'golden-spiral' || activeTemplateId === 'golden-triangle',
  );

  $effect(() => {
    panelEl?.focus();
  });

  function readNumber(event: Event): number {
    if (!(event.currentTarget instanceof HTMLInputElement)) return Number.NaN;

    return Number(event.currentTarget.value);
  }

  function readSelect(event: Event): string {
    return event.currentTarget instanceof HTMLSelectElement ? event.currentTarget.value : '';
  }

  function handleOpacity(event: Event) {
    const percent = readNumber(event);

    if (!Number.isFinite(percent)) return;
    onUpdateSettings({ opacity: Math.min(1, Math.max(0.15, percent / 100)) });
  }

  function handleDigitalZoom(event: Event) {
    const value = readNumber(event);

    if (!Number.isFinite(value)) return;
    onDigitalZoom(normalizeDigitalZoom(value));
  }

  function handleNativeZoom(event: Event) {
    const value = readNumber(event);

    if (!Number.isFinite(value)) return;
    onNativeZoom(value);
  }

  function handleExposure(event: Event) {
    const value = readNumber(event);

    if (!Number.isFinite(value)) return;
    onExposure(value);
  }

  function handleAspect(event: Event) {
    const value = readSelect(event);

    if (isOutputAspect(value)) {
      onUpdateSettings({ aspect: value });
    }
  }

  function formatEv(value: number): string {
    const rounded = Math.round(value * 10) / 10;

    return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)} EV`;
  }
</script>

<div class="sheet-layer">
  <div class="sheet-backdrop" role="presentation" onclick={onClose}></div>
  <div
    class="sheet-panel controls-panel"
    role="dialog"
    aria-modal="true"
    aria-label="Camera controls"
    data-testid="controls-sheet"
    tabindex="-1"
    bind:this={panelEl}
  >
    <header class="sheet-header">
      <h2 class="sheet-title">Camera controls</h2>
      <button type="button" class="sheet-close" data-testid="close-sheet" aria-label="Close controls" onclick={onClose}>
        ×
      </button>
    </header>

    <div class="status-line" aria-live="polite">
      <span>Camera resolution: {resolution || 'Unknown'}</span>
      <span class="status-note">Best-effort; your device picks the final size.</span>
    </div>

    <section class="control-group" aria-label="Guide controls">
      <div class="field">
        <label class="field-label" for="opacity-range">
          <span>Guide opacity</span>
          <span class="field-value">{Math.round(settings.opacity * 100)}%</span>
        </label>
        <input
          id="opacity-range"
          type="range"
          min="15"
          max="100"
          step="1"
          value={Math.round(settings.opacity * 100)}
          data-testid="opacity-slider"
          oninput={handleOpacity}
        />
      </div>

      <button
        type="button"
        class="toggle-row"
        aria-pressed={settings.coachMode}
        data-testid="coach-toggle"
        onclick={() => {
          onUpdateSettings({ coachMode: !settings.coachMode });
        }}
      >
        <span>
          <strong>Coach mode</strong>
          <span class="toggle-note">Show marked spots and labels on the guide.</span>
        </span>
        <span class="toggle-state">{settings.coachMode ? 'On' : 'Off'}</span>
      </button>

      <button
        type="button"
        class="toggle-row"
        aria-pressed={settings.burnOverlay}
        data-testid="burn-toggle"
        onclick={() => {
          onUpdateSettings({ burnOverlay: !settings.burnOverlay });
        }}
      >
        <span>
          <strong>Burn guide into photo</strong>
          <span class="toggle-note">Saves the guide lines into the photo. Off by default.</span>
        </span>
        <span class="toggle-state">{settings.burnOverlay ? 'On' : 'Off'}</span>
      </button>

      {#if guideCanFlip}
        <div class="flip-guide">
          <span class="flip-label">Flip guide geometry</span>
          <div class="flip-buttons">
            <button
              type="button"
              class="btn btn-small"
              aria-pressed={flipH}
              data-testid="flip-h"
              onclick={onFlipH}
            >
              Flip horizontal
            </button>
            <button
              type="button"
              class="btn btn-small"
              aria-pressed={flipV}
              data-testid="flip-v"
              onclick={onFlipV}
            >
              Flip vertical
            </button>
          </div>
        </div>
      {/if}
    </section>

    <section class="control-group" aria-label="Camera settings">
      <div class="field">
        <label class="field-label" for="aspect-select">
          <span>Photo shape</span>
          <span class="field-value">{aspectLabels[settings.aspect]}</span>
        </label>
        <select
          id="aspect-select"
          data-testid="aspect-select"
          value={settings.aspect}
          onchange={handleAspect}
        >
          {#each OUTPUT_ASPECTS as aspect (aspect)}
            <option value={aspect}>{aspectLabels[aspect]}</option>
          {/each}
        </select>
        <span class="field-note">
          The guide, preview, and saved photo use the same crop. Some guides set their matching shape.
        </span>
      </div>

      {#if !usingDigitalZoom && zoomRange}
        <div class="field">
          <label class="field-label" for="zoom-range">
            <span>Zoom (camera)</span>
            <span class="field-value">{nativeZoom.toFixed(1)}×</span>
          </label>
          <input
            id="zoom-range"
            type="range"
            min={zoomRange.min}
            max={zoomRange.max}
            step={zoomRange.step > 0 ? zoomRange.step : 0.1}
            value={nativeZoom}
            data-testid="zoom-slider"
            oninput={handleNativeZoom}
          />
        </div>
      {:else}
        <div class="field">
          <label class="field-label" for="zoom-range">
            <span>Digital zoom</span>
            <span class="field-value">{normalizeDigitalZoom(digitalZoom).toFixed(1)}×</span>
          </label>
          <input
            id="zoom-range"
            type="range"
            min="1"
            max="4"
            step="0.1"
            value={normalizeDigitalZoom(digitalZoom)}
            data-testid="zoom-slider"
            oninput={handleDigitalZoom}
          />
          <span class="field-note">
            Digital zoom crops the preview and the saved photo the same way. This camera does not expose native zoom.
          </span>
        </div>
      {/if}

      {#if torchVisible}
        <button
          type="button"
          class="toggle-row"
          aria-pressed={torchOn}
          data-testid="torch-toggle"
          onclick={onToggleTorch}
        >
          <span>
            <strong>Flash / torch</strong>
            <span class="toggle-note">Continuous light from the rear camera while framing.</span>
          </span>
          <span class="toggle-state">{torchOn ? 'On' : 'Off'}</span>
        </button>
      {/if}

      {#if exposureVisible && exposureRange}
        <div class="field">
          <label class="field-label" for="exposure-range">
            <span>Exposure</span>
            <span class="field-value">{formatEv(exposureEv)}</span>
          </label>
          <input
            id="exposure-range"
            type="range"
            min={exposureRange.min}
            max={exposureRange.max}
            step={exposureRange.step > 0 ? exposureRange.step : 0.1}
            value={exposureEv}
            data-testid="exposure-slider"
            oninput={handleExposure}
          />
        </div>
      {/if}

      {#if facingMode === 'user'}
        <button
          type="button"
          class="toggle-row"
          aria-pressed={settings.saveMirrored}
          data-testid="mirror-toggle"
          onclick={() => {
            onUpdateSettings({ saveMirrored: !settings.saveMirrored });
          }}
        >
          <span>
            <strong>Save selfie mirrored</strong>
            <span class="toggle-note">
              Off by default: the preview is mirrored, but saved selfies are un-mirrored like a native camera.
            </span>
          </span>
          <span class="toggle-state">{settings.saveMirrored ? 'On' : 'Off'}</span>
        </button>
      {/if}
    </section>

    <section class="device-notes" aria-label="Device capability notes">
      <h3>Device capability notes</h3>
      {#if !torchVisible}
        <p class="device-note">This device/browser doesn't expose flash in the web camera.</p>
      {/if}
      {#if !exposureVisible}
        <p class="device-note">Exposure adjustment is not supported on this device/browser.</p>
      {/if}
      {#if !nativeZoomAvailable}
        <p class="device-note">Native zoom is not exposed; digital zoom is used instead.</p>
      {/if}
      {#if !caps.focus}
        <p class="device-note">Tap-to-focus is not supported on this browser; the camera uses auto focus.</p>
      {/if}
    </section>

    <div class="controls-footer">
      {#if galleryAvailable}
        <button type="button" class="btn btn-small" data-testid="saved-photos" onclick={onOpenGallery}>
          Saved photos
        </button>
      {/if}
      <button type="button" class="btn btn-small" onclick={onOpenHelp}>Help &amp; privacy</button>
      <button type="button" class="btn btn-small btn-ghost" data-testid="reset-settings" onclick={onReset}>
        Reset settings
      </button>
    </div>
  </div>
</div>

<style>
  .controls-panel {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .status-line {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: baseline;
    font-size: 0.85rem;
    padding: 8px 12px;
    border-radius: 12px;
    background: var(--bg-elev-2);
    border: 1px solid var(--line);
    font-variant-numeric: tabular-nums;
  }

  .status-note {
    font-size: 0.76rem;
    color: var(--muted);
  }

  .control-group {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .toggle-note {
    display: block;
    font-size: 0.78rem;
    font-weight: 400;
    color: var(--muted);
    margin-top: 2px;
  }

  .flip-guide {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .flip-label {
    font-size: 0.85rem;
    font-weight: 600;
  }

  .flip-buttons {
    display: flex;
    gap: 8px;
  }

  .flip-buttons :global(button) {
    flex: 1;
  }

  .flip-buttons :global(button[aria-pressed='true']) {
    border-color: var(--amber);
    background: rgba(242, 179, 61, 0.18);
  }

  .device-notes {
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--bg-elev-2);
    border: 1px solid var(--line);
  }

  .device-notes h3 {
    font-size: 0.82rem;
    color: var(--muted);
    margin-bottom: 4px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  .device-note {
    font-size: 0.8rem;
    color: var(--muted);
  }

  .device-note + .device-note {
    margin-top: 2px;
  }

  .controls-footer {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
