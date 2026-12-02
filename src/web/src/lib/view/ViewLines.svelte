<script lang="ts">
  import type { ViewLine, ViewLink } from "./model";
  import ViewSpans from "./ViewSpans.svelte";

  let { lines, onlink }: { lines: readonly ViewLine[]; onlink: (link: ViewLink) => void } =
    $props();
</script>

{#each lines as line, index (index)}
  <div class="line" class:center={line.align === "center"} class:right={line.align === "right"}>
    <ViewSpans spans={line.spans} {onlink} />
  </div>
{/each}

<style>
  .line {
    min-height: 1.3em;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .center {
    text-align: center;
  }
  .right {
    text-align: right;
  }
</style>
