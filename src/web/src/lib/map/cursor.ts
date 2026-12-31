// The keyboard cursor of the Map window: which drawn room an arrow key moves to.

import type { DrawnRoom } from "./localMap";

export type Direction = "up" | "down" | "left" | "right";

/**
 * The room an arrow key moves the cursor to from room `from`: among the visible rooms that lie in
 * that direction, the one with the smallest sideways offset, then the nearest. The map is drawn
 * with the current room at the centre of a `view` wide and high (a size of 0 means unknown, and
 * every room counts as visible). Null when `from` is not drawn or nothing lies that way.
 */
export function nextRoom(
  rooms: readonly DrawnRoom[],
  from: string,
  direction: Direction,
  view: { width: number; height: number },
): string | null {
  const start = rooms.find((room) => room.uid === from);
  if (start === undefined) return null;
  let best: { uid: string; across: number; along: number } | null = null;
  for (const room of rooms) {
    if (room.uid === from) continue;
    if (view.width > 0 && Math.abs(room.cx) > view.width / 2) continue;
    if (view.height > 0 && Math.abs(room.cy) > view.height / 2) continue;
    const dx = room.cx - start.cx;
    const dy = room.cy - start.cy;
    const along =
      direction === "right" ? dx : direction === "left" ? -dx : direction === "down" ? dy : -dy;
    if (along <= 0) continue;
    const across = Math.abs(direction === "left" || direction === "right" ? dy : dx);
    if (
      best === null ||
      across < best.across ||
      (across === best.across &&
        (along < best.along || (along === best.along && room.uid < best.uid)))
    ) {
      best = { uid: room.uid, across, along };
    }
  }
  return best?.uid ?? null;
}
