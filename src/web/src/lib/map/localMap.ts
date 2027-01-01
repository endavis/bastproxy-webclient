// The local map: the rooms around the character, from the core topic `client.mapper.local`,
// drawn as SVG shapes. The model is pure; LocalMap.svelte renders it. The geometry is the area
// page's (core `libs/_pages.py`): one room per PITCH, a BOX square, STUB long exit stubs.

import type { ProviderHints } from "../protocol/hints";
import { pickText } from "../view/contrast";
import {
  addDirection,
  exitFits,
  pairLines,
  stubArrow,
  type Arrow,
  type Direction,
  type Line,
  type PairEnd,
} from "./exitLines";
import { cut, isPkRoom, kindFill, mapHeading, roomTip } from "./roomInfo";

/** The topic core serves the rooms around the character on. */
export const LOCAL_MAP_TOPIC = "client.mapper.local";
/** Core registers the topic with no title; the aardwolf ASCII minimap is the window "Map". */
const LOCAL_MAP_TITLE = "Local Map";

const PITCH = 88;
/** The side of a room box. */
export const BOX = 32;
const STUB = 18;
const HALF = BOX / 2;
/** The rounded corner of a room outside the current area. */
const AREA_RX = 12;
const NOTE_CHARS = 500;
const KIND_CHARS = 32;
const NAME_CHARS = 14;
const NUMBER_CHARS = 5;
const MARKER_CHARS = 5;
/** The fill of a room whose terrain `colors` does not hold: the area page's empty terrain. */
const FALLBACK_FILL = "#222222";
/** The size the map is drawn at until the window has been measured. */
export const DEFAULT_SIZE = { width: 400, height: 300 };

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

/** The offset of a compass exit, or undefined for any other text (never an inherited property). */
function vectorOf(dir: string): readonly [number, number] | undefined {
  return Object.hasOwn(VECTORS, dir) ? VECTORS[dir] : undefined;
}

export interface LocalExit {
  dir: string;
  touid: string;
  unexplored: boolean;
  /** The exit has a requirement, met or not. */
  hasRequirement: boolean;
  /** The character cannot use the exit now. */
  locked: boolean;
  /** The way back is missing. */
  oneWay: boolean;
}

export interface LocalRoom {
  uid: string;
  name: string;
  /** The uid of the room's area, "" when it has none. */
  area: string;
  terrain: string;
  x: number;
  y: number;
  z: number;
  flags: string[];
  markers: string[];
  exits: LocalExit[];
  note: string;
  /** The room's `key: value` lines. */
  details: string;
  /** A word a game plugin gives the room, such as `shop`; "" for none. */
  kind: string;
}

export interface LocalMapData {
  /** The uid of the room the character is in. */
  uid: string;
  rooms: LocalRoom[];
  /** Terrain to `#rrggbb`, as core sent it. */
  colors: Record<string, string>;
  /** Whether the proxy sends the area keys; an older one gets the plain map. */
  detailed: boolean;
  /** The area of the room the character is in, or null. */
  area: { uid: string; name: string } | null;
  /** Area uid to area name. */
  areas: ReadonlyMap<string, string>;
}

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function text(value: unknown, limit: number): string {
  return typeof value === "string" ? cut(value, limit) : "";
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
    hasRequirement: value["has_requirement"] === true,
    locked: value["locked"] === true,
    oneWay: value["one_way"] === true,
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
    area: typeof value["area"] === "string" ? value["area"] : "",
    terrain: typeof value["terrain"] === "string" ? value["terrain"] : "",
    x: pos["x"],
    y: pos["y"],
    z: pos["z"],
    flags: strings(value["flags"]),
    markers: strings(value["markers"]),
    exits,
    note: text(value["note"], NOTE_CHARS),
    details: text(value["details"], NOTE_CHARS),
    kind: text(value["kind"], KIND_CHARS),
  };
}

/** A `#rgb` or `#rrggbb` colour as `#rrggbb`, or null for anything else. */
function normalColor(value: unknown): string | null {
  if (typeof value !== "string" || !COLOR.test(value)) return null;
  const digits = value.slice(1).toLowerCase();
  const full = digits.length === 3 ? [...digits].map((c) => c + c).join("") : digits;
  return `#${full}`;
}

function parseArea(value: unknown): { uid: string; name: string } | null {
  if (!isRecord(value) || typeof value["uid"] !== "string" || value["uid"] === "") return null;
  return { uid: value["uid"], name: typeof value["name"] === "string" ? value["name"] : "" };
}

function parseAreas(value: unknown): Map<string, string> {
  const areas = new Map<string, string>();
  if (!isRecord(value)) return areas;
  for (const [uid, name] of Object.entries(value)) {
    if (typeof name === "string") areas.set(uid, name);
  }
  return areas;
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
  return {
    uid: data["uid"],
    rooms,
    colors,
    detailed: Object.hasOwn(data, "areas") || Object.hasOwn(data, "area"),
    area: parseArea(data["area"]),
    areas: parseAreas(data["areas"]),
  };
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

type Frame = "current" | "unexplored" | "pk" | "norecall" | "plain";

const RING_WIDTH = { pk: 3, norecall: 1.5, note: 2 } as const;

export interface DrawnRoom {
  uid: string;
  /** The css classes after `room`: current, unexplored, noportal, norecall. */
  classes: string;
  /** The first of current, unexplored, pk, norecall that applies, else plain: the box border. */
  frame: Frame;
  tip: string;
  /** The tip on one line, for the list screen readers get. */
  line: string;
  x: number;
  y: number;
  cx: number;
  cy: number;
  /** The corner radius of the box: rounded for a room outside the current area. */
  rx: number;
  fill: string;
  ink: string;
  number: string;
  markers: string;
  name: string;
  /** The y of the name, under the box and its rings. */
  nameY: number;
}

interface DrawnMark {
  cls: string;
  x: number;
  y: number;
  /** The arrow text; empty for a circle. */
  text: string;
}

/** An outline around a room's box, outside its border. */
interface DrawnRing {
  /** The room the ring belongs to, so a click on it counts as a click on the room. */
  uid: string;
  cls: string;
  x: number;
  y: number;
  size: number;
  width: number;
  rx: number;
}

export interface DrawnMap {
  links: Line[];
  stubs: Line[];
  arrows: Arrow[];
  marks: DrawnMark[];
  rings: DrawnRing[];
  rooms: DrawnRoom[];
  /** Room, area and number of the current room; "" for an older proxy. */
  heading: string;
  /** Whether the proxy sent the area keys, so the heading and room list show. */
  detailed: boolean;
}

interface Look {
  room: LocalRoom;
  cx: number;
  cy: number;
  frame: Frame;
  rings: DrawnRing[];
  /** How far the rings reach out of the box. */
  extent: number;
  rx: number;
}

interface Pair {
  first: Look;
  second: Look;
  out: Map<string, Direction>;
}

const NO_ROOMS: ReadonlySet<string> = new Set();

function stub(look: Look, vector: readonly [number, number], cls: string): Line {
  const [dx, dy] = vector;
  const reach = HALF + look.extent;
  const x1 = look.cx + dx * reach;
  const y1 = look.cy + dy * reach;
  return { cls, x1, y1, x2: x1 + dx * STUB, y2: y1 + dy * STUB };
}

function withState(cls: string, exit: { locked: boolean }): string {
  return exit.locked ? `${cls} locked` : cls;
}

function frameOf(current: boolean, unexplored: boolean, pk: boolean, norecall: boolean): Frame {
  if (current) return "current";
  if (unexplored) return "unexplored";
  if (pk) return "pk";
  if (norecall) return "norecall";
  return "plain";
}

function look(room: LocalRoom, map: LocalMapData, unexplored: boolean): Look {
  const cx = room.x * PITCH;
  const cy = room.y * PITCH;
  const pk = isPkRoom(room.details);
  const norecall = room.flags.includes("norecall");
  const frame = frameOf(room.uid === map.uid, unexplored, pk, norecall);
  const outside = map.area !== null && room.area !== "" && room.area !== map.area.uid;
  const rx = outside ? AREA_RX : 0;
  const wanted: { cls: string; width: number }[] = [];
  if (pk && frame !== "pk") wanted.push({ cls: "pk", width: RING_WIDTH.pk });
  if (map.detailed && norecall && frame !== "norecall") {
    wanted.push({ cls: "norecall", width: RING_WIDTH.norecall });
  }
  if (room.note !== "") wanted.push({ cls: "note", width: RING_WIDTH.note });
  const rings: DrawnRing[] = [];
  let extent = 0;
  for (const ring of wanted) {
    const size = BOX + 2 * (extent + ring.width / 2);
    rings.push({
      uid: room.uid,
      cls: `ring ${ring.cls}`,
      x: cx - size / 2,
      y: cy - size / 2,
      size,
      width: ring.width,
      rx: outside ? AREA_RX + extent + ring.width / 2 : 0,
    });
    extent += ring.width;
  }
  return { room, cx, cy, frame, rings, extent, rx };
}

/**
 * Draw the rooms of the character's level (z 0). A room on another level is not drawn, since it
 * may share an x and y with a drawn one; the exits to it get an up or down mark instead.
 * `recent` holds the uids of the rooms visited lately; the line between two of them is thicker.
 * An older proxy (not `detailed`) gets the map of before: no heading, long tip, misfit stub,
 * recent line or no-recall ring.
 */
export function drawLocalMap(map: LocalMapData, recent: ReadonlySet<string> = NO_ROOMS): DrawnMap {
  const byUid = new Map(map.rooms.map((room) => [room.uid, room]));
  const level = map.rooms.filter((room) => room.z === 0);
  const looks = new Map<string, Look>();
  for (const room of level) {
    looks.set(
      room.uid,
      look(
        room,
        map,
        room.exits.some((exit) => exit.unexplored),
      ),
    );
  }
  const stubs: Line[] = [];
  const arrows: Arrow[] = [];
  const marks: DrawnMark[] = [];
  const pairs = new Map<string, Pair>();

  for (const here of looks.values()) {
    const { room, cx, cy } = here;
    const markY = cy - HALF - here.extent - 2;
    for (const exit of room.exits) {
      const vector = vectorOf(exit.dir);
      const upDown = exit.dir === "u" || exit.dir === "d";
      const arrow = exit.dir === "u" ? "▲" : "▼";
      if (exit.unexplored) {
        if (vector !== undefined) stubs.push(stub(here, vector, "unexplored-stub"));
        else if (upDown) {
          marks.push({ cls: "updown unexplored", x: cx + 4, y: markY, text: arrow });
        }
        continue;
      }
      const target = byUid.get(exit.touid);
      if (target === undefined) {
        if (vector !== undefined) {
          const line = stub(here, vector, withState("leaves", exit));
          stubs.push(line);
          if (exit.oneWay) {
            arrows.push(
              stubArrow({ x: line.x2, y: line.y2 }, vector, withState("arrow leaves", exit)),
            );
          }
        } else if (upDown) {
          marks.push({ cls: withState("updown leaves", exit), x: cx + 4, y: markY, text: arrow });
        } else {
          marks.push({
            cls: withState("leaves", exit),
            x: cx + HALF + here.extent,
            y: cy - HALF - here.extent,
            text: "",
          });
        }
        continue;
      }
      if (target.z !== 0) {
        marks.push({
          cls: withState("updown", exit),
          x: cx - HALF - here.extent,
          y: markY,
          text: target.z > 0 ? "▲" : "▼",
        });
        continue;
      }
      const there = looks.get(target.uid);
      if (there === undefined) continue;
      if (vector !== undefined && !exitFits(room, target, vector)) {
        // A compass exit the layout does not fit, or one to its own room.
        if (map.detailed) {
          const line = stub(here, vector, withState("misfit", exit));
          stubs.push(line);
          if (exit.oneWay) {
            arrows.push(
              stubArrow({ x: line.x2, y: line.y2 }, vector, withState("arrow misfit", exit)),
            );
          }
          continue;
        }
      }
      if (target.uid === room.uid) continue;
      const key = [room.uid, target.uid].sort().join("\u0000");
      let pair = pairs.get(key);
      if (pair === undefined) {
        pair = { first: here, second: there, out: new Map() };
        pairs.set(key, pair);
      }
      pair.out.set(room.uid, addDirection(pair.out.get(room.uid) ?? null, exit));
    }
  }

  const links: Line[] = [];
  for (const pair of pairs.values()) {
    const end = (own: Look): PairEnd => ({
      at: { x: own.cx, y: own.cy },
      edge: HALF + own.extent,
      out: pair.out.get(own.room.uid) ?? null,
    });
    const thick =
      map.detailed && recent.has(pair.first.room.uid) && recent.has(pair.second.room.uid);
    const shapes = pairLines(end(pair.first), end(pair.second), thick);
    links.push(...shapes.lines);
    arrows.push(...shapes.arrows);
  }

  const names = new Map(map.rooms.map((room) => [room.uid, room.name]));
  const areaName = (room: LocalRoom): string =>
    map.areas.get(room.area) ??
    (map.area !== null && room.area === map.area.uid ? map.area.name : "");
  const rings: DrawnRing[] = [];
  const rooms = [...looks.values()].map((own): DrawnRoom => {
    const { room, cx, cy } = own;
    const classes: string[] = [];
    if (room.uid === map.uid) classes.push("current");
    if (room.exits.some((exit) => exit.unexplored)) classes.push("unexplored");
    if (room.flags.includes("noportal")) classes.push("noportal");
    if (room.flags.includes("norecall")) classes.push("norecall");
    const fill =
      kindFill(room.kind) ??
      (Object.hasOwn(map.colors, room.terrain) ? map.colors[room.terrain] : undefined) ??
      FALLBACK_FILL;
    const tip = map.detailed
      ? roomTip(room, { areaName: areaName(room), names })
      : `${room.uid} ${room.name}`.trim();
    rings.push(...own.rings);
    return {
      uid: room.uid,
      classes: classes.join(" "),
      frame: own.frame,
      tip,
      line: tip.split("\n").join("; "),
      x: cx - HALF,
      y: cy - HALF,
      cx,
      cy,
      rx: own.rx,
      fill,
      ink: pickText(fill),
      number: cut(room.uid, NUMBER_CHARS),
      markers: cut(room.markers.join(""), MARKER_CHARS),
      name: cut(room.name, NAME_CHARS),
      nameY: cy + HALF + own.extent + 13,
    };
  });
  const current = byUid.get(map.uid);
  const heading =
    map.detailed && current !== undefined ? mapHeading(current, areaName(current)) : "";
  return { links, stubs, arrows, marks, rings, rooms, heading, detailed: map.detailed };
}
