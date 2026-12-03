<script lang="ts">
  import type { ComponentProps } from "svelte";

  import TabbedShell from "./TabbedShell.svelte";

  let { title, ...rest }: ComponentProps<typeof TabbedShell> = $props();
  // svelte-ignore state_referenced_locally
  let current: string = $state(title);

  /** Change the title after mount, as a window whose title the proxy updates. */
  export function rename(next: string): void {
    current = next;
  }
</script>

<TabbedShell {...rest} title={current} />
