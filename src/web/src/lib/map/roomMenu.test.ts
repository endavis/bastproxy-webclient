import { describe, expect, it, vi, type Mock } from "vitest";

import { isGroup } from "../menu/items";
import type { LocalRoom } from "./localMap";
import { roomMenu, type RoomMenuHandlers } from "./roomMenu";

const room: LocalRoom = {
  uid: "7",
  name: "Hall",
  terrain: "road",
  x: 0,
  y: 0,
  z: 0,
  flags: [],
  markers: [],
  area: "",
  note: "",
  details: "",
  kind: "",
  exits: [],
};

function handlers(): RoomMenuHandlers & { stop: Mock<() => void> } {
  return {
    go: vi.fn<(room: LocalRoom) => void>(),
    walk: vi.fn<(room: LocalRoom) => void>(),
    stop: vi.fn<() => void>(),
    details: vi.fn<(room: LocalRoom) => void>(),
    note: vi.fn<(room: LocalRoom) => void>(),
  };
}

describe("roomMenu", () => {
  it("lists the move and look entries in order with unique labels", () => {
    const labels = roomMenu(room, handlers()).map((item) => item.label);
    expect(labels).toEqual(["Go here", "Walk here", "Stop", "Room details...", "Edit note..."]);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("runs each handler with the room", () => {
    const calls = handlers();
    for (const item of roomMenu(room, calls)) {
      if (!isGroup(item)) item.select();
    }
    expect(calls.go).toHaveBeenCalledWith(room);
    expect(calls.walk).toHaveBeenCalledWith(room);
    expect(calls.stop).toHaveBeenCalledOnce();
    expect(calls.details).toHaveBeenCalledWith(room);
    expect(calls.note).toHaveBeenCalledWith(room);
  });
});
