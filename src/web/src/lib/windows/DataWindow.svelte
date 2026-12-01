<script lang="ts">
  import { tick } from "svelte";
  import type { Readable } from "svelte/store";

  import type { ProviderHints } from "../protocol/hints";
  import type { TopicState } from "../protocol/stores";
  import { focusInput } from "../terminal/focus";
  import DataView from "./DataView.svelte";
  import type { Rect } from "./geometry";
  import HintedView from "./HintedView.svelte";
  import WindowShell from "./WindowShell.svelte";

  interface Source {
    subscribe(topic: string): Readable<TopicState>;
    unsubscribe(topic: string): void;
  }

  let {
    topic,
    source,
    rect,
    hints = null,
    autoOpen = true,
    shaded = false,
    activeTab = null,
    onmove,
    onclose,
    onremoved,
    ontoggleauto = () => undefined,
    onshade = () => undefined,
    ontab = () => undefined,
  }: {
    topic: string;
    source: Source;
    rect: Rect;
    hints?: ProviderHints | null;
    autoOpen?: boolean;
    shaded?: boolean;
    activeTab?: string | null;
    ontoggleauto?: () => void;
    onshade?: (shaded: boolean) => void;
    ontab?: (name: string) => void;
    onmove: (rect: Rect) => void;
    onclose: () => void;
    onremoved: () => void;
  } = $props();

  const title = $derived(hints?.title ?? topic);
  const hinted = $derived(
    hints !== null &&
      (hints.fields !== undefined || hints.countdown !== undefined || hints.empty !== undefined),
  );

  let topicState: TopicState = $state({ status: "pending" });

  $effect(() => {
    const store = source.subscribe(topic);
    const stop = store.subscribe((value) => {
      topicState = value;
    });
    return () => {
      stop();
      source.unsubscribe(topic);
    };
  });

  $effect(() => {
    if (topicState.status === "removed") onremoved();
  });

  const options = $derived(
    hints?.open_on_change === true
      ? [
          {
            label: "Auto open/hide",
            checked: autoOpen,
            select: () => {
              void toggleAuto();
            },
          },
        ]
      : [],
  );

  // The menu is still in the DOM until the next tick; focusInput refuses while it is.
  async function toggleAuto(): Promise<void> {
    ontoggleauto();
    await tick();
    focusInput();
  }
</script>

<WindowShell
  {title}
  name={topic}
  {rect}
  {shaded}
  {activeTab}
  {options}
  {onmove}
  {onshade}
  {ontab}
  {onclose}
>
  {#if topicState.status === "pending"}
    <p class="note">Waiting for data…</p>
  {:else if topicState.status === "error"}
    <p class="note">Error: {topicState.message}</p>
  {:else if topicState.status === "ready"}
    {#if topicState.unavailable !== null}
      <p class="note">Unavailable: {topicState.unavailable}</p>
    {:else}
      {#if hinted && hints !== null}
        <HintedView value={topicState.data} {hints} />
      {:else}
        <DataView value={topicState.data} />
      {/if}
    {/if}
  {/if}
</WindowShell>

<style>
  .note {
    margin: 0;
  }
</style>
