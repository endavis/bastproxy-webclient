<script lang="ts">
  import { viewSpanClass, type ViewLink, type ViewSpan } from "./model";

  let { spans, onlink }: { spans: readonly ViewSpan[]; onlink: (link: ViewLink) => void } =
    $props();
</script>

{#each spans as span, index (index)}
  {#if span.link !== undefined}
    {@const link = span.link}
    <button
      type="button"
      class="link {viewSpanClass(span)}"
      onclick={() => {
        onlink(link);
      }}
    >
      {span.text}
    </button>
  {:else}
    <span class={viewSpanClass(span)}>{span.text}</span>
  {/if}
{/each}

<style>
  :global(.italic) {
    font-style: italic;
  }
  :global(.underline) {
    text-decoration: underline;
  }
  .link {
    font: inherit;
    color: #8fb4ff;
    background: transparent;
    border: 0;
    padding: 0;
    text-decoration: underline;
    cursor: pointer;
  }
</style>
