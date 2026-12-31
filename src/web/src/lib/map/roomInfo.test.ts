import { describe, expect, it } from "vitest";

import stylesheet from "./LocalMap.svelte?raw";
import { contrastRatio, pickText } from "../view/contrast";
import { parseLocalMap } from "./localMap";
import { cut, isPkRoom, kindFill, LINE_COLORS, mapHeading, roomTip } from "./roomInfo";

function made(extra: Record<string, unknown>): ReturnType<typeof parseLocalMap> {
  return parseLocalMap({
    uid: "1",
    area: { uid: "market", name: "Market Square" },
    areas: { market: "Market Square" },
    rooms: [
      {
        uid: "1",
        name: "Fountain",
        area: "market",
        terrain: "city",
        pos: { x: 0, y: 0, z: 0 },
        exits: [
          { dir: "n", touid: "2", unexplored: false },
          { dir: "e", touid: "-1", unexplored: true },
          { dir: "down", touid: "3", unexplored: false, has_requirement: true, locked: true },
          { dir: "w", touid: "2", unexplored: false, has_requirement: true, one_way: true },
        ],
        flags: ["norecall"],
        markers: ["!", "?"],
        ...extra,
      },
      { uid: "2", name: "Armoury", pos: { x: 0, y: -1, z: 0 } },
    ],
  });
}

describe("isPkRoom", () => {
  it.each([
    ["details: pk", true],
    ["details: pk,safe", true],
    ["owner: Brenna\ndetails: safe, pk ,shop", true],
    ["Details:PK", true],
    ["details: pkish", false],
    ["details: nopk", false],
    ["details: safe", false],
    ["details: ", false],
    ["owner: pk", false],
    ["notdetails: pk", false],
    ["pk", false],
    ["", false],
  ])("%j is %s", (details, expected) => {
    expect(isPkRoom(details)).toBe(expected);
  });
});

describe("kindFill", () => {
  it.each(["shop", "healer", "guild", "trainer", "questor", "bank", "safe", " Shop "])(
    "knows %j and its ink reads at 4.5:1",
    (kind) => {
      const fill = kindFill(kind);
      expect(fill).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrastRatio(pickText(fill as string), fill as string)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(["", "tavern", "constructor", "__proto__", "toString"])("has no fill for %j", (kind) => {
    expect(kindFill(kind)).toBeNull();
  });

  it("gives every kind a fill, healer and trainer sharing one", () => {
    const fills = ["shop", "healer", "guild", "trainer", "questor", "bank", "safe"].map(kindFill);
    expect(new Set(fills).size).toBe(6);
  });
});

describe("line colours", () => {
  it.each(Object.entries(LINE_COLORS))("%s reaches 3:1 on black and on white", (_name, colour) => {
    expect(contrastRatio(colour, "#000000")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(colour, "#ffffff")).toBeGreaterThanOrEqual(3);
  });

  it("is the colour the stylesheet paints", () => {
    for (const colour of Object.values(LINE_COLORS)) expect(stylesheet).toContain(colour);
  });
});

describe("roomTip", () => {
  it("lists every fact of the room, one per line", () => {
    const map = made({ kind: "shop", details: "owner: Brenna", note: "Buy a sword." });
    const room = map?.rooms[0];
    if (room === undefined) throw new Error("no room");
    const names = new Map([["2", "Armoury"]]);
    expect(roomTip(room, { areaName: "Market Square", names }).split("\n")).toEqual([
      "1 Fountain",
      "Area: Market Square",
      "Terrain: city",
      "Kind: shop",
      "Exits: n to 2 Armoury, e to unexplored, down to 3 (locked), w to 2 Armoury (has a requirement, one way)",
      "Flags: norecall",
      "Markers: ! ?",
      "Details: owner: Brenna",
      "Note: Buy a sword.",
    ]);
  });

  it("leaves out what the room lacks and falls back to the area uid", () => {
    const map = parseLocalMap({
      uid: "1",
      areas: {},
      rooms: [{ uid: "1", pos: { x: 0, y: 0, z: 0 }, area: "market" }],
    });
    const room = map?.rooms[0];
    if (room === undefined) throw new Error("no room");
    expect(roomTip(room, { areaName: "", names: new Map() })).toBe("1\nArea: market");
  });

  it("is bounded however much the proxy sends", () => {
    const long = "x".repeat(5000);
    const exits = Array.from({ length: 60 }, (_, i) => ({ dir: `d${i}`, touid: `${i}` }));
    const map = made({ name: long, note: long, details: long, kind: long, exits, flags: [long] });
    const room = map?.rooms[0];
    if (room === undefined) throw new Error("no room");
    const tip = roomTip(room, { areaName: long, names: new Map() });
    expect(tip.length).toBeLessThanOrEqual(1500);
    expect(tip).toContain("…");
  });

  it("shows how many exits it left out", () => {
    const exits = Array.from({ length: 25 }, (_, i) => ({ dir: `d${i}`, touid: `${i}` }));
    const room = made({ exits })?.rooms[0];
    if (room === undefined) throw new Error("no room");
    expect(roomTip(room, { areaName: "", names: new Map() })).toContain(", 5 more");
  });
});

describe("mapHeading", () => {
  it("joins the room, the area and the number", () => {
    const room = made({})?.rooms[0];
    expect(mapHeading(room, "Market Square")).toBe("Fountain · Market Square · 1");
    expect(mapHeading(room, "")).toBe("Fountain · 1");
    expect(mapHeading(undefined, "x")).toBe("");
  });
});

describe("cut", () => {
  it("keeps short text and ends a long one with an ellipsis", () => {
    expect(cut("abc", 3)).toBe("abc");
    expect(cut("abcd", 3)).toBe("ab…");
  });
});
