<script lang="ts">
  import "./lib/terminal/colours.css";

  import type { Connection, ConnectionState } from "./lib/protocol";
  import type { OutputLine } from "./lib/protocol/types";
  import { focusInput } from "./lib/terminal/focus";
  import InputLine from "./lib/terminal/InputLine.svelte";
  import OutputPanel from "./lib/terminal/OutputPanel.svelte";
  import type { GridSize } from "./lib/terminal/size";
  import StatusBar from "./lib/terminal/StatusBar.svelte";

  let { connection, title = "bastproxy web client" }: { connection: Connection; title?: string } =
    $props();

  let connState: ConnectionState | undefined = $state();
  let lines: readonly OutputLine[] = $state.raw([]);
  let helloSeen = $state(false);
  let size: GridSize | null = $state(null);
  let sent: GridSize | null = null;

  $effect(() => {
    connection.connect();
    return () => {
      connection.close();
    };
  });

  $effect(() => {
    const stops = [
      connection.state.subscribe((value) => {
        connState = value;
        if (value.status === "open") helloSeen = true;
      }),
      connection.lines.subscribe((value) => {
        lines = value;
      }),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  });

  $effect(() => {
    if (connState?.status === "open") focusInput();
  });

  $effect(() => {
    if (connState?.status !== "open") {
      sent = null;
      return;
    }
    if (size === null || (sent?.cols === size.cols && sent.rows === size.rows)) return;
    if (connection.sendCols(size.cols, size.rows)) sent = size;
  });
</script>

<main>
  <header><h1>{title}</h1></header>
  {#if connState}
    <StatusBar state={connState} {helloSeen} />
  {/if}
  <OutputPanel
    {lines}
    onsize={(value: GridSize) => {
      size = value;
    }}
  />
  <InputLine
    send={(text: string) => connection.sendInput(text)}
    viewOnly={connState?.viewOnly ?? false}
  />
</main>

<style>
  :global(html, body, #app) {
    height: 100%;
    margin: 0;
  }
  :global(html, body) {
    background: #000;
    color: #e5e5e5;
  }
  main {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  h1 {
    margin: 0;
    padding: 0.25rem 0.5rem;
    font-size: 1rem;
  }
</style>
