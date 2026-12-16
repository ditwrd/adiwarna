<script lang="ts">
  import { untrack } from 'svelte';
  import { getTemplatesByCategory } from '../templates';
  import { TEMPLATE_CATEGORIES } from '../lib/overlay/types';
  import type { OverlayTemplate, TemplateCategory } from '../lib/overlay/types';
  import { renderOverlaySvg } from '../lib/overlay/render-svg';

  interface Props {
    activeTemplate: OverlayTemplate;
    effectiveAspectString: string;
    onSelect: (template: OverlayTemplate) => void;
    onClose: () => void;
  }

  let { activeTemplate, effectiveAspectString, onSelect, onClose }: Props = $props();

  const categoryLabels: Record<TemplateCategory, string> = {
    classic: 'Classic',
    modern: 'Modern',
    fun: 'Fun',
    people: 'People',
  };

  let category = $state<TemplateCategory>(untrack(() => activeTemplate.category));
  let panelEl = $state<HTMLDivElement | null>(null);

  const visibleTemplates = $derived(getTemplatesByCategory(category));

  $effect(() => {
    const panel = panelEl;
    const items = visibleTemplates;

    if (!panel) return;

    if (items.length === 0) {
      panel.focus();

      return;
    }

    const selected = panel.querySelector<HTMLElement>('[aria-checked="true"]');

    if (selected) selected.focus();
    else panel.focus();
  });

  function selectCategory(next: TemplateCategory) {
    category = next;
  }

  function thumbnailFor(template: OverlayTemplate): string {
    return renderOverlaySvg(template, {
      aspect: effectiveAspectString,
      thumbnail: true,
      showSpots: true,
    });
  }
</script>

<div class="sheet-layer">
  <div class="sheet-backdrop" role="presentation" onclick={onClose}></div>
  <div
    class="sheet-panel picker-panel"
    role="dialog"
    aria-modal="true"
    aria-label="Choose a composition guide"
    data-testid="template-picker"
    tabindex="-1"
    bind:this={panelEl}
  >
    <header class="sheet-header">
      <div>
        <h2 class="sheet-title">Choose a guide</h2>
        <p class="picker-subtitle">Pick the composition guide that matches the scene.</p>
      </div>
      <button
        type="button"
        class="sheet-close"
        data-testid="template-close"
        aria-label="Close guide picker"
        onclick={onClose}
      >
        ×
      </button>
    </header>

    <div class="category-tabs" role="tablist" aria-label="Guide categories">
      {#each TEMPLATE_CATEGORIES as item (item)}
        <button
          type="button"
          role="tab"
          id={`picker-tab-${item}`}
          class="category-tab"
          class:active={category === item}
          aria-selected={category === item}
          aria-controls={`picker-panel-${item}`}
          data-testid={`template-tab-${item}`}
          onclick={() => selectCategory(item)}
        >
          {categoryLabels[item]}
        </button>
      {/each}
    </div>

    <div
      class="template-tabpanel"
      role="tabpanel"
      id={`picker-panel-${category}`}
      aria-labelledby={`picker-tab-${category}`}
    >
      <div class="template-grid" role="radiogroup" aria-label={`${categoryLabels[category]} guides`}>
        {#each visibleTemplates as template (template.id)}
          {@const selected = template.id === activeTemplate.id}
          <button
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={template.name}
            class="template-card"
            class:selected={selected}
            data-testid={`template-card-${template.id}`}
            onclick={() => onSelect(template)}
          >
            <div class="template-thumb" aria-hidden="true">
              {@html thumbnailFor(template)}
            </div>
            <div class="template-copy">
              <span class="template-name-row">
                <span class="template-name">{template.name}</span>
                {#if selected}
                  <span class="template-check" aria-hidden="true">✓</span>
                {/if}
              </span>
              <span class="template-tip">{template.tip}</span>
            </div>
          </button>
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .picker-panel {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .picker-subtitle {
    font-size: 0.82rem;
    color: var(--muted);
    margin-top: 2px;
  }

  .category-tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
    background: var(--bg-elev-2);
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 4px;
  }

  .category-tab {
    min-height: 44px;
    padding: 0 4px;
    border-radius: 999px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--muted);
    font-weight: 700;
    font-size: 0.84rem;
  }

  .category-tab.active {
    background: var(--amber);
    color: var(--amber-ink);
  }

  .template-tabpanel {
    min-height: 0;
  }

  .template-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }

  .template-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px;
    border-radius: 14px;
    border: 2px solid var(--line);
    background: var(--bg-elev-2);
    color: var(--paper);
    text-align: left;
    min-height: 44px;
  }

  .template-card.selected {
    border-color: var(--amber);
    background: rgba(242, 179, 61, 0.12);
  }

  .template-thumb {
    width: 100%;
    aspect-ratio: 4 / 3;
    border-radius: 10px;
    overflow: hidden;
    background: #101014;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .template-thumb :global(.overlay-svg) {
    width: 100%;
    height: 100%;
  }

  .template-copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .template-name-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .template-name {
    font-weight: 700;
    font-size: 0.92rem;
    line-height: 1.25;
  }

  .template-check {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 999px;
    background: var(--amber);
    color: var(--amber-ink);
    font-size: 0.78rem;
    font-weight: 800;
  }

  .template-tip {
    font-size: 0.78rem;
    color: var(--muted);
    line-height: 1.35;
  }
</style>
