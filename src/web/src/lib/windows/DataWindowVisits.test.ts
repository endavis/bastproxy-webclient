import { flushSync, mount, unmount } from "svelte";
import { writable, type Writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pageVisits, RECENT_MS } from "../map/visits";
import type { TopicState } from "../protocol/stores";
import DataWindow from "./DataWindow.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let store: Writable<TopicState>;
const unsubscribe = vi.fn();

const data = (uid: string): Record<string, unknown> => ({
  uid,
  colors: {},
  area: null,
  areas: {},
  rooms: [
    { uid: "dw-a", name: "A", pos: { x: 0, y: 0, z: 0 }, exits: [{ dir: "e", touid: "dw-b" }] },
    { uid: "dw-b", name: "B", pos: { x: 1, y: 0, z: 0 }, exits: [] },
  ],
});

function render(topic: string): void {
  app = mount(DataWindow, {
    target,
    props: {
      topic,
      source: { subscribe: () => store, unsubscribe },
      rect: { x: 0, y: 0, width: 300, height: 200 },
      onmove: vi.fn(),
      onclose: vi.fn(),
      onremoved: vi.fn(),
    },
  });
  flushSync();
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
  store = writable<TopicState>({ status: "pending" } as TopicState);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  pageVisits.stop();
});

describe("DataWindow local map history", () => {
  it("records the room the character is in and thickens the line it walked", () => {
    const recent = (): boolean | undefined =>
      target.querySelector("line.link")?.classList.contains("recent");
    render("client.mapper.local");
    store.set({ status: "ready", data: data("dw-a"), unavailable: null });
    flushSync();
    // Only the room the character is in is recent: the line needs both ends.
    expect(recent()).toBe(false);
    store.set({ status: "ready", data: data("dw-b"), unavailable: null });
    flushSync();
    expect(recent()).toBe(true);
  });

  it("keeps the history when the window closes, and stops following", () => {
    render("client.mapper.local");
    store.set({ status: "ready", data: data("dw-a"), unavailable: null });
    flushSync();
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    expect(pageVisits.recent(Date.now() + 1000).has("dw-a")).toBe(true);
    // No room is current any more: it is remembered for the time, not for ever.
    expect(pageVisits.recent(Date.now() + 10 * 60_000).has("dw-a")).toBe(false);
  });

  it("records nothing for data that is no map, an unavailable topic or another topic", () => {
    const before = pageVisits.recent(Date.now()).size;
    render("client.mapper.local");
    store.set({ status: "ready", data: { hp: 5 }, unavailable: null });
    store.set({ status: "ready", data: data("dw-x"), unavailable: "no room" });
    flushSync();
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render("test.alpha");
    store.set({ status: "ready", data: data("dw-y"), unavailable: null });
    flushSync();
    expect(pageVisits.recent(Date.now() + 1000).has("dw-x")).toBe(false);
    expect(pageVisits.recent(Date.now() + 1000).has("dw-y")).toBe(false);
    expect(pageVisits.recent(Date.now()).size).toBe(before);
  });
});

describe("DataWindow local map with no room known", () => {
  it("ages the room the character left, and shows it again on return", () => {
    render("client.mapper.local");
    store.set({ status: "ready", data: data("dw-a"), unavailable: null });
    flushSync();
    const left = Date.now();
    store.set({ status: "ready", data: null, unavailable: null });
    flushSync();
    // Stamped when it was left, no longer current.
    expect(pageVisits.recent(left + 1000).has("dw-a")).toBe(true);
    expect(pageVisits.recent(left + RECENT_MS + 1000).has("dw-a")).toBe(false);
    store.set({ status: "ready", data: data("dw-a"), unavailable: null });
    flushSync();
    expect(pageVisits.recent(left + RECENT_MS + 1000).has("dw-a")).toBe(true);
  });
});
