<script lang="ts">
  import ViewCountdown from "./ViewCountdown.svelte";
  import ViewCopy from "./ViewCopy.svelte";
  import { linkTitle } from "./links";
  import { viewSpanClass, type ViewLink, type ViewSpan } from "./model";

  let {
    spans,
    onlink,
    plain = false,
  }: {
    spans: readonly ViewSpan[];
    onlink: (link: ViewLink) => void;
    /** Colours and styles only: no link or copy button, for a place a button cannot go (a summary). */
    plain?: boolean;
  } = $props();
</script>

{#snippet content(span: ViewSpan)}
  {#if span.countdown !== undefined}
    <ViewCountdown end={span.countdown} format={span.format} text={span.text} />
  {:else}
    {span.text}
  {/if}
{/snippet}

{#each spans as span, index (index)}
  {#if !plain && span.link !== undefined}
    {@const link = span.link}
    <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
    <button
      type="button"
      class="link {viewSpanClass(span)}"
      title={linkTitle(link)}
      aria-description={linkTitle(link)}
      onclick={() => {
        onlink(link);
      }}
    >
      {@render content(span)}
    </button>
  {:else if !plain && span.copy !== undefined}
    <ViewCopy text={span.copy} cls={viewSpanClass(span)}>{@render content(span)}</ViewCopy>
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
    color: var(--window-link, #8fb4ff);
    background: transparent;
    border: 0;
    padding: 0;
    text-decoration: underline;
    cursor: pointer;
  }
</style>
