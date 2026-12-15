<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { getTemplate, templates } from '../templates';
  import { renderOverlaySvg } from '../lib/overlay/render-svg';

  interface Props {
    initialTemplateId?: string;
    initialFile?: File | null;
    onBack: () => void;
  }

  let { initialTemplateId = 'rule-of-thirds', initialFile = null, onBack }: Props = $props();

  const resolvedInitial = untrack(() => getTemplate(initialTemplateId)) ?? templates[0];
  let selectedId = $state(resolvedInitial?.id ?? 'rule-of-thirds');
  const activeTemplate = $derived(getTemplate(selectedId) ?? templates[0]);

  let imageUrl = $state('');
  let imageWidth = $state(0);
  let imageHeight = $state(0);
  let errorMessage = $state('');
  let loading = $state(false);

  let inputEl = $state<HTMLInputElement | null>(null);
  let stageEl = $state<HTMLDivElement | null>(null);
  let frameEl = $state<HTMLDivElement | null>(null);

  const imageAspectString = $derived(
    imageWidth > 0 && imageHeight > 0 ? `${imageWidth}:${imageHeight}` : '',
  );

  const imageAspectValue = $derived(
    imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 4 / 3,
  );

  const overlaySvg = $derived(
    activeTemplate && imageAspectString
      ? renderOverlaySvg(activeTemplate, { aspect: imageAspectString, showSpots: true })
      : '',
  );

  function clearImageUrl() {
    if (imageUrl) {
      try {
        URL.revokeObjectURL(imageUrl);
      } catch {
        // Ignore object URL revoke failures.
      }

      imageUrl = '';
    }
  }

  onDestroy(() => {
    clearImageUrl();
  });

  $effect(() => {
    const ratio = imageAspectValue;
    const hasImage = Boolean(imageUrl);
    const stage = stageEl;
    const frame = frameEl;

    if (!hasImage || !stage || !frame) return;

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

  async function decodeImage(file: File): Promise<{ width: number; height: number }> {
    if ('createImageBitmap' in globalThis && globalThis.createImageBitmap) {
      const bitmap = await globalThis.createImageBitmap(file, { imageOrientation: 'from-image' });
      const dims = { width: bitmap.width, height: bitmap.height };

      try {
        bitmap.close();
      } catch {
        // Ignore close failures.
      }

      if (dims.width > 0 && dims.height > 0) return dims;
      throw new Error('Image has no dimensions.');
    }

    const url = URL.createObjectURL(file);

    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => reject(new Error('decode')), { once: true });
        img.src = url;
      });

      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        return { width: img.naturalWidth, height: img.naturalHeight };
      }

      throw new Error('Image has no dimensions.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function loadFile(file: File) {
    errorMessage = '';
    loading = true;

    try {
      const dims = await decodeImage(file);
      clearImageUrl();
      imageWidth = dims.width;
      imageHeight = dims.height;
      imageUrl = URL.createObjectURL(file);
    } catch {
      errorMessage = 'Could not read that image. Try a JPEG or PNG photo.';
    } finally {
      loading = false;
    }
  }

  async function handleFileChange(event: Event) {
    if (!(event.currentTarget instanceof HTMLInputElement)) return;
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';

    if (file) await loadFile(file);
  }

  onMount(() => {
    if (initialFile) void loadFile(initialFile);
  });

  function openPicker() {
    inputEl?.click();
  }

  function nextTemplate(delta: number) {
    if (templates.length === 0) return;
    const currentIndex = templates.findIndex((item) => item.id === selectedId);
    const nextIndex = (currentIndex + delta + templates.length) % templates.length;
    const next = templates[nextIndex];

    if (next) selectedId = next.id;
  }

  function handleSelectChange(event: Event) {
    if (!(event.currentTarget instanceof HTMLSelectElement)) return;
    const value = event.currentTarget.value;

    if (getTemplate(value)) selectedId = value;
  }
</script>

<main class="practice" data-testid="practice-screen">
  <header class="practice-header">
    <button
      type="button"
      class="btn btn-small"
      data-testid="practice-photo-back"
      aria-label="Back to entry"
      onclick={onBack}
    >
      ← Back
    </button>
    <h1>Practice with a photo</h1>
  </header>

  <p class="privacy-note">This photo stays on your device and is never uploaded.</p>

  <div class="toolbar">
    <button
      type="button"
      class="btn btn-small"
      data-testid="practice-photo-button"
      onclick={openPicker}
      disabled={loading}
    >
      {loading ? 'Reading photo…' : imageUrl ? 'Choose another photo' : 'Choose a photo'}
    </button>
    <input
      bind:this={inputEl}
      class="file-input"
      data-testid="practice-photo-input"
      type="file"
      accept="image/*"
      aria-label="Choose a photo from this device"
      onchange={handleFileChange}
    />
    <div class="template-nav">
      <button
        type="button"
        class="btn btn-small nav-step"
        aria-label="Previous guide"
        onclick={() => nextTemplate(-1)}
      >
        ‹
      </button>
      <select
        class="template-select"
        aria-label="Composition guide"
        value={selectedId}
        onchange={handleSelectChange}
      >
        {#each templates as template (template.id)}
          <option value={template.id}>{template.name}</option>
        {/each}
      </select>
      <button
        type="button"
        class="btn btn-small nav-step"
        aria-label="Next guide"
        onclick={() => nextTemplate(1)}
      >
        ›
      </button>
    </div>
  </div>

  {#if errorMessage}
    <p class="form-error" role="alert">{errorMessage}</p>
  {/if}

  <div class="stage" bind:this={stageEl}>
    {#if imageUrl}
      <div class="practice-frame" bind:this={frameEl}>
        <img
          class="practice-image"
          data-testid="practice-photo-image"
          src={imageUrl}
          alt=""
        />
        <div class="practice-overlay" data-testid="practice-photo-overlay">
          {@html overlaySvg}
        </div>
      </div>
    {:else}
      <div class="placeholder">
        <p class="placeholder-title">Choose a photo from your device</p>
        <p class="placeholder-copy">
          The photo is decoded locally in your browser. Pick a guide above to see how it lines up on your image.
        </p>
      </div>
    {/if}
  </div>

  {#if activeTemplate}
    <section class="tip-box" aria-live="polite">
      <h2>{activeTemplate.name}</h2>
      <p>{activeTemplate.tip}</p>
    </section>
  {/if}
</main>

<style>
  .practice {
    position: fixed;
    inset: 0;
    height: 100dvh;
    overflow: hidden;
    overscroll-behavior: none;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(14px + env(safe-area-inset-bottom, 0px));
  }

  .practice-header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .practice-header h1 {
    font-size: 1.2rem;
    line-height: 1.2;
  }

  .privacy-note {
    font-size: 0.82rem;
    color: var(--muted);
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .file-input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  .template-nav {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 240px;
    min-width: 0;
  }

  .nav-step {
    min-width: 44px;
    padding: 8px;
    font-size: 1.2rem;
    line-height: 1;
  }

  .template-select {
    flex: 1;
    min-width: 0;
  }

  .stage {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #000;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    position: relative;
    overflow: hidden;
  }

  .practice-frame {
    position: relative;
    width: var(--frame-width, 100%);
    height: var(--frame-height, 240px);
    max-width: 100%;
    max-height: 100%;
    background: #000;
    overflow: hidden;
  }

  .practice-image {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: fill;
    user-select: none;
    -webkit-user-select: none;
  }

  .practice-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .placeholder {
    padding: 24px;
    text-align: center;
    max-width: 320px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .placeholder-title {
    font-weight: 700;
  }

  .placeholder-copy {
    color: var(--muted);
    font-size: 0.9rem;
  }

  .tip-box {
    padding: 10px 12px;
    border-radius: 12px;
    border: 1px solid var(--line);
    background: var(--bg-elev);
  }

  .tip-box h2 {
    font-size: 0.9rem;
    color: var(--amber);
    margin-bottom: 2px;
  }

  .tip-box p {
    font-size: 0.86rem;
    color: var(--paper);
  }
</style>
