<script lang="ts">
  import { tick, untrack } from "svelte";

  import type { Reply } from "../protocol/types";
  import { onInputSent } from "../terminal/activity";
  import { focusInput } from "../terminal/focus";
  import { spanClass } from "../terminal/spans";
  import type { WindowTabs } from "../windows/tabs";
  import { callLink } from "./links";
  import { applyHeaderRows, hasDetails, windowTabs, type View, type ViewLink } from "./model";
  import ViewLines from "./ViewLines.svelte";
  import ViewNodes from "./ViewNodes.svelte";

  let {
    view,
    tabs,
    call,
  }: {
    view: View;
    tabs: WindowTabs;
    /** Runs a link's command; without it a link says it needs a connection. */
    call?: (command: string, args?: string | string[] | null) => Promise<Reply>;
  } = $props();

  // A view that is one tabs node drives the window's tab bar; any other tabs are drawn inside.
  const split = $derived(windowTabs(view));
  // #161: a view with a details node reserves the margin its markers hang in.
  const gutter = $derived(hasDetails(view.body));
  const shown = $derived.by(() => {
    if (split === null) return view.body;
    const ids = split.tabs.map((tab) => tab.id);
    const at = Math.max(0, ids.indexOf(tabs.active ?? ""));
    return split.bodies[at] ?? [];
  });

  $effect(() => {
    const declared = split?.tabs ?? [];
    untrack(() => {
      tabs.declare(declared);
    });
  });

  // The tab the view asks to show is followed when it changes, not on every render: a click on
  // another tab stands until the view asks for a different one. The first sight of one yields to
  // a saved choice.
  let seenSelected: string | undefined;
  $effect(() => {
    const wanted = split?.selected;
    const first = seenSelected === undefined;
    if (wanted === seenSelected) return;
    seenSelected = wanted;
    if (wanted === undefined) return;
    untrack(() => {
      tabs.follow(wanted, first);
    });
  });

  // Content that goes away (the topic stopped sending a view) takes its tab bar with it.
  $effect(() => () => {
    untrack(() => {
      tabs.declare([]);
    });
  });

  let status: Reply["lines"] = $state.raw([]);

  // The result clears on the user's next command; a view has no live output, so it also has a ×.
  $effect(() => onInputSent(() => (status = [])));

  async function run(link: ViewLink): Promise<void> {
    status = await callLink(call, link);
    await tick();
    focusInput();
  }

  /** Scrolls the window's content so the middle of an oversized block is in view. */
  function middle(node: HTMLElement): void {
    const scroller = node.parentElement;
    if (scroller === null) return;
    scroller.scrollLeft = Math.max(0, (scroller.scrollWidth - scroller.clientWidth) / 2);
    scroller.scrollTop = Math.max(0, (scroller.scrollHeight - scroller.clientHeight) / 2);
  }

  /** Runs a link's command as a call, as a click on a link does; a window menu item uses it. */
  export function runLink(link: ViewLink): Promise<void> {
    return run(link);
  }

  function onlink(link: ViewLink): void {
    void run(link);
  }
</script>

{#snippet statusLine()}
  <div class="statuswrap">
    <div class="status" role="status">
      {#each status as line, row (row)}
        <div>
          {#each line as span, index (index)}
            <span class={spanClass(span)}>{span.text}</span>
          {/each}
        </div>
      {/each}
    </div>
    {#if status.length > 0}
      <button
        type="button"
        class="dismiss"
        aria-label="Dismiss link result"
        onclick={() => (status = [])}
      >
        ×
      </button>
    {/if}
  </div>
{/snippet}

{#snippet header()}
  {#if view.headerRows !== undefined}
    {@const rows = view.headerRows}
    <div
      class="headerband"
      {@attach (element) => {
        applyHeaderRows(element, rows);
      }}
    >
      <ViewLines lines={view.header} {onlink} />
    </div>
  {:else}
    <ViewLines lines={view.header} {onlink} />
  {/if}
{/snippet}

{#snippet body()}
  <ViewNodes nodes={shown} {onlink} />
{/snippet}

{#snippet content()}
  {@render header()}
  {@render body()}
  <ViewLines lines={view.footer} {onlink} />
  {@render statusLine()}
{/snippet}

{#if view.center === true}
  <div class="center" class:gutter use:middle>
    {@render header()}
    <div class="fill"><div class="block">{@render body()}</div></div>
    <ViewLines lines={view.footer} {onlink} />
    {@render statusLine()}
  </div>
{:else if gutter}
  <div class="gutter">{@render content()}</div>
{:else}
  {@render content()}
{/if}

<style>
  /* min-width and min-height fill the content area; a larger block grows the box and scrolls.
     Auto margins (not justify-content) centre a smaller block yet never push a larger one off the
     scrollable start edge. */
  .center {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: max-content;
    min-width: 100%;
    min-height: 100%;
  }
  .gutter {
    --view-marker: 1.25em;
    padding-inline-start: var(--view-marker);
  }
  .fill {
    display: flex;
    flex: 1 0 auto;
  }
  .block {
    margin: auto;
  }
  /* A header of exactly --view-header-rows rows: the box never grows or shrinks with its text, and
     wrapped text is clamped to the rows. contain keeps long header text from widening an auto-sized
     window; flex none keeps the height in centre mode. */
  .headerband {
    box-sizing: border-box;
    flex: none;
    contain: inline-size;
    overflow: hidden;
    line-height: 1.3;
    height: calc(var(--view-header-rows) * 1.3em);
    background: color-mix(in srgb, var(--window-text, #e5e5e5) 8%, var(--window-bg, #1a1a1a));
  }
  .headerband :global(.line) {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--view-header-rows);
    line-clamp: var(--view-header-rows);
    overflow: hidden;
  }
  .statuswrap {
    position: relative;
  }
  .status {
    white-space: pre-wrap;
  }
  .dismiss {
    position: absolute;
    top: 0;
    right: 0;
    font: inherit;
    color: inherit;
    background: transparent;
    border: 0;
    padding: 0 0.25rem;
    cursor: pointer;
  }
</style>
