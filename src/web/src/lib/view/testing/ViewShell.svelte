<script lang="ts">
  import type { ComponentProps } from "svelte";

  import WindowShell from "../../windows/WindowShell.svelte";
  import ViewRenderer from "../ViewRenderer.svelte";

  let {
    view,
    call,
    tabReport,
    maxLines,
    headerOnly,
    ...rest
  }: Pick<
    ComponentProps<typeof ViewRenderer>,
    "view" | "call" | "tabReport" | "maxLines" | "headerOnly"
  > &
    Omit<ComponentProps<typeof WindowShell>, "children"> = $props();
</script>

<WindowShell {...rest}>
  {#snippet children(tabs)}
    <ViewRenderer {view} {tabs} {call} {tabReport} {maxLines} {headerOnly} />
  {/snippet}
</WindowShell>
