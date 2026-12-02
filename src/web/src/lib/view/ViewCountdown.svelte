<script lang="ts">
  import { clock } from "../windows/clock";
  import { formatRemaining, remainingSeconds, type CountdownFormat } from "../windows/countdown";

  let { end, format, text }: { end: number; format?: CountdownFormat; text: string } = $props();

  let now = $state(Date.now());
  const left = $derived(remainingSeconds(end, now));
  const expired = $derived(left <= 0);

  $effect(() => {
    void end;
    now = Date.now();
  });

  // Reads only `expired`, so it subscribes once and not again on every tick.
  $effect(() => {
    if (expired) return;
    return clock.subscribe(() => {
      now = Date.now();
    });
  });
</script>

{expired ? text : formatRemaining(left, format)}
