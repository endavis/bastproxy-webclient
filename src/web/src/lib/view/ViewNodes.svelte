<script lang="ts">
  import Self from "./ViewNodes.svelte";
  import type { ViewLink, ViewNode } from "./model";
  import { lineLimit, newestLines } from "./lineLimit";
  import ViewLines from "./ViewLines.svelte";
  import ViewSpans from "./ViewSpans.svelte";
  import ViewTable from "./ViewTable.svelte";
  import ViewTabs from "./ViewTabs.svelte";

  let { nodes, onlink }: { nodes: readonly ViewNode[]; onlink: (link: ViewLink) => void } =
    $props();

  // The window's line limit, read once; the getter follows a change of it.
  const limit = lineLimit();
</script>

{#each nodes as node, index (index)}
  {#if node.type === "text"}
    <ViewLines lines={newestLines(node.lines, limit())} {onlink} />
  {:else if node.type === "table"}
    <ViewTable table={node} {onlink} />
  {:else if node.type === "tabs"}
    <ViewTabs tabs={node.tabs} selected={node.selected} {onlink}>
      {#snippet panel(tab)}
        <Self nodes={tab.body} {onlink} />
      {/snippet}
    </ViewTabs>
  {:else}
    <details class="details" open={node.open} data-owns-focus>
      <summary
        class={{
          center: node.summary.align === "center",
          right: node.summary.align === "right",
        }}
      >
        <ViewSpans spans={node.summary.spans} {onlink} plain />
      </summary>
      <div class="body"><Self nodes={node.body} {onlink} /></div>
    </details>
  {/if}
{/each}

<style>
  .details {
    margin: 0.25rem 0;
  }
  summary {
    cursor: pointer;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    list-style: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  /* #161: the marker hangs in a --view-marker wide margin left of the text, so a summary's text
     lines up with a plain line. The empty alt text keeps the accessible name the summary's text. */
  summary::before {
    content: "▶" / "";
    display: inline-block;
    inline-size: var(--view-marker, 1.25em);
    margin-inline-start: calc(-1 * var(--view-marker, 1.25em));
  }
  .details[open] > summary::before {
    content: "▼" / "";
  }
  .center {
    text-align: center;
  }
  .right {
    text-align: right;
  }
  .body {
    padding-inline-start: var(--view-marker, 1.25em);
  }
</style>
