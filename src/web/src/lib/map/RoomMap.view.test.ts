import { flushSync, mount, unmount } from "svelte";
import { writable, type Writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubDialog } from "../view/testing/promptHost";
import RoomMap from "./RoomMap.svelte";
import {
  buildMap,
  key,
  pointer,
  proxy,
  refused,
  type RequestMock,
  rightClick,
  roomShape,
  settle,
  tap,
  type Replies,
} from "./testing/roomMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;
let state: Writable<{ viewOnly: boolean }>;
let request: RequestMock;

function render(
  replies: Replies = {},
  props: { zoom?: number; onzoom?: (level: number) => void } = {},
): void {
  request = proxy(replies);
  app = mount(RoomMap, {
    target,
    props: { map: buildMap(), source: { request, state }, ...props },
  });
  flushSync();
}

const surface = (): HTMLElement => {
  const found = target.querySelector<HTMLElement>('[role="application"]');
  if (!found) throw new Error("no surface");
  return found;
};
const svg = (): SVGSVGElement => {
  const found = target.querySelector("svg");
  if (!found) throw new Error("no svg");
  return found;
};
const centreButton = (): HTMLButtonElement | null =>
  [...target.querySelectorAll<HTMLButtonElement>("[data-map-controls] button")].find(
    (button) => button.textContent.trim() === "Center Map",
  ) ?? null;
const sent = (): string[] =>
  request.mock.calls
    .map((call) => String(call[0]))
    .filter((name) => name !== "client.mapper.actions");
const menu = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="menu"]');
const labels = (): string[] =>
  [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent.trim());

function item(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    (button) => button.textContent.trim() === label,
  );
  if (!found) throw new Error(`no item ${label}`);
  return found;
}

/** Move the map with the keyboard, as a player without a mouse does. */
async function moveMap(): Promise<void> {
  surface().focus();
  await key(surface(), "ArrowLeft", { shiftKey: true });
  expect(centreButton()).not.toBeNull();
}

beforeEach(() => {
  unstub = stubDialog();
  state = writable({ viewOnly: false });
  target = document.createElement("div");
  document.body.append(target);
  // A glide is a jump, so a test sees where it ends.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  unstub();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("RoomMap brings the map back for the runs it starts", () => {
  it("after an accepted click on a room", async () => {
    render();
    await moveMap();
    await tap(roomShape(target, "2"));
    expect(sent()).toEqual(["client.mapper.goto"]);
    expect(centreButton()).toBeNull();
  });

  it("after an accepted Enter", async () => {
    render();
    await moveMap();
    await key(surface(), "Enter");
    expect(sent()).toEqual(["client.mapper.goto"]);
    expect(centreButton()).toBeNull();
  });

  it("after Go here and Walk here", async () => {
    render();
    await moveMap();
    await rightClick(roomShape(target, "2"));
    item("Go here").click();
    await settle();
    expect(centreButton()).toBeNull();
    await moveMap();
    await rightClick(roomShape(target, "2"));
    item("Walk here").click();
    await settle();
    expect(sent()).toEqual(["client.mapper.goto", "client.mapper.walkto"]);
    expect(centreButton()).toBeNull();
  });

  it("not when the proxy refuses the request", async () => {
    render({ goto: refused("no_path", "no path") });
    await moveMap();
    await tap(roomShape(target, "2"));
    expect(target.querySelector('[role="alert"]')?.textContent).toContain("no path");
    expect(centreButton()).not.toBeNull();
  });

  it("not for a stop, details or an edit", async () => {
    render({ room: { uid: "2", name: "Lane", exits: [] } });
    await moveMap();
    await tap(roomShape(target, "2"), { ctrlKey: true });
    expect(sent()).toEqual(["client.mapper.stop"]);
    await rightClick(roomShape(target, "2"));
    item("Room details...").click();
    await settle();
    expect(sent()).toContain("client.mapper.room");
    expect(centreButton()).not.toBeNull();
  });
});

describe("RoomMap menu of the empty map", () => {
  it("opens with Center Map when the map was moved, and centres", async () => {
    render();
    await moveMap();
    await rightClick(svg());
    expect(menu()).not.toBeNull();
    expect(labels()).toEqual(["Center Map"]);
    item("Center Map").click();
    await settle();
    expect(centreButton()).toBeNull();
    expect(sent()).toEqual([]);
  });

  it("does nothing when the map is not moved", async () => {
    render();
    await rightClick(svg());
    expect(menu()).toBeNull();
  });

  it("is not in the room menu", async () => {
    render();
    await moveMap();
    await rightClick(roomShape(target, "2"));
    expect(labels()).not.toContain("Center Map");
  });
});

describe("RoomMap keys and zoom", () => {
  it("pans with Shift+Arrow and zooms with Page Up and Page Down", async () => {
    const onzoom = vi.fn();
    render({}, { onzoom });
    const before = svg().getAttribute("viewBox");
    surface().focus();
    await key(surface(), "PageUp");
    expect(onzoom).toHaveBeenLastCalledWith(1);
    await key(surface(), "PageDown");
    await key(surface(), "PageDown");
    expect(onzoom).toHaveBeenLastCalledWith(-1);
    await key(surface(), "PageUp");
    expect(svg().getAttribute("viewBox")).toBe(before);
    await key(surface(), "ArrowRight", { shiftKey: true });
    expect(svg().getAttribute("viewBox")).toBe("-160 -150 400 300");
  });

  it("starts at the zoom it is given", () => {
    render({}, { zoom: 9 });
    expect(svg().getAttribute("viewBox")).toBe("-100 -75 200 150");
  });

  it("brings a room the cursor moves to into view, and Home its own room", async () => {
    render();
    surface().focus();
    await key(surface(), "ArrowRight");
    await key(surface(), "ArrowRight");
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("3");
    expect(centreButton()).not.toBeNull();
    await key(surface(), "Home");
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("1");
  });

  it("does not take a drag from a long press that opened the room menu", async () => {
    vi.useFakeTimers();
    render();
    const shape = roomShape(target, "2");
    pointer(shape, "pointerdown", { pointerType: "touch", clientX: 0, clientY: 0 });
    await vi.advanceTimersByTimeAsync(600);
    expect(menu()).not.toBeNull();
    pointer(shape, "pointermove", { pointerType: "touch", clientX: 60, clientY: 0 });
    flushSync();
    expect(centreButton()).toBeNull();
  });

  it("a drag with the mouse moves the map and sends nothing", async () => {
    render();
    const shape = roomShape(target, "2");
    pointer(shape, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(shape, "pointermove", { clientX: 40, clientY: 0 });
    pointer(shape, "pointerup", { clientX: 40, clientY: 0 });
    shape.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await settle();
    expect(centreButton()).not.toBeNull();
    expect(sent()).toEqual([]);
  });
});

describe("RoomMap when the session is view-only", () => {
  beforeEach(() => {
    state = writable({ viewOnly: true });
  });

  it("zooms and moves with its buttons and wheel, with no request and no menu", async () => {
    const onzoom = vi.fn();
    render({}, { onzoom });
    expect(target.querySelector('[role="application"]')).toBeNull();
    const zoomIn = target.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]');
    zoomIn?.click();
    flushSync();
    expect(onzoom).toHaveBeenCalledWith(1);
    target
      .querySelector(".map")
      ?.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
    flushSync();
    expect(onzoom).toHaveBeenLastCalledWith(0);
    await rightClick(roomShape(target, "2"));
    await tap(roomShape(target, "2"));
    expect(menu()).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it("offers Center Map as a button once moved", () => {
    render();
    const map = target.querySelector(".map");
    pointer(map as Element, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(map as Element, "pointermove", { clientX: 40, clientY: 0 });
    flushSync();
    expect(centreButton()).not.toBeNull();
    centreButton()?.click();
    flushSync();
    expect(centreButton()).toBeNull();
  });
});
