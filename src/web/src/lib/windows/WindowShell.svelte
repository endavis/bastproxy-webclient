<script lang="ts">
  import { onDestroy, tick, untrack, type Snippet } from "svelte";

  import type { MenuItem } from "../menu/items";
  import Menu from "../menu/Menu.svelte";
  import { focusInput } from "../terminal/focus";
  import { writeClipboard } from "../view/copy";
  import { badgeChip } from "../view/contrast";
  import { badgeText, type ViewBadgeSpan } from "../view/model";
  import { measureHeight, measureTabsWidth, measureTitleWidth, measureWidth } from "./autosize";
  import {
    applyColors,
    defaultColor,
    drawnParts,
    type ColorChange,
    type ColorPart,
    type Transparency,
    type WindowColors,
  } from "./colors";
  import { effectiveAppearance, type Appearance } from "./appearance";
  import { applyFont, type WindowFont } from "./font";
  import {
    applyRect,
    clampRect,
    fitHeight,
    fitWidth,
    moveBy,
    resizeBy,
    STEP,
    type Rect,
    type Viewport,
  } from "./geometry";
  import { windowText } from "./copyText";
  import { windowMenu } from "./menu";
  import ViewSpans from "../view/ViewSpans.svelte";
  import {
    neighbourTab,
    pickTab,
    sameTabs,
    savedTab,
    visibleTabs,
    type WindowTab,
    type WindowTabs,
  } from "./tabs";

  let {
    title,
    name,
    rect,
    shaded = false,
    autoWidth = false,
    activeTab = null,
    fontFamily = undefined,
    fontSize = undefined,
    layer = undefined,
    autoOpen = true,
    colors = undefined,
    transparency = undefined,
    defaults = {},
    trailing = [],
    badge = [],
    onmove,
    onshade = () => undefined,
    onfont = undefined,
    onautowidth = undefined,
    onautoopen = undefined,
    oncolors = undefined,
    onglobalcolors = undefined,
    oncustomize = undefined,
    ontransparency = undefined,
    onmenu = undefined,
    onraise = undefined,
    onlower = undefined,
    onpopout = undefined,
    filled = false,
    locked = false,
    titlebar = true,
    tabline = true,
    resizable = true,
    maxTabs = undefined,
    peek = false,
    ontab = () => undefined,
    onclose,
    children,
  }: {
    title: string;
    /** The value of the section's `data-window` attribute. */
    name: string;
    rect: Rect;
    shaded?: boolean;
    /** Whether the window's width and height follow its content (kept as `autoWidth` for saved windows). */
    autoWidth?: boolean;
    activeTab?: string | null;
    /** A family id from the fixed list; absent for the stylesheet's font. */
    fontFamily?: string | undefined;
    /** The font size in percent; absent for 100. */
    fontSize?: number | undefined;
    /** The stacking position; absent for the stylesheet's order. */
    layer?: number | undefined;
    /** Whether the window opens when its topic changes. */
    autoOpen?: boolean;
    /** The colours chosen for the window's parts; absent for the stylesheet's. */
    colors?: WindowColors | undefined;
    /** How much of the background shows through, in percent; absent for the global value. */
    transparency?: Transparency | undefined;
    /** The global appearance; what the window shows where it has no value of its own. */
    defaults?: Appearance;
    /** The plugin's own menu items, listed before the built-in groups; one whose label is a built-in group is dropped. */
    trailing?: readonly MenuItem[];
    /** Spans shown in the title bar after the title; part of the window's accessible name. */
    badge?: readonly ViewBadgeSpan[];
    onmove: (rect: Rect) => void;
    onshade?: (shaded: boolean) => void;
    /** Called with the part of the font the user changed; without it the menu has no font items. */
    onfont?: ((change: WindowFont) => void) | undefined;
    /** Called to turn auto width on or off; without it the menu has no such item. */
    onautowidth?: ((on: boolean) => void) | undefined;
    /** Called to bring the window to the front; without it there is no such menu item. */
    onraise?: (() => void) | undefined;
    /** Called to send the window to the back; without it there is no such menu item. */
    onlower?: (() => void) | undefined;
    /** Called to turn auto open/hide on or off; without it the menu has no such item. */
    onautoopen?: (() => void) | undefined;
    /** Called with the colours the user changed (`null` to clear them all); without it there is no Color item. */
    oncolors?: ((change: ColorChange | null) => void) | undefined;
    /** Called to make this window's colours the global defaults; without it there is no such item. */
    onglobalcolors?: (() => void) | undefined;
    /** Called to open the Appearance dialog on this window; without it there is no such item. */
    oncustomize?: (() => void) | undefined;
    /** Called with the chosen transparency; without it there is no Transparency item. */
    ontransparency?: ((value: Transparency | undefined) => void) | undefined;
    /** Called with the window's menu items whenever they change, and with null when the window goes. */
    onmenu?: ((items: readonly MenuItem[] | null) => void) | undefined;
    /** Called to show the window in its own browser tab; without it there is no Pop out item. */
    onpopout?: (() => void) | undefined;
    /**
     * Whether the window fills the page, as a popped-out window does: it has no place of its own,
     * cannot be moved, resized or shaded, and its close button and menu return it to the main page.
     */
    filled?: boolean;
    /** Whether the user cannot move or resize the window; its content still fits and a plugin can place it. */
    locked?: boolean;
    /** Whether the title bar is drawn; a shaded window still shows it. */
    titlebar?: boolean;
    /** Whether the tab bar is drawn. */
    tabline?: boolean;
    /** Whether the user can resize the window. */
    resizable?: boolean;
    /** The most tabs the tab bar draws; the active tab is always drawn. */
    maxTabs?: number | undefined;
    /** Whether the body shows (clipped) while the window is shaded. */
    peek?: boolean;
    ontab?: (name: string) => void;
    onclose: () => void;
    children: Snippet<[WindowTabs]>;
  } = $props();

  let current: Rect = $derived(clampRect(rect, viewport()));
  let element: HTMLElement | null | undefined = $state();
  let body: HTMLElement | null | undefined = $state();
  let bar: HTMLElement | null | undefined = $state();
  let tabBar: HTMLElement | null | undefined = $state();
  let drag: { mode: "move" | "resize"; px: number; py: number; start: Rect } | null = null;

  // The saved tab follows the prop, and a click sets it at once, before the owner passes it back.
  let saved: string | null = $derived(activeTab);
  let declared: readonly WindowTab[] = $state.raw([]);
  const names = $derived(declared.map((tab) => tab.id));
  const active = $derived(pickTab(declared, saved));
  const tabbed = $derived(declared.length > 1);
  const showTabs = $derived(tabbed && tabline);
  const shownTabs = $derived(visibleTabs(declared, active, maxTabs));
  const showTitle = $derived(titlebar || shaded || filled);
  let neighboured = false;
  const tabs: WindowTabs = {
    get active() {
      return active;
    },
    declare(next) {
      if (sameTabs(next, declared)) return;
      // The shown tab is gone: show the one that took its place, as a click would. A changed
      // `selected` follows after this and still wins. A saved choice that names no tab leaves
      // the fallback to the first tab alone.
      const shown = active;
      const neighbour =
        shown !== null && (saved === null || savedTab(declared, saved) !== null)
          ? neighbourTab(
              names,
              next.map((tab) => tab.id),
              shown,
            )
          : null;
      declared = [...next];
      if (neighbour !== null) {
        choose(neighbour);
        // This choice is not an earlier one a first `selected` should yield to.
        neighboured = true;
        void tick().then(() => {
          neighboured = false;
        });
      }
    },
    follow(wanted, first) {
      if (!declared.some((tab) => tab.id === wanted)) return;
      // On first sight a saved choice that names a declared tab stands.
      if (first && !neighboured && savedTab(declared, saved) !== null) return;
      if (active === wanted && saved === wanted) return;
      choose(wanted);
    },
  };

  const id = $props.id();
  const tabId = (tab: string): string => `tab-${id}-${tab}`;
  const panelId = `panel-${id}`;

  function viewport(): Viewport {
    return { width: window.innerWidth, height: window.innerHeight };
  }

  $effect(() => {
    if (element && !filled) applyRect(element, current, shaded);
  });

  $effect(() => {
    if (element && !filled) element.style.zIndex = layer === undefined ? "" : String(layer);
  });

  // What the window shows: its own values over the global ones.
  const eff = $derived(
    effectiveAppearance(defaults, { fontFamily, fontSize, colors, transparency }),
  );

  $effect(() => {
    if (body) applyFont(body, eff.fontFamily, eff.fontSize);
  });

  $effect(() => {
    if (element) applyColors(element, eff.colors, eff.transparency);
  });

  // The parts the window draws, which follow what the body holds.
  let drawn: ReadonlySet<ColorPart> = $state.raw(drawnParts(undefined, false));

  function sameParts(a: ReadonlySet<ColorPart>, b: ReadonlySet<ColorPart>): boolean {
    return a.size === b.size && [...a].every((part) => b.has(part));
  }

  $effect(() => {
    const update = (): void => {
      const next = drawnParts(body ?? undefined, showTabs);
      if (!sameParts(next, drawn)) drawn = next;
    };
    update();
    if (body == null) return;
    const observer = new MutationObserver(update);
    observer.observe(body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  });

  // Size the width and height to the body's content. Measuring touches the DOM, so what it reads that is
  // not a dependency of the effect (the current rect) is read untracked.
  let destroyed = false;
  onDestroy(() => {
    destroyed = true;
    clearTimeout(copiedTimer);
  });

  /** How long "Copied" stays in the title bar, in milliseconds. */
  const COPIED_MS = 1500;
  /** The most rows the copy fallback box grows to before it scrolls. */
  const COPY_MAX_ROWS = 8;
  let copied = $state(false);
  let copyFallback = $state<string | null>(null);
  let copyBox: HTMLTextAreaElement | undefined = $state();
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  // Copies the current tab's text. When the clipboard is missing or refuses, the text is shown in
  // a selected box for the user to copy by hand.
  async function copyText(): Promise<void> {
    const text = body === undefined || body === null ? "" : windowText(body);
    if (await writeClipboard(text)) {
      copyFallback = null;
      copied = true;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        copied = false;
      }, COPIED_MS);
      await tick();
      focusInput();
      return;
    }
    copied = false;
    copyFallback = text;
    await tick();
    // The menu item that ran this is gone, so the click still on its way to the document would
    // hand the focus back to the input line and blur the box; wait until the click is over.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    copyBox?.focus();
    copyBox?.select();
  }

  // `defer` is for the effect path: `onmove` writes the window store, and a state write inside an
  // effect flush trips a Svelte 5.59.2/5.61.0 bug (a keyed `{#each}` over a `$derived` is left
  // unsubscribed when an item's teardown reads a dirty derived while an effect writes state), so
  // closed-then-reopened windows are never drawn again under live updates (#204). The DOM apply and
  // `current` stay synchronous; only the write to the store waits a microtask.
  function fit(defer = false): void {
    if (filled || !autoWidth || shaded || element == null || body == null) return;
    // The title bar and the tab bar set floors: a window narrower than the title bar cuts the title
    // and wraps the buttons, and one narrower than the tab bar scrolls it sideways.
    const needed = Math.max(
      measureWidth(element, body),
      bar == null ? 0 : measureTitleWidth(element, bar),
      tabBar == null ? 0 : measureTabsWidth(element, tabBar),
    );
    const wide = fitWidth(current, needed, viewport());
    // The height depends on the width (rows wrap), so apply the width before measuring it.
    applyRect(element, wide, shaded);
    const next = fitHeight(wide, measureHeight(element, body), viewport());
    if (
      next.width !== current.width ||
      next.x !== current.x ||
      next.height !== current.height ||
      next.y !== current.y
    ) {
      current = next;
      if (defer) {
        queueMicrotask(() => {
          // Skip if closed meanwhile, or if a newer fit, resize or drag replaced this rect (that one
          // delivers its own write).
          if (destroyed || current !== next) return;
          onmove(next);
        });
      } else {
        onmove(next);
      }
    }
  }

  $effect(() => {
    // Read so a change to any of them re-measures; the font is applied by an earlier effect.
    void [
      autoWidth,
      shaded,
      eff.fontFamily,
      eff.fontSize,
      title,
      badge,
      element,
      body,
      bar,
      tabBar,
      declared,
      titlebar,
      tabline,
      maxTabs,
    ];
    untrack(() => {
      fit(true);
    });
  });

  $effect(() => {
    if (!autoWidth || body == null) return;
    const observer = new MutationObserver(() => {
      fit();
    });
    // `toggle` on a <details> does not bubble, but its `open` attribute changes the height. The
    // filter is required: `fit` writes `style` itself, which would re-trigger the observer.
    observer.observe(body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    return () => {
      observer.disconnect();
    };
  });

  // A tab label can grow after the tabs are declared (a count, an unread number), and the tab bar
  // is outside the body, so it is watched on its own.
  $effect(() => {
    if (!autoWidth || tabBar == null) return;
    const observer = new MutationObserver(() => {
      fit();
    });
    observer.observe(tabBar, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
    };
  });

  $effect(() => {
    if (filled) return;
    const onresize = (): void => {
      if (autoWidth) fit();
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
    if (filled || event.button !== 0) return;
    if (locked && mode === "move") return;
    if (!resizable && mode === "resize") return;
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
    const { mode, start } = drag;
    drag = null;
    onmove(current);
    // A manual resize of the width or the height ends auto-size.
    if (
      autoWidth &&
      mode === "resize" &&
      (current.width !== start.width || current.height !== start.height)
    ) {
      onautowidth?.(false);
    }
    focusInput();
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) return;
    if (filled) {
      if (event.key === "Escape") event.preventDefault();
      return;
    }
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
    if (locked) return;
    if (event.shiftKey && !resizable) return;
    // A shaded window has no height to change.
    if (shaded && event.shiftKey && step[0] === 0) return;
    if (autoWidth && event.shiftKey) onautowidth?.(false);
    current = event.shiftKey
      ? resizeBy(current, step[0], step[1], viewport())
      : moveBy(current, step[0], step[1], viewport());
    onmove(current);
  }

  // The menu is still in the DOM until the next tick; focusInput refuses while it is.
  async function toggleShade(): Promise<void> {
    onshade(!shaded);
    await tick();
    focusInput();
  }

  async function chooseFont(change: WindowFont): Promise<void> {
    onfont?.(change);
    await tick();
    focusInput();
  }

  async function toggleAutoWidth(): Promise<void> {
    onautowidth?.(!autoWidth);
    await tick();
    focusInput();
  }

  async function reorder(change: (() => void) | undefined): Promise<void> {
    change?.();
    await tick();
    focusInput();
  }

  async function close(): Promise<void> {
    onclose();
    await tick();
    focusInput();
  }

  async function toggleAutoOpen(): Promise<void> {
    onautoopen?.();
    await tick();
    focusInput();
  }

  async function changeColors(change: ColorChange | null): Promise<void> {
    oncolors?.(change);
    await tick();
    focusInput();
  }

  async function makeGlobalColors(): Promise<void> {
    onglobalcolors?.();
    await tick();
    focusInput();
  }

  async function chooseTransparency(value: Transparency | undefined): Promise<void> {
    ontransparency?.(value);
    await tick();
    focusInput();
  }

  // The colour picker is one hidden input per window; the part it is picking for is kept here.
  let picker: HTMLInputElement | null | undefined = $state();
  let picking: ColorPart | null = null;

  // Runs from the click on a menu item and opens the picker at once: a browser refuses a picker
  // that is not opened in the click's own turn.
  function chooseColor(part: ColorPart): void {
    if (picker == null) return;
    picking = part;
    picker.value = eff.colors?.[part] ?? defaultColor(part);
    try {
      picker.showPicker();
    } catch {
      picker.click();
    }
  }

  function onpicked(): void {
    if (picker == null || picking === null) return;
    void changeColors({ [picking]: picker.value });
  }

  const items = $derived(
    windowMenu({
      plugin: trailing,
      front:
        onraise === undefined
          ? undefined
          : () => {
              void reorder(onraise);
            },
      back:
        onlower === undefined
          ? undefined
          : () => {
              void reorder(onlower);
            },
      popOut:
        onpopout === undefined || filled
          ? undefined
          : () => {
              void reorder(onpopout);
            },
      popIn: filled
        ? () => {
            void close();
          }
        : undefined,
      autoOpen:
        onautoopen === undefined
          ? undefined
          : {
              on: autoOpen,
              toggle: () => {
                void toggleAutoOpen();
              },
            },
      autoSize:
        onautowidth === undefined
          ? undefined
          : {
              on: autoWidth,
              toggle: () => {
                void toggleAutoWidth();
              },
            },
      font:
        onfont === undefined
          ? undefined
          : {
              value: { fontFamily, fontSize },
              base: defaults.fontSize,
              change: (change) => {
                void chooseFont(change);
              },
            },
      color:
        oncolors === undefined
          ? undefined
          : {
              colors: colors ?? {},
              drawn,
              handlers: {
                choose: chooseColor,
                clear: (part) => {
                  void changeColors({ [part]: undefined });
                },
                makeGlobal:
                  onglobalcolors === undefined
                    ? undefined
                    : () => {
                        void makeGlobalColors();
                      },
                reset: () => {
                  void changeColors(null);
                },
              },
            },
      transparency:
        ontransparency === undefined
          ? undefined
          : {
              value: transparency,
              change: (value) => {
                void chooseTransparency(value);
              },
            },
      customize: oncustomize,
      copyText: () => {
        void copyText();
      },
    }),
  );

  $effect(() => {
    const list = items;
    untrack(() => onmenu?.(list));
    return () => {
      untrack(() => onmenu?.(null));
    };
  });

  function choose(tab: string): void {
    saved = tab;
    ontab(tab);
  }

  // A pointer click hands focus back to the input; a keyboard-generated click
  // (Enter or Space, detail 0) stays on the tab so the keyboard user keeps their place.
  async function onTabClick(event: MouseEvent, tab: string): Promise<void> {
    choose(tab);
    if (event.detail === 0) return;
    await tick();
    focusInput();
  }

  function ontabkeydown(event: KeyboardEvent): void {
    const names = shownTabs.map((tab) => tab.id);
    const at = active === null ? -1 : names.indexOf(active);
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
        next = (at - 1 + names.length) % names.length;
        break;
      case "ArrowRight":
        next = (at + 1) % names.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = names.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const tab = names[next];
    if (tab === undefined) return;
    choose(tab);
    void tick().then(() => {
      document.getElementById(tabId(tab))?.focus();
    });
  }
</script>

{#snippet colorPicker()}
  <input
    bind:this={picker}
    class="picker"
    type="color"
    tabindex="-1"
    aria-label="Colour for {title}"
    onchange={onpicked}
  />
{/snippet}

<section
  bind:this={element}
  class="window"
  class:shaded
  class:filled
  class:peek
  data-owns-focus
  data-window={name}
  aria-label={badge.length > 0 ? `${title}, ${badgeText(badge)}` : title}
  onpointerdowncapture={() => onraise?.()}
  onfocusin={() => onraise?.()}
>
  {#if showTitle}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
    <div
      bind:this={bar}
      class="title"
      class:locked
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
      {#if badge.length > 0}
        <span class="badge">
          {#each badge as span, i (i)}
            {@const chip = badgeChip(span.fg, span.bg)}
            <span
              class:chip={chip !== null}
              class:bold={span.bold}
              style:background={chip?.background}
              style:color={chip?.color}
            >
              {span.text}
            </span>
          {/each}
        </span>
      {/if}
      <span class="buttons">
        <span class="window-copied" aria-live="polite">{copied ? "Copied" : ""}</span>
        <Menu label="M ▾" title="Menu" name="M: Menu for {title}" align="end" {items} />
        {#if showTitle}
          {@render colorPicker()}
        {/if}
        {#if !filled}
          <button
            type="button"
            aria-label="{shaded ? 'Restore' : 'Shade'} {title}"
            aria-expanded={!shaded}
            onclick={() => {
              void toggleShade();
            }}
          >
            {shaded ? "+" : "_"}
          </button>
        {/if}
        <button
          type="button"
          aria-label={filled ? `Return ${title} to the main page` : `Close ${title}`}
          onclick={() => {
            void close();
          }}
        >
          ×
        </button>
      </span>
    </div>
  {:else}
    {@render colorPicker()}
  {/if}
  {#if showTabs}
    <div bind:this={tabBar} class="tabs" role="tablist" aria-label="{title} tabs">
      {#each shownTabs as tab (tab.id)}
        <button
          type="button"
          role="tab"
          id={tabId(tab.id)}
          aria-selected={tab.id === active}
          aria-controls={panelId}
          tabindex={tab.id === active ? 0 : -1}
          onclick={(event) => {
            void onTabClick(event, tab.id);
          }}
          onkeydown={ontabkeydown}
        >
          <ViewSpans
            spans={tab.spans ?? [
              { text: tab.label, fg: null, bg: null, bold: false, italic: false, underline: false },
            ]}
            onlink={() => undefined}
            plain
          />
        </button>
      {/each}
    </div>
  {/if}
  {#if copyFallback !== null}
    <textarea
      bind:this={copyBox}
      class="copy-text"
      readonly
      aria-label="Text to copy"
      rows={Math.min(copyFallback.split("\n").length, COPY_MAX_ROWS)}
      value={copyFallback}
      onblur={() => {
        copyFallback = null;
      }}
      onkeydown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          copyFallback = null;
          focusInput();
        }
      }}></textarea>
  {/if}
  <div
    bind:this={body}
    class="body"
    id={panelId}
    role={showTabs ? "tabpanel" : undefined}
    aria-labelledby={showTabs && active !== null ? tabId(active) : undefined}
  >
    {@render children(tabs)}
  </div>
  {#if !filled && !locked && resizable}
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
  {/if}
</section>

<style>
  .window {
    position: fixed;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    color: var(--window-text, #e5e5e5);
    background: var(--window-bg, #1a1a1a);
    border: 1px solid var(--window-border, #888);
  }
  /* In a popped-out page the window is the page's flex child, above the status bar. */
  .window.filled {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .filled .title {
    cursor: default;
  }
  .title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.125rem 0.25rem 0.125rem 0.5rem;
    background: var(--window-title-bg, #1e2433);
    cursor: move;
    touch-action: none;
    user-select: none;
  }
  .name,
  .badge {
    color: var(--window-title-text, inherit);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .badge {
    flex: none;
    margin-left: auto;
    padding: 0 0.5rem;
    white-space: nowrap;
  }
  .badge .bold {
    font-weight: bold;
  }
  .badge .chip {
    padding: 0 0.375rem;
    border-radius: 0.25rem;
    line-height: 1.25;
  }
  .buttons {
    position: relative;
    flex: none;
    display: flex;
    gap: 0.25rem;
  }
  .buttons :global(.menu > button) {
    color: var(--window-buttons, var(--window-title-text, inherit));
  }
  .title button {
    font: inherit;
    color: var(--window-buttons, var(--window-title-text, inherit));
    background: transparent;
    border: 1px solid var(--window-buttons, #888);
    cursor: pointer;
  }
  /* Visually hidden but rendered, so the browser opens its colour picker next to the menu button. */
  .picker {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 1px;
    height: 1px;
    margin: 0;
    padding: 0;
    border: 0;
    opacity: 0;
    pointer-events: none;
  }
  .tabs {
    display: flex;
    gap: 0.125rem;
    padding: 0 0.25rem;
    overflow-x: auto;
    color: var(--window-tabs-text, inherit);
    background: var(--window-tabs-bg, var(--window-tabbar-fade, #161b27));
    border-bottom: 1px solid #3a4560;
  }
  .tabs button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid transparent;
    padding: 0.125rem 0.5rem;
    white-space: nowrap;
    cursor: pointer;
  }
  .tabs button[aria-selected="true"] {
    border-bottom-color: var(--window-tabs-text, #8fb4ff);
  }
  .window-copied {
    align-self: center;
    font-size: 0.85em;
    color: var(--window-link, #8fb4ff);
  }
  .window-copied:empty {
    display: none;
  }
  .copy-text {
    display: block;
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid currentcolor;
  }
  .body {
    font-family: var(--font-content);
    flex: 1;
    min-height: 0;
    padding: 0.25rem 0.5rem;
    overflow: auto;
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
  .shaded .tabs,
  .shaded .body,
  .shaded .corner {
    display: none;
  }
  /* A shaded window can still show the top of its body (a header peek), clipped to its own height. */
  .shaded.peek .body {
    display: block;
    flex: none;
    overflow: hidden;
  }
  .title.locked {
    cursor: default;
  }
  /* With no title bar the picker hangs on the window itself. */
  .window > .picker {
    top: 0;
    right: 0;
    bottom: auto;
  }
</style>
