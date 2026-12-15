<script module lang="ts">
  export interface PreviewData {
    url: string;
    blob: Blob;
    width: number;
    height: number;
    templateId: string;
    burned: boolean;
  }
</script>

<script lang="ts">
  import { blobToFile, canShareFile, downloadBlob, shareFile } from '../lib/share';
  import {
    addGalleryPhoto,
    GalleryError,
    isGalleryAvailable,
    requestPersistentStorage,
  } from '../lib/storage/gallery';

  interface Props {
    preview: PreviewData;
    onRetake: () => void;
    onToast: (message: string) => void;
  }

  let { preview, onRetake, onToast }: Props = $props();

  let panelEl = $state<HTMLDivElement | null>(null);
  let keeping = $state(false);
  let galleryError = $state('');

  const filename = `adiwarna-${Date.now()}.jpg`;
  const file = $derived(blobToFile(preview.blob, filename));
  const shareAvailable = $derived(canShareFile(file));
  const galleryAvailable = $derived(isGalleryAvailable());

  $effect(() => {
    panelEl?.focus();
  });

  function handleSave() {
    downloadBlob(file, file.name);
    onToast('Photo saved to your device.');
    void requestPersistentStorage();
  }

  async function handleShare() {
    const result = await shareFile(file);

    if (result === 'shared') {
      onToast('Photo shared.');
    } else if (result === 'unsupported') {
      onToast('Sharing is not supported on this browser. Save the photo instead.');
    }

    void requestPersistentStorage();
  }

  async function handleKeep() {
    if (keeping) return;
    keeping = true;
    galleryError = '';

    try {
      await addGalleryPhoto({
        blob: preview.blob,
        templateId: preview.templateId,
        createdAt: Date.now(),
        width: preview.width,
        height: preview.height,
      });
      onToast('Photo kept on this device.');
      void requestPersistentStorage();
    } catch (error) {
      if (error instanceof GalleryError) {
        galleryError = error.message;
      } else if (error instanceof Error && error.message) {
        galleryError = error.message;
      } else {
        galleryError = 'Could not keep the photo on this device.';
      }
    } finally {
      keeping = false;
    }
  }
</script>

<div class="sheet-layer">
  <div class="sheet-backdrop" role="presentation" onclick={onRetake}></div>
  <div
    class="sheet-panel preview-panel"
    role="dialog"
    aria-modal="true"
    aria-label="Photo preview"
    data-testid="preview-sheet"
    tabindex="-1"
    bind:this={panelEl}
  >
    <header class="sheet-header">
      <h2 class="sheet-title">Your photo</h2>
      <button
        type="button"
        class="sheet-close"
        aria-label="Close preview and retake"
        onclick={onRetake}
      >
        ×
      </button>
    </header>

    <div class="image-wrap">
      <img
        class="preview-image"
        data-testid="preview-image"
        src={preview.url}
        alt=""
      />
    </div>

    <p class="preview-meta">{preview.width}×{preview.height}</p>

    {#if preview.burned}
      <p class="burn-disclosure" data-testid="burn-disclosure">
        Composition guide is burned into this photo.
      </p>
    {/if}

    <div class="preview-actions">
      <button type="button" class="btn btn-primary" data-testid="save-photo" onclick={handleSave}>
        Save photo
      </button>
      {#if shareAvailable}
        <button
          type="button"
          class="btn"
          data-testid="share-photo"
          onclick={() => {
            void handleShare();
          }}
        >
          Share
        </button>
      {/if}
      {#if galleryAvailable}
        <button
          type="button"
          class="btn"
          data-testid="keep-photo"
          disabled={keeping}
          onclick={() => {
            void handleKeep();
          }}
        >
          {keeping ? 'Saving…' : 'Keep on device'}
        </button>
      {/if}
      <button type="button" class="btn btn-ghost" data-testid="retake-photo" onclick={onRetake}>
        Retake
      </button>
    </div>

    {#if galleryError}
      <p class="form-error" role="alert">{galleryError}</p>
    {/if}

    <p class="privacy-note">This photo stays on your device unless you save or share it.</p>
  </div>
</div>

<style>
  .preview-panel {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .image-wrap {
    background: #000;
    border-radius: 14px;
    border: 1px solid var(--line);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    max-height: 48dvh;
  }

  .preview-image {
    display: block;
    max-width: 100%;
    max-height: 48dvh;
    object-fit: contain;
    width: auto;
    height: auto;
    -webkit-touch-callout: default;
  }

  .preview-meta {
    font-size: 0.8rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }

  .burn-disclosure {
    padding: 8px 12px;
    border-radius: 10px;
    background: rgba(242, 179, 61, 0.12);
    border: 1px solid rgba(242, 179, 61, 0.35);
    font-size: 0.85rem;
    color: #ffe2a8;
  }

  .preview-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .preview-actions :global(button) {
    flex: 1 1 130px;
  }

  .privacy-note {
    font-size: 0.78rem;
    color: var(--muted);
  }
</style>
