<script lang="ts">
  import { tick } from "svelte";

  import type { OutputLine } from "../protocol/types";
  import { gridSize, type GridSize } from "./size";
  import { spanClass } from "./spans";

  let {
    lines,
    onsize,
    maxLines = 5000,
  }: {
    lines: readonly OutputLine[];
    onsize?: (size: GridSize) => void;
    maxLines?: number;
  } = $props();

  let box: HTMLDivElement | undefined = $state();
  let probe: HTMLSpanElement | undefined = $state();
  let pinned = $state(true);

  const shown = $derived(lines.length > maxLines ? lines.slice(lines.length - maxLines) : lines);

  function atBottom(element: HTMLElement): boolean {
    return element.scrollHeight - element.scrollTop - element.clientHeight <= 4;
  }

  function onscroll(): void {
    if (box) pinned = atBottom(box);
  }

  function scrollToEnd(): void {
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    pinned = true;
  }

  function measure(): void {
    if (!box || !probe) return;
    const rect = probe.getBoundingClientRect();
    const size = gridSize(box.clientWidth, box.clientHeight, rect.width / 10, rect.height);
    if (size !== null) onsize?.(size);
  }

  $effect(() => {
    void shown;
    if (pinned) {
      void tick().then(() => {
        if (pinned) scrollToEnd();
      });
    }
  });

  $effect(() => {
    measure();
  });
</script>

<svelte:window onresize={measure} />

<div class="wrap">
  <!-- A scrollable region must be reachable by keyboard so it can be scrolled without a mouse. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="output" role="log" aria-label="MUD output" tabindex="0" bind:this={box} {onscroll}>
    {#each shown as line (line)}
      <div class="line" class:prompt={line.prompt}>
        {#each line.spans as span, index (index)}
          <span class={spanClass(span)}>{span.text}</span>
        {/each}
      </div>
    {/each}
    <span class="probe" aria-hidden="true" bind:this={probe}>0000000000</span>
  </div>
  {#if !pinned}
    <button type="button" class="jump" onclick={scrollToEnd}>Jump to newest</button>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
  }
  .output {
    flex: 1;
    overflow-y: auto;
    padding: 0.25rem 0.5rem;
    font-family: var(--font-content);
    font-size: 14px;
    line-height: 1.3;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: #000;
    color: #e5e5e5;
  }
  .line {
    min-height: 1.3em;
    /* Off-screen lines skip layout and paint, so a full panel stays cheap to update. */
    content-visibility: auto;
    contain-intrinsic-block-size: auto 1.3em;
  }
  .prompt {
    border-left: 3px solid #5c5cff;
    padding-left: 0.4rem;
    background: #10101c;
  }
  .probe {
    position: absolute;
    top: 0;
    left: 0;
    visibility: hidden;
    white-space: pre;
    pointer-events: none;
  }
  .jump {
    position: absolute;
    right: 1.5rem;
    bottom: 0.75rem;
  }
  :global(.bold) {
    font-weight: bold;
  }
</style>
