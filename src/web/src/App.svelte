<script lang="ts">
  import "./lib/terminal/colours.css";

  import type { Connection, ConnectionState } from "./lib/protocol";
  import type { OutputLine } from "./lib/protocol/types";
  import AboutDialog from "./lib/menu/AboutDialog.svelte";
  import type { MenuItem } from "./lib/menu/items";
  import LoginExpiredDialog from "./lib/terminal/LoginExpiredDialog.svelte";
  import Menu from "./lib/menu/Menu.svelte";
  import { proxyLinks } from "./lib/menu/proxyLinks";
  import { tick, untrack } from "svelte";

  import type { PopoutChannel, PopoutMessage, PopoutPatch } from "./lib/popout/channel";
  import { createLiveness, PING_EVERY_MS, PING_TIMEOUT_MS } from "./lib/popout/liveness";
  import { popoutUrl, targetKey, type PopoutTarget } from "./lib/popout/target";

  import LayoutDialog from "./lib/layouts/LayoutDialog.svelte";
  import {
    deleteLayout,
    layoutErrorText,
    listLayouts,
    loadLayout,
    probeLayoutAccess,
    renameLayout,
    saveLayout,
    setDefaultLayout,
    type LayoutAccess,
    type LayoutList,
    type LoadedLayout,
    type LayoutWindows,
  } from "./lib/layouts/layouts";
  import { layoutMenuItems } from "./lib/layouts/menu";
  import { pluginMenuItems } from "./lib/plugins/menu";
  import PluginWindow from "./lib/plugins/PluginWindow.svelte";
  import { parsePluginState, PLUGINS_TOPIC, type PluginState } from "./lib/plugins/plugins";
  import { loginUrl, RequestError } from "./lib/protocol";

  import { focusInput } from "./lib/terminal/focus";
  import InputLine from "./lib/terminal/InputLine.svelte";
  import OutputPanel from "./lib/terminal/OutputPanel.svelte";
  import { loadOutputFont, saveOutputFont } from "./lib/terminal/outputFont";
  import type { GridSize } from "./lib/terminal/size";
  import StatusBar from "./lib/terminal/StatusBar.svelte";
  import DataWindow from "./lib/windows/DataWindow.svelte";
  import AppearanceDialog from "./lib/windows/AppearanceDialog.svelte";
  import {
    appearancePatch,
    loadAppearance,
    ownAppearance,
    parseAppearance,
    saveAppearance,
    type Appearance,
  } from "./lib/windows/appearance";
  import {
    drawnParts,
    mergeColors,
    parseColors,
    type ColorChange,
    type ColorPart,
    type Transparency,
  } from "./lib/windows/colors";
  import { showLinkResult } from "./lib/view/linkResult";
  import PromptHost from "./lib/view/PromptHost.svelte";
  import { isEmpty } from "./lib/windows/empty";
  import { fontMenu, type WindowFont } from "./lib/windows/font";
  import { withLocalMapHints } from "./lib/map/localMap";
  import { RUN_TOPIC } from "./lib/map/runFeed";
  import type { WindowAction } from "./lib/protocol/windowActions";
  import { windowOptionPatch } from "./lib/windows/actions";
  import { anchorRect, defaultRect, type Rect } from "./lib/windows/geometry";
  import { browserStorage, hasSavedWindows, parseWindowRecord } from "./lib/windows/storage";
  import {
    createWindowStore,
    fromRecord,
    toRecord,
    type WindowState,
  } from "./lib/windows/windowStore";

  let {
    connection,
    title = "bastproxy web client",
    storage = browserStorage(),
    popout = null,
  }: {
    connection: Connection;
    title?: string;
    storage?: Storage | null;
    /** The channel to popped-out pages; without it there is no Pop out item and nothing is hidden. */
    popout?: PopoutChannel | null;
  } = $props();

  let connState: ConnectionState | undefined = $state();
  let lines: readonly OutputLine[] = $state.raw([]);
  let helloSeen = $state(false);
  let size: GridSize | null = $state(null);
  let sent: GridSize | null = null;
  let aboutOpen = $state(false);
  let loginExpiredOpen = $state(false);
  const loginHref = loginUrl(window.location);
  let help: Menu | undefined = $state();
  let windowMenu: Menu | undefined = $state();
  let viewMenu: Menu | undefined = $state();

  // The font of the output panel and the input line, saved apart from the windows.
  // svelte-ignore state_referenced_locally
  let outputFont: WindowFont = $state(loadOutputFont(storage));

  async function chooseOutputFont(change: WindowFont): Promise<void> {
    outputFont = { ...outputFont, ...change };
    saveOutputFont(storage, outputFont);
    await tick();
    focusInput();
  }

  // The global appearance: what every window shows where it has no value of its own.
  // svelte-ignore state_referenced_locally
  let appearance: Appearance = $state(loadAppearance(storage));

  function setAppearance(next: Appearance): void {
    appearance = next;
    saveAppearance(storage, next);
  }

  interface AppearanceSession {
    scope: string;
    scopes: {
      id: string;
      label: string;
      kind: "global" | "output" | "window";
      drawn?: ReadonlySet<ColorPart>;
    }[];
  }
  let appearanceDialog: AppearanceSession | null = $state(null);
  // What every scope held when the dialog opened, to put back on Cancel.
  let appearanceSnapshot: {
    appearance: Appearance;
    outputFont: WindowFont;
    windows: Record<string, Appearance>;
  } | null = null;

  const viewItems = $derived([
    fontMenu(outputFont, (change) => {
      void chooseOutputFont(change);
    }),
    {
      label: "Appearance...",
      select: () => {
        openAppearance("global");
      },
    },
  ]);

  const windowStore = createWindowStore(() => storage);
  const windows = $derived($windowStore);
  // Topics whose window the user opened by hand (or turned Auto on for): an empty snapshot does
  // not hide them. Left on any update, close or hide.
  const heldUntilChange: Record<string, true> = {};

  // Named layouts on the proxy. The Layouts menu entry shows once the probe says what this
  // session may do; the default layout is tried once per page load, and only when this browser
  // had no saved window state when the page opened.
  let layoutAccess: LayoutAccess = $state("unknown");
  let layoutList: LayoutList = $state({ layouts: [], default: null });
  let layoutDialog: { kind: "save" | "rename" | "delete"; name: string } | null = $state(null);
  let dialogBusy = $state(false);
  let dialogError: string | null = $state(null);
  let notice: { text: string; error: boolean } | null = $state(null);
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;
  // svelte-ignore state_referenced_locally
  const freshBrowser = !hasSavedWindows(storage);
  let defaultTried = false;
  let layoutRun = 0;

  // The plugins topic feeds the Plugins menu and the run topic feeds the Map window's glide; neither
  // is offered as a data window.
  const topics = $derived(
    (connState?.topics ?? []).filter((topic) => topic !== PLUGINS_TOPIC && topic !== RUN_TOPIC),
  );
  const topicHints = $derived(withLocalMapHints(connState?.topicHints ?? {}));
  const titleOf = (topic: string): string => topicHints[topic]?.title ?? topic;
  // Windows shown in their own tab: hidden here while their page answers. Without a channel
  // nothing can answer, so nothing is hidden.
  const poppedTopics = $derived(
    popout === null
      ? []
      : Object.entries(windows)
          .filter(([, state]) => state.open && state.poppedOut === true)
          .map(([topic]) => topic),
  );
  const openTopics = $derived(
    topics.filter((topic) => windows[topic]?.open === true && !poppedTopics.includes(topic)),
  );
  // The menu each open window reports, by topic: what Windows > topic > Options lists.
  let windowMenus = $state.raw<Record<string, readonly MenuItem[]>>({});
  const topicItems: MenuItem[] = $derived(
    topics.length === 0
      ? [{ label: "No topics", select: () => undefined, disabled: true }]
      : topics.map((topic): MenuItem => {
          if (poppedTopics.includes(topic)) {
            return {
              label: `${titleOf(topic)} (popped out)`,
              select: () => {
                bringBack({ kind: "topic", id: topic });
              },
            };
          }
          const menu = windows[topic]?.open === true ? windowMenus[topic] : undefined;
          return {
            label: titleOf(topic),
            items: [
              {
                label: "Enable",
                checked: windows[topic]?.open === true,
                select: () => {
                  void toggleWindow(topic);
                },
              },
              { label: "Options", items: menu ?? [], disabled: menu === undefined },
            ],
          };
        }),
  );
  const windowItems = $derived([
    { label: "Windows", items: topicItems },
    ...layoutMenuItems(
      { access: layoutAccess, ...layoutList },
      {
        load: (name: string) => {
          void loadNamedLayout(name);
        },
        save: () => {
          openLayoutDialog("save", "");
        },
        rename: (name: string) => {
          openLayoutDialog("rename", name);
        },
        remove: (name: string) => {
          openLayoutDialog("delete", name);
        },
        setDefault: (name: string) => {
          void changeDefault(name);
        },
        clearDefault: () => {
          void changeDefault(null);
        },
      },
    ),
  ]);

  function setWindow(topic: string, next: WindowState): void {
    windowStore.set(topic, next);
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
      windowStore.raise(topic);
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
    setWindow(topic, { ...existing, open: existing?.open === true, rect, autoOpen: next });
  }

  // An update to a watched topic opens its window when closed; the input keeps the focus.
  function autoOpenWindow(topic: string): void {
    const existing = windows[topic];
    if (existing?.open === true || existing?.autoOpen === false) return;
    const rect =
      existing?.rect ??
      defaultRect(openTopics.length, { width: window.innerWidth, height: window.innerHeight });
    setWindow(topic, { ...existing, open: true, rect });
    if (existing?.layer === undefined) windowStore.raise(topic);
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

  // A first-view topic has no stored window state yet; open_on_change wins when both are set.
  function isFirstView(topic: string): boolean {
    return (
      topicHints[topic]?.open_on_first_view === true &&
      topicHints[topic]?.open_on_change !== true &&
      windows[topic] === undefined
    );
  }

  function onTopicUpdate(topic: string, data: unknown): void {
    if (isFirstView(topic)) {
      // Non-empty data opens the window and creates its state, which ends the watch; empty
      // data changes nothing.
      if (!isEmpty(data)) autoOpenWindow(topic);
      return;
    }
    Reflect.deleteProperty(heldUntilChange, topic);
    if (isEmpty(data)) void hideWindow(topic);
    else autoOpenWindow(topic);
  }

  function onTopicSnapshot(topic: string, data: unknown): void {
    if (isFirstView(topic)) {
      if (!isEmpty(data)) autoOpenWindow(topic);
      return;
    }
    if (isEmpty(data) && !Object.hasOwn(heldUntilChange, topic)) void hideWindow(topic);
  }

  function moveWindow(topic: string, rect: Rect): void {
    const existing = windows[topic];
    if (existing) setWindow(topic, { ...existing, rect });
  }

  // A window action opens the window like a click on Enable does, but leaves the focus alone.
  function showWindow(topic: string): void {
    const existing = windows[topic];
    heldUntilChange[topic] = true;
    const rect =
      existing?.rect ??
      defaultRect(openTopics.length, { width: window.innerWidth, height: window.innerHeight });
    setWindow(topic, { ...existing, open: true, rect });
    windowStore.raise(topic);
  }

  // Carries out a window action a plugin sent, or a view's menu item chose, for a topic's window.
  function runWindowAction(topic: string, a: WindowAction): void {
    if (!topics.includes(topic)) return;
    const existing = windows[topic];
    const open = existing?.open === true;
    const popped = poppedTopics.includes(topic);
    const patch = windowOptionPatch(existing, a);
    if (patch !== null) {
      windowStore.patch(topic, patch);
      return;
    }
    // A popped-out window is shown, placed and ordered by its own page.
    if (popped) return;
    switch (a.action) {
      case "show":
        showWindow(topic);
        break;
      case "hide":
        void hideWindow(topic);
        break;
      case "toggle":
        if (open) void hideWindow(topic);
        else showWindow(topic);
        break;
      case "front":
        if (open) windowStore.raise(topic);
        break;
      case "back":
        if (open) windowStore.lower(topic);
        break;
      case "position": {
        const viewport = { width: window.innerWidth, height: window.innerHeight };
        const rect = existing?.rect ?? defaultRect(openTopics.length, viewport);
        moveWindow(topic, anchorRect(rect, a.value, viewport));
        break;
      }
      default:
        break;
    }
  }

  function closeWindow(topic: string): void {
    const existing = windows[topic];
    Reflect.deleteProperty(heldUntilChange, topic);
    if (existing?.open === true) setWindow(topic, { ...existing, open: false });
  }

  // A removed topic's window leaves because openTopics follows the topic list; its stored state
  // stays open, so it returns at its saved place when the topic is listed again.
  function topicRemoved(topic: string): void {
    Reflect.deleteProperty(heldUntilChange, topic);
  }

  function shadeWindow(topic: string, shaded: boolean): void {
    windowStore.patch(topic, { shaded });
  }

  function setFont(topic: string, change: WindowFont): void {
    windowStore.patch(topic, change);
  }

  function setColors(topic: string, change: ColorChange | null): void {
    const colors = mergeColors(windows[topic]?.colors, change);
    windowStore.patch(topic, { colors });
  }

  // The window's effective colours become the global ones, and no window keeps its own.
  function makeGlobalColors(topic: string): void {
    const colors = parseColors({ ...appearance.colors, ...windows[topic]?.colors });
    const next: Appearance = { ...appearance };
    delete next.colors;
    setAppearance(colors === undefined ? next : { ...next, colors });
    windowStore.patchAll({ colors: undefined });
  }

  function openAppearance(scope: string): void {
    const drawnOf = (topic: string): ReadonlySet<ColorPart> => {
      const section = [...document.querySelectorAll<HTMLElement>("[data-window]")].find(
        (node) => node.dataset["window"] === topic,
      );
      return drawnParts(section, false);
    };
    appearanceSnapshot = {
      appearance,
      outputFont,
      windows: Object.fromEntries(
        Object.entries(windows).map(([topic, state]) => [topic, ownAppearance(state)]),
      ),
    };
    appearanceDialog = {
      scope,
      scopes: [
        { id: "global", label: "Global", kind: "global" },
        { id: "output", label: "Main output", kind: "output" },
        ...openTopics.map((topic) => ({
          id: `window:${topic}`,
          label: titleOf(topic),
          kind: "window" as const,
          drawn: drawnOf(topic),
        })),
      ],
    };
  }

  function onAppearanceChange(id: string, next: Appearance): void {
    if (id === "global") {
      setAppearance(parseAppearance(next));
    } else if (id === "output") {
      outputFont = {
        ...(next.fontFamily === undefined ? {} : { fontFamily: next.fontFamily }),
        ...(next.fontSize === undefined ? {} : { fontSize: next.fontSize }),
      };
      saveOutputFont(storage, outputFont);
    } else if (id.startsWith("window:")) {
      windowStore.patch(id.slice("window:".length), appearancePatch(next));
    }
  }

  // Every stored window (open or closed) loses its own look and the main output goes back to
  // its defaults; the global defaults stay. Cancel restores it all from the snapshot.
  function clearWindowOverrides(): void {
    windowStore.patchAll({
      fontFamily: undefined,
      fontSize: undefined,
      colors: undefined,
      transparency: undefined,
    });
    outputFont = {};
    saveOutputFont(storage, outputFont);
  }

  function closeAppearance(kept: boolean): void {
    const snapshot = appearanceSnapshot;
    if (!kept && snapshot !== null) {
      setAppearance(snapshot.appearance);
      outputFont = snapshot.outputFont;
      saveOutputFont(storage, outputFont);
      for (const [topic, own] of Object.entries(snapshot.windows)) {
        windowStore.patch(topic, appearancePatch(own));
      }
    }
    appearanceSnapshot = null;
    appearanceDialog = null;
    focusInput();
    // A view-only session has no input to focus: the View button is where the user was.
    if (document.activeElement !== document.getElementById("mud-input")) viewMenu?.focusButton();
  }

  function setTransparency(topic: string, transparency: Transparency | undefined): void {
    windowStore.patch(topic, { transparency });
  }

  // Every window reports from its own effect, and effects of one flush can read a stale
  // `windowMenus`, so the reports are collected here and the state is a copy of them.
  const reportedMenus: Record<string, readonly MenuItem[]> = {};

  function reportMenu(topic: string, items: readonly MenuItem[] | null): void {
    if (items === null) Reflect.deleteProperty(reportedMenus, topic);
    else reportedMenus[topic] = items;
    windowMenus = { ...reportedMenus };
  }

  function setAutoWidth(topic: string, on: boolean): void {
    windowStore.patch(topic, { autoWidth: on ? true : undefined });
  }

  function raiseWindow(topic: string): void {
    windowStore.raise(topic);
  }

  function lowerWindow(topic: string): void {
    windowStore.lower(topic);
  }

  function chooseTab(topic: string, activeTab: string): void {
    windowStore.patch(topic, { activeTab });
  }

  function showNotice(text: string, error: boolean): void {
    if (noticeTimer !== null) clearTimeout(noticeTimer);
    notice = { text, error };
    noticeTimer = setTimeout(() => {
      notice = null;
      noticeTimer = null;
    }, 8000);
  }

  function applyLayout(loaded: LoadedLayout & { windows: LayoutWindows }): void {
    for (const topic of Object.keys(heldUntilChange))
      Reflect.deleteProperty(heldUntilChange, topic);
    windowStore.apply(loaded.windows);
    setAppearance(loaded.appearance ?? {});
  }

  async function refreshLayouts(): Promise<void> {
    if (layoutAccess !== "full" && layoutAccess !== "view-only") return;
    const run = layoutRun;
    try {
      const list = await listLayouts(connection);
      if (run === layoutRun) layoutList = list;
    } catch {
      // Keep the list shown last; the next open asks again.
    }
  }

  // After each hello: find out whether the proxy has the layouts plugin (a list request), then try the default layout (once per
  // page load) and fetch the list.
  async function startLayouts(): Promise<void> {
    layoutRun += 1;
    const run = layoutRun;
    layoutAccess = "unknown";
    const access = await probeLayoutAccess(connection, connState?.viewOnly ?? false);
    if (run !== layoutRun) return;
    layoutAccess = access;
    if (access === "unavailable") return;
    if (freshBrowser && !defaultTried) {
      defaultTried = true;
      try {
        const loaded = await loadLayout(connection);
        if (run !== layoutRun) return;
        if (loaded.windows !== null) applyLayout({ ...loaded, windows: loaded.windows });
      } catch {
        // No default to load: the browser keeps what it has.
      }
    }
    await refreshLayouts();
  }

  function noteViewOnly(error: unknown): void {
    if (error instanceof RequestError && error.code === "view_only") layoutAccess = "view-only";
  }

  async function loadNamedLayout(name: string): Promise<void> {
    try {
      const loaded = await loadLayout(connection, name);
      if (loaded.windows === null) {
        showNotice(`The layout "${name}" could not be read.`, true);
        return;
      }
      applyLayout({ ...loaded, windows: loaded.windows });
      showNotice(`Loaded the layout "${name}".`, false);
    } catch (error) {
      showNotice(layoutErrorText(error), true);
    }
    await tick();
    focusInput();
  }

  async function changeDefault(name: string | null): Promise<void> {
    try {
      await setDefaultLayout(connection, name);
      showNotice(
        name === null ? "Cleared the default layout." : `"${name}" is now the default layout.`,
        false,
      );
    } catch (error) {
      noteViewOnly(error);
      showNotice(layoutErrorText(error), true);
    }
    await refreshLayouts();
    await tick();
    focusInput();
  }

  function openLayoutDialog(kind: "save" | "rename" | "delete", name: string): void {
    dialogError = null;
    dialogBusy = false;
    layoutDialog = { kind, name };
  }

  function closeLayoutDialog(): void {
    layoutDialog = null;
    dialogBusy = false;
    dialogError = null;
    focusInput();
    // A view-only session has no input to focus: the Window button is where the user was.
    if (document.activeElement !== document.getElementById("mud-input")) windowMenu?.focusButton();
  }

  async function submitLayoutDialog(typed: string): Promise<void> {
    const dialog = layoutDialog;
    if (dialog === null) return;
    dialogBusy = true;
    dialogError = null;
    try {
      if (dialog.kind === "save") {
        await saveLayout(connection, typed, windowStore.snapshot(), appearance);
        showNotice(`Saved the layout "${typed}".`, false);
      } else if (dialog.kind === "rename") {
        await renameLayout(connection, dialog.name, typed);
        showNotice(`Renamed the layout to "${typed}".`, false);
      } else {
        await deleteLayout(connection, dialog.name);
        showNotice(`Deleted the layout "${dialog.name}".`, false);
      }
    } catch (error) {
      noteViewOnly(error);
      dialogBusy = false;
      dialogError = layoutErrorText(error);
      return;
    }
    await refreshLayouts();
    closeLayoutDialog();
  }

  const connStatus = $derived(connState?.status);
  $effect(() => {
    if (connStatus === "open") {
      untrack(() => {
        void startLayouts();
      });
    } else {
      layoutRun += 1;
      layoutAccess = "unknown";
    }
  });

  $effect(() => () => {
    if (noticeTimer !== null) clearTimeout(noticeTimer);
  });

  // The Plugins menu and its windows. The menu shows while the proxy lists the plugins topic; the
  // windows are not saved, one per plugin, and follow the topic's snapshots.
  interface PluginWin {
    rect: Rect;
    shaded: boolean;
    activeTab: string | null;
    layer: number | undefined;
  }
  let pluginState: PluginState | null = $state.raw(null);
  let pluginWindows: Record<string, PluginWin> = $state({});
  // Plugins shown in their own tab; kept in memory, like the plugin windows themselves.
  let poppedPlugins: ReadonlySet<string> = $state.raw(new Set());
  const hasPluginTopic = $derived(connState?.topics.includes(PLUGINS_TOPIC) ?? false);
  const pluginIds = $derived(Object.keys(pluginWindows));
  const pluginItems = $derived(
    pluginMenuItems(
      pluginState,
      (id: string) => {
        void openPlugin(id);
      },
      poppedPlugins,
      (id: string) => {
        bringBack({ kind: "plugin", id });
      },
    ),
  );

  const pluginSource = {
    request: (name: string, data?: Record<string, unknown>): Promise<unknown> =>
      connection.request(name, data),
    send: (text: string) => connection.sendInput(text),
    call: (command: string, args?: string | string[] | null) => connection.call(command, args),
  };

  function nextLayer(): number {
    const used = [
      ...Object.values(windows).map((state) => state.layer ?? 0),
      ...Object.values(pluginWindows).map((win) => win.layer ?? 0),
    ];
    return Math.max(0, ...used) + 1;
  }

  async function openPlugin(id: string): Promise<void> {
    const existing = pluginWindows[id];
    if (existing === undefined) {
      // A plugin window holds forms and a help text: it opens larger than a data window.
      const rect = defaultRect(
        openTopics.length + pluginIds.length,
        { width: window.innerWidth, height: window.innerHeight },
        { width: 480, height: 400 },
      );
      pluginWindows[id] = { rect, shaded: false, activeTab: null, layer: nextLayer() };
    } else {
      existing.shaded = false;
      existing.layer = nextLayer();
    }
    await tick();
    focusInput();
  }

  function patchPlugin(id: string, change: Partial<PluginWin>): void {
    const existing = pluginWindows[id];
    if (existing !== undefined) Object.assign(existing, change);
  }

  function raisePlugin(id: string): void {
    const top = nextLayer() - 1;
    if (top > 0 && pluginWindows[id]?.layer === top) return;
    patchPlugin(id, { layer: top + 1 });
  }

  function closePlugin(id: string): void {
    Reflect.deleteProperty(pluginWindows, id);
  }

  $effect(() => {
    if (!hasPluginTopic) return;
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

  // After a hello, the windows saved as open come back, for the topics the proxy announces.
  $effect(() => {
    windowStore.restore(topics);
  });

  // Topics whose hints say to open on change, unless the user turned that off, are watched
  // while closed (and open) so an update can open the window.
  const watchStops: Record<string, () => void> = {};
  const autoTopics = $derived(
    topics.filter(
      (topic) =>
        topicHints[topic]?.open_on_change === true &&
        windows[topic]?.autoOpen !== false &&
        !poppedTopics.includes(topic),
    ),
  );

  // Topics whose hints say to open on the first view are watched until they have window state.
  const firstTopics = $derived(
    topics.filter(
      (topic) =>
        topicHints[topic]?.open_on_first_view === true &&
        topicHints[topic]?.open_on_change !== true &&
        windows[topic] === undefined &&
        !poppedTopics.includes(topic),
    ),
  );
  const watchedTopics = $derived([...autoTopics, ...firstTopics]);

  function stopWatching(topic: string): void {
    watchStops[topic]?.();
    Reflect.deleteProperty(watchStops, topic);
  }

  $effect(() => {
    for (const topic of Object.keys(watchStops)) {
      if (!watchedTopics.includes(topic)) stopWatching(topic);
    }
    for (const topic of watchedTopics) {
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

  // Pop out. A popped page owns no storage: it reads what the main page saved and sends changes
  // here as patches. A key is "topic:<topic>" or "plugin:<id>".
  const liveness = createLiveness(() => Date.now());
  let knownPopped: ReadonlySet<string> = new Set();
  const poppedKeys = $derived(
    new Set([
      ...poppedTopics.map((id) => targetKey({ kind: "topic", id })),
      ...[...poppedPlugins].map((id) => targetKey({ kind: "plugin", id })),
    ]),
  );

  function keyTarget(key: string): PopoutTarget {
    const at = key.indexOf(":");
    const id = key.slice(at + 1);
    return key.slice(0, at) === "plugin" ? { kind: "plugin", id } : { kind: "topic", id };
  }

  function sendPing(): void {
    if (popout === null) return;
    if (liveness.active()) liveness.pinged();
    popout.post({ v: 1, type: "ping" });
  }

  // A window comes back to this page: a topic's flag is cleared and saved, a plugin's window opens.
  function bringBack(target: PopoutTarget): void {
    if (target.kind === "topic") {
      windowStore.patch(target.id, { poppedOut: undefined });
      windowStore.raise(target.id);
    } else {
      poppedPlugins = new Set([...poppedPlugins].filter((id) => id !== target.id));
      void openPlugin(target.id);
    }
  }

  async function popOut(target: PopoutTarget): Promise<void> {
    if (popout === null) return;
    const opened = window.open(popoutUrl(window.location, target), "_blank");
    if (opened === null) {
      showNotice(
        "The browser blocked the new tab. Allow pop-ups for this page to pop out windows.",
        true,
      );
      return;
    }
    liveness.opened(targetKey(target));
    if (target.kind === "topic") {
      windowStore.patch(target.id, { poppedOut: true });
    } else {
      poppedPlugins = new Set([...poppedPlugins, target.id]);
      closePlugin(target.id);
    }
    await tick();
    focusInput();
  }

  // A popped page announced itself that the main page does not have as popped: show it here
  // as the popped page's window when this page is not showing it, else tell the page to go.
  function adopt(target: PopoutTarget): void {
    if (target.kind === "topic") {
      windowStore.restore([target.id]);
      const existing = windows[target.id];
      // A record saved as popped out is the page that just answered: keep it hidden.
      if (existing?.open === true && existing.poppedOut === true) {
        liveness.heard(targetKey(target));
        return;
      }
      if (existing?.open === true) {
        popout?.post({ v: 1, type: "close", kind: "topic", id: target.id });
        return;
      }
      liveness.heard(targetKey(target));
      if (existing === undefined) {
        const rect = defaultRect(openTopics.length, {
          width: window.innerWidth,
          height: window.innerHeight,
        });
        setWindow(target.id, { open: true, rect, poppedOut: true });
      } else {
        setWindow(target.id, { ...existing, open: true, poppedOut: true });
      }
    } else if (pluginWindows[target.id] !== undefined) {
      popout?.post({ v: 1, type: "close", kind: "plugin", id: target.id });
    } else {
      liveness.heard(targetKey(target));
      poppedPlugins = new Set([...poppedPlugins, target.id]);
    }
  }

  const PATCH_KEYS = [
    "fontFamily",
    "fontSize",
    "colors",
    "transparency",
    "activeTab",
    "mapZoom",
  ] as const;

  // Only the look and the tab can change from a popped page, and each value is checked as a saved
  // record is: a value that does not parse is ignored.
  function applyPatch(topic: string, patch: PopoutPatch): void {
    const existing = windows[topic];
    if (existing === undefined) return;
    const merged: Record<string, unknown> = { ...toRecord(existing) };
    for (const key of PATCH_KEYS) {
      if (!(key in patch)) continue;
      if (patch[key] === undefined) Reflect.deleteProperty(merged, key);
      else merged[key] = patch[key];
    }
    const parsed = parseWindowRecord(merged);
    if (parsed === null) return;
    const checked = fromRecord(parsed);
    const change: Record<string, unknown> = {};
    for (const key of PATCH_KEYS) {
      if (!(key in patch)) continue;
      if (patch[key] === undefined) change[key] = undefined;
      else if (checked[key] !== undefined) change[key] = checked[key];
    }
    windowStore.patch(topic, change as Partial<WindowState>);
  }

  function onPopoutMessage(message: PopoutMessage): void {
    if (message.type === "ping" || message.type === "close") return;
    const target: PopoutTarget = { kind: message.kind, id: message.id };
    const key = targetKey(target);
    if (!poppedKeys.has(key)) {
      if (message.type === "alive") adopt(target);
      return;
    }
    if (message.type === "result") showLinkResult(message.lines);
    else if (message.type === "patch") {
      if (target.kind === "topic") applyPatch(target.id, message.patch);
    } else if (message.type === "alive") liveness.heard(key);
    else if (message.type === "bye") liveness.bye(key);
    else bringBack(target);
  }

  $effect(() => connection.onWindowAction(runWindowAction));

  $effect(() => {
    if (popout === null) return;
    const stop = popout.listen(onPopoutMessage);
    // Ask every popped page to answer, so windows popped before a reload are found again.
    untrack(sendPing);
    const timer = setInterval(() => {
      for (const key of liveness.tick()) bringBack(keyTarget(key));
      sendPing();
    }, PING_EVERY_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  });

  // Track every key that joins the popped set, and tell the page of every key that leaves it
  // (brought back, lost, or cleared by a layout) to close.
  $effect(() => {
    const now = poppedKeys;
    untrack(() => {
      if (popout === null) return;
      let changed = false;
      for (const key of now) {
        if (knownPopped.has(key)) continue;
        changed = true;
        if (!liveness.has(key)) liveness.opened(key, PING_TIMEOUT_MS);
      }
      for (const key of knownPopped) {
        if (now.has(key)) continue;
        changed = true;
        liveness.forget(key);
        const { kind, id } = keyTarget(key);
        popout.post({ v: 1, type: "close", kind, id });
      }
      knownPopped = now;
      if (changed) sendPing();
    });
  });

  const helpItems = [
    {
      label: "About",
      select: () => {
        aboutOpen = true;
      },
    },
    {
      label: "Proxy pages",
      select: () => {
        void openProxyPage("pages");
      },
    },
    {
      label: "Data index",
      select: () => {
        void openProxyPage("data");
      },
    },
  ];

  async function openProxyPage(which: "pages" | "data"): Promise<void> {
    window.open(proxyLinks(window.location)[which], "_blank", "noopener");
    await tick();
    focusInput();
  }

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
        const entering = value.status === "login-expired" && connState?.status !== "login-expired";
        connState = value;
        if (value.status === "open") helloSeen = true;
        if (entering) loginExpiredOpen = true;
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
      <Menu
        bind:this={windowMenu}
        label="Window"
        items={windowItems}
        onopen={() => {
          void refreshLayouts();
        }}
      />
      {#if hasPluginTopic}
        <Menu label="Plugins" items={pluginItems} />
      {/if}
      <Menu bind:this={viewMenu} label="View" items={viewItems} />
      <Menu bind:this={help} label="Help" items={helpItems} />
    </nav>
  </header>
  <OutputPanel
    {lines}
    fontFamily={outputFont.fontFamily}
    fontSize={outputFont.fontSize}
    call={(command, args) => connection.call(command, args)}
    onsize={(value: GridSize) => {
      size = value;
    }}
  />
  <InputLine
    send={(text: string) => connection.sendInput(text)}
    fontFamily={outputFont.fontFamily}
    fontSize={outputFont.fontSize}
    viewOnly={connState?.viewOnly ?? false}
  />
  {#if connState}
    <StatusBar state={connState} {helloSeen} {loginHref} />
  {/if}
  {#if openTopics.length > 0 || pluginIds.length > 0}
    <div class="windows">
      {#each pluginIds as id (id)}
        {const win = $derived(pluginWindows[id])}
        {#if win}
          <PluginWindow
            plugin={id}
            source={pluginSource}
            snapshot={pluginState}
            viewOnly={connState?.viewOnly ?? false}
            rect={win.rect}
            shaded={win.shaded}
            activeTab={win.activeTab}
            layer={win.layer}
            defaults={appearance}
            onmove={(rect: Rect) => {
              patchPlugin(id, { rect });
            }}
            onshade={(shaded: boolean) => {
              patchPlugin(id, { shaded });
            }}
            ontab={(tab: string) => {
              patchPlugin(id, { activeTab: tab });
            }}
            onraise={() => {
              raisePlugin(id);
            }}
            onpopout={popout === null
              ? undefined
              : () => {
                  void popOut({ kind: "plugin", id });
                }}
            onclose={() => {
              closePlugin(id);
            }}
          />
        {/if}
      {/each}
      {#each openTopics as topic (topic)}
        {const win = $derived(windows[topic])}
        {#if win}
          <DataWindow
            {topic}
            source={connection}
            rect={win.rect}
            hints={topicHints[topic] ?? null}
            autoOpen={win.autoOpen !== false}
            shaded={win.shaded === true}
            autoWidth={win.autoWidth === true}
            onautowidth={(on: boolean) => {
              setAutoWidth(topic, on);
            }}
            activeTab={win.activeTab ?? null}
            fontFamily={win.fontFamily}
            fontSize={win.fontSize}
            layer={win.layer}
            colors={win.colors}
            transparency={win.transparency}
            locked={win.locked === true}
            titlebar={win.titlebar !== false}
            tabline={win.tabline !== false}
            resizable={win.resizable !== false}
            headerShade={win.headerShade === true}
            maxLines={win.maxLines}
            maxTabs={win.maxTabs}
            mapZoom={win.mapZoom}
            onmapzoom={(level: number) => {
              windowStore.patch(topic, { mapZoom: level === 0 ? undefined : level });
            }}
            onaction={(action: WindowAction) => {
              runWindowAction(topic, action);
            }}
            defaults={appearance}
            oncustomize={() => {
              openAppearance(`window:${topic}`);
            }}
            oncolors={(change: ColorChange | null) => {
              setColors(topic, change);
            }}
            onglobalcolors={() => {
              makeGlobalColors(topic);
            }}
            ontransparency={(value: Transparency | undefined) => {
              setTransparency(topic, value);
            }}
            onmenu={(items: readonly MenuItem[] | null) => {
              reportMenu(topic, items);
            }}
            onraise={() => {
              raiseWindow(topic);
            }}
            onlower={() => {
              lowerWindow(topic);
            }}
            onpopout={popout === null
              ? undefined
              : () => {
                  void popOut({ kind: "topic", id: topic });
                }}
            onfont={(change: WindowFont) => {
              setFont(topic, change);
            }}
            onshade={(shaded: boolean) => {
              shadeWindow(topic, shaded);
            }}
            ontab={(tab: string) => {
              chooseTab(topic, tab);
            }}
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
              topicRemoved(topic);
            }}
          />
        {/if}
      {/each}
    </div>
  {/if}
  {#if notice}
    <p class={["notice", { error: notice.error }]} role={notice.error ? "alert" : "status"}>
      {notice.text}
    </p>
  {/if}
  {#if layoutDialog}
    <LayoutDialog
      kind={layoutDialog.kind}
      name={layoutDialog.name}
      existing={layoutList.layouts.map((layout) => layout.name)}
      busy={dialogBusy}
      error={dialogError}
      onsubmit={(name: string) => {
        void submitLayoutDialog(name);
      }}
      onclose={closeLayoutDialog}
    />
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
  {#if appearanceDialog}
    <AppearanceDialog
      scopes={appearanceDialog.scopes}
      scope={appearanceDialog.scope}
      defaults={appearance}
      {outputFont}
      windows={Object.fromEntries(
        Object.entries(windows).map(([topic, state]) => [topic, ownAppearance(state)]),
      )}
      onchange={onAppearanceChange}
      onclear={clearWindowOverrides}
      onclose={closeAppearance}
    />
  {/if}
  {#if aboutOpen}
    <AboutDialog
      proxy={connState?.proxy ?? null}
      packages={connState?.packages ?? []}
      onclose={closeAbout}
    />
  {/if}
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
  header {
    padding: 0.125rem 0.5rem;
    background: #1e2433;
    border-bottom: 1px solid #3a4560;
  }
  .windows {
    position: fixed;
    inset: 0;
    z-index: 5;
    pointer-events: none;
  }
  .windows :global(.window) {
    pointer-events: auto;
  }
  .notice {
    position: fixed;
    right: 0.5rem;
    bottom: 2rem;
    z-index: 6;
    margin: 0;
    padding: 0.25rem 0.5rem;
    color: #e5e5e5;
    background: #1e2433;
    border: 1px solid #3a4560;
  }
  .notice.error {
    color: #ffb4b4;
    border-color: #a04040;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
