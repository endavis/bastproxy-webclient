import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LocalMap from "./LocalMap.svelte";
import { parseLocalMap, type LocalMapData } from "./localMap";
import { pageVisits, RECENT_MS } from "./visits";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function build(rooms: unknown[], extra: Record<string, unknown> = {}): LocalMapData {
  const map = parseLocalMap({
    uid: "m1",
    colors: { road: "#336699" },
    area: { uid: "market", name: "Market Square" },
    areas: { market: "Market Square" },
    rooms,
    ...extra,
  });
  if (map === null) throw new Error("not a map");
  return map;
}

const room = (uid: string, x: number, extra: Record<string, unknown> = {}): unknown => ({
  uid,
  name: `Room ${uid}`,
  area: "market",
  terrain: "road",
  pos: { x, y: 0, z: 0 },
  exits: [],
  ...extra,
});

function render(map: LocalMapData): void {
  app = mount(LocalMap, { target, props: { map } });
  flushSync();
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  vi.useRealTimers();
});

describe("LocalMap.svelte details", () => {
  it("shows the heading, and a room list for screen readers", () => {
    render(build([room("m1", 0), room("m2", 1)]));
    expect(target.querySelector(".heading")?.textContent).toBe("Room m1 · Market Square · m1");
    const items = [...target.querySelectorAll("ul.rooms-list li")].map((li) => li.textContent);
    expect(items).toHaveLength(2);
    expect(items[0]).toContain("m1 Room m1; Area: Market Square");
  });

  it("shows neither for an older proxy", () => {
    const old = parseLocalMap({ uid: "m1", rooms: [room("m1", 0)] });
    if (old === null) throw new Error("not a map");
    render(old);
    expect(target.querySelector(".heading")).toBeNull();
    expect(target.querySelector("ul")).toBeNull();
  });

  it("gives each room one box, its uid and the long tooltip", () => {
    render(build([room("m1", 0, { note: "Mind the step." }), room("m2", 1)]));
    const first = target.querySelector("g.room");
    expect(first?.getAttribute("data-uid")).toBe("m1");
    expect(first?.querySelectorAll("rect")).toHaveLength(1);
    expect(first?.querySelector("title")?.textContent).toContain("Note: Mind the step.");
  });

  it("draws a ring outside the box of a PK room's other frames", () => {
    render(
      build([
        room("m1", 0, { details: "details: pk", flags: ["norecall"], note: "x" }),
        room("m2", 1),
      ]),
    );
    const rings = [...target.querySelectorAll("rect.ring")];
    expect(rings.map((ring) => [...ring.classList].slice(0, 2).join(" "))).toEqual([
      "ring pk",
      "ring norecall",
      "ring note",
    ]);
    expect(rings[0]?.getAttribute("stroke-width")).toBe("3");
    expect(target.querySelector("g.room rect")?.classList.contains("frame-current")).toBe(true);
    expect(target.querySelector("g.room rect")?.getAttribute("rx")).toBe("0");
  });

  it("rounds a room outside the area and fills a shop", () => {
    render(build([room("m1", 0), room("m2", 1, { area: "docks", kind: "shop" })]));
    const box = target.querySelectorAll("g.room rect")[1];
    expect(box?.getAttribute("rx")).toBe("12");
    expect(box?.getAttribute("fill")).toBe("#ffad2f");
  });

  it("draws arrowheads and a locked line", () => {
    render(
      build([
        room("m1", 0, { exits: [{ dir: "e", touid: "m2", locked: true, one_way: true }] }),
        room("m2", 1),
      ]),
    );
    expect(target.querySelector("line.link.locked")).not.toBeNull();
    expect(target.querySelector("polygon.arrow.locked")?.getAttribute("points")).toBe(
      "72,0 64,4 64,-4",
    );
  });

  it("uses no inline style and no html injection", () => {
    render(build([room("m1", 0, { name: "<b>x</b>", note: "<img src=x>" })]));
    expect(target.querySelector("[style]")).toBeNull();
    expect(target.querySelector("b, img")).toBeNull();
    expect(target.querySelector("text.name")?.textContent).toBe("<b>x</b>");
  });

  it("thickens the line between recent rooms and thins it with the clock", () => {
    vi.useFakeTimers();
    pageVisits.seen("vis-a");
    pageVisits.seen("vis-b");
    pageVisits.seen("vis-c");
    render(
      build(
        [
          room("vis-a", 0, { exits: [{ dir: "e", touid: "vis-b" }] }),
          room("vis-b", 1, { exits: [{ dir: "e", touid: "vis-c" }] }),
          room("vis-c", 2),
        ],
        { uid: "vis-c" },
      ),
    );
    const classes = (): boolean[] =>
      [...target.querySelectorAll("line.link")].map((line) => line.classList.contains("recent"));
    expect(classes()).toEqual([true, true]);
    vi.advanceTimersByTime(RECENT_MS + 1000);
    flushSync();
    // The room the character is in stays recent, but the line to it needs both ends.
    expect(classes()).toEqual([false, false]);
    pageVisits.stop();
  });
});
