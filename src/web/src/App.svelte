<script lang="ts">
  import "./lib/terminal/colours.css";

  import type { Connection, ConnectionState } from "./lib/protocol";
  import type { OutputLine } from "./lib/protocol/types";
  import AboutDialog from "./lib/menu/AboutDialog.svelte";
  import Menu from "./lib/menu/Menu.svelte";
  import { tick } from "svelte";

  import { focusInput } from "./lib/terminal/focus";
  import InputLine from "./lib/terminal/InputLine.svelte";
  import OutputPanel from "./lib/terminal/OutputPanel.svelte";
  import type { GridSize } from "./lib/terminal/size";
  import StatusBar from "./lib/terminal/StatusBar.svelte";
  import DataWindow from "./lib/windows/DataWindow.svelte";
  import { isEmpty } from "./lib/windows/empty";
  import { defaultRect, type Rect } from "./lib/windows/geometry";
  import { browserStorage, loadWindow, saveWindow } from "./lib/windows/storage";

  let {
    connection,
    title = "bastproxy web client",
    storage = browserStorage(),
  }: { connection: Connection; title?: string; storage?: Storage | null } = $props();

  let connState: ConnectionState | undefined = $state();
  let lines: readonly OutputLine[] = $state.raw([]);
  let helloSeen = $state(false);
  let size: GridSize | null = $state(null);
  let sent: GridSize | null = null;
  let aboutOpen = $state(false);
  let help: Menu | undefined = $state();

  interface MenuItem {
    label: string;
    select: () => void;
    checked?: boolean;
    disabled?: boolean;
  }

  interface WindowState {
    open: boolean;
    rect: Rect;
    autoOpen?: boolean;
  }

  let windows: Record<string, WindowState> = $state({});
  const restored: Record<string, true> = {};
  // Topics whose window the user opened by hand (or turned Auto on for): an empty snapshot does
  // not hide them. Left on any update, close or hide.
  const heldUntilChange: Record<string, true> = {};

  const topics = $derived(connState?.topics ?? []);
  const topicHints = $derived(connState?.topicHints ?? {});
  const titleOf = (topic: string): string => topicHints[topic]?.title ?? topic;
  const openTopics = $derived(topics.filter((topic) => windows[topic]?.open === true));
  const windowItems: MenuItem[] = $derived(
    topics.length === 0
      ? [{ label: "No topics", select: () => undefined, disabled: true }]
      : topics.map((topic) => ({
          label: titleOf(topic),
          checked: windows[topic]?.open === true,
          select: () => {
            void toggleWindow(topic);
          },
        })),
  );

  function setWindow(topic: string, next: WindowState): void {
    windows = { ...windows, [topic]: next };
    saveWindow(storage, topic, {
      open: next.open,
      ...next.rect,
      ...(next.autoOpen === undefined ? {} : { autoOpen: next.autoOpen }),
    });
  }

  async function toggleWindow(topic: string): Promise<void> {
    const existing = windows[topic];
    if (existing?.open === true) {
      Reflect.deleteProperty(heldUntilChange, topic);
      setWindow(topic, { ...existing, open: false });
    } else {
      heldUntilChange[topic] = true;
      const rect =
        existing?.rect ??
        defaultRect(openTopics.length, { width: window.innerWidth, height: window.innerHeight });
      setWindow(topic, { ...existing, open: true, rect });
    }
    await tick();
    focusInput();
  }

  function toggleAuto(topic: string): void {
    const existing = windows[topic];
    const next = existing?.autoOpen === false;
    const rect =
      existing?.rect ??
      defaultRect(openTopics.length, { width: window.innerWidth, height: window.innerHeight });
    if (next && existing?.open === true) heldUntilChange[topic] = true;
    setWindow(topic, { open: existing?.open === true, rect, autoOpen: next });
  }

  // An update to a watched topic opens its window when closed; the input keeps the focus.
  function autoOpenWindow(topic: string): void {
    const existing = windows[topic];
    if (existing?.open === true || existing?.autoOpen === false) return;
    const rect =
      existing?.rect ??
      defaultRect(openTopics.length, { width: window.innerWidth, height: window.innerHeight });
    setWindow(topic, { ...existing, open: true, rect });
  }

  // Empty data hides an auto window; saved state follows, and the watch stays so the next
  // non-empty update reopens it. The focus goes to the input only if the window held it.
  async function hideWindow(topic: string): Promise<void> {
    Reflect.deleteProperty(heldUntilChange, topic);
    const existing = windows[topic];
    if (existing?.open !== true) return;
    const section = [...document.querySelectorAll<HTMLElement>("[data-window]")].find(
      (node) => node.dataset["window"] === topic,
    );
    const held = section?.contains(document.activeElement) ?? false;
    setWindow(topic, { ...existing, open: false });
    if (held) {
      await tick();
      focusInput();
    }
  }

  function onTopicUpdate(topic: string, data: unknown): void {
    Reflect.deleteProperty(heldUntilChange, topic);
    if (isEmpty(data)) void hideWindow(topic);
    else autoOpenWindow(topic);
  }

  function onTopicSnapshot(topic: string, data: unknown): void {
    if (isEmpty(data) && !Object.hasOwn(heldUntilChange, topic)) void hideWindow(topic);
  }

  function moveWindow(topic: string, rect: Rect): void {
    const existing = windows[topic];
    if (existing) setWindow(topic, { ...existing, rect });
  }

  function closeWindow(topic: string): void {
    const existing = windows[topic];
    Reflect.deleteProperty(heldUntilChange, topic);
    if (existing?.open === true) setWindow(topic, { ...existing, open: false });
  }

  // After a hello, the windows saved as open come back, for the topics the proxy announces.
  $effect(() => {
    const restoredNow: Record<string, WindowState> = {};
    for (const topic of topics) {
      if (topic in restored) continue;
      restored[topic] = true;
      const record = loadWindow(storage, topic);
      if (record) {
        restoredNow[topic] = {
          open: record.open,
          rect: { x: record.x, y: record.y, width: record.width, height: record.height },
          ...(record.autoOpen === undefined ? {} : { autoOpen: record.autoOpen }),
        };
      }
    }
    if (Object.keys(restoredNow).length > 0) windows = { ...restoredNow, ...windows };
  });

  // Topics whose hints say to open on change, unless the user turned that off, are watched
  // while closed (and open) so an update can open the window.
  const watchStops: Record<string, () => void> = {};
  const autoTopics = $derived(
    topics.filter(
      (topic) => topicHints[topic]?.open_on_change === true && windows[topic]?.autoOpen !== false,
    ),
  );

  function stopWatching(topic: string): void {
    watchStops[topic]?.();
    Reflect.deleteProperty(watchStops, topic);
  }

  $effect(() => {
    for (const topic of Object.keys(watchStops)) {
      if (!autoTopics.includes(topic)) stopWatching(topic);
    }
    for (const topic of autoTopics) {
      if (topic in watchStops) continue;
      watchStops[topic] = connection.watch(
        topic,
        (data) => {
          onTopicUpdate(topic, data);
        },
        (data) => {
          onTopicSnapshot(topic, data);
        },
      );
    }
  });

  $effect(() => () => {
    for (const topic of Object.keys(watchStops)) stopWatching(topic);
  });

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
      <Menu label="Window" items={windowItems} />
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
  {#each openTopics as topic (topic)}
    {@const win = windows[topic]}
    {#if win}
      <DataWindow
        {topic}
        source={connection}
        rect={win.rect}
        hints={topicHints[topic] ?? null}
        autoOpen={win.autoOpen !== false}
        ontoggleauto={() => {
          toggleAuto(topic);
        }}
        onmove={(rect: Rect) => {
          moveWindow(topic, rect);
        }}
        onclose={() => {
          closeWindow(topic);
        }}
        onremoved={() => {
          closeWindow(topic);
        }}
      />
    {/if}
  {/each}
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
