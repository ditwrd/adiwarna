<script lang="ts">
  interface Props {
    onSkip: () => void;
    onNext: () => void;
    onDone: () => void;
  }

  let { onSkip, onNext, onDone }: Props = $props();

  interface Step {
    title: string;
    body: string;
  }

  const steps: Step[] = [
    {
      title: 'Pick a guide',
      body: 'Choose a composition guide such as Rule of Thirds from the guide picker. Each guide draws lines that show where photos usually feel balanced.',
    },
    {
      title: 'Frame your shot',
      body: 'Line up your subject with the guide. Read the tip card above the shutter for a quick, practical hint about what to place where.',
    },
    {
      title: 'Tap to focus, pinch to zoom, shoot',
      body: 'Tap the viewfinder to try focusing, pinch with two fingers to zoom, then press the shutter. Preview your photo before you save or share it.',
    },
  ];

  let step = $state(0);
  const current = $derived(steps[step] ?? steps[0]);
  const isLast = $derived(step >= steps.length - 1);
  let panelEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    panelEl?.focus();
  });

  function handleNext() {
    onNext();

    if (!isLast) step += 1;
  }

  function handleSkip() {
    onSkip();
  }

  function handleDone() {
    onDone();
  }
</script>

<div class="modal-layer">
  <div class="modal-backdrop"></div>
  <div
    class="modal-panel"
    role="dialog"
    aria-modal="true"
    aria-label="How to use Adiwarna"
    data-testid="onboarding"
    tabindex="-1"
    bind:this={panelEl}
  >
    <p class="eyebrow">Welcome to Adiwarna</p>
    <h2 class="step-title">{current?.title ?? ''}</h2>
    <p class="step-body">{current?.body ?? ''}</p>

    <div class="dots" aria-hidden="true">
      {#each steps as item, index (item.title)}
        <span class="dot" class:active={index === step}></span>
      {/each}
    </div>
    <p class="step-count" aria-live="polite">Step {step + 1} of {steps.length}</p>

    <p class="privacy-line">Photos never leave your device.</p>

    <div class="actions">
      <button type="button" class="btn btn-ghost" data-testid="onboarding-skip" onclick={handleSkip}>
        Skip
      </button>
      {#if isLast}
        <button type="button" class="btn btn-primary" data-testid="onboarding-done" onclick={handleDone}>
          Done
        </button>
      {:else}
        <button type="button" class="btn btn-primary" data-testid="onboarding-next" onclick={handleNext}>
          Next
        </button>
      {/if}
    </div>
  </div>
</div>

<style>
  .modal-layer {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    padding-bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  }

  .modal-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.72);
  }

  .modal-panel {
    position: relative;
    z-index: 1;
    width: min(100%, 420px);
    background: var(--bg-elev);
    border: 1px solid var(--line);
    border-radius: 22px;
    padding: 22px 20px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
  }

  .modal-panel:focus {
    outline: none;
  }

  .eyebrow {
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--amber);
    margin-bottom: 8px;
  }

  .step-title {
    font-size: 1.4rem;
    line-height: 1.25;
    margin-bottom: 10px;
  }

  .step-body {
    color: var(--muted);
    font-size: 0.98rem;
    min-height: 6.5em;
  }

  .dots {
    display: flex;
    gap: 8px;
    margin-top: 18px;
  }

  .dot {
    width: 22px;
    height: 5px;
    border-radius: 999px;
    background: var(--bg-elev-3);
  }

  .dot.active {
    background: var(--amber);
  }

  .step-count {
    font-size: 0.8rem;
    color: var(--muted);
    margin-top: 8px;
  }

  .privacy-line {
    margin-top: 14px;
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(242, 179, 61, 0.1);
    border: 1px solid rgba(242, 179, 61, 0.3);
    font-weight: 600;
    font-size: 0.92rem;
  }

  .actions {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-top: 18px;
  }

  .actions :global(button) {
    flex: 1;
  }
</style>
