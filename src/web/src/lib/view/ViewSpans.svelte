<script lang="ts">
  import ViewCountdown from "./ViewCountdown.svelte";
  import { viewSpanClass, type ViewLink, type ViewSpan } from "./model";

  let { spans, onlink }: { spans: readonly ViewSpan[]; onlink: (link: ViewLink) => void } =
    $props();
</script>

{#snippet content(span: ViewSpan)}
  {#if span.countdown !== undefined}
    <ViewCountdown end={span.countdown} format={span.format} text={span.text} />
  {:else}
    {span.text}
  {/if}
{/snippet}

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
      {@render content(span)}
    </button>
  {:else}
    <span class={viewSpanClass(span)}>{@render content(span)}</span>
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
