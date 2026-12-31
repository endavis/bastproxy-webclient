// The Map window's right-click menu for one room.

import type { MenuItem } from "../menu/items";
import type { MapAction } from "./actions";
import type { LocalRoom } from "./localMap";

/** What each move and look entry does; the room is the one the menu was opened on. */
export interface RoomMenuHandlers {
  go: (room: LocalRoom) => void;
  walk: (room: LocalRoom) => void;
  stop: () => void;
  details: (room: LocalRoom) => void;
  note: (room: LocalRoom) => void;
}

/** What each edit entry does, and each plugin action. */
export interface EditHandlers {
  changeExit: (room: LocalRoom, dir: string) => void;
  renameExit: (room: LocalRoom, dir: string) => void;
  /** `on` is the state to set: the opposite of what the room has. */
  ignoreExits: (room: LocalRoom, on: boolean) => void;
  deleteExit: (room: LocalRoom, dir: string) => void;
  purge: (room: LocalRoom) => void;
  action: (room: LocalRoom, action: MapAction) => void;
}

/** The edit entries and plugin actions, which only a proxy that supports them gets. */
export interface EditMenu {
  handlers: EditHandlers;
  actions: readonly MapAction[];
}

/** The flag a room carries when exit mismatches are ignored there. */
const IGNORE_FLAG = "ignoreexits";
/** Longest label shown; the proxy's text is cut to it. */
const LABEL_LIMIT = 60;

/** The exit names core treats as plain: only the others can be renamed. */
const PLAIN = new Set([
  "n",
  "s",
  "e",
  "w",
  "u",
  "d",
  "ne",
  "nw",
  "se",
  "sw",
  "north",
  "south",
  "east",
  "west",
  "up",
  "down",
  "northeast",
  "northwest",
  "southeast",
  "southwest",
]);

function cut(text: string): string {
  return text.length > LABEL_LIMIT ? `${text.slice(0, LABEL_LIMIT - 1)}…` : text;
}

/**
 * A label no entry of the same list has, claimed in `taken`. Labels key the menu, so a repeat is
 * never allowed through and never dropped: it gets the hint, then a counter.
 */
function uniqueLabel(text: string, hint: string, taken: Set<string>): string {
  const base = cut(text);
  let label = base;
  if (taken.has(label)) label = `${base} (${cut(hint)})`;
  for (let counter = 2; taken.has(label); counter += 1) label = `${base} (${String(counter)})`;
  taken.add(label);
  return label;
}

/** The exits of a room by direction, the first of a repeated direction winning. */
function exitsByDirection(room: LocalRoom): { dir: string; to: string }[] {
  const seen = new Set<string>();
  const exits: { dir: string; to: string }[] = [];
  for (const exit of room.exits) {
    if (seen.has(exit.dir)) continue;
    seen.add(exit.dir);
    exits.push({ dir: exit.dir, to: exit.unexplored ? "unexplored" : exit.touid });
  }
  return exits;
}

function exitGroup(
  label: string,
  exits: readonly { dir: string; to: string }[],
  pick: (dir: string) => void,
  separatorBefore = false,
): MenuItem {
  const taken = new Set<string>();
  return {
    label,
    disabled: exits.length === 0,
    separatorBefore,
    items: exits.map((exit) => ({
      label: uniqueLabel(`${exit.dir} -> ${exit.to}`, exit.dir, taken),
      select: () => {
        pick(exit.dir);
      },
    })),
  };
}

function editItems(room: LocalRoom, edit: EditHandlers, taken: Set<string>): MenuItem[] {
  const exits = exitsByDirection(room);
  const custom = exits.filter((exit) => !PLAIN.has(exit.dir));
  const items: MenuItem[] = [
    exitGroup(
      "Change exit destination",
      exits,
      (dir) => {
        edit.changeExit(room, dir);
      },
      true,
    ),
  ];
  if (custom.length > 0) {
    items.push(
      exitGroup("Rename custom exit", custom, (dir) => {
        edit.renameExit(room, dir);
      }),
    );
  }
  const ignoring = room.flags.includes(IGNORE_FLAG);
  items.push(
    {
      label: "Ignore exit mismatches here",
      checked: ignoring,
      select: () => {
        edit.ignoreExits(room, !ignoring);
      },
    },
    exitGroup("Delete exit", exits, (dir) => {
      edit.deleteExit(room, dir);
    }),
    {
      label: "Delete room...",
      select: () => {
        edit.purge(room);
      },
    },
  );
  for (const item of items) taken.add(item.label);
  return items;
}

function actionItems(room: LocalRoom, edit: EditMenu, taken: Set<string>): MenuItem[] {
  return edit.actions.map((action, index) => ({
    label: uniqueLabel(action.label, action.name, taken),
    disabled: exitRequired(action) && room.exits.length === 0,
    separatorBefore: index === 0,
    select: () => {
      edit.handlers.action(room, action);
    },
  }));
}

function exitRequired(action: MapAction): boolean {
  return action.args.some((arg) => arg.type === "exit");
}

/** The entries for a room, in order; `edit` adds the edit entries and the plugin actions. */
export function roomMenu(room: LocalRoom, handlers: RoomMenuHandlers, edit?: EditMenu): MenuItem[] {
  const items: MenuItem[] = [
    { label: "Go here", select: () => handlers.go(room) },
    { label: "Walk here", select: () => handlers.walk(room) },
    { label: "Stop", select: handlers.stop },
    { label: "Room details...", select: () => handlers.details(room), separatorBefore: true },
    { label: "Edit note...", select: () => handlers.note(room) },
  ];
  if (edit === undefined) return items;
  const taken = new Set(items.map((item) => item.label));
  items.push(...editItems(room, edit.handlers, taken));
  items.push(...actionItems(room, edit, taken));
  return items;
}
