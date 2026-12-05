<script lang="ts">
  import { tick, untrack } from "svelte";

  import type { Reply } from "../protocol/types";
  import { onInputSent } from "../terminal/activity";
  import { focusInput } from "../terminal/focus";
  import { spanClass } from "../terminal/spans";
  import type { WindowTabs } from "../windows/tabs";
  import { callLink } from "./links";
  import { windowTabs, type View, type ViewLink } from "./model";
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
  const shown = $derived(
    split === null
      ? view.body
      : (split.bodies[Math.max(0, split.labels.indexOf(tabs.active ?? ""))] ?? []),
  );

  $effect(() => {
    const labels = split?.labels ?? [];
    untrack(() => {
      tabs.declare(labels);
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

{#snippet body()}
  <ViewNodes nodes={shown} {onlink} />
{/snippet}

{#if view.center === true}
  <div class="center" use:middle>
    <ViewLines lines={view.header} {onlink} />
    <div class="fill"><div class="block">{@render body()}</div></div>
    <ViewLines lines={view.footer} {onlink} />
    {@render statusLine()}
  </div>
{:else}
  <ViewLines lines={view.header} {onlink} />
  {@render body()}
  <ViewLines lines={view.footer} {onlink} />
  {@render statusLine()}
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
  .fill {
    display: flex;
    flex: 1 0 auto;
  }
  .block {
    margin: auto;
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
