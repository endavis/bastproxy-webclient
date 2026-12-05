<script lang="ts">
  import type { ComponentProps } from "svelte";

  import type { ViewBadgeSpan } from "../../view/model";
  import TabbedShell from "./TabbedShell.svelte";

  let { badge, ...rest }: ComponentProps<typeof TabbedShell> = $props();
  // svelte-ignore state_referenced_locally
  let current: readonly ViewBadgeSpan[] = $state(badge ?? []);

  /** Change the badge after mount, as a view whose badge the proxy updates. */
  export function rebadge(next: readonly ViewBadgeSpan[]): void {
    current = next;
  }
</script>

<TabbedShell {...rest} badge={current} />
