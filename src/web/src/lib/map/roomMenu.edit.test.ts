import { describe, expect, it, vi } from "vitest";

import { isGroup, type MenuAction, type MenuItem } from "../menu/items";
import type { MapAction } from "./actions";
import type { LocalRoom } from "./localMap";
import { roomMenu, type EditHandlers, type RoomMenuHandlers } from "./roomMenu";

function roomWith(dirs: [string, string][], flags: string[] = []): LocalRoom {
  return {
    uid: "7",
    name: "Hall",
    terrain: "road",
    x: 0,
    y: 0,
    z: 0,
    flags,
    markers: [],
    area: "",
    note: "",
    details: "",
    kind: "",
    exits: dirs.map(([dir, touid]) => ({
      dir,
      touid,
      unexplored: touid === "-1",
      hasRequirement: false,
      locked: false,
      oneWay: false,
    })),
  };
}

const moves: RoomMenuHandlers = {
  go: vi.fn(),
  walk: vi.fn(),
  stop: vi.fn(),
  details: vi.fn(),
  note: vi.fn(),
};

function edits(): EditHandlers {
  return {
    changeExit: vi.fn<EditHandlers["changeExit"]>(),
    renameExit: vi.fn<EditHandlers["renameExit"]>(),
    ignoreExits: vi.fn<EditHandlers["ignoreExits"]>(),
    deleteExit: vi.fn<EditHandlers["deleteExit"]>(),
    purge: vi.fn<EditHandlers["purge"]>(),
    action: vi.fn<EditHandlers["action"]>(),
  };
}

const action = (name: string, label: string, exit = false): MapAction => ({
  name,
  label,
  current: undefined,
  args: exit ? [{ name: "exit", label: "Exit", type: "exit", required: true }] : [],
});

function build(
  room: LocalRoom,
  actions: MapAction[] = [],
  handlers = edits(),
): { items: MenuItem[]; handlers: EditHandlers } {
  return { items: roomMenu(room, moves, { handlers, actions }), handlers };
}

function find(items: readonly MenuItem[], label: string): MenuItem {
  const found = items.find((item) => item.label === label);
  if (found === undefined) throw new Error(`no ${label}`);
  return found;
}

function children(item: MenuItem): readonly MenuItem[] {
  if (!isGroup(item)) throw new Error("not a group");
  return item.items;
}

function leaf(item: MenuItem): MenuAction {
  if (isGroup(item)) throw new Error("a group");
  return item;
}

const labels = (items: readonly MenuItem[]): string[] => items.map((item) => item.label);

describe("roomMenu edit entries", () => {
  it("adds nothing without edit handlers", () => {
    expect(labels(roomMenu(roomWith([]), moves))).toHaveLength(5);
  });

  it("adds the edit entries after a separator", () => {
    const { items } = build(roomWith([["n", "8"]]));
    expect(labels(items).slice(5)).toEqual([
      "Change exit destination",
      "Ignore exit mismatches here",
      "Delete exit",
      "Delete room...",
    ]);
    expect(find(items, "Change exit destination").separatorBefore).toBe(true);
  });

  it("labels each exit with its destination, or unexplored", () => {
    const { items } = build(
      roomWith([
        ["n", "8"],
        ["e", "-1"],
      ]),
    );
    expect(labels(children(find(items, "Change exit destination")))).toEqual([
      "n -> 8",
      "e -> unexplored",
    ]);
  });

  it("merges a repeated direction", () => {
    const { items } = build(
      roomWith([
        ["n", "8"],
        ["n", "9"],
      ]),
    );
    expect(labels(children(find(items, "Delete exit")))).toEqual(["n -> 8"]);
  });

  it("sends each exit entry's request through its handler with the room and direction", () => {
    const room = roomWith([
      ["n", "8"],
      ["cave", "3"],
    ]);
    const { items, handlers } = build(room);
    leaf(children(find(items, "Change exit destination"))[0] as MenuItem).select();
    expect(handlers.changeExit).toHaveBeenCalledWith(room, "n");
    leaf(children(find(items, "Rename custom exit"))[0] as MenuItem).select();
    expect(handlers.renameExit).toHaveBeenCalledWith(room, "cave");
    leaf(children(find(items, "Delete exit"))[1] as MenuItem).select();
    expect(handlers.deleteExit).toHaveBeenCalledWith(room, "cave");
    leaf(find(items, "Delete room...")).select();
    expect(handlers.purge).toHaveBeenCalledWith(room);
  });

  it("lists only custom exits for a rename, and has no entry when there are none", () => {
    const plain = [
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
    ];
    const none = build(roomWith(plain.map((dir) => [dir, "1"])));
    expect(labels(none.items)).not.toContain("Rename custom exit");
    const some = build(
      roomWith([
        ["n", "1"],
        ["cave", "2"],
        ["enter door", "3"],
      ]),
    );
    expect(labels(children(find(some.items, "Rename custom exit")))).toEqual([
      "cave -> 2",
      "enter door -> 3",
    ]);
  });

  it("toggles ignoring mismatches to the opposite of the room's flag", () => {
    const off = build(roomWith([]));
    const offItem = leaf(find(off.items, "Ignore exit mismatches here"));
    expect(offItem.checked).toBe(false);
    offItem.select();
    expect(off.handlers.ignoreExits).toHaveBeenCalledWith(expect.anything(), true);
    const on = build(roomWith([], ["ignoreexits"]));
    const onItem = leaf(find(on.items, "Ignore exit mismatches here"));
    expect(onItem.checked).toBe(true);
    onItem.select();
    expect(on.handlers.ignoreExits).toHaveBeenCalledWith(expect.anything(), false);
  });

  it("disables the exit submenus for a room without exits", () => {
    const { items } = build(roomWith([]));
    for (const label of ["Change exit destination", "Delete exit"]) {
      expect(find(items, label).disabled).toBe(true);
    }
  });
});

describe("roomMenu plugin actions", () => {
  it("lists them after a separator, labelled by the proxy, and runs them", () => {
    const room = roomWith([["n", "8"]]);
    const setsign = action("setsign", "Set sign");
    const { items, handlers } = build(room, [setsign, action("clearsign", "Clear sign")]);
    expect(labels(items).slice(-2)).toEqual(["Set sign", "Clear sign"]);
    expect(find(items, "Set sign").separatorBefore).toBe(true);
    expect(find(items, "Clear sign").separatorBefore).toBe(false);
    leaf(find(items, "Set sign")).select();
    expect(handlers.action).toHaveBeenCalledWith(room, setsign);
  });

  it("disables an action with an exit argument in a room without exits", () => {
    const { items } = build(roomWith([]), [action("a", "Needs exit", true), action("b", "Free")]);
    expect(find(items, "Needs exit").disabled).toBe(true);
    expect(find(items, "Free").disabled).toBe(false);
  });

  it("keeps duplicate labels, telling them apart by the action name and then a counter", () => {
    const { items } = build(roomWith([]), [
      action("one", "Same"),
      action("two", "Same"),
      action("two", "Same"),
      action("x", "Same"),
    ]);
    const shown = labels(items).slice(-4);
    expect(shown).toEqual(["Same", "Same (two)", "Same (2)", "Same (x)"]);
  });

  it("keeps a label equal to a built-in one", () => {
    const { items } = build(roomWith([]), [
      action("halt", "Stop"),
      action("del", "Delete room..."),
    ]);
    const all = labels(items);
    expect(all).toContain("Stop (halt)");
    expect(all).toContain("Delete room... (del)");
    expect(new Set(all).size).toBe(all.length);
  });

  it("cuts a very long label and keeps its action", () => {
    const long = "L".repeat(500);
    const { items } = build(roomWith([]), [action("a", long), action("b", long)]);
    const shown = labels(items).slice(-2);
    expect(shown[0]).toHaveLength(60);
    expect(shown[1]?.length).toBeLessThan(100);
    expect(new Set(shown).size).toBe(2);
  });

  it("keeps exits named __proto__ and constructor, and one with a very long name", () => {
    const { items } = build(
      roomWith([
        ["__proto__", "1"],
        ["constructor", "2"],
        ["x".repeat(300), "3"],
        ["x".repeat(300) + "y", "4"],
      ]),
    );
    const shown = labels(children(find(items, "Delete exit")));
    expect(shown.slice(0, 2)).toEqual(["__proto__ -> 1", "constructor -> 2"]);
    expect(shown).toHaveLength(4);
    expect(new Set(shown).size).toBe(4);
  });
});
