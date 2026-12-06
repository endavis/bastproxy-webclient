<script lang="ts">
  import { tick, type Snippet } from "svelte";

  import type { ViewTab } from "./model";

  let { tabs, panel }: { tabs: readonly ViewTab[]; panel: Snippet<[ViewTab]> } = $props();

  // The choice lives here and is not saved: only the window's own tab bar is.
  let chosen = $state(0);
  const at = $derived(chosen < tabs.length ? chosen : 0);
  const current = $derived(tabs[at]);

  const id = $props.id();
  const tabId = (index: number): string => `viewtab-${id}-${index}`;
  const panelId = `viewpanel-${id}`;

  function onkeydown(event: KeyboardEvent): void {
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
        next = (at - 1 + tabs.length) % tabs.length;
        break;
      case "ArrowRight":
        next = (at + 1) % tabs.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = tabs.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    chosen = next;
    void tick().then(() => {
      document.getElementById(tabId(next))?.focus();
    });
  }
</script>

{#if current !== undefined}
  <div class="strip" role="tablist">
    {#each tabs as tab, index (index)}
      <button
        type="button"
        role="tab"
        id={tabId(index)}
        aria-selected={index === at}
        aria-controls={panelId}
        tabindex={index === at ? 0 : -1}
        onclick={() => {
          chosen = index;
        }}
        {onkeydown}
      >
        {tab.label}
      </button>
    {/each}
  </div>
  <div id={panelId} role="tabpanel" aria-labelledby={tabId(at)}>
    {@render panel(current)}
  </div>
{/if}

<style>
  .strip {
    display: flex;
    gap: 0.125rem;
    overflow-x: auto;
    color: var(--window-tabs-text, inherit);
    background: var(--window-tabs-bg, transparent);
    border-bottom: 1px solid #3a4560;
  }
  button {
    font: inherit;
    font-family: var(--font-interface);
    color: inherit;
    background: transparent;
    border: 1px solid transparent;
    padding: 0.125rem 0.5rem;
    white-space: nowrap;
    cursor: pointer;
  }
  button[aria-selected="true"] {
    border-bottom-color: var(--window-tabs-text, #8fb4ff);
  }
</style>
