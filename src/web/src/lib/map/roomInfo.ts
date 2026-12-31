// What the local map says about one room beyond its box: the PK test, the fill of a room kind and
// the text of its tooltip. Everything here reads untrusted proxy data and returns plain text.

import type { LocalExit, LocalRoom } from "./localMap";

/** The line and frame colours; each reaches 3:1 on both black and white (the tests check it). */
export const LINE_COLORS = {
  /** A PK frame and a locked exit. */
  red: "#ff3333",
  /** A room you cannot recall from. */
  purple: "#aa66ff",
  /** The outline of a room with a note. */
  green: "#22a055",
  /** A link and a stub that does not fit the layout. */
  grey: "#888888",
} as const;

/** The fill of each room kind a game plugin may name. Every one gets 4.5:1 ink from `pickText`. */
const KIND_FILLS: ReadonlyMap<string, string> = new Map([
  ["shop", "#ffad2f"],
  ["healer", "#9acd32"],
  ["guild", "#ff00ff"],
  ["trainer", "#9acd32"],
  ["questor", "#00bfff"],
  ["bank", "#ffd700"],
  ["safe", "#add8e6"],
]);

const TIP_LIMIT = 1500;
const TIP_NAME = 100;
const TIP_EXITS = 20;
const TIP_FLAGS = 20;
const TIP_WORD = 30;

/** The text cut to `limit` characters, ending in an ellipsis when it was longer. */
export function cut(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}

/**
 * Whether the room is a PK room: the item list of its `details` line (`details: pk,safe`) holds the
 * whole item `pk`. Key and items are compared without case and without spaces around them; `pkish`
 * or `nopk` are not it. The details text is the room's `key: value` lines.
 */
export function isPkRoom(details: string): boolean {
  for (const line of details.split("\n")) {
    const colon = line.indexOf(":");
    if (colon < 0 || line.slice(0, colon).trim().toLowerCase() !== "details") continue;
    if (
      line
        .slice(colon + 1)
        .split(",")
        .some((item) => item.trim().toLowerCase() === "pk")
    ) {
      return true;
    }
  }
  return false;
}

/** The fill of a known room kind, or null for no kind or one this client has no colour for. */
export function kindFill(kind: string): string | null {
  return KIND_FILLS.get(kind.trim().toLowerCase()) ?? null;
}

function exitText(exit: LocalExit, names: ReadonlyMap<string, string>): string {
  const dir = cut(exit.dir, TIP_WORD);
  let target = "unexplored";
  if (!exit.unexplored) {
    const name = names.get(exit.touid);
    target = cut(name === undefined ? exit.touid : `${exit.touid} ${name}`, TIP_NAME);
  }
  const states: string[] = [];
  if (exit.locked) states.push("locked");
  else if (exit.hasRequirement) states.push("has a requirement");
  if (exit.oneWay) states.push("one way");
  return `${dir} to ${target}${states.length === 0 ? "" : ` (${states.join(", ")})`}`;
}

/** What a map says to describe one room: where it is and which rooms it knows by name. */
export interface TipContext {
  /** The name of the room's area, or "" when unknown. */
  areaName: string;
  /** Room uid to name, for the rooms on the map. */
  names: ReadonlyMap<string, string>;
}

/**
 * The tooltip of a room, one fact per line: number and name, area, terrain, kind, exits, flags,
 * markers, details and note. Bounded in size; a missing fact leaves its line out.
 */
export function roomTip(room: LocalRoom, context: TipContext): string {
  const lines = [`${room.uid} ${cut(room.name, TIP_NAME)}`.trim()];
  const area = context.areaName !== "" ? context.areaName : room.area;
  if (area !== "") lines.push(`Area: ${cut(area, TIP_NAME)}`);
  if (room.terrain !== "") lines.push(`Terrain: ${cut(room.terrain, TIP_NAME)}`);
  if (room.kind !== "") lines.push(`Kind: ${cut(room.kind, TIP_NAME)}`);
  if (room.exits.length > 0) {
    const shown = room.exits.slice(0, TIP_EXITS).map((exit) => exitText(exit, context.names));
    const more = room.exits.length - shown.length;
    if (more > 0) shown.push(`${more} more`);
    lines.push(`Exits: ${shown.join(", ")}`);
  }
  if (room.flags.length > 0) {
    lines.push(
      `Flags: ${room.flags
        .slice(0, TIP_FLAGS)
        .map((f) => cut(f, TIP_WORD))
        .join(", ")}`,
    );
  }
  if (room.markers.length > 0) {
    lines.push(
      `Markers: ${room.markers
        .slice(0, TIP_FLAGS)
        .map((m) => cut(m, TIP_WORD))
        .join(" ")}`,
    );
  }
  if (room.details !== "") lines.push(`Details: ${room.details}`);
  if (room.note !== "") lines.push(`Note: ${room.note}`);
  return cut(lines.join("\n"), TIP_LIMIT);
}

/** The heading of the map: room name, area name and room number, whichever are known. */
export function mapHeading(room: LocalRoom | undefined, areaName: string): string {
  if (room === undefined) return "";
  return [room.name, areaName, room.uid].filter((part) => part !== "").join(" · ");
}
