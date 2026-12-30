<script lang="ts">
  import { tick, untrack } from "svelte";

  import type { OutputLine, Reply } from "../protocol/types";
  import { callLink, linkTitle, type LinkCall } from "../view/links";
  import { onLinkResult } from "../view/linkResult";
  import { parseLink, type ViewLink } from "../view/model";
  import { promptLink } from "../view/prompt";
  import { onInputSent } from "./activity";
  import { applyFont } from "../windows/font";
  import { focusInput, isInputLine, overlayOpen } from "./focus";
  import { gridSize, type GridSize } from "./size";
  import { spanClass } from "./spans";

  let {
    lines,
    onsize,
    call,
    maxLines = 5000,
    fontFamily,
    fontSize,
  }: {
    lines: readonly OutputLine[];
    /** Runs the command of a link in the output; without it a link says it needs a connection. */
    call?: LinkCall;
    onsize?: (size: GridSize) => void;
    maxLines?: number;
    /** A font family id from the fixed list; without one the stylesheet's applies. */
    fontFamily?: string;
    /** The font size in percent of 14px; without one the stylesheet's applies. */
    fontSize?: number;
  } = $props();

  let box: HTMLDivElement | undefined = $state();
  let probe: HTMLSpanElement | undefined = $state();
  let pinned = $state(true);

  let status: Reply["lines"] = $state.raw([]);

  // The result clears on the user's next command and on the next output line that arrives.
  $effect(() => onInputSent(() => (status = [])));

  // A reply to a link in a view window shows here too.
  $effect(() =>
    onLinkResult((lines) => {
      status = lines;
    }),
  );

  let lastLine: OutputLine | undefined;
  $effect(() => {
    const latest = lines.at(-1);
    untrack(() => {
      if (latest !== lastLine && lastLine !== undefined) status = [];
      lastLine = latest;
    });
  });

  // Escape in the input line clears the result. A press another component already handled
  // (a menu, a dialog, the copy box, a window: each calls preventDefault or stops it) is not ours.
  function onwindowkeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || status.length === 0) return;
    if (!isInputLine(event.target) || overlayOpen()) return;
    event.preventDefault();
    status = [];
  }

  async function run(link: ViewLink, title: string): Promise<void> {
    // Cancelling a prompt runs nothing and leaves the result as it was.
    const ready = await promptLink(link, title);
    if (ready === null) return;
    status = await callLink(call, ready);
    await tick();
    focusInput();
  }

  // A primary press on a link must not start a text selection or move focus off the link.
  function onlinkdown(event: MouseEvent): void {
    if (event.button !== 0) return;
    event.preventDefault();
    // Clearing the page selection also drops the caret of a focused text control, after which
    // typing inserts nothing; put the caret back where it was.
    const field = document.activeElement;
    const caret =
      (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) &&
      field.selectionStart !== null &&
      field.selectionEnd !== null
        ? {
            start: field.selectionStart,
            end: field.selectionEnd,
            direction: field.selectionDirection,
          }
        : null;
    window.getSelection()?.removeAllRanges();
    if (
      caret !== null &&
      (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
    ) {
      field.setSelectionRange(caret.start, caret.end, caret.direction ?? undefined);
    }
    // preventDefault keeps focus where it was; an open menu closes on focusout, so let go of it.
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      (active.closest('[role="menu"]') !== null || active.getAttribute("aria-expanded") === "true")
    ) {
      active.blur();
    }
  }

  const shown = $derived(lines.length > maxLines ? lines.slice(lines.length - maxLines) : lines);

  function atBottom(element: HTMLElement): boolean {
    return element.scrollHeight - element.scrollTop - element.clientHeight <= 4;
  }

  // Where the panel last was when this component scrolled it or saw it scroll. A scroll event
  // that lands above it is the user scrolling up; one that does not is the layout growing.
  let lastTop: number | undefined;
  let settleFrame: number | undefined;

  function onscroll(): void {
    if (!box) return;
    if (atBottom(box)) {
      pinned = true;
    } else if (lastTop === undefined || box.scrollTop < lastTop - 1) {
      pinned = false;
    }
    lastTop = box.scrollTop;
  }

  function jump(): void {
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    lastTop = box.scrollTop;
  }

  // Wrapped lines can finish laying out after the scroll, which grows the content under the
  // panel. One follow-up scroll a frame later catches the panel up when it is still pinned.
  function settle(): void {
    settleFrame = undefined;
    if (pinned && box && !atBottom(box)) jump();
  }

  function scrollToEnd(): void {
    if (!box) return;
    jump();
    pinned = true;
    if (typeof requestAnimationFrame !== "undefined" && settleFrame === undefined) {
      settleFrame = requestAnimationFrame(settle);
    }
  }

  function measure(): void {
    if (!box || !probe) return;
    const rect = probe.getBoundingClientRect();
    const size = gridSize(box.clientWidth, box.clientHeight, rect.width / 10, rect.height);
    if (size !== null) onsize?.(size);
  }

  $effect(() => {
    void shown;
    if (pinned) {
      void tick().then(() => {
        if (pinned) scrollToEnd();
      });
    }
  });

  // The font goes on through the CSSOM, then the grid is measured from the probe, which takes
  // the font with it. The first run measures too, so mount reports the grid once.
  $effect(() => {
    if (box) applyFont(box, fontFamily, fontSize);
    measure();
  });

  // The panel resizing (window, side panels) moves the end of the content without any scroll.
  $effect(() => {
    if (!box || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (pinned) scrollToEnd();
      measure();
    });
    observer.observe(box);
    return () => observer.disconnect();
  });

  $effect(() => () => {
    if (settleFrame !== undefined && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(settleFrame);
    }
    settleFrame = undefined;
  });
</script>

<svelte:window onresize={measure} onkeydown={onwindowkeydown} />

<div class="wrap">
  <!-- A scrollable region must be reachable by keyboard so it can be scrolled without a mouse. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="output" role="log" aria-label="MUD output" tabindex="0" bind:this={box} {onscroll}>
    {#each shown as line (line)}
      <div class={["line", { prompt: line.prompt }]}>
        {#each line.spans as span, index (index)}
          {const link = $derived(parseLink(span.link))}
          {#if link !== undefined}
            <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
            <button
              type="button"
              class="link {spanClass(span)}"
              title={linkTitle(link)}
              aria-description={linkTitle(link)}
              onmousedown={onlinkdown}
              onclick={() => void run(link, span.text)}
            >
              {span.text}
            </button>
          {:else}
            <span class={spanClass(span)}>{span.text}</span>
          {/if}
        {/each}
      </div>
    {/each}
    <span class="probe" aria-hidden="true" bind:this={probe}>0000000000</span>
  </div>
  {#if status.length > 0}
    <div class="status" role="status" aria-label="Link result">
      {#each status as row, rowIndex (rowIndex)}
        <div>
          {#each row as span, index (index)}
            <span class={spanClass(span)}>{span.text}</span>
          {/each}
        </div>
      {/each}
      <button
        type="button"
        class="dismiss"
        aria-label="Dismiss link result"
        onclick={() => (status = [])}
      >
        ×
      </button>
    </div>
  {/if}
  {#if !pinned}
    <button type="button" class="jump" onclick={scrollToEnd}>Jump to newest</button>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    /* The output's percent size is of this. */
    font-size: 14px;
  }
  .output {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    /* #181: a flex column, so the first line's auto margin pushes a short output to the bottom.
       An auto margin never pushes content taller than the panel off its scrollable start. */
    display: flex;
    flex-direction: column;
    padding: 0.25rem 0.5rem;
    font-family: var(--font-content);
    font-size: 100%;
    line-height: 1.3;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: #000;
    color: #e5e5e5;
  }
  .line {
    flex: none;
    min-height: 1.3em;
    /* Off-screen lines skip layout and paint, so a full panel stays cheap to update. */
    content-visibility: auto;
    contain-intrinsic-block-size: auto 1.3em;
  }
  .line:first-of-type {
    margin-top: auto;
  }
  .prompt {
    border-left: 3px solid #5c5cff;
    padding-left: 0.4rem;
    background: #10101c;
  }
  .probe {
    position: absolute;
    top: 0;
    left: 0;
    visibility: hidden;
    white-space: pre;
    pointer-events: none;
  }
  .link {
    font: inherit;
    color: #8fb4ff;
    background: transparent;
    border: 0;
    padding: 0;
    white-space: inherit;
    text-align: inherit;
    text-decoration: underline;
    cursor: pointer;
  }
  .status {
    padding: 0.15rem 0.5rem;
    white-space: pre-wrap;
    background: #1a1a1a;
    color: #e5e5e5;
    font-family: var(--font-content);
    font-size: 14px;
    position: relative;
    padding-right: 1.75rem;
  }
  .dismiss {
    position: absolute;
    top: 0.1rem;
    right: 0.4rem;
    font: inherit;
    color: inherit;
    background: transparent;
    border: 0;
    padding: 0 0.25rem;
    cursor: pointer;
  }
  .jump {
    position: absolute;
    right: 1.5rem;
    bottom: 0.75rem;
  }
  :global(.bold) {
    font-weight: bold;
  }
</style>
