<script lang="ts">
  import "./lib/terminal/colours.css";

  import type { Connection, ConnectionState } from "./lib/protocol";
  import type { OutputLine } from "./lib/protocol/types";
  import AboutDialog from "./lib/menu/AboutDialog.svelte";
  import Menu from "./lib/menu/Menu.svelte";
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
  let aboutOpen = $state(false);
  let help: Menu | undefined = $state();

  const helpItems = [
    {
      label: "About",
      select: () => {
        aboutOpen = true;
      },
    },
  ];

  function closeAbout(): void {
    aboutOpen = false;
    focusInput();
    // A view-only session has no input to focus: the Help button is where the user was.
    if (document.activeElement !== document.getElementById("mud-input")) help?.focusButton();
  }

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
  <header>
    <h1 class="visually-hidden">{title}</h1>
    <nav aria-label="Menu bar" data-owns-focus>
      <Menu bind:this={help} label="Help" items={helpItems} />
    </nav>
  </header>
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
  {#if connState}
    <StatusBar state={connState} {helloSeen} />
  {/if}
  {#if aboutOpen}
    <AboutDialog proxy={connState?.proxy ?? null} onclose={closeAbout} />
  {/if}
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
  header {
    padding: 0.125rem 0.5rem;
    background: #1e2433;
    border-bottom: 1px solid #3a4560;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
