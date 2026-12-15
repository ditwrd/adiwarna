<script lang="ts">
  interface Props {
    resolution: string;
    hasCamera: boolean;
    torchSupported: boolean;
    exposureSupported: boolean;
    focusSupported: boolean;
    onClose: () => void;
    onOpenTextGuide: () => void;
    onOpenPractice: () => void;
    onReplayOnboarding: () => void;
    onResetSettings: () => void;
  }

  let {
    resolution,
    hasCamera,
    torchSupported,
    exposureSupported,
    focusSupported,
    onClose,
    onOpenTextGuide,
    onOpenPractice,
    onReplayOnboarding,
    onResetSettings,
  }: Props = $props();

  let panelEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    panelEl?.focus();
  });
</script>

<div class="sheet-layer">
  <div class="sheet-backdrop" role="presentation" onclick={onClose}></div>
  <div
    class="sheet-panel help-sheet"
    role="dialog"
    aria-modal="true"
    aria-label="Help and privacy"
    data-testid="help-sheet"
    tabindex="-1"
    bind:this={panelEl}
  >
    <header class="sheet-header">
      <h2 class="sheet-title">How to use</h2>
      <button type="button" class="sheet-close" data-testid="close-sheet" aria-label="Close help" onclick={onClose}>
        ×
      </button>
    </header>

    <section class="help-section">
      <h3>Taking a photo</h3>
      <ul class="help-list">
        <li>Pick a composition guide with the guide button at the top of the viewfinder.</li>
        <li>Use the tip card above the shutter for a quick hint about the selected guide.</li>
        <li>Tap the viewfinder to try tap-to-focus, and pinch with two fingers to zoom.</li>
        <li>Press the shutter to preview your photo. Save it to your device or share it from the preview.</li>
      </ul>
    </section>

    <section class="help-section">
      <h3>Privacy</h3>
      <p class="help-copy">
        No application server, database, upload endpoint, analytics, or telemetry. Photos and camera frames stay
        on-device. Cloudflare, as static host, processes standard request metadata (IP, user-agent, URL) under its
        own privacy policy.
      </p>
      <p class="help-copy">
        Photos are only saved or shared when you choose to do so. Nothing is uploaded automatically.
      </p>
    </section>

    <section class="help-section">
      <h3>Browser and device support</h3>
      <ul class="help-list">
        <li>The camera needs HTTPS or localhost and camera permission.</li>
        <li>HDR capture, 4K resolution guarantees, and manual focus controls are not available in web camera APIs.</li>
        <li>Resolution is best-effort; your device decides the actual size. Current negotiated resolution: {hasCamera ? resolution || 'Unknown' : 'No camera active'}.</li>
        <li>Flash/torch: {hasCamera ? (torchSupported ? 'exposed by this browser and device.' : 'not exposed by this device or browser.') : 'shown only when the device exposes it.'}</li>
        <li>Exposure adjustment: {hasCamera ? (exposureSupported ? 'available on this device.' : 'not exposed by this device or browser.') : 'shown only when the device exposes it.'}</li>
        <li>Tap-to-focus: {hasCamera ? (focusSupported ? 'supported by this browser.' : 'not supported on this browser; auto focus only.') : 'shown only when the browser supports it.'}</li>
        <li>On iPhone and iPad Home Screen apps, iOS can ask for camera permission each launch. If the installed app fails to open the camera, try opening Adiwarna in Safari.</li>
        <li>Storage in a Home Screen app is isolated from Safari, so stored settings and local photos may differ between the two.</li>
        <li>After the first load, the app works offline.</li>
      </ul>
    </section>

    <section class="help-section">
      <h3>More ways to learn</h3>
      <div class="help-actions">
        <button
          type="button"
          class="btn btn-small"
          data-testid="text-guide-button"
          onclick={onOpenTextGuide}
        >
          Text guide
        </button>
        <button
          type="button"
          class="btn btn-small"
          data-testid="practice-photo-button"
          onclick={onOpenPractice}
        >
          Practice with a photo
        </button>
        <button
          type="button"
          class="btn btn-small"
          data-testid="replay-onboarding"
          onclick={onReplayOnboarding}
        >
          Replay onboarding
        </button>
      </div>
    </section>

    <section class="help-section">
      <h3>Settings</h3>
      <button
        type="button"
        class="btn btn-small"
        data-testid="reset-settings"
        onclick={onResetSettings}
      >
        Reset settings
      </button>
    </section>
  </div>
</div>

<style>
  .help-sheet {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .help-section h3 {
    font-size: 0.95rem;
    margin-bottom: 6px;
    color: var(--amber);
  }

  .help-copy {
    font-size: 0.9rem;
    color: var(--paper);
    line-height: 1.5;
  }

  .help-copy + .help-copy {
    margin-top: 8px;
  }

  .help-list {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 0.88rem;
    color: var(--paper);
  }

  .help-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
