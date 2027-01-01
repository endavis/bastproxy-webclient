import { flushSync, mount, unmount } from "svelte";
import { writable, type Writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubDialog } from "../view/testing/promptHost";
import RoomMap from "./RoomMap.svelte";
import { buildMap, key, pointer, proxy, roomShape, tap, type RequestMock } from "./testing/roomMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;
let state: Writable<{ viewOnly: boolean }>;
let request: RequestMock;

function render(): { glideBack: () => void } {
  request = proxy();
  app = mount(RoomMap, { target, props: { map: buildMap(), source: { request, state } } });
  flushSync();
  return app as unknown as { glideBack: () => void };
}

const surface = (): HTMLElement => {
  const found = target.querySelector<HTMLElement>('[role="application"]');
  if (!found) throw new Error("no surface");
  return found;
};
const centreButton = (): HTMLButtonElement | null =>
  [...target.querySelectorAll<HTMLButtonElement>("[data-map-controls] button")].find(
    (button) => button.textContent.trim() === "Center Map",
  ) ?? null;

async function moveMap(): Promise<void> {
  surface().focus();
  await key(surface(), "ArrowLeft", { shiftKey: true });
  expect(centreButton()).not.toBeNull();
}

function frames(): { run: (ms: number) => void; pending: () => number } {
  let now = 0;
  let next = 1;
  const queue = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = next++;
    queue.set(id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => queue.delete(id));
  vi.spyOn(performance, "now").mockImplementation(() => now);
  return {
    run: (ms) => {
      now += ms;
      const due = [...queue.entries()];
      queue.clear();
      for (const [, callback] of due) callback(now);
      flushSync();
    },
    pending: () => queue.size,
  };
}

beforeEach(() => {
  unstub = stubDialog();
  state = writable({ viewOnly: false });
  target = document.createElement("div");
  document.body.append(target);
  // A glide is a jump unless a test wants the frames.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  unstub();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("RoomMap glideBack", () => {
  it("brings a moved map back to the character", async () => {
    const map = render();
    await moveMap();
    map.glideBack();
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("brings a moved map back in a view-only session", async () => {
    state.set({ viewOnly: true });
    const map = render();
    // A view-only map is the bare map: move it with a drag.
    const box = target.querySelector(".map");
    if (!box) throw new Error("no map");
    pointer(box, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(box, "pointermove", { clientX: 40, clientY: 0 });
    pointer(box, "pointerup", { clientX: 40, clientY: 0 });
    flushSync();
    expect(centreButton()).not.toBeNull();
    map.glideBack();
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("does nothing for a map that is in place", () => {
    const map = render();
    map.glideBack();
    flushSync();
    expect(centreButton()).toBeNull();
  });
});

describe("RoomMap glideBack with the glide of its own run", () => {
  it("keeps one glide when the run feed follows an accepted click", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const clock = frames();
    const map = render();
    await moveMap();
    await tap(roomShape(target, "2"));
    expect(request.mock.calls.map((call) => call[0])).toContain("client.mapper.goto");
    expect(clock.pending()).toBe(1);
    clock.run(50);
    expect(centreButton()).not.toBeNull();
    map.glideBack();
    expect(clock.pending()).toBe(1);
    for (let step = 0; step < 60; step++) clock.run(100);
    expect(clock.pending()).toBe(0);
    expect(centreButton()).toBeNull();
  });

  it("keeps one glide when the run feed came first", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const clock = frames();
    const map = render();
    await moveMap();
    map.glideBack();
    expect(clock.pending()).toBe(1);
    clock.run(50);
    await tap(roomShape(target, "2"));
    expect(clock.pending()).toBe(1);
    for (let step = 0; step < 60; step++) clock.run(100);
    expect(clock.pending()).toBe(0);
    expect(centreButton()).toBeNull();
  });

  it("queues no frame once the map is back", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const clock = frames();
    const map = render();
    await moveMap();
    map.glideBack();
    for (let step = 0; step < 60; step++) clock.run(100);
    expect(clock.pending()).toBe(0);
    map.glideBack();
    expect(clock.pending()).toBe(0);
  });
});
