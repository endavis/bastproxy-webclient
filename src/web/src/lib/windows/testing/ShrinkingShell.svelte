<script lang="ts">
  import type { ComponentProps } from "svelte";

  import WindowShell from "../WindowShell.svelte";
  import TabbedContent from "./TabbedContent.svelte";

  let {
    names: initial,
    ...rest
  }: { names: readonly string[] } & Omit<ComponentProps<typeof WindowShell>, "children"> = $props();

  // svelte-ignore state_referenced_locally
  let names: readonly string[] = $state(initial);

  /** Declare a different set of tabs, as a view that changes its sections does. */
  export function setNames(next: readonly string[]): void {
    names = next;
  }
</script>

<WindowShell {...rest}>
  {#snippet children(tabs)}
    <TabbedContent {tabs} {names} />
  {/snippet}
</WindowShell>
