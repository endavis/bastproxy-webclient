import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapGestures, type GestureOptions } from "./gestures";

let surface: HTMLDivElement;
let stop: (() => void) | undefined;
let options: { [K in keyof GestureOptions]: ReturnType<typeof vi.fn> };
let button: HTMLButtonElement;

const svgNs = "http://www.w3.org/2000/svg";

function room(uid: string): SVGGElement {
  const group = document.createElementNS(svgNs, "g");
  group.setAttribute("class", "room");
  group.setAttribute("data-uid", uid);
  group.append(document.createElementNS(svgNs, "rect"));
  return group;
}

const rect = (uid: string): Element => {
  const found = surface.querySelector(`g[data-uid="${uid}"] rect`);
  if (!found) throw new Error("no room");
  return found;
};

function pointer(type: string, init: PointerEventInit & { target: Element }): void {
  const { target, ...rest } = init;
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: "mouse",
      ...rest,
    }),
  );
}

function click(target: Element, init: MouseEventInit = {}): void {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
}

function key(name: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  surface.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  vi.useFakeTimers();
  surface = document.createElement("div");
  surface.append(room("1"), room("2"));
  const controls = document.createElement("div");
  controls.setAttribute("data-map-controls", "");
  button = document.createElement("button");
  controls.append(button);
  surface.append(controls);
  document.body.append(surface);
  options = {
    ongoto: vi.fn(),
    onstop: vi.fn(),
    onmenu: vi.fn(),
    onkeymenu: vi.fn(),
    onmove: vi.fn(),
    onhome: vi.fn(),
    onenter: vi.fn(),
    ontype: vi.fn(),
    onspace: vi.fn(() => true),
    onpan: vi.fn(),
    onzoom: vi.fn(),
    blocked: vi.fn(() => false),
  };
  const cleanup = mapGestures(options as unknown as GestureOptions)(surface);
  stop = typeof cleanup === "function" ? cleanup : undefined;
});

afterEach(() => {
  stop?.();
  surface.remove();
  vi.useRealTimers();
});

describe("mapGestures with a movable map", () => {
  it("does not stop for a Ctrl press that moved the map, but does for a Ctrl click", () => {
    const target = rect("1");
    pointer("pointerdown", { target, ctrlKey: true, clientX: 0, clientY: 0 });
    pointer("pointermove", { target, ctrlKey: true, clientX: 30, clientY: 0 });
    pointer("pointerup", { target, ctrlKey: true });
    click(target, { ctrlKey: true });
    expect(options.onstop).not.toHaveBeenCalled();
    pointer("pointerdown", { target, ctrlKey: true, clientX: 0, clientY: 0 });
    pointer("pointerup", { target, ctrlKey: true });
    click(target, { ctrlKey: true });
    expect(options.onstop).toHaveBeenCalledOnce();
  });

  it("drops the long press when a second finger lands", () => {
    const target = rect("1");
    pointer("pointerdown", { target, pointerType: "touch", pointerId: 1 });
    pointer("pointerdown", { target, pointerType: "touch", pointerId: 2 });
    vi.advanceTimersByTime(1000);
    expect(options.onmenu).not.toHaveBeenCalled();
    pointer("pointerup", { target, pointerType: "touch", pointerId: 1 });
    pointer("pointerup", { target, pointerType: "touch", pointerId: 2 });
    click(target);
    expect(options.ongoto).not.toHaveBeenCalled();
  });

  it("still opens the menu for a single long press", () => {
    pointer("pointerdown", { target: rect("1"), pointerType: "touch" });
    vi.advanceTimersByTime(600);
    expect(options.onmenu).toHaveBeenCalledOnce();
  });

  it("ignores presses, clicks and menus on the map's own buttons", () => {
    pointer("pointerdown", { target: button });
    click(button);
    click(button, { ctrlKey: true });
    button.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(options.ongoto).not.toHaveBeenCalled();
    expect(options.onstop).not.toHaveBeenCalled();
    expect(options.onspace).not.toHaveBeenCalled();
  });

  it("offers a right-click on empty space and keeps the browser's menu away when it opened one", () => {
    const event = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: 7,
      clientY: 9,
    });
    surface.dispatchEvent(event);
    expect(options.onspace).toHaveBeenCalledWith({ x: 7, y: 9 });
    expect(event.defaultPrevented).toBe(true);
    options.onspace?.mockReturnValue(false);
    const second = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    surface.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);
  });

  it("pans with Shift+Arrow and does not move the cursor", () => {
    const event = key("ArrowLeft", { shiftKey: true });
    expect(options.onpan).toHaveBeenCalledWith("left");
    expect(options.onmove).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
    key("ArrowLeft");
    expect(options.onmove).toHaveBeenCalledWith("left");
  });

  it("zooms with Page Up and Page Down", () => {
    key("PageUp");
    expect(options.onzoom).toHaveBeenLastCalledWith(1);
    key("PageDown");
    expect(options.onzoom).toHaveBeenLastCalledWith(-1);
    key("PageUp", { ctrlKey: true });
    expect(options.onzoom).toHaveBeenCalledTimes(2);
  });

  it("leaves Shift+Arrow and Page keys alone without the handlers", () => {
    stop?.();
    const bare = { ...options, onpan: undefined, onzoom: undefined, onspace: undefined };
    const cleanup = mapGestures(bare as unknown as GestureOptions)(surface);
    stop = typeof cleanup === "function" ? cleanup : undefined;
    key("ArrowLeft", { shiftKey: true });
    expect(options.onmove).toHaveBeenCalledWith("left");
    expect(key("PageUp").defaultPrevented).toBe(false);
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    surface.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(false);
  });
});
