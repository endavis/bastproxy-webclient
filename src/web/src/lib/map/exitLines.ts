// The lines between two rooms of the local map and the arrowheads of one-way exits. Pure
// geometry: positions in, shapes out.

/** The most cells an exit may span and still be drawn as a line. */
export const MAX_SPAN = 50;
const ARROW_LENGTH = 8;
const ARROW_HALF_WIDTH = 4;

export interface Point {
  x: number;
  y: number;
}

export interface Line {
  cls: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Arrow {
  cls: string;
  /** The svg `points` of the triangle. */
  points: string;
}

/** What the exits from one room to another say together. */
export interface Direction {
  locked: boolean;
  oneWay: boolean;
}

/** Add an exit to what is known of a direction: it is locked or one way only when every exit is. */
export function addDirection(
  known: Direction | null,
  exit: { locked: boolean; oneWay: boolean },
): Direction {
  return known === null
    ? { locked: exit.locked, oneWay: exit.oneWay }
    : { locked: known.locked && exit.locked, oneWay: known.oneWay && exit.oneWay };
}

/**
 * Whether a compass exit from `from` to `to` fits the layout: the target is a whole number of
 * cells (1 to `MAX_SPAN`) away along the exit's vector and no room in `cells` sits between. `cells`
 * holds the `"x,y"` of every drawn room.
 */
export function exitFits(
  from: Point,
  to: Point,
  vector: readonly [number, number],
  cells: ReadonlySet<string>,
): boolean {
  const [vx, vy] = vector;
  const span = vx !== 0 ? (to.x - from.x) / vx : (to.y - from.y) / vy;
  if (!Number.isInteger(span) || span < 1 || span > MAX_SPAN) return false;
  if (to.x - from.x !== span * vx || to.y - from.y !== span * vy) return false;
  for (let step = 1; step < span; step += 1) {
    if (cells.has(cellKey(from.x + step * vx, from.y + step * vy))) return false;
  }
  return true;
}

/** The key of a room cell, for `exitFits`. */
export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** A triangle whose tip is `tip`, pointing along the unit vector `(dx, dy)`. */
function triangle(tip: Point, dx: number, dy: number, cls: string): Arrow {
  const bx = tip.x - dx * ARROW_LENGTH;
  const by = tip.y - dy * ARROW_LENGTH;
  const px = -dy * ARROW_HALF_WIDTH;
  const py = dx * ARROW_HALF_WIDTH;
  const points = [tip, { x: bx + px, y: by + py }, { x: bx - px, y: by - py }]
    .map((p) => `${round(p.x)},${round(p.y)}`)
    .join(" ");
  return { cls, points };
}

/** The arrowhead at the end of a stub, pointing out of the room along `vector`. */
export function stubArrow(end: Point, vector: readonly [number, number], cls: string): Arrow {
  const length = Math.hypot(vector[0], vector[1]);
  return triangle(end, vector[0] / length, vector[1] / length, cls);
}

/** What `pairLines` draws between two rooms. */
export interface PairShapes {
  lines: Line[];
  arrows: Arrow[];
}

/** One end of a pair: the room centre and how far from it the room's outer edge is. */
export interface PairEnd {
  at: Point;
  /** From the centre to the outer edge of the box and its rings. */
  edge: number;
  /** What the exits from this room to the other say; null for none. */
  out: Direction | null;
}

function lineClass(state: Direction | null, recent: boolean): string {
  const parts = ["link"];
  if (state?.locked === true) parts.push("locked");
  if (recent) parts.push("recent");
  return parts.join(" ");
}

function arrowClass(state: Direction): string {
  return state.locked ? "arrow locked" : "arrow";
}

/** The arrowhead of a one-way exit from `from` to `to`, at the edge of the box (and rings) of `to`. */
function headTo(from: PairEnd, to: PairEnd, state: Direction): Arrow {
  const length = Math.hypot(to.at.x - from.at.x, to.at.y - from.at.y);
  const dx = (to.at.x - from.at.x) / length;
  const dy = (to.at.y - from.at.y) / length;
  // From the centre of a square to its edge along (-dx, -dy).
  const reach = to.edge / Math.max(Math.abs(dx), Math.abs(dy));
  return triangle({ x: to.at.x - dx * reach, y: to.at.y - dy * reach }, dx, dy, arrowClass(state));
}

/**
 * The shapes joining two rooms: one line when one direction has exits or both say the same, else
 * two halves meeting at the midpoint, each coloured for the exit of the room it touches. An exit
 * that is one way gets an arrowhead at its target. Rooms on the same spot get a line of no length and no arrowheads.
 */
export function pairLines(first: PairEnd, second: PairEnd, recent: boolean): PairShapes {
  const lines: Line[] = [];
  const arrows: Arrow[] = [];
  const { at: a } = first;
  const { at: b } = second;
  const one = first.out;
  const two = second.out;
  const same =
    one === null || two === null || (one.locked === two.locked && one.oneWay === two.oneWay);
  if (same) {
    lines.push({ cls: lineClass(one ?? two, recent), x1: a.x, y1: a.y, x2: b.x, y2: b.y });
  } else {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    lines.push({ cls: lineClass(one, recent), x1: a.x, y1: a.y, x2: mx, y2: my });
    lines.push({ cls: lineClass(two, recent), x1: mx, y1: my, x2: b.x, y2: b.y });
  }
  if (a.x === b.x && a.y === b.y) return { lines, arrows };
  if (one?.oneWay === true) arrows.push(headTo(first, second, one));
  if (two?.oneWay === true) arrows.push(headTo(second, first, two));
  return { lines, arrows };
}
