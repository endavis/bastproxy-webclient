import { describe, expect, it } from "vitest";

import { nextRoom } from "./cursor";
import type { DrawnRoom } from "./localMap";

function room(uid: string, cx: number, cy: number): DrawnRoom {
  return {
    uid,
    classes: "",
    frame: "plain",
    tip: uid,
    line: uid,
    x: cx - 16,
    y: cy - 16,
    cx,
    cy,
    rx: 0,
    fill: "#000",
    ink: "#fff",
    number: uid,
    markers: "",
    name: "",
    nameY: cy + 29,
  };
}

const view = { width: 400, height: 300 };
// A cross around "c", one room further right, and a room off to the lower right.
const rooms = [
  room("c", 0, 0),
  room("n", 0, -88),
  room("s", 0, 88),
  room("e", 88, 0),
  room("w", -88, 0),
  room("ee", 176, 0),
  room("se", 88, 88),
];

describe("nextRoom", () => {
  it("moves to the neighbour in each direction", () => {
    expect(nextRoom(rooms, "c", "up", view)).toBe("n");
    expect(nextRoom(rooms, "c", "down", view)).toBe("s");
    expect(nextRoom(rooms, "c", "right", view)).toBe("e");
    expect(nextRoom(rooms, "c", "left", view)).toBe("w");
  });

  it("prefers the room in line over a nearer one off to the side", () => {
    // Going right from "s", the room at the lower right is sideways 0 but the cross is not.
    expect(nextRoom(rooms, "s", "right", view)).toBe("se");
    expect(nextRoom(rooms, "e", "right", view)).toBe("ee");
  });

  it("takes the nearest of the rooms equally in line", () => {
    expect(nextRoom(rooms, "w", "right", view)).toBe("c");
  });

  it("falls back to the smallest sideways offset when nothing is in line", () => {
    expect(
      nextRoom([room("a", 0, 0), room("b", 88, 88), room("c", 88, 176)], "a", "right", view),
    ).toBe("b");
  });

  it("returns null when nothing lies that way", () => {
    expect(nextRoom(rooms, "w", "left", view)).toBeNull();
    expect(nextRoom(rooms, "n", "up", view)).toBeNull();
  });

  it("skips rooms outside the drawn area", () => {
    expect(nextRoom(rooms, "e", "right", { width: 300, height: 300 })).toBeNull();
    expect(nextRoom(rooms, "s", "down", { width: 400, height: 100 })).toBeNull();
  });

  it("treats a view of unknown size as showing every room", () => {
    expect(nextRoom(rooms, "e", "right", { width: 0, height: 0 })).toBe("ee");
  });

  it("returns null from a room that is not drawn", () => {
    expect(nextRoom(rooms, "missing", "up", view)).toBeNull();
  });
});
