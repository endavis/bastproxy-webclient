import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapGestures, type GestureOptions } from "./gestures";

let surface: HTMLDivElement;
let stop: (() => void) | undefined;
let options: { [K in keyof GestureOptions]: ReturnType<typeof vi.fn> };
let menuOpen: boolean;

function room(uid: string): SVGGElement {
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute("class", "room");
  group.setAttribute("data-uid", uid);
  group.append(document.createElementNS("http://www.w3.org/2000/svg", "rect"));
  return group;
}

const rect = (uid: string): Element => {
  const found = surface.querySelector(`g[data-uid="${uid}"] rect`);
  if (!found) throw new Error("no room");
  return found;
};

function pointer(type: string, init: PointerEventInit & { target: Element }): PointerEvent {
  const { target, ...rest } = init;
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: "mouse",
    ...rest,
  });
  target.dispatchEvent(event);
  return event;
}

function click(target: Element, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

/** A press and release of the primary button on `target`, then the click the browser follows with. */
function tap(target: Element, init: MouseEventInit = {}): void {
  pointer("pointerdown", { target, ...init });
  pointer("pointerup", { target, ...init });
  click(target, init);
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
  menuOpen = false;
  surface = document.createElement("div");
  surface.append(room("1"), room("2"));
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
    blocked: vi.fn(() => menuOpen),
  };
  const cleanup = mapGestures(options as unknown as GestureOptions)(surface);
  stop = typeof cleanup === "function" ? cleanup : undefined;
});

afterEach(() => {
  stop?.();
  surface.remove();
  vi.useRealTimers();
});

describe("mapGestures clicks", () => {
  it("sends goto with the room's uid for a click on a room", () => {
    tap(rect("2"));
    expect(options.ongoto).toHaveBeenCalledExactlyOnceWith("2");
  });

  it("sends nothing for a click on empty space", () => {
    tap(surface);
    expect(options.ongoto).not.toHaveBeenCalled();
    expect(options.onstop).not.toHaveBeenCalled();
  });

  it("sends nothing for a drag past 4 px, but not for a smaller move", () => {
    const target = rect("1");
    pointer("pointerdown", { target, clientX: 10, clientY: 10 });
    pointer("pointermove", { target, clientX: 15, clientY: 10 });
    click(target);
    expect(options.ongoto).not.toHaveBeenCalled();
    pointer("pointerdown", { target, clientX: 10, clientY: 10 });
    pointer("pointermove", { target, clientX: 13, clientY: 10 });
    click(target);
    expect(options.ongoto).toHaveBeenCalledExactlyOnceWith("1");
  });

  it("allows a touch 10 px of movement", () => {
    const target = rect("1");
    pointer("pointerdown", { target, pointerType: "touch", clientX: 0, clientY: 0 });
    pointer("pointermove", { target, pointerType: "touch", clientX: 8, clientY: 0 });
    pointer("pointerup", { target, pointerType: "touch" });
    click(target);
    expect(options.ongoto).toHaveBeenCalledExactlyOnceWith("1");
  });

  it("sends nothing when the press and the release are on different rooms", () => {
    pointer("pointerdown", { target: rect("1") });
    pointer("pointerup", { target: rect("2") });
    click(rect("2"));
    expect(options.ongoto).not.toHaveBeenCalled();
    pointer("pointerdown", { target: rect("1") });
    pointer("pointerup", { target: surface });
    click(surface);
    expect(options.ongoto).not.toHaveBeenCalled();
  });

  it("sends nothing for the second click of a double click", () => {
    const target = rect("1");
    pointer("pointerdown", { target });
    click(target, { detail: 1 });
    pointer("pointerdown", { target });
    click(target, { detail: 2 });
    expect(options.ongoto).toHaveBeenCalledOnce();
  });

  it("sends nothing for a click that no press began", () => {
    click(rect("1"));
    expect(options.ongoto).not.toHaveBeenCalled();
  });

  it("sends nothing for the press that dismisses a menu", () => {
    menuOpen = true;
    tap(rect("1"));
    expect(options.ongoto).not.toHaveBeenCalled();
    menuOpen = false;
    tap(rect("1"));
    expect(options.ongoto).toHaveBeenCalledOnce();
  });

  it("sends nothing for a cancelled press", () => {
    const target = rect("1");
    pointer("pointerdown", { target });
    pointer("pointercancel", { target });
    click(target);
    expect(options.ongoto).not.toHaveBeenCalled();
  });
});

describe("mapGestures Ctrl+click", () => {
  it("stops on a room and on empty space, and never goes", () => {
    tap(rect("1"), { ctrlKey: true });
    tap(surface, { ctrlKey: true });
    expect(options.onstop).toHaveBeenCalledTimes(2);
    expect(options.ongoto).not.toHaveBeenCalled();
  });

  it("stops even for the press that dismisses a menu", () => {
    menuOpen = true;
    tap(rect("1"), { ctrlKey: true });
    expect(options.onstop).toHaveBeenCalledOnce();
  });

  it("stops once for the macOS form, a context menu with the primary button", () => {
    const target = rect("1");
    pointer("pointerdown", { target, ctrlKey: true });
    const event = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      ctrlKey: true,
      button: 0,
    });
    target.dispatchEvent(event);
    target.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, ctrlKey: true, button: 0 }),
    );
    click(target, { ctrlKey: true });
    expect(event.defaultPrevented).toBe(true);
    expect(options.onstop).toHaveBeenCalledOnce();
    expect(options.onmenu).not.toHaveBeenCalled();
  });
});

describe("mapGestures menu", () => {
  it("opens for a right-click on a room, at the pointer", () => {
    const event = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: 12,
      clientY: 34,
    });
    rect("2").dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(options.onmenu).toHaveBeenCalledExactlyOnceWith("2", { x: 12, y: 34 }, "pointer");
  });

  it("leaves the browser's menu for empty space", () => {
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
    surface.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(options.onmenu).not.toHaveBeenCalled();
  });

  it("opens for a long press after 500 ms and swallows the click that follows", () => {
    const target = rect("1");
    pointer("pointerdown", { target, pointerType: "touch", clientX: 5, clientY: 6 });
    vi.advanceTimersByTime(499);
    expect(options.onmenu).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(options.onmenu).toHaveBeenCalledExactlyOnceWith("1", { x: 5, y: 6 }, "touch");
    pointer("pointerup", { target, pointerType: "touch" });
    click(target);
    expect(options.ongoto).not.toHaveBeenCalled();
  });

  it("ignores the browser's own context menu for a touch press", () => {
    const target = rect("1");
    pointer("pointerdown", { target, pointerType: "touch" });
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(options.onmenu).not.toHaveBeenCalled();
  });

  it("cancels the long press on movement, release and cancel", () => {
    const target = rect("1");
    pointer("pointerdown", { target, pointerType: "touch", clientX: 0 });
    pointer("pointermove", { target, pointerType: "touch", clientX: 20 });
    vi.advanceTimersByTime(600);
    pointer("pointerdown", { target, pointerType: "touch" });
    pointer("pointerup", { target, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    pointer("pointerdown", { target, pointerType: "touch" });
    pointer("pointercancel", { target, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    expect(options.onmenu).not.toHaveBeenCalled();
  });

  it("does not long-press on empty space", () => {
    pointer("pointerdown", { target: surface, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    expect(options.onmenu).not.toHaveBeenCalled();
  });

  it("clears the long-press timer when detached", () => {
    pointer("pointerdown", { target: rect("1"), pointerType: "touch" });
    stop?.();
    stop = undefined;
    vi.advanceTimersByTime(600);
    expect(options.onmenu).not.toHaveBeenCalled();
  });
});

describe("mapGestures keys", () => {
  it("moves with the arrows, home and enter", () => {
    expect(key("ArrowUp").defaultPrevented).toBe(true);
    key("ArrowDown");
    key("ArrowLeft");
    key("ArrowRight");
    expect(options.onmove.mock.calls).toEqual([["up"], ["down"], ["left"], ["right"]]);
    key("Home");
    expect(options.onhome).toHaveBeenCalledOnce();
    key("Enter");
    expect(options.onenter).toHaveBeenCalledOnce();
  });

  it("ignores a repeated Enter", () => {
    key("Enter", { repeat: true });
    expect(options.onenter).not.toHaveBeenCalled();
  });

  it("opens the menu with ContextMenu and Shift+F10, not with plain F10", () => {
    expect(key("ContextMenu").defaultPrevented).toBe(true);
    key("F10", { shiftKey: true });
    key("F10");
    expect(options.onkeymenu).toHaveBeenCalledTimes(2);
  });

  it("hands a printable key to the input line without taking it", () => {
    expect(key("a").defaultPrevented).toBe(false);
    expect(options.ontype).toHaveBeenCalledOnce();
    key("a", { ctrlKey: true });
    key("Tab");
    expect(options.ontype).toHaveBeenCalledOnce();
  });

  it("leaves arrows with a modifier alone", () => {
    key("ArrowUp", { ctrlKey: true });
    key("ArrowUp", { altKey: true });
    expect(options.onmove).not.toHaveBeenCalled();
  });

  it("ignores keys from inside the surface", () => {
    const inner = rect("1");
    inner.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(options.onenter).not.toHaveBeenCalled();
  });
});
