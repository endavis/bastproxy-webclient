<script lang="ts">
  import { untrack, type ComponentProps } from "svelte";

  import ViewShell from "./ViewShell.svelte";

  let { view: first, ...rest }: ComponentProps<typeof ViewShell> = $props();

  let view = $state.raw(untrack(() => first));

  /** Replace the view the shell shows, as a topic's next snapshot does. */
  export function setView(next: ComponentProps<typeof ViewShell>["view"]): void {
    view = next;
  }
</script>

<ViewShell {view} {...rest} />
