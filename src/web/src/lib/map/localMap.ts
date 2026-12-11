// The local map: the rooms around the character, from the core topic `client.mapper.local`,
// drawn as SVG shapes. The model is pure; LocalMap.svelte renders it. The geometry is the area
// page's (core `libs/_pages.py`): one room per PITCH, a BOX square, STUB long exit stubs.

import type { ProviderHints } from "../protocol/hints";
import { pickText } from "../view/contrast";

/** The topic core serves the rooms around the character on. */
export const LOCAL_MAP_TOPIC = "client.mapper.local";
/** Core registers the topic with no title; the aardwolf ASCII minimap is the window "Map". */
const LOCAL_MAP_TITLE = "Local Map";

const PITCH = 88;
/** The side of a room box. */
export const BOX = 32;
const STUB = 18;
const HALF = BOX / 2;
const NAME_CHARS = 14;
const NUMBER_CHARS = 5;
const MARKER_CHARS = 5;
/** The fill of a room whose terrain `colors` does not hold: the area page's empty terrain. */
const FALLBACK_FILL = "#222222";
/** The size the map is drawn at until the window has been measured. */
const DEFAULT_SIZE = { width: 400, height: 300 };

const COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const UNKNOWN_UID = "-1";

/** The svg offset of a compass exit (y grows downwards, as the room coordinates do). */
const VECTORS: Readonly<Record<string, readonly [number, number]>> = {
  n: [0, -1],
  s: [0, 1],
  e: [1, 0],
  w: [-1, 0],
  ne: [1, -1],
  nw: [-1, -1],
  se: [1, 1],
  sw: [-1, 1],
};

interface LocalExit {
  dir: string;
  touid: string;
  unexplored: boolean;
}

interface LocalRoom {
  uid: string;
  name: string;
  terrain: string;
  x: number;
  y: number;
  z: number;
  flags: string[];
  markers: string[];
  exits: LocalExit[];
}

export interface LocalMapData {
  /** The uid of the room the character is in. */
  uid: string;
  rooms: LocalRoom[];
  /** Terrain to `#rrggbb`, as core sent it. */
  colors: Record<string, string>;
}

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function parseExit(value: unknown): LocalExit | null {
  if (!isRecord(value) || typeof value["dir"] !== "string" || typeof value["touid"] !== "string") {
    return null;
  }
  return {
    dir: value["dir"],
    touid: value["touid"],
    unexplored: value["unexplored"] === true || value["touid"] === UNKNOWN_UID,
  };
}

function parseRoom(value: unknown): LocalRoom | null {
  if (!isRecord(value) || typeof value["uid"] !== "string" || value["uid"] === "") return null;
  const pos = value["pos"];
  if (!isRecord(pos) || !isNumber(pos["x"]) || !isNumber(pos["y"]) || !isNumber(pos["z"])) {
    return null;
  }
  const exits: LocalExit[] = [];
  if (Array.isArray(value["exits"])) {
    for (const item of value["exits"]) {
      const exit = parseExit(item);
      if (exit !== null) exits.push(exit);
    }
  }
  return {
    uid: value["uid"],
    name: typeof value["name"] === "string" ? value["name"] : "",
    terrain: typeof value["terrain"] === "string" ? value["terrain"] : "",
    x: pos["x"],
    y: pos["y"],
    z: pos["z"],
    flags: strings(value["flags"]),
    markers: strings(value["markers"]),
    exits,
  };
}

/** A `#rgb` or `#rrggbb` colour as `#rrggbb`, or null for anything else. */
function normalColor(value: unknown): string | null {
  if (typeof value !== "string" || !COLOR.test(value)) return null;
  const digits = value.slice(1).toLowerCase();
  const full = digits.length === 3 ? [...digits].map((c) => c + c).join("") : digits;
  return `#${full}`;
}

/**
 * The local map in a topic's data, or null when it is not one: not a record, or without a uid or
 * a `rooms` list. A malformed room, exit, marker or colour is left out, never fatal.
 */
export function parseLocalMap(data: unknown): LocalMapData | null {
  if (!isRecord(data) || typeof data["uid"] !== "string" || data["uid"] === "") return null;
  if (!Array.isArray(data["rooms"])) return null;
  const rooms: LocalRoom[] = [];
  const seen = new Set<string>();
  for (const item of data["rooms"]) {
    const room = parseRoom(item);
    if (room === null || seen.has(room.uid)) continue;
    seen.add(room.uid);
    rooms.push(room);
  }
  const colors: Record<string, string> = {};
  if (isRecord(data["colors"])) {
    for (const [terrain, value] of Object.entries(data["colors"])) {
      const color = normalColor(value);
      if (color !== null) colors[terrain] = color;
    }
  }
  return { uid: data["uid"], rooms, colors };
}

/** Add the built-in title of the local map; the proxy's own hints win key by key. */
export function withLocalMapHints(
  hints: Record<string, ProviderHints>,
): Record<string, ProviderHints> {
  return { ...hints, [LOCAL_MAP_TOPIC]: { title: LOCAL_MAP_TITLE, ...hints[LOCAL_MAP_TOPIC] } };
}

/** The svg viewBox that keeps the origin, where the current room is, at the centre. */
export function viewBox(width: number, height: number): string {
  const w = width > 0 ? width : DEFAULT_SIZE.width;
  const h = height > 0 ? height : DEFAULT_SIZE.height;
  return `${-w / 2} ${-h / 2} ${w} ${h}`;
}

interface DrawnRoom {
  uid: string;
  /** The css classes after `room`: current, unexplored, noportal, norecall. */
  classes: string;
  tip: string;
  x: number;
  y: number;
  cx: number;
  cy: number;
  fill: string;
  ink: string;
  number: string;
  markers: string;
  name: string;
}

interface DrawnLine {
  cls: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface DrawnMark {
  cls: string;
  x: number;
  y: number;
  /** The arrow text; empty for a circle. */
  text: string;
}

export interface DrawnMap {
  links: DrawnLine[];
  stubs: DrawnLine[];
  marks: DrawnMark[];
  rooms: DrawnRoom[];
}

function cut(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}

function stub(cx: number, cy: number, vector: readonly [number, number], cls: string): DrawnLine {
  const [dx, dy] = vector;
  const x1 = cx + dx * HALF;
  const y1 = cy + dy * HALF;
  return { cls, x1, y1, x2: x1 + dx * STUB, y2: y1 + dy * STUB };
}

/**
 * Draw the rooms of the character's level (z 0). A room on another level is not drawn, since it
 * may share an x and y with a drawn one; the exits to it get an up or down mark instead.
 */
export function drawLocalMap(map: LocalMapData): DrawnMap {
  const byUid = new Map(map.rooms.map((room) => [room.uid, room]));
  const level = map.rooms.filter((room) => room.z === 0);
  const links: DrawnLine[] = [];
  const stubs: DrawnLine[] = [];
  const marks: DrawnMark[] = [];
  const drawn = new Set<string>();
  const unexplored = new Set<string>();

  for (const room of level) {
    const cx = room.x * PITCH;
    const cy = room.y * PITCH;
    for (const exit of room.exits) {
      const vector = VECTORS[exit.dir];
      const upDown = exit.dir === "u" || exit.dir === "d";
      const arrow = exit.dir === "u" ? "▲" : "▼";
      if (exit.unexplored) {
        unexplored.add(room.uid);
        if (vector !== undefined) stubs.push(stub(cx, cy, vector, "unexplored-stub"));
        else if (upDown) {
          marks.push({ cls: "updown unexplored", x: cx + 4, y: cy - HALF - 2, text: arrow });
        }
        continue;
      }
      const target = byUid.get(exit.touid);
      if (target === undefined) {
        if (vector !== undefined) stubs.push(stub(cx, cy, vector, "leaves"));
        else if (upDown) {
          marks.push({ cls: "updown leaves", x: cx + 4, y: cy - HALF - 2, text: arrow });
        } else marks.push({ cls: "leaves", x: cx + HALF, y: cy - HALF, text: "" });
        continue;
      }
      if (target.z !== 0) {
        marks.push({
          cls: "updown",
          x: cx - HALF,
          y: cy - HALF - 2,
          text: target.z > 0 ? "▲" : "▼",
        });
        continue;
      }
      if (target.uid === room.uid) continue;
      const pair = [room.uid, target.uid].sort().join("\u0000");
      if (drawn.has(pair)) continue;
      drawn.add(pair);
      links.push({
        cls: "link",
        x1: cx,
        y1: cy,
        x2: target.x * PITCH,
        y2: target.y * PITCH,
      });
    }
  }

  const rooms = level.map((room): DrawnRoom => {
    const cx = room.x * PITCH;
    const cy = room.y * PITCH;
    const classes: string[] = [];
    if (room.uid === map.uid) classes.push("current");
    if (unexplored.has(room.uid)) classes.push("unexplored");
    if (room.flags.includes("noportal")) classes.push("noportal");
    if (room.flags.includes("norecall")) classes.push("norecall");
    const fill = map.colors[room.terrain] ?? FALLBACK_FILL;
    return {
      uid: room.uid,
      classes: classes.join(" "),
      tip: `${room.uid} ${room.name}`.trim(),
      x: cx - HALF,
      y: cy - HALF,
      cx,
      cy,
      fill,
      ink: pickText(fill),
      number: cut(room.uid, NUMBER_CHARS),
      markers: cut(room.markers.join(""), MARKER_CHARS),
      name: cut(room.name, NAME_CHARS),
    };
  });
  return { links, stubs, marks, rooms };
}
