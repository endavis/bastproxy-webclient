<script lang="ts">
  import Self from "./ViewNodes.svelte";
  import type { ViewLink, ViewNode } from "./model";
  import ViewLines from "./ViewLines.svelte";
  import ViewSpans from "./ViewSpans.svelte";
  import ViewTable from "./ViewTable.svelte";
  import ViewTabs from "./ViewTabs.svelte";

  let { nodes, onlink }: { nodes: readonly ViewNode[]; onlink: (link: ViewLink) => void } =
    $props();
</script>

{#each nodes as node, index (index)}
  {#if node.type === "text"}
    <ViewLines lines={node.lines} {onlink} />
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
        class:center={node.summary.align === "center"}
        class:right={node.summary.align === "right"}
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
  }
  summary {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .center {
    text-align: center;
  }
  .right {
    text-align: right;
  }
  .body {
    padding-inline-start: 1rem;
  }
</style>
