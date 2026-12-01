<script lang="ts">
  import Self from "./ViewNodes.svelte";
  import type { ViewLink, ViewNode } from "./model";
  import ViewLines from "./ViewLines.svelte";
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
  {:else}
    <ViewTabs tabs={node.tabs}>
      {#snippet panel(tab)}
        <Self nodes={tab.body} {onlink} />
      {/snippet}
    </ViewTabs>
  {/if}
{/each}
