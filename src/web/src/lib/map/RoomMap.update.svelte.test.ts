import { flushSync, mount, unmount } from "svelte";
import { writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { stubDialog } from "../view/testing/promptHost";
import type { LocalMapData } from "./localMap";
import RoomMap from "./RoomMap.svelte";
import { buildMap, proxy, rightClick, roomShape, settle } from "./testing/roomMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;

beforeEach(() => {
  unstub = stubDialog();
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  unstub();
});

describe("RoomMap when the map updates", () => {
  it("keeps the room an open menu was opened on", async () => {
    let map: LocalMapData = $state(buildMap("1"));
    const request = proxy();
    app = mount(RoomMap, {
      target,
      props: {
        get map() {
          return map;
        },
        source: { request, state: writable({ viewOnly: false }) },
      },
    });
    flushSync();
    await rightClick(roomShape(target, "2"));
    // The character moves to room 2 and the map is redrawn around it.
    map = buildMap("2");
    flushSync();
    await settle();
    const first = document.querySelector<HTMLButtonElement>('[role="menuitem"]');
    first?.click();
    await settle();
    expect(request.mock.calls.filter(([name]) => name !== "client.mapper.actions")).toEqual([
      ["client.mapper.goto", { uid: "2" }],
    ]);
  });

  it("moves the cursor back to the character when it moves", async () => {
    let map: LocalMapData = $state(buildMap("1"));
    app = mount(RoomMap, {
      target,
      props: {
        get map() {
          return map;
        },
        source: { request: proxy(), state: writable({ viewOnly: false }) },
      },
    });
    flushSync();
    const surface = target.querySelector<HTMLElement>('[role="application"]');
    surface?.focus();
    surface?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await settle();
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("2");
    map = buildMap("3");
    await settle();
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("3");
  });
});
