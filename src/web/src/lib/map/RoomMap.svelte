<script lang="ts">
  import { tick } from "svelte";
  import { get } from "svelte/store";

  import Menu from "../menu/Menu.svelte";
  import { focusInput } from "../terminal/focus";
  import { nextRoom, type Direction } from "./cursor";
  import { mapGestures } from "./gestures";
  import LocalMap from "./LocalMap.svelte";
  import { drawLocalMap, type LocalMapData, type LocalRoom } from "./localMap";
  import {
    gotoRoom,
    mapErrorText,
    readNote,
    roomDetails,
    stopRun,
    walkToRoom,
    writeNote,
    type MapSource,
  } from "./requests";
  import RoomDetailsDialog from "./RoomDetailsDialog.svelte";
  import RoomFormDialog from "./RoomFormDialog.svelte";
  import { roomMenu, type RoomMenuHandlers } from "./roomMenu";

  let { map, source }: { map: LocalMapData; source: MapSource } = $props();

  const NOTE_LIMIT = 2000;
  const KEYS =
    "Local map. Arrow keys move between rooms, Enter goes to the room, Home returns to your room, Shift and F10 open the room menu.";

  /** What the room menu was opened on. `key` is true when the keyboard opened it. */
  interface OpenMenu {
    serial: number;
    room: LocalRoom;
    at: { x: number; y: number };
    key: boolean;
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

  let surface: HTMLDivElement | undefined = $state();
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

  async function run(task: () => Promise<string>): Promise<void> {
    message = null;
    try {
      message = { text: await task(), error: false };
    } catch (error) {
      message = { text: mapErrorText(error), error: true };
    }
  }

  function go(uid: string): void {
    byKey = false;
    void run(() => gotoRoom(source, uid));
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

  const handlers: RoomMenuHandlers = {
    go: (room) => {
      void run(() => gotoRoom(source, room.uid));
    },
    walk: (room) => {
      void run(() => walkToRoom(source, room.uid));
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

  const items = $derived(menu === null ? [] : roomMenu(menu.room, handlers));

  function openMenu(room: LocalRoom, at: { x: number; y: number }, key: boolean): void {
    byKey = key;
    message = null;
    menu = { serial: ++serial, room, at, key };
  }

  function announce(uid: string): void {
    const room = drawn.rooms.find((candidate) => candidate.uid === uid);
    announcement = room?.tip ?? "";
  }

  function move(direction: Direction): void {
    const size = { width: surface?.clientWidth ?? 0, height: surface?.clientHeight ?? 0 };
    const next = nextRoom(drawn.rooms, cursorUid, direction, size);
    if (next === null) return;
    cursor = next;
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
    onmenu: (uid, point) => {
      const room = roomByUid(uid);
      if (room !== undefined) openMenu(room, point, false);
    },
    onkeymenu: () => {
      const room = roomByUid(cursorUid);
      if (room !== undefined) openMenu(room, centreOf(room.uid), true);
    },
    onmove: move,
    onhome: () => {
      cursor = null;
      announce(map.uid);
    },
    onenter: () => {
      byKey = true;
      message = null;
      void run(() => gotoRoom(source, cursorUid));
    },
    ontype: () => {
      focusInput({ ignoreSelection: true });
    },
    blocked: () => menu !== null,
  });

  function onmenuclose(how: "escape" | "select" | "leave"): void {
    menu = null;
    if (how !== "leave") void returnFocus();
  }

  function onDialogClose(): void {
    dialog = null;
    void returnFocus();
  }
</script>

{#if viewOnly}
  <LocalMap {map} />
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
      <LocalMap {map} selected={focused ? cursorUid : null} />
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
