import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { panGestures, type PanGestures } from "./panGestures";

let box: HTMLDivElement;
let button: HTMLButtonElement;
let handle: PanGestures;
let detach: (() => void) | undefined;
let capture: ReturnType<typeof vi.fn>;
let release: ReturnType<typeof vi.fn>;
const options = {
  onwheel: vi.fn(),
  ondrag: vi.fn(),
  onpinch: vi.fn(),
  onbegin: vi.fn(),
};

function pointer(type: string, init: PointerEventInit & { target?: Element } = {}): PointerEvent {
  const { target = box, ...rest } = init;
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

function wheel(init: WheelEventInit): WheelEvent {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
  box.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  vi.clearAllMocks();
  box = document.createElement("div");
  button = document.createElement("button");
  const controls = document.createElement("div");
  controls.setAttribute("data-map-controls", "");
  controls.append(button);
  box.append(controls);
  document.body.append(box);
  capture = vi.fn();
  release = vi.fn();
  Object.assign(box, {
    setPointerCapture: capture,
    releasePointerCapture: release,
    hasPointerCapture: () => true,
  });
  handle = panGestures(options);
  const off = handle.attach(box);
  detach = typeof off === "function" ? off : undefined;
});

afterEach(() => {
  detach?.();
  box.remove();
});

describe("wheel", () => {
  it("zooms one step a turn and never scrolls the page", () => {
    const event = wheel({ deltaY: -100 });
    expect(event.defaultPrevented).toBe(true);
    expect(options.onwheel).toHaveBeenLastCalledWith(1);
    wheel({ deltaY: 100 });
    expect(options.onwheel).toHaveBeenLastCalledWith(-1);
  });

  it("adds the small events of one swipe up and zooms a step for each notch of them", () => {
    for (let i = 0; i < 12; i++) wheel({ deltaY: -4 });
    expect(options.onwheel).toHaveBeenCalledTimes(0);
    wheel({ deltaY: -4 });
    expect(options.onwheel).toHaveBeenCalledTimes(1);
    expect(options.onwheel).toHaveBeenLastCalledWith(1);
    wheel({ deltaY: -3, deltaMode: 1 });
    expect(options.onwheel).toHaveBeenCalledTimes(2);
  });

  it("is registered as not passive, so that it can be prevented", () => {
    const other = document.createElement("div");
    const spy = vi.spyOn(other, "addEventListener");
    const off = panGestures(options).attach(other);
    expect(spy).toHaveBeenCalledWith("wheel", expect.any(Function), { passive: false });
    if (typeof off === "function") off();
  });

  it("leaves Ctrl+wheel to the browser", () => {
    const event = wheel({ deltaY: -100, ctrlKey: true });
    expect(event.defaultPrevented).toBe(false);
    expect(options.onwheel).not.toHaveBeenCalled();
  });

  it("is still prevented when it makes no step", () => {
    expect(wheel({ deltaY: 0 }).defaultPrevented).toBe(true);
    expect(options.onwheel).not.toHaveBeenCalled();
  });
});

describe("drag", () => {
  it("does nothing within the slop and captures the pointer only after it", () => {
    pointer("pointerdown", { clientX: 100, clientY: 100 });
    pointer("pointermove", { clientX: 103, clientY: 100 });
    expect(options.ondrag).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    pointer("pointermove", { clientX: 106, clientY: 100 });
    expect(capture).toHaveBeenCalledWith(1);
    expect(options.onbegin).toHaveBeenCalledOnce();
  });

  it("carries the whole movement since the press, then each step", () => {
    pointer("pointerdown", { clientX: 100, clientY: 100 });
    pointer("pointermove", { clientX: 110, clientY: 95 });
    expect(options.ondrag).toHaveBeenLastCalledWith(10, -5);
    pointer("pointermove", { clientX: 112, clientY: 95 });
    expect(options.ondrag).toHaveBeenLastCalledWith(2, 0);
  });

  it("lets go of the pointer when the press ends", () => {
    pointer("pointerdown", { clientX: 100, clientY: 100 });
    pointer("pointermove", { clientX: 120, clientY: 100 });
    pointer("pointerup", { clientX: 120, clientY: 100 });
    expect(release).toHaveBeenCalledWith(1);
    pointer("pointermove", { clientX: 140, clientY: 100 });
    expect(options.ondrag).toHaveBeenCalledOnce();
  });

  it("ignores the right button", () => {
    pointer("pointerdown", { button: 2, clientX: 100, clientY: 100 });
    pointer("pointermove", { clientX: 150, clientY: 100 });
    expect(options.ondrag).not.toHaveBeenCalled();
  });

  it("does not drag from the map's own buttons", () => {
    pointer("pointerdown", { target: button, clientX: 100, clientY: 100 });
    pointer("pointermove", { clientX: 150, clientY: 100 });
    expect(options.ondrag).not.toHaveBeenCalled();
  });

  it("drags with the Ctrl key held", () => {
    pointer("pointerdown", { ctrlKey: true, clientX: 100, clientY: 100 });
    pointer("pointermove", { ctrlKey: true, clientX: 130, clientY: 100 });
    expect(options.ondrag).toHaveBeenCalledWith(30, 0);
  });

  it("uses a larger slop for a finger", () => {
    pointer("pointerdown", { pointerType: "touch", clientX: 100, clientY: 100 });
    pointer("pointermove", { pointerType: "touch", clientX: 108, clientY: 100 });
    expect(options.ondrag).not.toHaveBeenCalled();
    pointer("pointermove", { pointerType: "touch", clientX: 112, clientY: 100 });
    expect(options.ondrag).toHaveBeenCalledWith(12, 0);
  });

  it("can be cancelled, as for a long press that opened the menu", () => {
    pointer("pointerdown", { pointerType: "touch", clientX: 100, clientY: 100 });
    handle.cancel();
    pointer("pointermove", { pointerType: "touch", clientX: 200, clientY: 100 });
    expect(options.ondrag).not.toHaveBeenCalled();
    pointer("pointerup", { pointerType: "touch" });
    pointer("pointerdown", { pointerType: "touch", clientX: 100, clientY: 100 });
    pointer("pointermove", { pointerType: "touch", clientX: 200, clientY: 100 });
    expect(options.ondrag).toHaveBeenCalledOnce();
  });
});

describe("pinch", () => {
  function twoFingers(): void {
    pointer("pointerdown", { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 100 });
    pointer("pointerdown", { pointerId: 2, pointerType: "touch", clientX: 200, clientY: 100 });
  }

  it("zooms in when the fingers move apart and out when they come together", () => {
    twoFingers();
    pointer("pointermove", { pointerId: 2, pointerType: "touch", clientX: 240, clientY: 100 });
    expect(options.onpinch).toHaveBeenLastCalledWith(1);
    pointer("pointermove", { pointerId: 2, pointerType: "touch", clientX: 170, clientY: 100 });
    expect(options.onpinch).toHaveBeenLastCalledWith(-1);
    expect(options.ondrag).not.toHaveBeenCalled();
  });

  it("does not step for a small change", () => {
    twoFingers();
    pointer("pointermove", { pointerId: 2, pointerType: "touch", clientX: 210, clientY: 100 });
    expect(options.onpinch).not.toHaveBeenCalled();
  });

  it("does not turn the finger left behind into a drag", () => {
    twoFingers();
    pointer("pointerup", { pointerId: 2, pointerType: "touch" });
    pointer("pointermove", { pointerId: 1, pointerType: "touch", clientX: 300, clientY: 100 });
    expect(options.ondrag).not.toHaveBeenCalled();
  });
});

describe("detaching", () => {
  it("stops listening", () => {
    detach?.();
    detach = undefined;
    wheel({ deltaY: -100 });
    expect(options.onwheel).not.toHaveBeenCalled();
  });
});
