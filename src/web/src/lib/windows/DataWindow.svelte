<script lang="ts">
  import { tick } from "svelte";
  import type { Readable } from "svelte/store";

  import type { ProviderHints } from "../protocol/hints";
  import type { TopicState } from "../protocol/stores";
  import type { Reply } from "../protocol/types";
  import type { MenuItem } from "../menu/items";
  import { focusInput } from "../terminal/focus";
  import { linkTitle } from "../view/links";
  import { parseView } from "../view/model";
  import ViewRenderer from "../view/ViewRenderer.svelte";
  import DataView from "./DataView.svelte";
  import type { WindowFont } from "./font";
  import type { Rect } from "./geometry";
  import HintedView from "./HintedView.svelte";
  import WindowShell from "./WindowShell.svelte";

  interface Source {
    subscribe(topic: string): Readable<TopicState>;
    unsubscribe(topic: string): void;
    /** Runs a command for a link in a view; without it links say they need a connection. */
    call?(command: string, args?: string | string[] | null): Promise<Reply>;
  }

  let {
    topic,
    source,
    rect,
    hints = null,
    autoOpen = true,
    shaded = false,
    autoWidth = false,
    activeTab = null,
    fontFamily = undefined,
    fontSize = undefined,
    layer = undefined,
    onmove,
    onclose,
    onremoved,
    ontoggleauto = () => undefined,
    onshade = () => undefined,
    onfont = undefined,
    onautowidth = undefined,
    onraise = undefined,
    onlower = undefined,
    ontab = () => undefined,
  }: {
    topic: string;
    source: Source;
    rect: Rect;
    hints?: ProviderHints | null;
    autoOpen?: boolean;
    shaded?: boolean;
    autoWidth?: boolean;
    onautowidth?: ((on: boolean) => void) | undefined;
    activeTab?: string | null;
    fontFamily?: string | undefined;
    fontSize?: number | undefined;
    layer?: number | undefined;
    onraise?: (() => void) | undefined;
    onlower?: (() => void) | undefined;
    onfont?: ((change: WindowFont) => void) | undefined;
    ontoggleauto?: () => void;
    onshade?: (shaded: boolean) => void;
    ontab?: (name: string) => void;
    onmove: (rect: Rect) => void;
    onclose: () => void;
    onremoved: () => void;
  } = $props();

  let renderer: ViewRenderer | undefined = $state();
  let topicState = $state<TopicState>({ status: "pending" } as TopicState);

  // A value that declares itself a view is rendered as one, whatever the topic's hints say.
  const view = $derived(
    topicState.status === "ready" && topicState.unavailable === null
      ? parseView(topicState.data)
      : null,
  );
  const call = $derived(source.call === undefined ? undefined : source.call.bind(source));
  const title = $derived(hints?.title ?? view?.title ?? topic);
  const hinted = $derived(
    hints !== null &&
      (hints.fields !== undefined || hints.countdown !== undefined || hints.empty !== undefined),
  );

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

  // The view's own menu items, after every built-in one. A click runs through the renderer, so it
  // shares the link call path: the status line, a view-only refusal and the focus return.
  const trailing = $derived<MenuItem[]>(
    (view?.menu ?? []).map((item): MenuItem => {
      const command = item.command;
      // A display-only item has no command: it stays in the menu, disabled, and does nothing.
      if (command === undefined) {
        return {
          label: item.label,
          ...(item.checked === undefined ? {} : { checked: item.checked }),
          disabled: true,
          select: () => undefined,
        };
      }
      return {
        label: item.label,
        ...(item.checked === undefined ? {} : { checked: item.checked }),
        hint: linkTitle(
          item.args === undefined ? { command } : { command, args: item.args },
          item.hint,
        ),
        select: () => {
          void renderer?.runLink(
            item.args === undefined ? { command } : { command, args: item.args },
          );
        },
      };
    }),
  );
  const badge = $derived(view?.badge ?? []);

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
  {autoWidth}
  {onautowidth}
  {activeTab}
  {fontFamily}
  {fontSize}
  {layer}
  {onfont}
  {onraise}
  {onlower}
  {options}
  {trailing}
  {badge}
  {onmove}
  {onshade}
  {ontab}
  {onclose}
>
  {#snippet children(tabs)}
    {#if topicState.status === "pending"}
      <p class="note">Waiting for data…</p>
    {:else if topicState.status === "error"}
      <p class="note">Error: {topicState.message}</p>
    {:else if topicState.status === "ready"}
      {#if topicState.unavailable !== null}
        <p class="note">Unavailable: {topicState.unavailable}</p>
      {:else}
        {#if view !== null}
          <ViewRenderer bind:this={renderer} {view} {tabs} {call} />
        {:else if hinted && hints !== null}
          <HintedView value={topicState.data} {hints} />
        {:else}
          <DataView value={topicState.data} />
        {/if}
      {/if}
    {/if}
  {/snippet}
</WindowShell>

<style>
  .note {
    margin: 0;
  }
</style>
