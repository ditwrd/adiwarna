<script lang="ts">
  import { getTemplatesByCategory } from '../templates';
  import { TEMPLATE_CATEGORIES } from '../lib/overlay/types';
  import type { TemplateCategory } from '../lib/overlay/types';
  import { renderOverlaySvg } from '../lib/overlay/render-svg';

  interface Props {
    onBack: () => void;
  }

  let { onBack }: Props = $props();

  const labels: Record<TemplateCategory, string> = {
    classic: 'Classic photography theory',
    modern: 'Modern social formats',
    fun: 'Fun and scenario guides',
    people: 'People and portrait guides',
  };

  const groups = TEMPLATE_CATEGORIES.map((category) => ({
    category,
    label: labels[category],
    templates: getTemplatesByCategory(category),
  }));

  function thumbnailSvg(template: (typeof groups)[number]['templates'][number]): string {
    const aspect = template.aspect !== 'any' ? template.aspect : '4:3';

    return renderOverlaySvg(template, { aspect, thumbnail: true, showSpots: true });
  }
</script>

<main class="text-guide" data-testid="text-guide">
  <header class="guide-header">
    <button type="button" class="btn btn-small" data-testid="close-sheet" aria-label="Back to entry" onclick={onBack}>
      ← Back
    </button>
    <h1>Composition guides</h1>
    <p class="lead">
      Read the guides without using the camera. Each guide shows a simple rule, a one-line tip, and a description.
    </p>
  </header>

  {#each groups as group (group.category)}
    <section class="group" aria-labelledby={`group-${group.category}`}>
      <h2 id={`group-${group.category}`}>{group.label}</h2>
      <ul class="guide-list">
        {#each group.templates as template (template.id)}
          <li class="guide-card">
            <div class="thumb" aria-hidden="true">
              {@html thumbnailSvg(template)}
            </div>
            <div class="guide-copy">
              <h3>{template.name}</h3>
              <p class="tip">{template.tip}</p>
              <p class="description">{template.description}</p>
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</main>

<style>
  .text-guide {
    min-height: 100dvh;
    padding: calc(16px + env(safe-area-inset-top, 0px)) 16px calc(32px + env(safe-area-inset-bottom, 0px));
    max-width: 760px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .guide-header {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .guide-header h1 {
    font-size: 1.7rem;
    line-height: 1.15;
  }

  .lead {
    color: var(--muted);
    font-size: 0.95rem;
  }

  .group h2 {
    font-size: 1.05rem;
    color: var(--amber);
    margin-bottom: 10px;
  }

  .guide-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .guide-card {
    display: flex;
    gap: 14px;
    padding: 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--bg-elev);
  }

  .thumb {
    flex: 0 0 88px;
    width: 88px;
    height: 88px;
    border-radius: 10px;
    background: #1a1a1f;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .thumb :global(.overlay-svg) {
    width: 100%;
    height: 100%;
  }

  .guide-copy {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .guide-copy h3 {
    font-size: 1rem;
  }

  .tip {
    font-size: 0.9rem;
    color: var(--paper);
  }

  .description {
    font-size: 0.85rem;
    color: var(--muted);
  }
</style>
