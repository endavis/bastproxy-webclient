<script lang="ts">
  import { tick, type Snippet } from "svelte";

  import { writeClipboard } from "./copy";
  import { withTooltip } from "./links";

  let {
    text,
    cls,
    tooltip,
    children,
  }: { text: string; cls: string; tooltip?: string; children: Snippet } = $props();

  const title = $derived(withTooltip(tooltip, "Copy to clipboard"));

  /** How long "Copied" stays, in milliseconds. */
  const SHOWN_MS = 1500;
  /** The most rows the fallback box grows to before it scrolls. */
  const MAX_ROWS = 8;

  let copied = $state(false);
  let fallback = $state(false);
  let box: HTMLTextAreaElement | undefined = $state();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const rows = $derived(Math.min(text.split("\n").length, MAX_ROWS));

  // Clears the timer when the span goes away, so it never sets state after unmount.
  $effect(() => () => {
    clearTimeout(timer);
  });

  async function copy(): Promise<void> {
    if (await writeClipboard(text)) {
      fallback = false;
      copied = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        copied = false;
      }, SHOWN_MS);
      return;
    }
    copied = false;
    fallback = true;
    await tick();
    box?.focus();
    box?.select();
  }
</script>

<!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
<button type="button" class="copy" {title} aria-description={title} onclick={copy}>
  <span class={cls}>{@render children()}</span>
</button><span class="copied" aria-live="polite">
  {copied ? "Copied" : ""}
</span>{#if fallback}<textarea
    bind:this={box}
    readonly
    aria-label="Text to copy"
    {rows}
    value={text}
    onblur={() => {
      fallback = false;
    }}
    onkeydown={(event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        fallback = false;
      }
    }}></textarea>{/if}

<style>
  .copy {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 0;
    padding: 0;
    cursor: copy;
    text-decoration: underline dotted;
  }
  .copied {
    font-size: 0.85em;
    margin-inline-start: 0.25rem;
    color: var(--window-link, #8fb4ff);
  }
  .copied:empty {
    margin: 0;
  }
  textarea {
    display: block;
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid currentcolor;
  }
</style>
