<script lang="ts">
  import { tick, untrack } from "svelte";

  import { CallError } from "../protocol/connection";
  import type { Reply } from "../protocol/types";
  import { focusInput } from "../terminal/focus";
  import { spanClass } from "../terminal/spans";
  import type { WindowTabs } from "../windows/tabs";
  import { windowTabs, type View, type ViewLink } from "./model";
  import ViewLines from "./ViewLines.svelte";
  import ViewNodes from "./ViewNodes.svelte";

  let {
    view,
    tabs,
    call,
  }: {
    view: View;
    tabs: WindowTabs;
    /** Runs a link's command; without it a link says it needs a connection. */
    call?: (command: string, args?: string | string[] | null) => Promise<Reply>;
  } = $props();

  // A view that is one tabs node drives the window's tab bar; any other tabs are drawn inside.
  const split = $derived(windowTabs(view));
  const shown = $derived(
    split === null
      ? view.body
      : (split.bodies[Math.max(0, split.labels.indexOf(tabs.active ?? ""))] ?? []),
  );

  $effect(() => {
    const labels = split?.labels ?? [];
    untrack(() => {
      tabs.declare(labels);
    });
  });

  // Content that goes away (the topic stopped sending a view) takes its tab bar with it.
  $effect(() => () => {
    untrack(() => {
      tabs.declare([]);
    });
  });

  let status: Reply["lines"] = $state.raw([]);

  function say(message: string): void {
    status = [[{ text: message, fg: null, bg: null, bold: false }]];
  }

  async function run(link: ViewLink): Promise<void> {
    if (call === undefined) {
      say("Links need a connection.");
    } else {
      try {
        status = (await call(link.command, link.args)).lines;
      } catch (error) {
        if (error instanceof CallError && error.reply !== null && error.reply.lines.length > 0) {
          status = error.reply.lines;
        } else {
          say(error instanceof Error ? error.message : String(error));
        }
      }
    }
    await tick();
    focusInput();
  }

  function onlink(link: ViewLink): void {
    void run(link);
  }
</script>

<ViewLines lines={view.header} {onlink} />
<ViewNodes nodes={shown} {onlink} />
<ViewLines lines={view.footer} {onlink} />
<div class="status" role="status">
  {#each status as line, row (row)}
    <div>
      {#each line as span, index (index)}
        <span class={spanClass(span)}>{span.text}</span>
      {/each}
    </div>
  {/each}
</div>

<style>
  .status {
    white-space: pre-wrap;
  }
</style>
