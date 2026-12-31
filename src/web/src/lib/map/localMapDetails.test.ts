import { describe, expect, it } from "vitest";

import { drawLocalMap, parseLocalMap, type LocalMapData } from "./localMap";

const room = (
  uid: string,
  x: number,
  y: number,
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  uid,
  name: `Room ${uid}`,
  terrain: "road",
  pos: { x, y, z: 0 },
  flags: [],
  markers: [],
  exits: [],
  ...extra,
});

const exit = (
  dir: string,
  touid: string,
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({ dir, touid, unexplored: false, ...extra });

const NEW_KEYS = {
  area: { uid: "market", name: "Market Square" },
  areas: { market: "Market Square", docks: "The Docks" },
};

/** A map from a proxy that sends the area keys. */
function detailed(rooms: unknown[], extra: Record<string, unknown> = {}): LocalMapData {
  const map = parseLocalMap({
    uid: "1",
    colors: { road: "#336699" },
    rooms,
    ...NEW_KEYS,
    ...extra,
  });
  if (map === null) throw new Error("not a map");
  return map;
}

/** The same rooms from an older proxy: none of the area keys. */
function older(rooms: unknown[]): LocalMapData {
  const map = parseLocalMap({ uid: "1", colors: { road: "#336699" }, rooms });
  if (map === null) throw new Error("not a map");
  return map;
}

function only<T>(items: T[]): T {
  expect(items).toHaveLength(1);
  return items[0] as T;
}

describe("parseLocalMap new keys", () => {
  it("reads the area keys and marks the map detailed", () => {
    const map = detailed([room("1", 0, 0, { area: "market" })]);
    expect(map.detailed).toBe(true);
    expect(map.area).toEqual({ uid: "market", name: "Market Square" });
    expect(map.areas.get("docks")).toBe("The Docks");
    expect(map.rooms[0]?.area).toBe("market");
  });

  it("is detailed with only a null area, and not without either key", () => {
    expect(parseLocalMap({ uid: "1", rooms: [], area: null })?.detailed).toBe(true);
    expect(parseLocalMap({ uid: "1", rooms: [], areas: {} })?.detailed).toBe(true);
    const plain = parseLocalMap({ uid: "1", rooms: [] });
    expect(plain?.detailed).toBe(false);
    expect(plain?.area).toBeNull();
    expect(plain?.areas.size).toBe(0);
  });

  it("does not take an inherited key for an area key", () => {
    expect(parseLocalMap({ uid: "1", rooms: [] })?.detailed).toBe(false);
  });

  it("reads the room note, details and kind, and the exit flags", () => {
    const map = detailed([
      room("1", 0, 0, {
        note: "Buy a sword.",
        details: "owner: Brenna",
        kind: "shop",
        exits: [
          exit("n", "2", { has_requirement: true, locked: true, one_way: true }),
          exit("s", "3"),
        ],
      }),
    ]);
    const [first, second] = map.rooms[0]?.exits ?? [];
    expect(map.rooms[0]).toMatchObject({
      note: "Buy a sword.",
      details: "owner: Brenna",
      kind: "shop",
    });
    expect(first).toMatchObject({ hasRequirement: true, locked: true, oneWay: true });
    expect(second).toMatchObject({ hasRequirement: false, locked: false, oneWay: false });
  });

  it("cuts a long note and details to 500 characters", () => {
    const map = detailed([room("1", 0, 0, { note: "n".repeat(900), details: "d".repeat(900) })]);
    expect(map.rooms[0]?.note).toHaveLength(500);
    expect(map.rooms[0]?.details).toHaveLength(500);
  });

  it("leaves out values of the wrong type", () => {
    const map = detailed(
      [
        room("1", 0, 0, {
          area: 5,
          note: 5,
          details: ["pk"],
          kind: { a: 1 },
          exits: [exit("n", "2", { locked: "true", one_way: 1, has_requirement: "yes" })],
        }),
      ],
      { area: "market", areas: { a: 1, b: "B", c: null } },
    );
    expect(map.rooms[0]).toMatchObject({ area: "", note: "", details: "", kind: "" });
    expect(map.rooms[0]?.exits[0]).toMatchObject({
      hasRequirement: false,
      locked: false,
      oneWay: false,
    });
    expect(map.area).toBeNull();
    expect([...map.areas]).toEqual([["b", "B"]]);
    expect(parseLocalMap({ uid: "1", rooms: [], area: { uid: "", name: "x" } })?.area).toBeNull();
    expect(parseLocalMap({ uid: "1", rooms: [], area: { uid: "a" } })?.area).toEqual({
      uid: "a",
      name: "",
    });
  });
});

describe("untrusted names", () => {
  it("does not take an inherited property for a colour, a vector or a kind", () => {
    const map = detailed([
      room("1", 0, 0, {
        terrain: "constructor",
        kind: "constructor",
        exits: [exit("constructor", "2"), exit("__proto__", "-1", { unexplored: true })],
      }),
      room("2", 1, 0, { terrain: "__proto__", kind: "toString" }),
    ]);
    const drawn = drawLocalMap(map);
    expect(drawn.rooms.map((r) => r.fill)).toEqual(["#222222", "#222222"]);
    // `constructor` is no compass exit: it is drawn as a plain link, and `__proto__` has no stub.
    expect(only(drawn.links)).toMatchObject({ cls: "link" });
    expect(drawn.stubs).toEqual([]);
  });
});

describe("room frames", () => {
  const frames = (map: LocalMapData): string[] => drawLocalMap(map).rooms.map((r) => r.frame);

  it("shows the first that applies: current, unexplored, PK, no recall, plain", () => {
    const map = detailed([
      room("1", 0, 0, { details: "details: pk", flags: ["norecall"] }),
      room("2", 1, 0, { exits: [exit("n", "-1", { unexplored: true })], details: "details: pk" }),
      room("3", 2, 0, { details: "details: pk", flags: ["norecall"] }),
      room("4", 3, 0, { flags: ["norecall"] }),
      room("5", 4, 0),
    ]);
    expect(frames(map)).toEqual(["current", "unexplored", "pk", "norecall", "plain"]);
  });

  it("keeps the room classes of before", () => {
    const map = detailed([room("1", 0, 0, { details: "details: pk", flags: ["noportal"] })]);
    expect(drawLocalMap(map).rooms[0]?.classes).toBe("current noportal");
  });

  it("puts what the box border does not show in rings, inside out: PK, no recall, note", () => {
    const map = detailed([
      room("1", 0, 0, { details: "details: pk", flags: ["norecall"], note: "x" }),
      room("2", 1, 0),
    ]);
    // The current room shows white; PK 3, no recall 1.5 and note 2 go around it.
    const drawn = drawLocalMap(map);
    expect(drawn.rings.map((ring) => ring.cls)).toEqual(["ring pk", "ring norecall", "ring note"]);
    expect(drawn.rings.map((ring) => [ring.size, ring.width])).toEqual([
      [32 + 3, 3],
      [32 + 6 + 1.5, 1.5],
      [32 + 9 + 2, 2],
    ]);
    expect(drawn.rings[0]).toMatchObject({ x: -17.5, y: -17.5 });
    expect(drawn.rooms[0]?.nameY).toBe(16 + 3 + 1.5 + 2 + 13);
  });

  it("shows a PK room as a red box with a green note ring", () => {
    const map = detailed([room("1", 0, 0), room("2", 1, 0, { details: "details: pk", note: "x" })]);
    const drawn = drawLocalMap(map);
    expect(drawn.rooms[1]?.frame).toBe("pk");
    expect(drawn.rings.map((ring) => ring.cls)).toEqual(["ring note"]);
    expect(drawn.rings[0]).toMatchObject({ size: 32 + 2, width: 2, x: 88 - 17, y: -17 });
  });

  it("has no ring for a room with none of them", () => {
    expect(drawLocalMap(detailed([room("1", 0, 0)])).rings).toEqual([]);
  });

  it("starts stubs and marks at the outer edge", () => {
    const map = detailed([
      room("1", 0, 0, {
        note: "x",
        exits: [exit("n", "-1", { unexplored: true }), exit("u", "-1", { unexplored: true })],
      }),
    ]);
    const drawn = drawLocalMap(map);
    expect(drawn.stubs).toEqual([{ cls: "unexplored-stub", x1: 0, y1: -18, x2: 0, y2: -36 }]);
    expect(drawn.marks[0]).toMatchObject({ y: -16 - 2 - 2 });
  });

  it("is a no-recall frame, and no ring, for an older proxy", () => {
    const map = older([room("1", 0, 0), room("2", 1, 0, { flags: ["norecall"], note: "x" })]);
    const drawn = drawLocalMap(map);
    expect(drawn.rooms[1]?.frame).toBe("norecall");
    // The note is data an older proxy never sends, but it is still drawn when it is there.
    expect(drawn.rings.map((ring) => ring.cls)).toEqual(["ring note"]);
    const both = drawLocalMap(
      older([room("1", 0, 0, { flags: ["norecall"], exits: [exit("n", "-1")] })]),
    );
    expect(both.rooms[0]?.frame).toBe("current");
    expect(both.rings).toEqual([]);
  });

  it("does not take a PK word of another detail for PK", () => {
    const map = detailed([room("1", 0, 0, { details: "owner: pk\ndetails: nopk" })]);
    expect(drawLocalMap(map).rooms[0]?.frame).toBe("current");
    expect(drawLocalMap(map).rings).toEqual([]);
  });
});

describe("kind fills", () => {
  it("fills a room of a known kind and keeps the terrain colour for the rest", () => {
    const map = detailed([
      room("1", 0, 0, { kind: "shop" }),
      room("2", 1, 0, { kind: "tavern" }),
      room("3", 2, 0),
    ]);
    const [shop, tavern, none] = drawLocalMap(map).rooms;
    expect(shop?.fill).toBe("#ffad2f");
    expect(shop?.ink).toBe("#000000");
    expect(tavern?.fill).toBe("#336699");
    expect(none?.fill).toBe("#336699");
  });
});

describe("areas", () => {
  it("rounds the corners of a room outside the current area", () => {
    const map = detailed([
      room("1", 0, 0, { area: "market" }),
      room("2", 1, 0, { area: "docks" }),
      room("3", 2, 0, { area: "" }),
      room("4", 3, 0),
    ]);
    expect(drawLocalMap(map).rooms.map((r) => r.rx)).toEqual([0, 12, 0, 0]);
  });

  it("rounds nothing when the current area is not known", () => {
    const map = detailed(
      [room("1", 0, 0, { area: "market" }), room("2", 1, 0, { area: "docks" })],
      {
        area: null,
      },
    );
    expect(drawLocalMap(map).rooms.map((r) => r.rx)).toEqual([0, 0]);
  });

  it("rounds the rings too", () => {
    const map = detailed([
      room("1", 0, 0, { area: "market" }),
      room("2", 1, 0, { area: "docks", note: "x" }),
    ]);
    expect(drawLocalMap(map).rings[0]?.rx).toBe(12 + 1);
  });
});

describe("heading and tips", () => {
  it("names the room, the area and the number", () => {
    const map = detailed([room("1", 0, 0, { area: "market" })]);
    expect(drawLocalMap(map).heading).toBe("Room 1 · Market Square · 1");
  });

  it("falls back to the name of the current area", () => {
    const map = detailed([room("1", 0, 0, { area: "market" })], { areas: {} });
    expect(drawLocalMap(map).heading).toBe("Room 1 · Market Square · 1");
  });

  it("has a long tip and a one-line list entry", () => {
    const map = detailed([
      room("1", 0, 0, { area: "market", note: "Mind the step.", exits: [exit("e", "2")] }),
      room("2", 1, 0, { area: "docks" }),
    ]);
    const first = drawLocalMap(map).rooms[0];
    expect(first?.tip).toContain("Area: Market Square");
    expect(first?.tip).toContain("Exits: e to 2 Room 2");
    expect(first?.tip).toContain("Note: Mind the step.");
    expect(first?.line).not.toContain("\n");
    expect(first?.line).toContain("; Note: Mind the step.");
    expect(drawLocalMap(map).rooms[1]?.tip).toContain("Area: The Docks");
  });

  it("is the map of before for an older proxy: no heading, a short tip", () => {
    const drawn = drawLocalMap(older([room("1", 0, 0, { note: "x" })]));
    expect(drawn.heading).toBe("");
    expect(drawn.detailed).toBe(false);
    expect(drawn.rooms[0]?.tip).toBe("1 Room 1");
  });
});

describe("drawLocalMap exits", () => {
  const link = (map: LocalMapData, recent: string[] = []): ReturnType<typeof drawLocalMap> =>
    drawLocalMap(map, new Set(recent));

  it("draws a locked exit red and a one-way exit with an arrowhead at its target", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, { exits: [exit("e", "2", { locked: true, one_way: true })] }),
        room("2", 1, 0),
      ]),
    );
    expect(only(drawn.links).cls).toBe("link locked");
    expect(only(drawn.arrows)).toEqual({ cls: "arrow locked", points: "72,0 64,4 64,-4" });
  });

  it("splits a pair whose directions differ, each half coloured for its room", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, { exits: [exit("e", "2")] }),
        room("2", 1, 0, { exits: [exit("w", "1", { locked: true })] }),
      ]),
    );
    expect(drawn.links.map((l) => [l.cls, l.x1, l.x2])).toEqual([
      ["link", 0, 44],
      ["link locked", 44, 88],
    ]);
  });

  it("is locked only when every exit used is", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, {
          exits: [exit("e", "2", { locked: true }), exit("enter", "2")],
        }),
        room("2", 1, 0),
      ]),
    );
    expect(only(drawn.links).cls).toBe("link");
  });

  it.each([
    ["n", 0, -1],
    ["s", 0, 1],
    ["e", 1, 0],
    ["w", -1, 0],
    ["ne", 1, -1],
    ["nw", -1, -1],
    ["se", 1, 1],
    ["sw", -1, 1],
  ])("joins a room one cell away to the %s with a line", (dir, dx, dy) => {
    const drawn = link(detailed([room("1", 0, 0, { exits: [exit(dir, "2")] }), room("2", dx, dy)]));
    expect(only(drawn.links)).toMatchObject({ x2: dx * 88, y2: dy * 88 });
    expect(drawn.stubs).toEqual([]);
  });

  it("draws a stub both ways, naming the target, for a room two cells away with a gap", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, { exits: [exit("e", "2")] }),
        room("2", 2, 0, { exits: [exit("w", "1")] }),
      ]),
    );
    expect(drawn.links).toEqual([]);
    expect(drawn.stubs.map((s) => s.cls)).toEqual(["misfit", "misfit"]);
    expect(drawn.rooms[0]?.tip).toContain("e to 2 Room 2");
    expect(drawn.rooms[1]?.tip).toContain("w to 1 Room 1");
  });

  it("draws the line for the fitting direction and the stub for the other", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, { exits: [exit("n", "2")] }),
        room("2", 0, -1, { exits: [exit("e", "1")] }),
      ]),
    );
    expect(only(drawn.links)).toMatchObject({ x1: 0, y1: 0, x2: 0, y2: -88 });
    expect(drawn.stubs.map((s) => s.cls)).toEqual(["misfit"]);
    expect(drawn.stubs[0]).toMatchObject({ x1: 16, y1: -88 });
  });

  it("still draws the long line for an older proxy", () => {
    const drawn = link(older([room("1", 0, 0, { exits: [exit("e", "2")] }), room("2", 3, 0)]));
    expect(only(drawn.links)).toMatchObject({ x1: 0, x2: 264 });
    expect(drawn.stubs).toEqual([]);
  });

  it("draws a compass exit that does not fit as a dashed stub, with a lock and an arrowhead", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, {
          exits: [exit("n", "2"), exit("w", "1", { locked: true, one_way: true })],
        }),
        room("2", 1, 0),
      ]),
    );
    expect(drawn.stubs.map((s) => s.cls)).toEqual(["misfit", "misfit locked"]);
    expect(drawn.stubs[0]).toEqual({ cls: "misfit", x1: 0, y1: -16, x2: 0, y2: -34 });
    expect(drawn.arrows).toEqual([{ cls: "arrow misfit locked", points: "-34,0 -26,-4 -26,4" }]);
    expect(drawn.links).toEqual([]);
  });

  it("draws an exit to a room with another room between as a stub", () => {
    const drawn = link(
      detailed([room("1", 0, 0, { exits: [exit("e", "3")] }), room("2", 1, 0), room("3", 2, 0)]),
    );
    expect(drawn.stubs.map((s) => s.cls)).toEqual(["misfit"]);
    expect(drawn.links).toEqual([]);
  });

  it("keeps a misfit exit as a plain line, and a self loop as nothing, for an older proxy", () => {
    const drawn = link(
      older([room("1", 0, 0, { exits: [exit("n", "2"), exit("e", "1")] }), room("2", 5, 5)]),
    );
    expect(only(drawn.links)).toMatchObject({ cls: "link", x2: 440, y2: 440 });
    expect(drawn.stubs).toEqual([]);
  });

  it("draws a compass exit to its own room as a stub", () => {
    const drawn = link(detailed([room("1", 0, 0, { exits: [exit("e", "1")] })]));
    expect(drawn.stubs.map((s) => s.cls)).toEqual(["misfit"]);
  });

  it("keeps the line of an up, down or custom exit to a room on the level", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, { exits: [exit("u", "2"), exit("enter", "3")] }),
        room("2", 4, 4),
        room("3", 0, 2),
      ]),
    );
    expect(drawn.links).toHaveLength(2);
    expect(drawn.stubs).toEqual([]);
  });

  it("colours the stub and mark of a locked exit red and gives a one-way stub an arrowhead", () => {
    const drawn = link(
      detailed([
        room("1", 0, 0, {
          exits: [
            exit("w", "9", { locked: true, one_way: true }),
            exit("d", "9", { locked: true }),
            exit("enter", "9", { locked: true }),
            exit("u", "2", { locked: true }),
          ],
        }),
        room("2", 0, 0, { pos: { x: 0, y: 0, z: 1 } }),
      ]),
    );
    expect(drawn.stubs.map((s) => s.cls)).toEqual(["leaves locked"]);
    expect(drawn.arrows.map((a) => a.cls)).toEqual(["arrow leaves locked"]);
    expect(drawn.marks.map((m) => m.cls)).toEqual([
      "updown leaves locked",
      "leaves locked",
      "updown locked",
    ]);
  });

  it("makes the line between two recently visited rooms thick", () => {
    const rooms = [
      room("1", 0, 0, { exits: [exit("e", "2")] }),
      room("2", 1, 0, { exits: [exit("e", "3")] }),
      room("3", 2, 0),
    ];
    const drawn = link(detailed(rooms), ["1", "2"]);
    expect(drawn.links.map((l) => l.cls)).toEqual(["link recent", "link"]);
    expect(link(detailed(rooms), ["1", "3"]).links.map((l) => l.cls)).toEqual(["link", "link"]);
    expect(link(detailed(rooms)).links.map((l) => l.cls)).toEqual(["link", "link"]);
  });

  it("draws no thick line for an older proxy", () => {
    const drawn = link(older([room("1", 0, 0, { exits: [exit("e", "2")] }), room("2", 1, 0)]), [
      "1",
      "2",
    ]);
    expect(only(drawn.links).cls).toBe("link");
  });
});
