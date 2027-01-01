import { flushSync, mount, tick, unmount } from "svelte";
import { writable, type Writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pageVisits } from "../map/visits";
import { RUN_TOPIC } from "../map/runFeed";
import { key, pointer, proxy, roomShape, tap, type RequestMock } from "../map/testing/roomMap";
import type { TopicState } from "../protocol/stores";
import DataWindow from "./DataWindow.svelte";

const LOCAL = "client.mapper.local";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let store: Writable<TopicState>;
let state: Writable<{ viewOnly: boolean; topics: string[] }>;
let request: RequestMock;
const unsubscribe = vi.fn();

interface Watch {
  topic: string;
  update: (data: unknown) => void;
  snapshot: (data: unknown) => void;
  stop: ReturnType<typeof vi.fn>;
}
let watches: Watch[];
const watch = vi.fn((topic: string, update: Watch["update"], snapshot?: Watch["snapshot"]) => {
  const stop = vi.fn();
  watches.push({ topic, update, snapshot: snapshot ?? (() => undefined), stop });
  return stop;
});

const mapData = (): Record<string, unknown> => ({
  uid: "1",
  colors: {},
  area: null,
  areas: {},
  rooms: [
    { uid: "1", name: "A", pos: { x: 0, y: 0, z: 0 }, exits: [{ dir: "e", touid: "2" }] },
    { uid: "2", name: "B", pos: { x: 1, y: 0, z: 0 }, exits: [] },
  ],
});

type Extras = { request?: boolean; watch?: boolean };

function render(topic = LOCAL, extras: Extras = {}): void {
  const source: Record<string, unknown> = {
    subscribe: () => store,
    unsubscribe,
    state,
  };
  if (extras.request !== false) source["request"] = request;
  if (extras.watch !== false) source["watch"] = watch;
  app = mount(DataWindow, {
    target,
    props: {
      topic,
      source: source as never,
      rect: { x: 0, y: 0, width: 300, height: 200 },
      onmove: vi.fn(),
      onclose: vi.fn(),
      onremoved: vi.fn(),
    },
  });
  flushSync();
  store.set({ status: "ready", data: mapData(), unavailable: null });
  flushSync();
}

const centreButton = (): HTMLButtonElement | null =>
  [...target.querySelectorAll<HTMLButtonElement>("[data-map-controls] button")].find(
    (button) => button.textContent.trim() === "Center Map",
  ) ?? null;

/** Move the docked map with the keyboard. */
async function moveMap(): Promise<void> {
  const surface = target.querySelector<HTMLElement>('[role="application"]');
  if (!surface) throw new Error("no surface");
  surface.focus();
  await key(surface, "ArrowLeft", { shiftKey: true });
  expect(centreButton()).not.toBeNull();
}

/** Move the bare map with a drag. */
function dragMap(): void {
  const box = target.querySelector(".map");
  if (!box) throw new Error("no map");
  pointer(box, "pointerdown", { clientX: 0, clientY: 0 });
  pointer(box, "pointermove", { clientX: 40, clientY: 0 });
  pointer(box, "pointerup", { clientX: 40, clientY: 0 });
  flushSync();
  expect(centreButton()).not.toBeNull();
}

const list = (topics: string[]): void => {
  state.update((value) => ({ ...value, topics }));
  flushSync();
};
const runWatches = (): Watch[] => watches.filter((entry) => entry.topic === RUN_TOPIC);
const live = (): Watch[] => runWatches().filter((entry) => entry.stop.mock.calls.length === 0);

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
  store = writable<TopicState>({ status: "pending" } as TopicState);
  state = writable({ viewOnly: false, topics: [LOCAL, RUN_TOPIC] });
  request = proxy();
  watches = [];
  watch.mockClear();
  // A glide is a jump, so a test sees where it ends.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  pageVisits.stop();
  vi.unstubAllGlobals();
});

describe("DataWindow follows runs for the local map", () => {
  it("brings the docked map back when a run starts", async () => {
    render();
    expect(runWatches()).toHaveLength(1);
    runWatches()[0]?.snapshot(null);
    await moveMap();
    runWatches()[0]?.update({ id: "a" });
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("brings a view-only map back", () => {
    state.set({ viewOnly: true, topics: [LOCAL, RUN_TOPIC] });
    render();
    runWatches()[0]?.snapshot(null);
    dragMap();
    runWatches()[0]?.update({ id: "a" });
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("brings the bare map of a source without requests back", () => {
    render(LOCAL, { request: false });
    runWatches()[0]?.snapshot(null);
    dragMap();
    runWatches()[0]?.update({ id: "a" });
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("does not move a map for the snapshot", async () => {
    render();
    await moveMap();
    runWatches()[0]?.snapshot({ id: "a" });
    flushSync();
    expect(centreButton()).not.toBeNull();
  });

  it("starts one watch when the proxy lists the topic later", () => {
    state.set({ viewOnly: false, topics: [LOCAL] });
    render();
    expect(watch).not.toHaveBeenCalled();
    list([LOCAL, RUN_TOPIC]);
    expect(runWatches()).toHaveLength(1);
    list([LOCAL, RUN_TOPIC, "test.alpha"]);
    expect(runWatches()).toHaveLength(1);
  });

  it("subscribes once however often the state changes", () => {
    render();
    state.update((value) => ({ ...value, viewOnly: true }));
    state.update((value) => ({ ...value, viewOnly: false }));
    flushSync();
    expect(runWatches()).toHaveLength(1);
  });

  it("does not glide for the snapshot of a reconnect, and does for the next update", async () => {
    render();
    runWatches()[0]?.snapshot({ id: "a" });
    await moveMap();
    runWatches()[0]?.snapshot({ id: "b" });
    flushSync();
    expect(centreButton()).not.toBeNull();
    runWatches()[0]?.update({ id: "c" });
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("follows again after the mapper reloads", async () => {
    render();
    runWatches()[0]?.snapshot({ id: "a" });
    list([]);
    expect(runWatches()[0]?.stop).toHaveBeenCalledTimes(1);
    list([LOCAL, RUN_TOPIC]);
    expect(runWatches()).toHaveLength(2);
    runWatches()[1]?.snapshot(null);
    await moveMap();
    // The reloaded mapper starts its ids over: the first run is news even if the id was seen.
    runWatches()[1]?.update({ id: "a" });
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("does nothing, and breaks nothing, when an update comes while no map is shown", () => {
    render();
    store.set({ status: "ready", data: null, unavailable: null });
    flushSync();
    expect(() => {
      runWatches()[0]?.update({ id: "a" });
      flushSync();
    }).not.toThrow();
  });

  it("stops following when the window closes", () => {
    render();
    const run = runWatches()[0];
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    expect(run?.stop).toHaveBeenCalledTimes(1);
    expect(live()).toHaveLength(0);
  });
});

describe("DataWindow with a proxy that does not list the run topic", () => {
  it("never watches, and a run this window starts still brings the map back", async () => {
    state.set({ viewOnly: false, topics: [LOCAL] });
    render();
    await tick();
    expect(watch).not.toHaveBeenCalled();
    await moveMap();
    await tap(roomShape(target, "2"));
    expect(request.mock.calls.map((call) => call[0])).toContain("client.mapper.goto");
    expect(centreButton()).toBeNull();
    expect(watch).not.toHaveBeenCalled();
  });

  it("never watches for a state that lists no topics", () => {
    (state as unknown as Writable<{ viewOnly: boolean }>).set({ viewOnly: false });
    render();
    expect(watch).not.toHaveBeenCalled();
  });

  it("never watches for a source that cannot watch", () => {
    render(LOCAL, { watch: false });
    expect(watch).not.toHaveBeenCalled();
  });
});

describe("DataWindow of another topic", () => {
  it("never watches the run topic", () => {
    render("test.alpha");
    expect(watch).not.toHaveBeenCalled();
  });
});
