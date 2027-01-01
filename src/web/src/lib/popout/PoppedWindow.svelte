<script lang="ts">
  import "../terminal/colours.css";

  import type { Connection, ConnectionState } from "../protocol";
  import { loginUrl } from "../protocol";
  import { getPlugin, parsePluginState, PLUGINS_TOPIC, type PluginState } from "../plugins/plugins";
  import PluginWindow from "../plugins/PluginWindow.svelte";
  import LoginExpiredDialog from "../terminal/LoginExpiredDialog.svelte";
  import StatusBar from "../terminal/StatusBar.svelte";
  import { loadAppearance, type Appearance } from "../windows/appearance";
  import { mergeColors, type ColorChange, type Transparency } from "../windows/colors";
  import DataWindow from "../windows/DataWindow.svelte";
  import type { WindowFont } from "../windows/font";
  import { withLocalMapHints } from "../map/localMap";
  import { onLinkResult } from "../view/linkResult";
  import PromptHost from "../view/PromptHost.svelte";
  import { loadWindow, type WindowRecord } from "../windows/storage";
  import type { PopoutChannel, PopoutPatch } from "./channel";
  import { popoutQuery, type PopoutTarget } from "./target";

  let {
    connection,
    target,
    storage,
    channel,
    closeTab,
  }: {
    connection: Connection;
    target: PopoutTarget;
    /** Read only: the main page owns every write. */
    storage: Storage | null;
    channel: PopoutChannel | null;
    /** Closes this tab (`window.close` in the browser). */
    closeTab: () => void;
  } = $props();

  // The page's target never changes while it lives.
  // svelte-ignore state_referenced_locally
  const { kind, id } = target;
  // svelte-ignore state_referenced_locally
  const loginHref = loginUrl(window.location, popoutQuery(target));
  const noRect = { x: 0, y: 0, width: 0, height: 0 };

  let connState: ConnectionState | undefined = $state();
  let helloSeen = $state(false);
  let loginExpiredOpen = $state(false);
  let pluginState: PluginState | null = $state.raw(null);
  // svelte-ignore state_referenced_locally
  let appearance: Appearance = $state(loadAppearance(storage));
  // svelte-ignore state_referenced_locally
  let saved: WindowRecord | null = $state.raw(kind === "topic" ? loadWindow(storage, id) : null);
  // What this page changed since it read the storage; the main page applies it and saves it.
  let own: PopoutPatch = $state.raw({});

  // The title the data window shows (its hints' title, its view's title or the topic).
  let shownTitle: string | null = $state(null);
  const hints = $derived(withLocalMapHints(connState?.topicHints ?? {})[id] ?? null);
  const listed = $derived(connState?.topics.includes(id) ?? false);
  const viewOnly = $derived(connState?.viewOnly ?? false);
  const heading = $derived(
    kind === "topic"
      ? (shownTitle ?? hints?.title ?? id)
      : (getPlugin(pluginState, id)?.name ?? id),
  );
  const fontFamily = $derived(
    "fontFamily" in own ? (own.fontFamily as string | undefined) : saved?.fontFamily,
  );
  const fontSize = $derived(
    "fontSize" in own ? (own.fontSize as number | undefined) : saved?.fontSize,
  );
  const colors = $derived("colors" in own ? (own.colors as WindowRecord["colors"]) : saved?.colors);
  const transparency = $derived(
    "transparency" in own ? (own.transparency as Transparency | undefined) : saved?.transparency,
  );
  const mapZoom = $derived("mapZoom" in own ? (own.mapZoom as number | undefined) : saved?.mapZoom);
  const activeTab = $derived(
    "activeTab" in own ? (own.activeTab as string | undefined) : saved?.activeTab,
  );

  function post(type: "alive" | "bye" | "return"): void {
    channel?.post({ v: 1, type, kind, id });
  }

  function change(partial: PopoutPatch): void {
    own = { ...own, ...partial };
    channel?.post({ v: 1, type: "patch", kind, id, patch: partial });
  }

  function bringBack(): void {
    post("return");
  }

  $effect(() => {
    document.title = `${heading} - bastproxy`;
  });

  $effect(() => {
    connection.connect();
    return () => {
      connection.close();
    };
  });

  $effect(() => {
    return connection.state.subscribe((value) => {
      const entering = value.status === "login-expired" && connState?.status !== "login-expired";
      connState = value;
      if (value.status === "open") helloSeen = true;
      if (entering) loginExpiredOpen = true;
    });
  });

  const hasPluginTopic = $derived(connState?.topics.includes(PLUGINS_TOPIC) ?? false);
  $effect(() => {
    if (kind !== "plugin" || !hasPluginTopic) return;
    const take = (data: unknown): void => {
      const parsed = parsePluginState(data);
      if (parsed !== null) pluginState = parsed;
    };
    const stop = connection.watch(PLUGINS_TOPIC, take, take);
    return () => {
      stop();
      pluginState = null;
    };
  });

  // The main page may change the saved look (or the global one) while this page is open.
  $effect(() => {
    const onstorage = (): void => {
      appearance = loadAppearance(storage);
      if (kind === "topic") {
        saved = loadWindow(storage, id);
        own = {};
      }
    };
    window.addEventListener("storage", onstorage);
    return () => {
      window.removeEventListener("storage", onstorage);
    };
  });

  // This page has no main output: a reply to a link here is relayed to the main page's.
  $effect(() => {
    const out = channel;
    if (out === null) return;
    return onLinkResult((lines) => {
      out.post({ v: 1, type: "result", kind, id, lines });
    });
  });

  $effect(() => {
    if (channel === null) return;
    post("alive");
    const stop = channel.listen((message) => {
      if (message.type === "ping") {
        post("alive");
      } else if (message.type === "close" && message.kind === kind && message.id === id) {
        connection.close();
        closeTab();
      }
    });
    const onpagehide = (): void => {
      post("bye");
    };
    window.addEventListener("pagehide", onpagehide);
    return () => {
      stop();
      window.removeEventListener("pagehide", onpagehide);
    };
  });

  const pluginSource = {
    request: (name: string, data?: Record<string, unknown>): Promise<unknown> =>
      connection.request(name, data),
    send: (text: string) => connection.sendInput(text),
    call: (command: string, args?: string | string[] | null) => connection.call(command, args),
  };
</script>

<main>
  <h1 class="visually-hidden">{heading}</h1>
  {#if kind === "topic"}
    {#if helloSeen && !listed}
      <p class="note" role="status">
        The proxy does not list “{id}” (any more).
        <button type="button" onclick={bringBack}>Return to main page</button>
      </p>
    {:else if helloSeen}
      <DataWindow
        topic={id}
        source={connection}
        rect={noRect}
        {hints}
        ontitle={(value: string) => {
          shownTitle = value;
        }}
        filled
        autoWidth={false}
        shaded={false}
        {activeTab}
        {fontFamily}
        {fontSize}
        {colors}
        {transparency}
        maxLines={saved?.maxLines}
        maxTabs={saved?.maxTabs}
        {mapZoom}
        onmapzoom={(level: number) => {
          change({ mapZoom: level === 0 ? undefined : level });
        }}
        tabline={saved?.tabline !== false}
        defaults={appearance}
        onfont={(value: WindowFont) => {
          change({ ...value });
        }}
        oncolors={(value: ColorChange | null) => {
          change({ colors: mergeColors(colors, value) });
        }}
        ontransparency={(value: Transparency | undefined) => {
          change({ transparency: value });
        }}
        ontab={(tab: string) => {
          change({ activeTab: tab });
        }}
        onmove={() => undefined}
        onclose={bringBack}
        onremoved={() => undefined}
      />
    {/if}
  {:else if helloSeen}
    <PluginWindow
      plugin={id}
      source={pluginSource}
      snapshot={pluginState}
      {viewOnly}
      rect={noRect}
      filled
      activeTab={activeTab ?? null}
      defaults={appearance}
      onmove={() => undefined}
      ontab={(tab: string) => {
        change({ activeTab: tab });
      }}
      onclose={bringBack}
    />
  {/if}
  {#if connState}
    <StatusBar state={connState} {helloSeen} {loginHref} />
  {/if}
  {#if loginExpiredOpen}
    <LoginExpiredDialog
      href={loginHref}
      onclose={() => {
        loginExpiredOpen = false;
      }}
    />
  {/if}
  <PromptHost />
</main>

<style>
  :global(html, body, #app) {
    height: 100%;
    margin: 0;
  }
  :global(:root) {
    --font-content: ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace;
    --font-interface: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  :global(html, body) {
    font-family: var(--font-interface);
    background: #000;
    color: #e5e5e5;
  }
  main {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .note {
    margin: 0.5rem;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
