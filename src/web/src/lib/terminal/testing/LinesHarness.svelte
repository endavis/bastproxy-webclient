<script lang="ts">
  import type { ComponentProps } from "svelte";

  import OutputPanel from "../OutputPanel.svelte";

  // Holds the lines in state so a test can change them after the panel is mounted.
  let {
    lines,
    controls,
    ...rest
  }: ComponentProps<typeof OutputPanel> & {
    controls: {
      set?: (next: typeof lines) => void;
      setFont?: (next: { fontFamily?: string; fontSize?: number }) => void;
    };
  } = $props();

  // svelte-ignore state_referenced_locally
  let current = $state.raw(lines);
  let font: { fontFamily?: string; fontSize?: number } = $state({});
  // svelte-ignore state_referenced_locally
  controls.setFont = (next) => {
    font = next;
  };
  // svelte-ignore state_referenced_locally
  controls.set = (next) => {
    current = next;
  };
</script>

<OutputPanel {...rest} lines={current} fontFamily={font.fontFamily} fontSize={font.fontSize} />
