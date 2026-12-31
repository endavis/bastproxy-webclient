import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LocalMap from "./LocalMap.svelte";
import { parseLocalMap, type LocalMapData } from "./localMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

interface Handle {
  isMoved: () => boolean;
  panBy: (dx: number, dy: number) => void;
}

function build(current: string, rooms: [string, number, string][]): LocalMapData {
  const built = parseLocalMap({
    uid: current,
    colors: { road: "#336699" },
    area: { uid: rooms.find(([uid]) => uid === current)?.[2] ?? "", name: "Area" },
    rooms: rooms.map(([uid, x, area]) => ({
      uid,
      name: `Room ${uid}`,
      terrain: "road",
      area,
      pos: { x, y: 0, z: 0 },
      exits: [],
    })),
  });
  if (built === null) throw new Error("not a map");
  return built;
}

function mountMap(read: () => LocalMapData): Handle {
  app = mount(LocalMap, {
    target,
    props: {
      get map() {
        return read();
      },
    },
  });
  flushSync();
  return app as unknown as Handle;
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
  // A measured window, 400 by 300, and a motion setting that makes the glide a jump.
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300);
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("LocalMap when the map updates", () => {
  it("keeps the pan when the character moves a room inside the same area", () => {
    let map = $state(
      build("1", [
        ["1", 0, "a"],
        ["2", 1, "a"],
      ]),
    );
    const handle = mountMap(() => map);
    handle.panBy(60, 0);
    map = build("2", [
      ["1", 0, "a"],
      ["2", 1, "a"],
    ]);
    flushSync();
    expect(handle.isMoved()).toBe(true);
  });

  it("brings the map back when the character enters another area", () => {
    let map = $state(
      build("1", [
        ["1", 0, "a"],
        ["2", 1, "b"],
      ]),
    );
    const handle = mountMap(() => map);
    handle.panBy(60, 0);
    flushSync();
    expect(handle.isMoved()).toBe(true);
    map = build("2", [
      ["1", 0, "a"],
      ["2", 1, "b"],
    ]);
    flushSync();
    expect(handle.isMoved()).toBe(false);
  });

  it("does not move a map that was never moved when the area changes", () => {
    let map = $state(build("1", [["1", 0, "a"]]));
    const handle = mountMap(() => map);
    map = build("1", [["1", 0, "b"]]);
    flushSync();
    expect(handle.isMoved()).toBe(false);
  });

  it("brings the map back when an update leaves no room in view", () => {
    let map = $state(
      build("1", [
        ["1", 0, "a"],
        ["2", 1, "a"],
      ]),
    );
    const handle = mountMap(() => map);
    // Room 1 is off the left edge; only room 2 is whole in the window.
    handle.panBy(-250, 0);
    flushSync();
    expect(handle.isMoved()).toBe(true);
    map = build("1", [["1", 0, "a"]]);
    flushSync();
    expect(handle.isMoved()).toBe(false);
  });
});
