<script lang="ts">
  import { lineLimit, setLineLimitContext } from "../lineLimit";

  let { max, provide = true }: { max?: number; provide?: boolean } = $props();

  // The context is read once, as the real consumers do; the getter keeps `max` live.
  // svelte-ignore state_referenced_locally
  if (provide) setLineLimitContext(() => max);
  const read = lineLimit();
</script>

<output data-testid="limit">{String(read())}</output>
