<script lang="ts">
  import { helpBlocks, inlineCode } from "./help";

  let { text }: { text: string } = $props();

  const blocks = $derived(helpBlocks(text));
</script>

{#snippet inline(line: string)}
  {#each inlineCode(line) as segment, index (index)}
    {#if segment.code}<code>{segment.text}</code>{:else}{segment.text}{/if}
  {/each}
{/snippet}

<div class="helptext">
  {#each blocks as block, index (index)}
    {#if block.kind === "heading"}
      <svelte:element this={`h${String(block.level)}`}>{@render inline(block.text)}</svelte:element>
    {:else if block.kind === "paragraph"}
      <p>{@render inline(block.text)}</p>
    {:else if block.kind === "list"}
      <ul>
        {#each block.items as item, itemIndex (itemIndex)}
          <li>{@render inline(item)}</li>
        {/each}
      </ul>
    {:else}
      <pre>{block.text}</pre>
    {/if}
  {/each}
</div>

<style>
  .helptext :global(p) {
    margin: 0 0 0.5rem;
    white-space: pre-line;
  }
  .helptext :global(h3),
  .helptext :global(h4),
  .helptext :global(h5),
  .helptext :global(h6) {
    margin: 0.5rem 0 0.25rem;
    font-size: 1em;
    color: var(--plugin-header, #6fd3e0);
  }
  .helptext :global(ul) {
    margin: 0 0 0.5rem;
    padding-left: 1.25rem;
  }
  .helptext :global(pre) {
    margin: 0 0 0.5rem;
    padding: 0.25rem;
    overflow-x: auto;
    background: #000;
  }
  .helptext :global(code) {
    color: var(--plugin-value, var(--window-text, #e5e5e5));
  }
</style>
