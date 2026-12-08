<script lang="ts">
  import type { ComponentProps } from "svelte";

  import type { PluginState } from "../plugins";
  import PluginWindow from "../PluginWindow.svelte";

  // Holds the topic's snapshot as state, so a test can send the window a new one.
  let {
    first,
    ...rest
  }: { first: PluginState | null } & Omit<ComponentProps<typeof PluginWindow>, "snapshot"> =
    $props();

  // svelte-ignore state_referenced_locally
  let snapshot: PluginState | null = $state.raw(first);

  export function set(next: PluginState | null): void {
    snapshot = next;
  }
</script>

<PluginWindow {...rest} {snapshot} />
