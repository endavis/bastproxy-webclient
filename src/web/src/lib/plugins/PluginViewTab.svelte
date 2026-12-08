<script lang="ts">
  import { tick } from "svelte";

  import type { Reply } from "../protocol/types";
  import { onInputSent } from "../terminal/activity";
  import { focusInput } from "../terminal/focus";
  import { spanClass } from "../terminal/spans";
  import { callLink } from "../view/links";
  import type { ViewLink, ViewNode } from "../view/model";
  import ViewNodes from "../view/ViewNodes.svelte";

  let {
    nodes,
    call,
  }: {
    nodes: readonly ViewNode[];
    /** Runs a link's command; without it a link says it needs a connection. */
    call?: ((command: string, args?: string | string[] | null) => Promise<Reply>) | undefined;
  } = $props();

  let status: Reply["lines"] = $state.raw([]);

  // The result clears on the user's next command, or with the ×.
  $effect(() => onInputSent(() => (status = [])));

  async function onlink(link: ViewLink): Promise<void> {
    status = await callLink(call, link);
    await tick();
    focusInput();
  }
</script>

<ViewNodes
  {nodes}
  onlink={(link) => {
    void onlink(link);
  }}
/>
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

<style>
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
