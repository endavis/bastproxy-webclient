<script lang="ts">
  import { tick, untrack } from "svelte";

  import type { Reply } from "../protocol/types";
  import { focusInput } from "../terminal/focus";
  import type { WindowTabs } from "../windows/tabs";
  import { EndFollower, setFollowContext } from "./follow";
  import { setLineLimitContext } from "./lineLimit";
  import { callLink } from "./links";
  import { showLinkResult } from "./linkResult";
  import { applyHeaderRows, hasDetails, windowTabs, type View, type ViewLink } from "./model";
  import ViewLines from "./ViewLines.svelte";
  import { promptLink } from "./prompt";
  import ViewNodes from "./ViewNodes.svelte";
  import { setTabReportContext, ShownTab, type TabReporter } from "./tabReport";

  let {
    view,
    tabs,
    call,
    tabReport,
    maxLines = undefined,
    headerOnly = false,
  }: {
    view: View;
    tabs: WindowTabs;
    /** Runs a link's command; without it a link says it needs a connection. */
    call?: (command: string, args?: string | string[] | null) => Promise<Reply>;
    /** Tells the proxy which tab the window shows; without it nothing is reported. */
    tabReport?: TabReporter | undefined;
    /** The most lines each text node shows (the newest); header, footer and tables are not limited. */
    maxLines?: number | undefined;
    /** Shows only the header, as a shaded window with a header peek does. */
    headerOnly?: boolean;
  } = $props();

  setLineLimitContext(() => maxLines);

  // A view that is one tabs node drives the window's tab bar; any other tabs are drawn inside.
  const split = $derived(windowTabs(view));
  // #161: a view with a details node reserves the margin its markers hang in.
  const gutter = $derived(hasDetails(view.body));
  // The id of the tab the window shows, for a prompt field that starts on it; null without one.
  const shownTab = $derived.by(() => {
    if (split === null) return null;
    const ids = split.tabs.map((tab) => tab.id);
    return ids[Math.max(0, ids.indexOf(tabs.active ?? ""))] ?? null;
  });
  // The tab the window's bar shows when it names one of the view's tabs, else null: a fallback to
  // the first tab, before a saved or asked-for choice applies, is not reported.
  const reportable = $derived(
    split !== null && split.tabs.some((tab) => tab.id === tabs.active) ? tabs.active : null,
  );
  const shown = $derived.by(() => {
    if (split === null) return view.body;
    const ids = split.tabs.map((tab) => tab.id);
    const at = Math.max(0, ids.indexOf(tabs.active ?? ""));
    return split.bodies[at] ?? [];
  });

  // A view that follows its end pins the window's scroller to the bottom; centring wins.
  const follows = $derived(view.followEnd === true && view.center !== true);
  const follower = new EndFollower();
  setFollowContext(() => {
    if (follows) follower.reveal();
  });
  // An update keeps a reader at the bottom there; a reader scrolled up keeps the place.
  $effect(() => {
    void view;
    if (follows) follower.update();
  });
  // Another tab of the window opens at the bottom.
  let seenTab: string | null | undefined;
  $effect(() => {
    const now = shownTab;
    const first = seenTab === undefined;
    const changed = now !== seenTab;
    seenTab = now;
    if (!first && changed && follows) follower.reveal();
  });

  $effect(() => {
    const declared = split?.tabs ?? [];
    untrack(() => {
      tabs.declare(declared);
    });
  });

  // The tab the view asks to show is followed when it changes, not on every render: a click on
  // another tab stands until the view asks for a different one. The first sight of one yields to
  // a saved choice.
  let seenSelected: string | undefined;
  $effect(() => {
    const wanted = split?.selected;
    const first = seenSelected === undefined;
    if (wanted === seenSelected) return;
    seenSelected = wanted;
    if (wanted === undefined) return;
    untrack(() => {
      tabs.follow(wanted, first);
    });
  });

  // The window's tab bar and the nested strips report the tab they show through the same
  // reporter, read at call time so a change of the prop is followed.
  const reporter: TabReporter = {
    report: (tab) => {
      tabReport?.report(tab);
    },
    forget: (tab) => {
      tabReport?.forget(tab);
    },
  };
  setTabReportContext(reporter);
  const windowTab = new ShownTab(reporter);
  $effect(() => {
    windowTab.show(reportable);
  });
  $effect(() => () => {
    windowTab.clear();
  });

  // Content that goes away (the topic stopped sending a view) takes its tab bar with it.
  $effect(() => () => {
    untrack(() => {
      tabs.declare([]);
    });
  });

  // The reply shows in the main output's link result, which clears it.
  async function run(link: ViewLink, title?: string): Promise<void> {
    // A link with a prompt asks first; cancelling runs nothing.
    const ready = await promptLink(link, title, shownTab);
    if (ready === null) return;
    showLinkResult(await callLink(call, ready));
    await tick();
    focusInput();
  }

  /** Scrolls the window's content so the middle of an oversized block is in view. */
  function middle(node: HTMLElement): void {
    const scroller = node.parentElement;
    if (scroller === null) return;
    scroller.scrollLeft = Math.max(0, (scroller.scrollWidth - scroller.clientWidth) / 2);
    scroller.scrollTop = Math.max(0, (scroller.scrollHeight - scroller.clientHeight) / 2);
  }

  /** Runs a link's command as a call, as a click on a link does; a window menu item uses it. */
  export function runLink(link: ViewLink, title?: string): Promise<void> {
    return run(link, title);
  }

  function onlink(link: ViewLink): void {
    void run(link);
  }
</script>

{#snippet header()}
  {#if view.headerRows !== undefined}
    {const rows = $derived(view.headerRows)}
    <div
      class="headerband"
      {@attach (element) => {
        applyHeaderRows(element, rows);
      }}
    >
      <ViewLines lines={view.header} {onlink} />
    </div>
  {:else}
    <ViewLines lines={view.header} {onlink} />
  {/if}
{/snippet}

{#snippet body()}
  <ViewNodes nodes={shown} {onlink} />
{/snippet}

{#snippet content()}
  {@render header()}
  {@render body()}
  <ViewLines lines={view.footer} {onlink} />
{/snippet}

{#if headerOnly}
  {@render header()}
{:else if view.center === true}
  <div class={["center", { gutter }]} {@attach middle}>
    {@render header()}
    <div class="fill"><div class="block">{@render body()}</div></div>
    <ViewLines lines={view.footer} {onlink} />
  </div>
{:else if follows}
  <div
    class={["follow", { gutter }]}
    {@attach (element) => {
      const scroller = element.parentElement;
      return scroller ? follower.attach(scroller) : undefined;
    }}
  >
    {@render content()}
  </div>
{:else if gutter}
  <div class="gutter">{@render content()}</div>
{:else}
  {@render content()}
{/if}

<style>
  /* min-width and min-height fill the content area; a larger block grows the box and scrolls.
     Auto margins (not justify-content) centre a smaller block yet never push a larger one off the
     scrollable start edge. */
  .center {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: max-content;
    min-width: 100%;
    min-height: 100%;
  }
  /* #181: a view that follows its end fills from the bottom when it is shorter than the window:
     the first child's auto margin takes the free space, and never pushes a taller view off the
     scrollable start edge. */
  .follow {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-height: 100%;
  }
  .follow > :global(*) {
    flex: none;
  }
  /* A table sizes to its content in a block; flex would stretch it to the window's width. */
  .follow > :global(table) {
    align-self: flex-start;
  }
  .follow > :global(:first-child) {
    margin-top: auto;
  }
  .gutter {
    --view-marker: 1.25em;
    padding-inline-start: var(--view-marker);
  }
  .fill {
    display: flex;
    flex: 1 0 auto;
  }
  .block {
    margin: auto;
  }
  /* A header of exactly --view-header-rows rows: the box never grows or shrinks with its text, and
     wrapped text is clamped to the rows. contain keeps long header text from widening an auto-sized
     window; flex none keeps the height in centre mode. */
  .headerband {
    box-sizing: border-box;
    flex: none;
    contain: inline-size;
    overflow: hidden;
    line-height: 1.3;
    height: calc(var(--view-header-rows) * 1.3em);
    background: color-mix(in srgb, var(--window-text, #e5e5e5) 8%, var(--window-bg, #1a1a1a));
  }
  .headerband :global(.line) {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--view-header-rows);
    line-clamp: var(--view-header-rows);
    overflow: hidden;
  }
</style>
