<script lang="ts">
  import type { ComponentProps } from "svelte";

  import WindowShell from "../WindowShell.svelte";
  import TabbedContent from "./TabbedContent.svelte";

  let {
    names,
    ...rest
  }: { names: readonly string[] } & Omit<ComponentProps<typeof WindowShell>, "children"> = $props();
</script>

<WindowShell {...rest}>
  {#snippet children(tabs)}
    <TabbedContent {tabs} {names} />
  {/snippet}
</WindowShell>
