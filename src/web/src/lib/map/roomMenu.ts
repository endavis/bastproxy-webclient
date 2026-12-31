// The Map window's right-click menu for one room.

import type { MenuItem } from "../menu/items";
import type { LocalRoom } from "./localMap";

/** What each entry does; the room is the one the menu was opened on. */
export interface RoomMenuHandlers {
  go: (room: LocalRoom) => void;
  walk: (room: LocalRoom) => void;
  stop: () => void;
  details: (room: LocalRoom) => void;
  note: (room: LocalRoom) => void;
}

/** The entries for a room, in order. */
export function roomMenu(room: LocalRoom, handlers: RoomMenuHandlers): MenuItem[] {
  return [
    { label: "Go here", select: () => handlers.go(room) },
    { label: "Walk here", select: () => handlers.walk(room) },
    { label: "Stop", select: handlers.stop },
    { label: "Room details...", select: () => handlers.details(room), separatorBefore: true },
    { label: "Edit note...", select: () => handlers.note(room) },
  ];
}
