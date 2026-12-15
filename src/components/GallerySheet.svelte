<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    deleteGalleryPhoto,
    GalleryError,
    listGalleryPhotos,
    storageEstimate,
    type GalleryItem,
  } from '../lib/storage/gallery';
  import { downloadBlob } from '../lib/share';

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();

  interface Entry {
    item: GalleryItem;
    url: string;
  }

  let entries = $state<Entry[]>([]);
  let loading = $state(true);
  let errorMessage = $state('');
  let usageNote = $state('');
  let panelEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    panelEl?.focus();
  });

  function formatBytes(value: number | undefined): string {
    if (value === undefined || !Number.isFinite(value) || value < 0) return '';

    if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;

    return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  }

  function revokeAll(list: Entry[]) {
    for (const entry of list) {
      try {
        URL.revokeObjectURL(entry.url);
      } catch {
        // Ignore revoke failures.
      }
    }
  }

  onDestroy(() => {
    revokeAll(entries);
  });

  $effect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [items, estimate] = await Promise.all([listGalleryPhotos(), storageEstimate()]);

        if (cancelled) return;
        entries = items.map((item) => ({ item, url: URL.createObjectURL(item.blob) }));
        const used = formatBytes(estimate.usage);
        const quota = formatBytes(estimate.quota);

        if (used && quota) usageNote = `Using about ${used} of ${quota} available browser storage.`;
        else if (used) usageNote = `Using about ${used} of browser storage.`;
      } catch (error) {
        if (cancelled) return;
        errorMessage =
          error instanceof GalleryError
            ? error.message
            : 'Could not load saved photos from this device.';
      } finally {
        if (!cancelled) loading = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  });

  function handleSave(entry: Entry) {
    const stamp = new Date(entry.item.createdAt).toISOString().replace(/[:.]/g, '-');
    downloadBlob(entry.item.blob, `adiwarna-${stamp}.jpg`);
  }

  async function handleDelete(entry: Entry) {
    errorMessage = '';

    try {
      await deleteGalleryPhoto(entry.item.id);
      entries = entries.filter((candidate) => candidate.item.id !== entry.item.id);

      try {
        URL.revokeObjectURL(entry.url);
      } catch {
        // Ignore revoke failures.
      }
    } catch (error) {
      errorMessage =
        error instanceof GalleryError ? error.message : 'Could not delete the photo. Please try again.';
    }
  }
</script>

<div class="sheet-layer">
  <div class="sheet-backdrop" role="presentation" onclick={onClose}></div>
  <div
    class="sheet-panel gallery-sheet"
    role="dialog"
    aria-modal="true"
    aria-label="Saved photos"
    data-testid="gallery-sheet"
    tabindex="-1"
    bind:this={panelEl}
  >
    <header class="sheet-header">
      <h2 class="sheet-title">Saved photos</h2>
      <button type="button" class="sheet-close" data-testid="close-sheet" aria-label="Close saved photos" onclick={onClose}>
        ×
      </button>
    </header>

    <p class="gallery-note">
      Photos kept on this device are stored in your browser. Clearing site data, browser storage pressure, or private
      browsing can remove them.
    </p>
    {#if usageNote}
      <p class="gallery-usage">{usageNote}</p>
    {/if}

    {#if errorMessage}
      <p class="form-error" role="alert">{errorMessage}</p>
    {/if}

    {#if loading}
      <p class="gallery-empty">Loading saved photos…</p>
    {:else if entries.length === 0}
      <p class="gallery-empty">No kept photos yet. Use "Keep on device" from a photo preview.</p>
    {:else}
      <ul class="gallery-list">
        {#each entries as entry (entry.item.id)}
          <li class="gallery-item">
            <img class="gallery-thumb" src={entry.url} alt="" />
            <div class="gallery-meta">
              <p class="gallery-date">{new Date(entry.item.createdAt).toLocaleString()}</p>
              <p class="gallery-guide">Guide: {entry.item.templateId}</p>
            </div>
            <div class="gallery-actions">
              <button type="button" class="btn btn-small" onclick={() => handleSave(entry)}>Save</button>
              <button
                type="button"
                class="btn btn-small btn-ghost"
                aria-label="Delete saved photo"
                onclick={() => {
                  void handleDelete(entry);
                }}
              >
                Delete
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .gallery-sheet {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .gallery-note,
  .gallery-usage,
  .gallery-empty {
    font-size: 0.85rem;
    color: var(--muted);
  }

  .gallery-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .gallery-item {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: 10px 12px;
    align-items: center;
    padding: 10px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--bg-elev-2);
  }

  .gallery-thumb {
    width: 72px;
    height: 72px;
    object-fit: cover;
    border-radius: 10px;
    background: #000;
  }

  .gallery-meta {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .gallery-date {
    font-size: 0.85rem;
    font-weight: 600;
  }

  .gallery-guide {
    font-size: 0.78rem;
    color: var(--muted);
    overflow-wrap: anywhere;
  }

  .gallery-actions {
    grid-column: 1 / -1;
    display: flex;
    gap: 8px;
  }

  .gallery-actions :global(button) {
    flex: 1;
  }
</style>
