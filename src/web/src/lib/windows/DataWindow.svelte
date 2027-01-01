<script lang="ts">
  import { tick } from "svelte";
  import type { Readable } from "svelte/store";

  import type { ProviderHints } from "../protocol/hints";
  import type { TopicState } from "../protocol/stores";
  import type { Reply } from "../protocol/types";
  import type { MenuItem } from "../menu/items";
  import LocalMap from "../map/LocalMap.svelte";
  import RoomMap from "../map/RoomMap.svelte";
  import type { MapSource } from "../map/requests";
  import { followRuns, RUN_TOPIC } from "../map/runFeed";
  import type { Connection, ConnectionState } from "../protocol/connection";
  import { LOCAL_MAP_TOPIC, parseLocalMap } from "../map/localMap";
  import { pageVisits } from "../map/visits";
  import type { WindowAction } from "../protocol/windowActions";
  import { focusInput } from "../terminal/focus";
  import { linkTitle } from "../view/links";
  import { parseView, type ViewMenuItem } from "../view/model";
  import type { TabReporter } from "../view/tabReport";
  import ViewRenderer from "../view/ViewRenderer.svelte";
  import DataView from "./DataView.svelte";
  import type { Appearance } from "./appearance";
  import type { ColorChange, Transparency, WindowColors } from "./colors";
  import type { WindowFont } from "./font";
  import type { Rect } from "./geometry";
  import HintedView from "./HintedView.svelte";
  import WindowShell from "./WindowShell.svelte";

  interface Source {
    subscribe(topic: string): Readable<TopicState>;
    unsubscribe(topic: string): void;
    /** Runs a command for a link in a view; without it links say they need a connection. */
    call?(command: string, args?: string | string[] | null): Promise<Reply>;
    /** Tells the proxy which tab a view window shows; without it nothing is reported. */
    reportTab?(topic: string, tab: string): boolean;
    /** Forgets a reported tab, so a later report of it sends again. */
    forgetTab?(topic: string, tab: string): void;
    /** Sends a request and waits for its reply; with `state` it lets the Map window act. */
    request?: MapSource["request"];
    /**
     * The connection state, for whether the session is view-only and, when it has them, the topics
     * the proxy lists (a state without them lists none).
     */
    state?: Readable<Pick<ConnectionState, "viewOnly"> & Partial<Pick<ConnectionState, "topics">>>;
    /** Follows a topic without showing it; without it the map cannot follow runs. */
    watch?: Connection["watch"];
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
    colors = undefined,
    transparency = undefined,
    onmove,
    onclose,
    onremoved,
    ontoggleauto = () => undefined,
    onshade = () => undefined,
    onfont = undefined,
    onautowidth = undefined,
    oncolors = undefined,
    onglobalcolors = undefined,
    oncustomize = undefined,
    defaults = {},
    ontransparency = undefined,
    onmenu = undefined,
    onraise = undefined,
    onlower = undefined,
    onpopout = undefined,
    ontitle = undefined,
    filled = false,
    locked = false,
    titlebar = true,
    tabline = true,
    resizable = true,
    headerShade = false,
    maxLines = undefined,
    maxTabs = undefined,
    mapZoom = undefined,
    onmapzoom = undefined,
    onaction = undefined,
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
    colors?: WindowColors | undefined;
    transparency?: Transparency | undefined;
    oncolors?: ((change: ColorChange | null) => void) | undefined;
    onglobalcolors?: (() => void) | undefined;
    oncustomize?: (() => void) | undefined;
    defaults?: Appearance;
    ontransparency?: ((value: Transparency | undefined) => void) | undefined;
    onmenu?: ((items: readonly MenuItem[] | null) => void) | undefined;
    onraise?: (() => void) | undefined;
    onlower?: (() => void) | undefined;
    /** Called to show the window in its own browser tab; without it there is no Pop out item. */
    onpopout?: (() => void) | undefined;
    /** Called with the window's title whenever it changes; a popped-out tab names itself by it. */
    ontitle?: ((title: string) => void) | undefined;
    /** Whether the window fills the page, as in a popped-out tab; close then returns it. */
    filled?: boolean;
    locked?: boolean;
    titlebar?: boolean;
    tabline?: boolean;
    resizable?: boolean;
    /** Whether a shaded window keeps showing its view's header. */
    headerShade?: boolean;
    maxLines?: number | undefined;
    maxTabs?: number | undefined;
    /** The map zoom level, kept by the window record; the map reports changes through `onmapzoom`. */
    mapZoom?: number | undefined;
    onmapzoom?: ((level: number) => void) | undefined;
    /** Carries out a window action of a view's menu item; without it such an item is disabled. */
    onaction?: ((action: WindowAction) => void) | undefined;
    onfont?: ((change: WindowFont) => void) | undefined;
    ontoggleauto?: () => void;
    onshade?: (shaded: boolean) => void;
    ontab?: (name: string) => void;
    onmove: (rect: Rect) => void;
    onclose: () => void;
    onremoved: () => void;
  } = $props();

  let renderer: ViewRenderer | undefined = $state();
  // The map on show, RoomMap or the bare LocalMap, so a run that started elsewhere can bring it back.
  let mapView: { glideBack: () => void } | undefined = $state();
  // Whether the proxy lists the run topic; an older proxy does not, and then nothing is followed.
  let runsListed = $state(false);
  let topicState = $state<TopicState>({ status: "pending" } as TopicState);

  // A value that declares itself a view is rendered as one, whatever the topic's hints say.
  const view = $derived(
    topicState.status === "ready" && topicState.unavailable === null
      ? parseView(topicState.data)
      : null,
  );
  // The core local map topic is drawn as a map; data that is not one falls back to the data view.
  const localMap = $derived(
    topic === LOCAL_MAP_TOPIC && topicState.status === "ready" && topicState.unavailable === null
      ? parseLocalMap(topicState.data)
      : null,
  );
  // The map topic says null while no room is known: a note, not the data view's "null".
  const waiting = $derived(
    topic === LOCAL_MAP_TOPIC &&
      topicState.status === "ready" &&
      topicState.unavailable === null &&
      topicState.data === null,
  );
  // A source that cannot send requests, or says nothing about view-only, gets the bare map.
  const mapSource = $derived<MapSource | null>(
    source.request === undefined || source.state === undefined
      ? null
      : { request: source.request.bind(source), state: source.state },
  );
  const call = $derived(source.call === undefined ? undefined : source.call.bind(source));
  // The window reports the tab it shows for its topic; a source that cannot report gives none.
  const tabReport = $derived<TabReporter | undefined>(
    source.reportTab === undefined
      ? undefined
      : {
          report: (tab) => {
            source.reportTab?.(topic, tab);
          },
          forget: (tab) => {
            source.forgetTab?.(topic, tab);
          },
        },
  );
  const title = $derived(hints?.title ?? view?.title ?? topic);
  const hinted = $derived(
    hints !== null &&
      (hints.fields !== undefined || hints.countdown !== undefined || hints.empty !== undefined),
  );

  $effect(() => {
    const store = source.subscribe(topic);
    const stop = store.subscribe((value) => {
      // Record the room before the map draws, so its recent line counts the room just entered.
      if (topic === LOCAL_MAP_TOPIC && value.status === "ready" && value.unavailable === null) {
        const here = parseLocalMap(value.data);
        if (here !== null) pageVisits.seen(here.uid);
        // The room the character left ages like any left room, instead of staying current.
        else if (value.data === null) pageVisits.stop();
      }
      topicState = value;
    });
    return () => {
      stop();
      if (topic === LOCAL_MAP_TOPIC) pageVisits.stop();
      source.unsubscribe(topic);
    };
  });

  // The run topic is followed for the local map only while the proxy lists it. It is an effect of its
  // own, not a callback of the state store: the connection patches its state before it subscribes its
  // watchers, so a callback there would subscribe twice.
  $effect(() => {
    if (topic !== LOCAL_MAP_TOPIC || source.state === undefined) return;
    return source.state.subscribe((value) => {
      runsListed = value.topics?.includes(RUN_TOPIC) ?? false;
    });
  });

  $effect(() => {
    const watch = source.watch;
    if (topic !== LOCAL_MAP_TOPIC || !runsListed || watch === undefined) return;
    return followRuns({ watch: watch.bind(source) }, () => {
      mapView?.glideBack();
    });
  });

  $effect(() => {
    if (topicState.status === "removed") onremoved();
  });

  $effect(() => {
    ontitle?.(title);
  });

  // A shaded window with the option on shows only the view's header, when it has one.
  const peek = $derived(shaded && headerShade === true && view !== null && view.header.length > 0);

  // The view's own menu items, before the built-in groups. A click runs through the renderer, so it
  // shares the link call path: the reply in the main output, a view-only refusal and the focus return.
  function leafItem(item: ViewMenuItem): MenuItem {
    const action = item.windowAction;
    if (action !== undefined) {
      // A window action runs in the client, never as a command.
      return {
        label: item.label,
        ...(onaction === undefined
          ? { disabled: true, select: () => undefined }
          : {
              select: () => {
                onaction(action);
                void tick().then(() => {
                  focusInput();
                });
              },
            }),
      };
    }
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
          {
            command,
            ...(item.args === undefined ? {} : { args: item.args }),
            ...(item.prompt === undefined ? {} : { prompt: item.prompt }),
          },
          item.label,
        );
      },
    };
  }
  // A view item with `items` is a submenu: a group of the same leaf items.
  const trailing = $derived<MenuItem[]>(
    (view?.menu ?? []).map((item): MenuItem =>
      item.items === undefined
        ? leafItem(item)
        : { label: item.label, items: item.items.map(leafItem) },
    ),
  );
  const badge = $derived(view?.badge ?? []);
</script>

<WindowShell
  {title}
  name={topic}
  {rect}
  {shaded}
  {autoWidth}
  {onautowidth}
  {autoOpen}
  onautoopen={hints?.open_on_change === true ? ontoggleauto : undefined}
  {colors}
  {transparency}
  {oncolors}
  {onglobalcolors}
  {oncustomize}
  {defaults}
  {ontransparency}
  {onmenu}
  {activeTab}
  {fontFamily}
  {fontSize}
  {layer}
  {onfont}
  {onraise}
  {onlower}
  {onpopout}
  {filled}
  {locked}
  {titlebar}
  {tabline}
  {resizable}
  {maxTabs}
  {peek}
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
          <ViewRenderer
            bind:this={renderer}
            {view}
            {tabs}
            {call}
            {tabReport}
            {maxLines}
            headerOnly={peek}
          />
        {:else if localMap !== null}
          {#if mapSource !== null}
            <RoomMap
              bind:this={mapView}
              map={localMap}
              source={mapSource}
              zoom={mapZoom}
              onzoom={onmapzoom}
            />
          {:else}
            <LocalMap bind:this={mapView} map={localMap} zoom={mapZoom} onzoom={onmapzoom} />
          {/if}
        {:else if waiting}
          <p class="note">{hints?.empty ?? "Waiting for data…"}</p>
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
