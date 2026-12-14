<script lang="ts">
  import { tick, type Snippet } from "svelte";

  import { neighbourTab } from "../windows/tabs";
  import { getFollowContext } from "./follow";
  import { getTabReportContext, ShownTab } from "./tabReport";
  import type { ViewLink, ViewTab } from "./model";
  import ViewSpans from "./ViewSpans.svelte";

  let {
    tabs,
    selected,
    onlink,
    panel,
  }: {
    tabs: readonly ViewTab[];
    /** The id of the tab the view asks to show; followed when it changes. */
    selected?: string | undefined;
    onlink: (link: ViewLink) => void;
    panel: Snippet<[ViewTab]>;
  } = $props();

  // The choice is a tab id and lives here, unsaved: only the window's own tab bar is. A change of
  // `selected` replaces it; a re-render with the same `selected` leaves a click standing.
  let chosen: string | undefined = $state();
  let seen: string | undefined;
  // The ids and the shown tab as last rendered, to find the neighbour of a removed shown tab.
  let prevIds: readonly string[] = [];
  let prevShown: string | null = null;
  $effect.pre(() => {
    const ids = tabs.map((tab) => tab.id);
    const gone = neighbourTab(prevIds, ids, prevShown);
    if (gone !== null) chosen = gone;
    if (selected === seen) return;
    seen = selected;
    if (selected !== undefined) chosen = selected;
  });
  const wanted = $derived(chosen ?? selected);
  const found = $derived(tabs.findIndex((tab) => tab.id === wanted));
  const at = $derived(found === -1 ? 0 : found);
  const current = $derived(tabs[at]);
  // A stale choice naming no tab falls back to the first and has no neighbour to move to.
  $effect(() => {
    prevIds = tabs.map((tab) => tab.id);
    prevShown = found !== -1 || wanted === undefined ? (current?.id ?? null) : null;
  });

  // A followed view opens a tab the reader switches to at its bottom.
  const reveal = getFollowContext();
  let seenTab: string | undefined;
  let firstTab = true;
  $effect(() => {
    const now = current?.id;
    if (firstTab) {
      firstTab = false;
      seenTab = now;
      return;
    }
    if (now === seenTab) return;
    seenTab = now;
    reveal?.();
  });

  // The tab the strip shows is reported as the window's tab bar reports its own.
  const shownTab = new ShownTab(getTabReportContext());
  $effect(() => {
    void tabs;
    shownTab.show(current?.id);
  });
  $effect(() => () => {
    shownTab.clear();
  });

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
    chosen = tabs[next]?.id;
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
          chosen = tab.id;
        }}
        {onkeydown}
      >
        <ViewSpans spans={tab.spans} {onlink} plain />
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
