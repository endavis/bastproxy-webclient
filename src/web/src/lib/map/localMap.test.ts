import { describe, expect, it } from "vitest";

import {
  drawLocalMap,
  LOCAL_MAP_TOPIC,
  parseLocalMap,
  viewBox,
  withLocalMapHints,
  type LocalMapData,
} from "./localMap";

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

const exit = (dir: string, touid: string, unexplored = false): Record<string, unknown> => ({
  dir,
  touid,
  unexplored,
});

function parsed(rooms: unknown[], colors: Record<string, unknown> = {}): LocalMapData {
  const map = parseLocalMap({ uid: "1", depth: 10, layout: "stored", colors, rooms });
  if (map === null) throw new Error("not a map");
  return map;
}

describe("parseLocalMap", () => {
  it.each([null, 5, "x", [], {}, { uid: "1" }, { uid: "", rooms: [] }, { uid: 1, rooms: [] }])(
    "is null for %j",
    (data) => {
      expect(parseLocalMap(data)).toBeNull();
    },
  );

  it("reads a well formed map", () => {
    const map = parsed([room("1", 0, 0)], { road: "#ABC" });
    expect(map.uid).toBe("1");
    expect(map.rooms).toHaveLength(1);
    expect(map.colors).toEqual({ road: "#aabbcc" });
  });

  it("drops malformed rooms, exits, markers and colours", () => {
    const map = parsed(
      [
        room("1", 0, 0, {
          exits: [exit("n", "2"), { dir: 5 }, "x", { dir: "s" }],
          markers: ["!", 4],
          flags: "no",
        }),
        room("1", 3, 3),
        { uid: "2" },
        { uid: "3", pos: { x: "a", y: 0, z: 0 } },
        { uid: "", pos: { x: 0, y: 0, z: 0 } },
        "x",
      ],
      { road: "#12", bad: 3, ok: "#123456" },
    );
    expect(map.rooms.map((r) => r.uid)).toEqual(["1"]);
    expect(map.rooms[0]?.exits).toHaveLength(1);
    expect(map.rooms[0]?.markers).toEqual(["!"]);
    expect(map.rooms[0]?.flags).toEqual([]);
    expect(map.colors).toEqual({ ok: "#123456" });
  });

  it("treats a missing colors map as empty", () => {
    expect(parseLocalMap({ uid: "1", rooms: [] })?.colors).toEqual({});
  });
});

describe("drawLocalMap rooms", () => {
  it("places a box at pos times the pitch, filled from colors", () => {
    const drawn = drawLocalMap(parsed([room("1", 0, 0), room("2", 1, -1)], { road: "#336699" }));
    const second = drawn.rooms[1];
    expect(second).toMatchObject({ cx: 88, cy: -88, x: 72, y: -104, fill: "#336699" });
    expect(second?.ink).toBe("#ffffff");
  });

  it("falls back to #222222 for a terrain colors lacks", () => {
    const drawn = drawLocalMap(parsed([room("1", 0, 0, { terrain: "lava" })], { road: "#336699" }));
    expect(drawn.rooms[0]?.fill).toBe("#222222");
  });

  it("cuts long text and builds the tip", () => {
    const drawn = drawLocalMap(
      parsed([
        room("123456789", 0, 0, {
          name: "A very long room name",
          markers: ["ab", "cd", "ef"],
        }),
      ]),
    );
    expect(drawn.rooms[0]).toMatchObject({
      number: "1234…",
      name: "A very long r…",
      markers: "abcd…",
      tip: "123456789 A very long room name",
    });
  });

  it("marks the current room and the flags", () => {
    const drawn = drawLocalMap(
      parsed([
        room("1", 0, 0),
        room("2", 1, 0, { flags: ["noportal", "norecall"] }),
        room("3", 2, 0),
      ]),
    );
    expect(drawn.rooms.map((r) => r.classes)).toEqual(["current", "noportal norecall", ""]);
  });

  it("draws only the character's level", () => {
    const drawn = drawLocalMap(
      parsed([room("1", 0, 0), room("2", 0, 0, { pos: { x: 0, y: 0, z: 1 } })]),
    );
    expect(drawn.rooms.map((r) => r.uid)).toEqual(["1"]);
  });
});

describe("drawLocalMap exits", () => {
  it("draws one link per pair of rooms and skips self loops", () => {
    const drawn = drawLocalMap(
      parsed([
        room("1", 0, 0, { exits: [exit("e", "2"), exit("n", "1")] }),
        room("2", 1, 0, { exits: [exit("w", "1")] }),
      ]),
    );
    expect(drawn.links).toEqual([{ cls: "link", x1: 0, y1: 0, x2: 88, y2: 0 }]);
    expect(drawn.stubs).toEqual([]);
  });

  it("draws an unexplored exit as a dashed stub and flags the room", () => {
    const drawn = drawLocalMap(
      parsed([room("1", 0, 0, { exits: [exit("n", "-1", true), exit("se", "-1")] })]),
    );
    expect(drawn.stubs).toEqual([
      { cls: "unexplored-stub", x1: 0, y1: -16, x2: 0, y2: -34 },
      { cls: "unexplored-stub", x1: 16, y1: 16, x2: 34, y2: 34 },
    ]);
    expect(drawn.rooms[0]?.classes).toBe("current unexplored");
  });

  it("marks an unexplored up exit", () => {
    const drawn = drawLocalMap(parsed([room("1", 0, 0, { exits: [exit("u", "-1", true)] })]));
    expect(drawn.marks).toEqual([{ cls: "updown unexplored", x: 4, y: -18, text: "▲" }]);
  });

  it("draws an exit to a room outside the map as a stub, mark or circle", () => {
    const drawn = drawLocalMap(
      parsed([
        room("1", 0, 0, {
          exits: [exit("w", "9"), exit("d", "9"), exit("enter", "9")],
        }),
      ]),
    );
    expect(drawn.stubs).toEqual([{ cls: "leaves", x1: -16, y1: 0, x2: -34, y2: 0 }]);
    expect(drawn.marks).toEqual([
      { cls: "updown leaves", x: 4, y: -18, text: "▼" },
      { cls: "leaves", x: 16, y: -16, text: "" },
    ]);
  });

  it("marks exits to another level with up and down marks", () => {
    const drawn = drawLocalMap(
      parsed([
        room("1", 0, 0, { exits: [exit("u", "2"), exit("d", "3")] }),
        room("2", 0, 0, { pos: { x: 0, y: 0, z: 1 } }),
        room("3", 0, 0, { pos: { x: 0, y: 0, z: -1 } }),
      ]),
    );
    expect(drawn.marks.map((m) => m.text)).toEqual(["▲", "▼"]);
    expect(drawn.marks[0]).toMatchObject({ cls: "updown", x: -16, y: -18 });
    expect(drawn.links).toEqual([]);
  });
});

describe("viewBox", () => {
  it("centres the origin", () => {
    expect(viewBox(300, 200)).toBe("-150 -100 300 200");
  });

  it("uses a default size before the window is measured", () => {
    expect(viewBox(0, 0)).toBe("-200 -150 400 300");
  });
});

describe("withLocalMapHints", () => {
  it("adds the title", () => {
    expect(withLocalMapHints({ a: { title: "A" } })).toEqual({
      a: { title: "A" },
      [LOCAL_MAP_TOPIC]: { title: "Local Map" },
    });
  });

  it("lets the proxy's hints win key by key", () => {
    expect(
      withLocalMapHints({ [LOCAL_MAP_TOPIC]: { title: "Mine", open_on_change: true } })[
        LOCAL_MAP_TOPIC
      ],
    ).toEqual({ title: "Mine", open_on_change: true });
    expect(
      withLocalMapHints({ [LOCAL_MAP_TOPIC]: { open_on_change: true } })[LOCAL_MAP_TOPIC],
    ).toEqual({
      title: "Local Map",
      open_on_change: true,
    });
  });
});

describe("drawLocalMap with exits named like Object.prototype members", () => {
  it("draws them as plain exits without a compass direction", () => {
    const map = parseLocalMap({
      uid: "1",
      colors: {},
      rooms: [
        {
          uid: "1",
          name: "Odd",
          terrain: "",
          pos: { x: 0, y: 0, z: 0 },
          exits: [
            { dir: "__proto__", touid: "9" },
            { dir: "constructor", touid: "-1", unexplored: true },
            { dir: "toString", touid: "8" },
          ],
        },
      ],
    });
    expect(map).not.toBeNull();
    if (map !== null) expect(() => drawLocalMap(map)).not.toThrow();
  });
});
