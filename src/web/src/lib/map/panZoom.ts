// The zoom and pan arithmetic of the Local Map window. Everything here is pure: the window keeps
// the state and only changes the svg's viewBox, so a pan or a wheel step never redraws the map.

import { BOX, DEFAULT_SIZE, viewBox as baseViewBox } from "./localMap";

/** The smallest and largest zoom level: six steps out and eleven in. */
export const MIN_LEVEL = -6;
export const MAX_LEVEL = 11;
/** The level of a window nobody has zoomed. */
export const DEFAULT_LEVEL = 0;
/** At this level and below the text in the rooms is left out: it would be too small to read. */
export const TEXT_LEVEL = -3;

/** How far the character's room is from the middle of the window, in screen pixels. */
export interface Pan {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** The centre of a drawn room, in drawing units around the character's room. */
export interface Placed {
  cx: number;
  cy: number;
}

export const NO_PAN: Pan = { x: 0, y: 0 };

/** True for a zoom level the window can show: a whole number from MIN_LEVEL to MAX_LEVEL. */
export function isMapZoom(value: unknown): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= MIN_LEVEL && value <= MAX_LEVEL
  );
}

/** `level` moved by `steps` and held between the limits. */
export function stepLevel(level: number, steps: number): number {
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level + steps));
}

/** How much larger than the plain drawing a level shows it. */
export function scaleOf(level: number): number {
  return 1 + level / 9;
}

/** True when the pan is zero: the character's room is in the middle. */
export function isCentred(pan: Pan): boolean {
  return pan.x === 0 && pan.y === 0;
}

function sizeOf(size: Size): Size {
  return {
    width: size.width > 0 ? size.width : DEFAULT_SIZE.width,
    height: size.height > 0 ? size.height : DEFAULT_SIZE.height,
  };
}

/**
 * The svg viewBox of a window `size` pixels wide and high at a zoom level and pan. At level 0 and
 * no pan it is the plain viewBox, with the character's room at the centre.
 */
export function viewBox(size: Size, level: number, pan: Pan): string {
  if (level === DEFAULT_LEVEL && isCentred(pan)) return baseViewBox(size.width, size.height);
  const { width, height } = sizeOf(size);
  const scale = scaleOf(level);
  const x = -(width / 2 + pan.x) / scale;
  const y = -(height / 2 + pan.y) / scale;
  return `${x} ${y} ${width / scale} ${height / scale}`;
}

/**
 * The part of the drawing the window shows, in drawing units: its width and height and the point
 * at its centre; a size of 0 is a window not measured yet. The keyboard cursor only moves to rooms inside it.
 */
export function drawnWindow(
  size: Size,
  level: number,
  pan: Pan,
): { width: number; height: number; x: number; y: number } {
  const scale = scaleOf(level);
  // A window not measured yet has no size: every room counts as in it.
  return {
    width: size.width > 0 ? size.width / scale : 0,
    height: size.height > 0 ? size.height / scale : 0,
    x: (0 - pan.x) / scale,
    y: (0 - pan.y) / scale,
  };
}

/** How far a room's box must move on the screen to lie whole inside the window; 0 when it does. */
function shiftFor(room: Placed, size: Size, level: number, pan: Pan): Pan {
  const { width, height } = sizeOf(size);
  const scale = scaleOf(level);
  const half = (BOX / 2) * scale;
  const along = (position: number, offset: number, extent: number): number => {
    const reach = Math.max(0, extent / 2 - half);
    const at = position + offset * scale;
    if (at > reach) return reach - at;
    if (at < -reach) return -reach - at;
    return 0;
  };
  return { x: along(pan.x, room.cx, width), y: along(pan.y, room.cy, height) };
}

/** True when at least one room lies whole inside the window. */
export function anyInView(rooms: readonly Placed[], size: Size, level: number, pan: Pan): boolean {
  return rooms.some((room) => isCentred(shiftFor(room, size, level, pan)));
}

/**
 * The pan nearest to `pan` that leaves at least one of `rooms` whole inside the window: `pan`
 * itself when one already is. With no room there is nothing to keep in view.
 */
export function bringIntoView(rooms: readonly Placed[], size: Size, level: number, pan: Pan): Pan {
  let best: Pan | null = null;
  let distance = Infinity;
  for (const room of rooms) {
    const shift = shiftFor(room, size, level, pan);
    const length = Math.hypot(shift.x, shift.y);
    if (length < distance) {
      distance = length;
      best = shift;
    }
  }
  if (best === null || distance === 0) return pan;
  return { x: pan.x + best.x, y: pan.y + best.y };
}

/** The speed limit of the glide back, in pixels per second, and its easing time in seconds. */
const GLIDE = { speed: 250, ease: 0.25 } as const;
/** Closer than this many pixels the glide has arrived. */
const ARRIVED = 0.5;

/**
 * The pan after `seconds` of gliding back to the centre: the speed limit first, then an
 * exponential ease. Both parts are integrated, so a late frame follows the same path.
 */
export function glideStep(pan: Pan, seconds: number): Pan {
  const distance = Math.hypot(pan.x, pan.y);
  if (distance === 0) return NO_PAN;
  const linear = Math.min(
    seconds,
    Math.max(0, (distance - GLIDE.speed * GLIDE.ease) / GLIDE.speed),
  );
  const left = (distance - GLIDE.speed * linear) * Math.exp(-(seconds - linear) / GLIDE.ease);
  if (left <= ARRIVED) return NO_PAN;
  const factor = left / distance;
  return { x: pan.x * factor, y: pan.y * factor };
}

/** A pixel delta of at least this much is one notch of a wheel; smaller ones add up to it. */
const NOTCH_PIXELS = 50;
/** A pause this long drops what small deltas had added up to. */
const WHEEL_PAUSE_MS = 250;

/**
 * Turns wheel events into zoom steps, in when the wheel turns away from the user. A notch of an
 * ordinary wheel is exactly one step: any event in line or page mode, and a pixel event of
 * `NOTCH_PIXELS` or more, whatever its size (browsers differ). Smaller pixel deltas, from a
 * trackpad or a fine wheel, add up and give a step each time they reach `NOTCH_PIXELS`. A change
 * of direction or a pause drops the remainder, so it never swallows or doubles the next notch.
 */
export function wheelCounter(): (deltaY: number, deltaMode: number, time: number) => number {
  let sum = 0;
  let last = Number.NEGATIVE_INFINITY;
  return (deltaY, deltaMode, time) => {
    const direction = Math.sign(deltaY);
    if (direction === 0) return 0;
    const resting = time - last > WHEEL_PAUSE_MS || Math.sign(sum) !== direction;
    last = time;
    if (resting) sum = 0;
    // The turn away from the user has a negative delta and zooms in.
    if (deltaMode !== 0 || Math.abs(deltaY) >= NOTCH_PIXELS) {
      sum = 0;
      return -direction;
    }
    sum += deltaY;
    if (Math.abs(sum) < NOTCH_PIXELS) return 0;
    sum = 0;
    return -direction;
  };
}
