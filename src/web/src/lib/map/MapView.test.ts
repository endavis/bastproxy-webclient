import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LocalMap from "./LocalMap.svelte";
import { parseLocalMap, type LocalMapData } from "./localMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function build(): LocalMapData {
  const built = parseLocalMap({
    uid: "1",
    colors: { road: "#336699" },
    rooms: [
      {
        uid: "1",
        name: "Square",
        terrain: "road",
        pos: { x: 0, y: 0, z: 0 },
        markers: ["!"],
        exits: [{ dir: "e", touid: "2", unexplored: false }],
      },
      { uid: "2", name: "Lane", terrain: "road", pos: { x: 1, y: 0, z: 0 }, exits: [] },
    ],
  });
  if (built === null) throw new Error("not a map");
  return built;
}
const map = build();

function render(selected?: string | null): void {
  app = mount(LocalMap, {
    target,
    props: { map, ...(selected === undefined ? {} : { selected }) },
  });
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
  vi.unstubAllGlobals();
});

describe("LocalMap.svelte", () => {
  it("draws the rooms, the link and the text", () => {
    render();
    expect(target.querySelectorAll("g.room")).toHaveLength(2);
    expect(target.querySelector("g.room.current")).not.toBeNull();
    expect(target.querySelectorAll("line.link")).toHaveLength(1);
    expect(target.querySelector("g.room title")?.textContent).toBe("1 Square");
    expect(target.querySelector("text.uid")?.textContent).toBe("1");
    expect(target.querySelector("text.markers")?.textContent).toBe("!");
    expect(target.querySelector("text.name")?.textContent).toBe("Square");
    expect(target.querySelector("g.room rect")?.getAttribute("fill")).toBe("#336699");
  });

  it("has a default viewBox centred on the origin before it is measured", () => {
    render();
    expect(target.querySelector("svg")?.getAttribute("viewBox")).toBe("-200 -150 400 300");
  });

  it("follows a resize and disconnects its observer", async () => {
    let callback: (() => void) | undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          callback = cb;
        }
        observe(): void {}
        disconnect = disconnect;
      },
    );
    render();
    await tick();
    const box = target.querySelector<HTMLElement>(".map");
    if (!box) throw new Error("no map");
    Object.defineProperty(box, "clientWidth", { configurable: true, value: 600 });
    Object.defineProperty(box, "clientHeight", { configurable: true, value: 400 });
    callback?.();
    flushSync();
    expect(target.querySelector("svg")?.getAttribute("viewBox")).toBe("-300 -200 600 400");
    if (app) void unmount(app);
    app = undefined;
    expect(disconnect).toHaveBeenCalled();
  });

  it("names each room's uid on its group", () => {
    render();
    const uids = [...target.querySelectorAll("g.room")].map((room) =>
      room.getAttribute("data-uid"),
    );
    expect(uids).toEqual(["1", "2"]);
  });

  it("marks the selected room only", () => {
    render("2");
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("2");
    expect(target.querySelectorAll("g.room.selected")).toHaveLength(1);
  });

  it("marks no room when nothing is selected", () => {
    render();
    expect(target.querySelector("g.room.selected")).toBeNull();
    if (app) void unmount(app);
    target.replaceChildren();
    render(null);
    expect(target.querySelector("g.room.selected")).toBeNull();
  });
});
