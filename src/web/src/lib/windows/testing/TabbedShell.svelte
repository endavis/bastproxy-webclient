<script lang="ts">
  import type { ComponentProps } from "svelte";

  import WindowShell from "../WindowShell.svelte";
  import TabbedContent from "./TabbedContent.svelte";

  let {
    names,
    follow,
    ...rest
  }: { names: readonly string[]; follow?: { id: string; first: boolean } } & Omit<
    ComponentProps<typeof WindowShell>,
    "children"
  > = $props();
</script>

<WindowShell {...rest}>
  {#snippet children(tabs)}
    <TabbedContent {tabs} {names} {follow} />
  {/snippet}
</WindowShell>
