import { flushSync, mount, unmount } from "svelte";
import { writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseLocalMap } from "./localMap";
import RoomMap from "./RoomMap.svelte";
import { key, proxy, rightClick, settle, tap, type RequestMock } from "./testing/roomMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let request: RequestMock;

// A map from a proxy that sends the area and note: the tips have many lines, a room with a note
// has an outline drawn outside its box, in a rect of its own.
function detailedMap(): NonNullable<ReturnType<typeof parseLocalMap>> {
  const built = parseLocalMap({
    uid: "1",
    area: { uid: "town", name: "Town" },
    areas: { town: "Town" },
    colors: { road: "#336699" },
    rooms: [
      {
        uid: "1",
        name: "Square",
        area: "town",
        terrain: "road",
        pos: { x: 0, y: 0, z: 0 },
        note: "Meet here",
        details: "owner: Brenna",
        exits: [{ dir: "e", touid: "2", unexplored: false }],
      },
      {
        uid: "2",
        name: "Lane",
        area: "town",
        terrain: "road",
        pos: { x: 1, y: 0, z: 0 },
        exits: [],
      },
    ],
  });
  if (built === null) throw new Error("not a map");
  return built;
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
  request = proxy();
  app = mount(RoomMap, {
    target,
    props: { map: detailedMap(), source: { request, state: writable({ viewOnly: false }) } },
  });
  flushSync();
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  document.querySelectorAll('[role="menu"]').forEach((menu) => {
    menu.remove();
  });
});

const ring = (): Element => {
  const found = target.querySelector("rect.ring");
  if (!found) throw new Error("no ring");
  return found;
};

describe("RoomMap on a detailed map", () => {
  it("counts a click on a room's outline as a click on the room", async () => {
    expect(ring().getAttribute("data-uid")).toBe("1");
    await tap(ring());
    expect(request).toHaveBeenCalledWith("client.mapper.goto", { uid: "1" });
  });

  it("opens the room's menu from a right-click on its outline", async () => {
    await rightClick(ring());
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    expect(request).toHaveBeenCalledWith("client.mapper.actions", { uid: "1" });
  });

  it("announces only the number and name of the room the cursor moves to", async () => {
    const surface = target.querySelector<HTMLElement>('[role="application"]');
    if (!surface) throw new Error("no surface");
    surface.focus();
    await key(surface, "ArrowRight");
    await settle();
    expect(target.querySelector('[aria-live="polite"]')?.textContent).toBe("2 Lane");
    await key(surface, "Home");
    expect(target.querySelector('[aria-live="polite"]')?.textContent).toBe("1 Square");
  });
});
