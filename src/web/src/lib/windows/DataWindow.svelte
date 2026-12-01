<script lang="ts">
  import { tick } from "svelte";
  import type { Readable } from "svelte/store";

  import type { ProviderHints } from "../protocol/hints";
  import type { TopicState } from "../protocol/stores";
  import Menu from "../menu/Menu.svelte";
  import { focusInput } from "../terminal/focus";
  import DataView from "./DataView.svelte";
  import HintedView from "./HintedView.svelte";
  import {
    applyRect,
    clampRect,
    moveBy,
    resizeBy,
    STEP,
    type Rect,
    type Viewport,
  } from "./geometry";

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
    onmove,
    onclose,
    onremoved,
    ontoggleauto = () => undefined,
  }: {
    topic: string;
    source: Source;
    rect: Rect;
    hints?: ProviderHints | null;
    autoOpen?: boolean;
    ontoggleauto?: () => void;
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
  let current: Rect = $derived(clampRect(rect, viewport()));
  let element: HTMLElement | undefined = $state();
  let drag: { mode: "move" | "resize"; px: number; py: number; start: Rect } | null = null;

  function viewport(): Viewport {
    return { width: window.innerWidth, height: window.innerHeight };
  }

  $effect(() => {
    if (element) applyRect(element, current);
  });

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

  $effect(() => {
    const onresize = (): void => {
      const next = clampRect(current, viewport());
      if (
        next.x !== current.x ||
        next.y !== current.y ||
        next.width !== current.width ||
        next.height !== current.height
      ) {
        current = next;
        onmove(next);
      }
    };
    window.addEventListener("resize", onresize);
    return () => {
      window.removeEventListener("resize", onresize);
    };
  });

  function begin(mode: "move" | "resize", event: PointerEvent): void {
    if (event.button !== 0) return;
    event.preventDefault();
    const target = event.currentTarget;
    if (target instanceof Element && typeof target.setPointerCapture === "function") {
      target.setPointerCapture(event.pointerId);
    }
    drag = { mode, px: event.clientX, py: event.clientY, start: current };
  }

  function track(event: PointerEvent): void {
    if (drag === null) return;
    const dx = event.clientX - drag.px;
    const dy = event.clientY - drag.py;
    current =
      drag.mode === "move"
        ? moveBy(drag.start, dx, dy, viewport())
        : resizeBy(drag.start, dx, dy, viewport());
  }

  function end(): void {
    if (drag === null) return;
    drag = null;
    onmove(current);
    focusInput();
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Escape") {
      event.preventDefault();
      focusInput();
      return;
    }
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
    };
    const step = delta[event.key];
    if (step === undefined) return;
    event.preventDefault();
    current = event.shiftKey
      ? resizeBy(current, step[0], step[1], viewport())
      : moveBy(current, step[0], step[1], viewport());
    onmove(current);
  }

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

  async function close(): Promise<void> {
    onclose();
    await tick();
    focusInput();
  }
</script>

<section bind:this={element} class="window" data-owns-focus data-window={topic} aria-label={title}>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
  <div
    class="title"
    role="group"
    tabindex="0"
    aria-label="{title} window: arrows move, Shift and arrows resize, Escape returns to the input"
    {onkeydown}
    onpointerdown={(event) => {
      const onControl =
        event.target instanceof Element &&
        (event.target.closest('[role="menu"]') !== null ||
          event.target instanceof HTMLButtonElement);
      if (!onControl) begin("move", event);
    }}
    onpointermove={track}
    onpointerup={end}
    onpointercancel={end}
  >
    <span class="name">{title}</span>
    <span class="buttons">
      <Menu label="Menu ▾" name="Menu for {title}" align="end" items={options} />
      <button
        type="button"
        aria-label="Close {title}"
        onclick={() => {
          void close();
        }}
      >
        ×
      </button>
    </span>
  </div>
  <div class="body">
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
  </div>
  <div
    class="corner"
    role="presentation"
    onpointerdown={(event) => {
      begin("resize", event);
    }}
    onpointermove={track}
    onpointerup={end}
    onpointercancel={end}
  ></div>
</section>

<style>
  .window {
    position: fixed;
    z-index: 5;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    color: #e5e5e5;
    background: #1a1a1a;
    border: 1px solid #888;
  }
  .title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.125rem 0.25rem 0.125rem 0.5rem;
    background: #1e2433;
    cursor: move;
    touch-action: none;
    user-select: none;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .buttons {
    display: flex;
    gap: 0.25rem;
  }
  .title button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid #888;
    cursor: pointer;
  }
  .body {
    flex: 1;
    min-height: 0;
    padding: 0.25rem 0.5rem;
    overflow: auto;
  }
  .note {
    margin: 0;
  }
  .corner {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 14px;
    height: 14px;
    cursor: nwse-resize;
    touch-action: none;
    background: linear-gradient(135deg, transparent 50%, #888 50%);
  }
</style>
