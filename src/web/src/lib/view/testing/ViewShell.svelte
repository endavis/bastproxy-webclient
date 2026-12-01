<script lang="ts">
  import type { ComponentProps } from "svelte";

  import WindowShell from "../../windows/WindowShell.svelte";
  import ViewRenderer from "../ViewRenderer.svelte";

  let {
    view,
    call,
    ...rest
  }: Pick<ComponentProps<typeof ViewRenderer>, "view" | "call"> &
    Omit<ComponentProps<typeof WindowShell>, "children"> = $props();
</script>

<WindowShell {...rest}>
  {#snippet children(tabs)}
    <ViewRenderer {view} {tabs} {call} />
  {/snippet}
</WindowShell>
