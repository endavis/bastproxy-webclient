<script lang="ts">
  import { tick } from "svelte";
  import { get } from "svelte/store";

  import type { MenuItem } from "../menu/items";
  import Menu from "../menu/Menu.svelte";
  import { RequestError } from "../protocol/connection";
  import { focusInput } from "../terminal/focus";
  import { actionArgs, actionForm, type FormModel, type MapAction } from "./actions";
  import { nextRoom, type Direction } from "./cursor";
  import { mapGestures } from "./gestures";
  import LocalMap from "./LocalMap.svelte";
  import { drawLocalMap, type LocalMapData, type LocalRoom } from "./localMap";
  import {
    changeExit,
    deleteExit,
    gotoRoom,
    listActions,
    mapErrorText,
    purgeRoom,
    readNote,
    renameExit,
    runAction,
    setIgnoreExits,
    roomDetails,
    stopRun,
    walkToRoom,
    writeNote,
    type MapSource,
  } from "./requests";
  import RoomDetailsDialog from "./RoomDetailsDialog.svelte";
  import RoomFormDialog from "./RoomFormDialog.svelte";
  import { roomMenu, type EditHandlers, type RoomMenuHandlers } from "./roomMenu";

  let {
    map,
    source,
    zoom,
    onzoom,
  }: {
    map: LocalMapData;
    source: MapSource;
    /** The kept zoom level of the map, if any. */
    zoom?: number;
    /** The map was zoomed to this level: the window keeps it. */
    onzoom?: (level: number) => void;
  } = $props();

  const NOTE_LIMIT = 2000;
  const KEYS =
    "Local map. Arrow keys move between rooms, Enter goes to the room, Home returns to your room, Shift and F10 open the room menu, Shift and arrow keys move the map, Page Up and Page Down zoom.";

  /** What the room menu was opened on. `key` is true when the keyboard opened it. */
  interface OpenMenu {
    serial: number;
    room: LocalRoom;
    at: { x: number; y: number };
    key: boolean;
    /** The plugin actions the proxy offered; null until it answered, or when it cannot. */
    actions: MapAction[] | null;
  }

  type Dialog =
    | { kind: "details"; serial: number; room: LocalRoom; data: Record<string, unknown> }
    | {
        kind: "note";
        serial: number;
        room: LocalRoom;
        ready: boolean;
        initial: string;
        busy: boolean;
        error: string | null;
      }
    | {
        kind: "form";
        serial: number;
        title: string;
        hint: string;
        submitLabel: string;
        model: FormModel;
        busy: boolean;
        error: string | null;
        /** Sends the typed values; resolves to what to tell the user. */
        send: (model: FormModel) => Promise<string>;
        /** The form after an exit select changed, or null to leave it. */
        refill: ((model: FormModel, index: number) => FormModel | null) | null;
      };

  // The session's view-only flag decides, at once and for as long as it lasts, whether the map
  // does anything but draw.
  // svelte-ignore state_referenced_locally
  let viewOnly = $state(get(source.state).viewOnly);
  $effect(() =>
    source.state.subscribe((state) => {
      viewOnly = state.viewOnly;
    }),
  );

  /** The pixels a Shift+Arrow moves the map by. */
  const PAN_STEP = 40;

  let surface: HTMLDivElement | undefined = $state();
  let localMap: LocalMap | undefined = $state();
  /** The Center Map menu of the empty map, at the pointer. */
  let spaceMenu = $state<{ serial: number; at: { x: number; y: number } } | null>(null);
  let focused = $state(false);
  /** The room the keyboard cursor is on; null follows the character's room. */
  let cursor = $state<string | null>(null);
  let announcement = $state("");
  let menu = $state<OpenMenu | null>(null);
  let dialog = $state<Dialog | null>(null);
  let message = $state<{ text: string; error: boolean } | null>(null);
  /** Counts menus and dialogs, so a late reply for an earlier one is dropped. */
  let serial = 0;
  /** Counts room detail requests, so only the latest one opens its dialog. */
  let lookups = 0;
  /** True when the keyboard opened the menu or dialog, so closing returns to the surface. */
  let byKey = false;

  const drawn = $derived(drawLocalMap(map));
  const cursorUid = $derived(
    cursor !== null && drawn.rooms.some((room) => room.uid === cursor) ? cursor : map.uid,
  );

  // A move of the character takes the cursor with it.
  $effect(() => {
    void map.uid;
    cursor = null;
  });

  // A session that turns view-only loses its menu and dialog.
  $effect(() => {
    if (!viewOnly) return;
    menu = null;
    spaceMenu = null;
    dialog = null;
  });

  function roomByUid(uid: string): LocalRoom | undefined {
    return map.rooms.find((room) => room.uid === uid);
  }

  /** Give the keyboard back: to the map after a keyboard action, else to the input line. */
  async function returnFocus(): Promise<void> {
    const toSurface = byKey;
    await tick();
    if (toSurface) surface?.focus();
    else focusInput();
  }

  /** A run started: the map comes back to the character, moved or not. */
  export function glideBack(): void {
    localMap?.glideBack();
  }

  /** A run was started by this window and the proxy accepted it: the map comes back to it. */
  function runStarted(): void {
    glideBack();
  }

  /** Run a request; `starts` marks one that starts a run, which brings the map back once accepted. */
  async function run(task: () => Promise<string>, starts = false): Promise<void> {
    message = null;
    try {
      message = { text: await task(), error: false };
      if (starts) runStarted();
    } catch (error) {
      message = { text: mapErrorText(error), error: true };
    }
  }

  function go(uid: string): void {
    byKey = false;
    void run(() => gotoRoom(source, uid), true);
    void returnFocus();
  }

  function stop(): void {
    byKey = false;
    void run(() => stopRun(source));
    void returnFocus();
  }

  async function showDetails(room: LocalRoom): Promise<void> {
    const mine = ++lookups;
    message = null;
    try {
      const data = await roomDetails(source, room.uid);
      if (mine === lookups) dialog = { kind: "details", serial: ++serial, room, data };
    } catch (error) {
      if (mine === lookups) message = { text: mapErrorText(error), error: true };
    }
  }

  async function editNote(room: LocalRoom): Promise<void> {
    const mine = ++serial;
    message = null;
    dialog = {
      kind: "note",
      serial: mine,
      room,
      ready: false,
      initial: "",
      busy: false,
      error: null,
    };
    try {
      const note = await readNote(source, room.uid);
      if (dialog?.kind === "note" && dialog.serial === mine) {
        dialog = { ...dialog, ready: true, initial: note ?? "", error: null };
      }
    } catch (error) {
      if (dialog?.kind === "note" && dialog.serial === mine) {
        dialog = { ...dialog, error: mapErrorText(error) };
      }
    }
  }

  async function saveNote(text: string): Promise<void> {
    if (dialog?.kind !== "note" || dialog.busy) return;
    const { serial: mine, room } = dialog;
    dialog = { ...dialog, busy: true, error: null };
    try {
      const done = await writeNote(source, room.uid, text);
      if (dialog?.serial === mine) dialog = null;
      message = { text: done, error: false };
      void returnFocus();
    } catch (error) {
      const failure = mapErrorText(error);
      if (dialog?.kind === "note" && dialog.serial === mine) {
        dialog = { ...dialog, busy: false, error: failure };
      } else {
        message = { text: failure, error: true };
      }
    }
  }

  /** Open a form dialog; `send` runs when its values pass the checks. */
  function openForm(form: {
    title: string;
    hint?: string;
    submitLabel: string;
    model: FormModel;
    send: (model: FormModel) => Promise<string>;
    refill?: (model: FormModel, index: number) => FormModel | null;
  }): void {
    message = null;
    dialog = {
      kind: "form",
      serial: ++serial,
      title: form.title,
      hint: form.hint ?? "",
      submitLabel: form.submitLabel,
      model: form.model,
      busy: false,
      error: null,
      send: form.send,
      refill: form.refill ?? null,
    };
  }

  async function submitForm(typed: FormModel): Promise<void> {
    if (dialog?.kind !== "form" || dialog.busy) return;
    const { serial: mine, send } = dialog;
    dialog = { ...dialog, busy: true, error: null };
    try {
      const done = await send(typed);
      if (dialog?.serial === mine) dialog = null;
      message = { text: done, error: false };
      void returnFocus();
    } catch (error) {
      const failure = mapErrorText(error);
      if (dialog?.kind === "form" && dialog.serial === mine) {
        dialog = { ...dialog, busy: false, error: failure };
      } else {
        message = { text: failure, error: true };
      }
    }
  }

  /** The text typed into a built-in form's one field. */
  const typedText = (model: FormModel): string => {
    const held = model.values[0];
    return typeof held === "string" ? held : "";
  };

  function startAction(room: LocalRoom, action: MapAction): void {
    if (action.args.length === 0) {
      void run(() => runAction(source, room.uid, action.name, {}));
      return;
    }
    const first = actionForm(action, room);
    const driver = first.fields.findIndex((field) => field.type === "exit");
    openForm({
      title: `${action.label} - room ${room.uid} ${room.name}`.trim(),
      submitLabel: "Run",
      model: first,
      send: (typed) => runAction(source, room.uid, action.name, actionArgs(typed)),
      refill: (typed, index) => {
        const chosen = typed.values[index];
        return index === driver && typeof chosen === "string"
          ? actionForm(action, room, chosen)
          : null;
      },
    });
  }

  const edits: EditHandlers = {
    changeExit: (room, dir) => {
      const current = room.exits.find((exit) => exit.dir === dir);
      openForm({
        title: `Exit ${dir} of room ${room.uid} ${room.name}`.trim(),
        submitLabel: "Change",
        model: {
          fields: [
            {
              name: "",
              type: "text",
              label: "Destination room number",
              required: true,
              nonEmpty: true,
            },
          ],
          // Starts on where the exit leads now, empty for an unexplored one.
          values: [current === undefined || current.unexplored ? "" : current.touid],
        },
        send: (typed) => changeExit(source, room.uid, dir, typedText(typed).trim()),
      });
    },
    renameExit: (room, dir) => {
      openForm({
        title: `Rename exit ${dir} of room ${room.uid} ${room.name}`.trim(),
        submitLabel: "Rename",
        model: {
          fields: [{ name: "", type: "text", label: "New name", required: true, nonEmpty: true }],
          values: [dir],
        },
        send: (typed) => renameExit(source, room.uid, dir, typedText(typed).trim()),
      });
    },
    ignoreExits: (room, on) => {
      void run(() => setIgnoreExits(source, room.uid, on));
    },
    deleteExit: (room, dir) => {
      void run(() => deleteExit(source, room.uid, dir));
    },
    purge: (room) => {
      openForm({
        title: `Delete room ${room.uid} ${room.name}?`.trim(),
        hint: "This removes the room and its exits from the map.",
        submitLabel: "Delete room",
        model: { fields: [], values: [] },
        send: () => purgeRoom(source, room.uid),
      });
    },
    action: startAction,
  };

  const handlers: RoomMenuHandlers = {
    go: (room) => {
      void run(() => gotoRoom(source, room.uid), true);
    },
    walk: (room) => {
      void run(() => walkToRoom(source, room.uid), true);
    },
    stop: () => {
      void run(() => stopRun(source));
    },
    details: (room) => {
      void showDetails(room);
    },
    note: (room) => {
      void editNote(room);
    },
  };

  const items = $derived(
    menu === null
      ? []
      : roomMenu(
          menu.room,
          handlers,
          menu.actions === null ? undefined : { handlers: edits, actions: menu.actions },
        ),
  );

  /** Ask which actions the room has; an older proxy that does not know the request adds none. */
  async function loadActions(mine: number, uid: string): Promise<void> {
    try {
      const actions = await listActions(source, uid);
      if (menu?.serial === mine) menu = { ...menu, actions };
    } catch (error) {
      if (menu?.serial !== mine) return;
      const silent =
        error instanceof RequestError &&
        (error.code === "unknown_request" || error.code === "view_only");
      if (!silent) message = { text: mapErrorText(error), error: true };
    }
  }

  function openMenu(room: LocalRoom, at: { x: number; y: number }, key: boolean): void {
    byKey = key;
    message = null;
    const mine = ++serial;
    menu = { serial: mine, room, at, key, actions: null };
    void loadActions(mine, room.uid);
  }

  function announce(uid: string): void {
    const room = drawn.rooms.find((candidate) => candidate.uid === uid);
    announcement = room?.tip.split("\n")[0] ?? "";
  }

  function move(direction: Direction): void {
    const view = localMap?.drawnWindow({
      width: surface?.clientWidth ?? 0,
      height: surface?.clientHeight ?? 0,
    }) ?? { width: 0, height: 0 };
    const next = nextRoom(drawn.rooms, cursorUid, direction, view);
    if (next === null) return;
    cursor = next;
    localMap?.reveal(next);
    announce(next);
  }

  /** The middle of a room on the screen, where a keyboard-opened menu goes. */
  function centreOf(uid: string): { x: number; y: number } {
    for (const element of surface?.querySelectorAll("g.room") ?? []) {
      if (element.getAttribute("data-uid") !== uid) continue;
      const box = element.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }
    const box = surface?.getBoundingClientRect();
    return { x: box?.left ?? 0, y: box?.top ?? 0 };
  }

  const gestures = mapGestures({
    ongoto: go,
    onstop: stop,
    onmenu: (uid, point, how) => {
      const room = roomByUid(uid);
      if (room === undefined) return;
      // A long press that opens the menu is not the start of a drag.
      if (how === "touch") localMap?.cancelPress();
      openMenu(room, point, false);
    },
    onspace: (point) => {
      if (localMap?.isMoved() !== true) return false;
      byKey = false;
      spaceMenu = { serial: ++serial, at: point };
      return true;
    },
    onpan: (direction) => {
      const dx = direction === "left" ? PAN_STEP : direction === "right" ? -PAN_STEP : 0;
      const dy = direction === "up" ? PAN_STEP : direction === "down" ? -PAN_STEP : 0;
      localMap?.panBy(dx, dy);
    },
    onzoom: (steps) => {
      localMap?.zoomBy(steps);
    },
    onkeymenu: () => {
      const room = roomByUid(cursorUid);
      if (room !== undefined) openMenu(room, centreOf(room.uid), true);
    },
    onmove: move,
    onhome: () => {
      cursor = null;
      localMap?.reveal(map.uid);
      announce(map.uid);
    },
    onenter: () => {
      byKey = true;
      message = null;
      void run(() => gotoRoom(source, cursorUid), true);
    },
    ontype: () => {
      focusInput({ ignoreSelection: true });
    },
    blocked: () => menu !== null || spaceMenu !== null,
  });

  function onmenuclose(how: "escape" | "select" | "leave"): void {
    menu = null;
    if (how !== "leave") void returnFocus();
  }

  const spaceItems: MenuItem[] = [
    {
      label: "Center Map",
      select: () => {
        localMap?.centre();
      },
    },
  ];

  function onspaceclose(how: "escape" | "select" | "leave"): void {
    spaceMenu = null;
    if (how !== "leave") void returnFocus();
  }

  function onDialogClose(): void {
    dialog = null;
    void returnFocus();
  }
</script>

{#if viewOnly}
  <LocalMap bind:this={localMap} {map} {zoom} {onzoom} />
{:else}
  <div class="roommap">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="surface"
      role="application"
      tabindex="0"
      aria-label={KEYS}
      bind:this={surface}
      onfocus={() => {
        focused = true;
      }}
      onblur={() => {
        focused = false;
      }}
      {@attach gestures}
    >
      <LocalMap bind:this={localMap} {map} selected={focused ? cursorUid : null} {zoom} {onzoom} />
    </div>
    <div class="hidden" aria-live="polite">{announcement}</div>
    <div class={["message", { shown: message !== null }]}>
      <div role="status">{message !== null && !message.error ? message.text : ""}</div>
      {#if message?.error === true}
        <div role="alert">{message.text}</div>
      {/if}
      {#if message !== null}
        <button
          type="button"
          aria-label="Dismiss message"
          onclick={() => {
            message = null;
          }}
        >
          ×
        </button>
      {/if}
    </div>
    {#if menu !== null}
      {#key menu.serial}
        <Menu label="Room actions" {items} at={menu.at} onclose={onmenuclose} />
      {/key}
    {/if}
    {#if spaceMenu !== null}
      {#key spaceMenu.serial}
        <Menu label="Map actions" items={spaceItems} at={spaceMenu.at} onclose={onspaceclose} />
      {/key}
    {/if}
    {#if dialog?.kind === "details"}
      <RoomDetailsDialog
        title={`Room ${dialog.room.uid} ${dialog.room.name}`.trim()}
        details={dialog.data}
        onclose={onDialogClose}
      />
    {:else if dialog?.kind === "note"}
      <RoomFormDialog
        title={`Note for room ${dialog.room.uid} ${dialog.room.name}`.trim()}
        label="Note"
        hint="An empty note removes it."
        maxlength={NOTE_LIMIT}
        submitLabel="Save"
        ready={dialog.ready}
        initial={dialog.initial}
        busy={dialog.busy}
        error={dialog.error}
        onsubmit={(text) => {
          void saveNote(text);
        }}
        onclose={onDialogClose}
      />
    {:else if dialog?.kind === "form"}
      {#key dialog.serial}
        <RoomFormDialog
          title={dialog.title}
          hint={dialog.hint}
          submitLabel={dialog.submitLabel}
          model={dialog.model}
          busy={dialog.busy}
          error={dialog.error}
          onfields={(typed) => {
            void submitForm(typed);
          }}
          onselect={dialog.refill ?? undefined}
          onclose={onDialogClose}
        />
      {/key}
    {/if}
  </div>
{/if}

<style>
  .roommap {
    position: relative;
    width: 100%;
    height: 100%;
  }
  .surface {
    height: 100%;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .surface:focus-visible {
    outline: 2px solid #fc0;
    outline-offset: -2px;
  }
  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .message {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    justify-content: space-between;
    pointer-events: none;
  }
  .message.shown {
    padding: 0.125rem 0.5rem;
    color: #e5e5e5;
    background: rgb(26 26 26 / 90%);
    border-top: 1px solid #888;
    pointer-events: auto;
  }
  .message [role="alert"] {
    color: #ff9a9a;
  }
  .message button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid #888;
    cursor: pointer;
  }
</style>
