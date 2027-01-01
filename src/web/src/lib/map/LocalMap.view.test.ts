import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LocalMap from "./LocalMap.svelte";
import { drawLocalMap, parseLocalMap, type LocalMapData } from "./localMap";

vi.mock("./localMap", async (original) => {
  const real = await original<typeof import("./localMap")>();
  return { ...real, drawLocalMap: vi.fn(real.drawLocalMap) };
});

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function build(): LocalMapData {
  const built = parseLocalMap({
    uid: "1",
    colors: { road: "#336699" },
    rooms: [
      { uid: "1", name: "Square", terrain: "road", pos: { x: 0, y: 0, z: 0 }, exits: [] },
      { uid: "2", name: "Lane", terrain: "road", pos: { x: 1, y: 0, z: 0 }, exits: [] },
    ],
  });
  if (built === null) throw new Error("not a map");
  return built;
}
const map = build();

interface Handle {
  glideBack: () => void;
  centre: () => void;
  isMoved: () => boolean;
  zoomBy: (steps: number) => void;
  panBy: (dx: number, dy: number) => void;
  reveal: (uid: string) => void;
  drawnWindow: (unmeasured?: { width: number; height: number }) => {
    width: number;
    height: number;
    x: number;
    y: number;
  };
  cancelPress: () => void;
}

function render(props: { zoom?: number; onzoom?: (level: number) => void } = {}): Handle {
  app = mount(LocalMap, { target, props: { map, ...props } });
  flushSync();
  return app as unknown as Handle;
}

const svg = (): SVGSVGElement => {
  const found = target.querySelector("svg");
  if (!found) throw new Error("no svg");
  return found;
};
const viewBox = (): string | null => svg().getAttribute("viewBox");
const button = (label: string): HTMLButtonElement | null =>
  [...target.querySelectorAll<HTMLButtonElement>("[data-map-controls] button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent.trim()) === label,
  ) ?? null;

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
  vi.mocked(drawLocalMap).mockClear();
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("LocalMap zoom", () => {
  it("keeps today's viewBox at level 0", () => {
    render();
    expect(viewBox()).toBe("-200 -150 400 300");
  });

  it("zooms with the buttons and reports the level", () => {
    const onzoom = vi.fn();
    render({ onzoom });
    button("Zoom in")?.click();
    flushSync();
    expect(onzoom).toHaveBeenLastCalledWith(1);
    expect(viewBox()).toBe(
      `${-200 / (10 / 9)} ${-150 / (10 / 9)} ${400 / (10 / 9)} ${300 / (10 / 9)}`,
    );
    button("Zoom out")?.click();
    button("Zoom out")?.click();
    flushSync();
    expect(onzoom).toHaveBeenLastCalledWith(-1);
  });

  it("disables the buttons at the limits", () => {
    render({ zoom: 11 });
    expect(button("Zoom in")?.disabled).toBe(true);
    expect(button("Zoom out")?.disabled).toBe(false);
  });

  it("disables Zoom out at the smallest level", () => {
    render({ zoom: -6 });
    expect(button("Zoom out")?.disabled).toBe(true);
  });

  it("starts at the zoom prop and ignores a value that is not a level", () => {
    render({ zoom: 9 });
    expect(viewBox()).toBe("-100 -75 200 150");
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render({ zoom: 99 });
    expect(viewBox()).toBe("-200 -150 400 300");
  });

  it("zooms on a plain wheel and leaves Ctrl+wheel alone", () => {
    render();
    const box = target.querySelector(".map");
    const plain = new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true });
    box?.dispatchEvent(plain);
    flushSync();
    expect(plain.defaultPrevented).toBe(true);
    expect(viewBox()).not.toBe("-200 -150 400 300");
    const control = new WheelEvent("wheel", {
      deltaY: -100,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    const before = viewBox();
    box?.dispatchEvent(control);
    flushSync();
    expect(control.defaultPrevented).toBe(false);
    expect(viewBox()).toBe(before);
  });

  it("leaves the text of the rooms out when zoomed far out", () => {
    render({ zoom: -2 });
    expect(svg().classList.contains("compact")).toBe(false);
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render({ zoom: -3 });
    expect(svg().classList.contains("compact")).toBe(true);
  });

  it("does not redraw the rooms for a zoom or a pan", () => {
    const handle = render();
    const drawn = vi.mocked(drawLocalMap).mock.calls.length;
    handle.zoomBy(2);
    handle.panBy(30, 10);
    handle.panBy(5, 5);
    flushSync();
    expect(vi.mocked(drawLocalMap).mock.calls).toHaveLength(drawn);
    expect(viewBox()).not.toBe("-200 -150 400 300");
  });
});

describe("LocalMap pan", () => {
  it("offers Center Map only when the map was moved, and jumps back", () => {
    const handle = render();
    expect(button("Center Map")).toBeNull();
    expect(handle.isMoved()).toBe(false);
    handle.panBy(50, 0);
    flushSync();
    expect(handle.isMoved()).toBe(true);
    expect(viewBox()).toBe("-250 -150 400 300");
    button("Center Map")?.click();
    flushSync();
    expect(viewBox()).toBe("-200 -150 400 300");
    expect(button("Center Map")).toBeNull();
  });

  it("keeps the zoom when it centres", () => {
    const handle = render({ zoom: 9 });
    handle.panBy(40, 0);
    handle.centre();
    flushSync();
    expect(viewBox()).toBe("-100 -75 200 150");
  });

  it("keeps at least one whole room in view", () => {
    const handle = render();
    handle.panBy(5000, 0);
    flushSync();
    // The room at the right edge is as far as the map goes.
    expect(viewBox()).toBe("-384 -150 400 300");
  });

  it("drags with the mouse and the controls are not part of the drag", () => {
    const handle = render();
    const box = target.querySelector(".map");
    const press = (el: Element | null, type: string, x: number): void => {
      el?.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: "mouse",
          clientX: x,
          clientY: 0,
        }),
      );
    };
    press(button("Zoom in"), "pointerdown", 0);
    press(box, "pointermove", 40);
    flushSync();
    expect(handle.isMoved()).toBe(false);
    press(box, "pointerup", 40);
    press(box, "pointerdown", 0);
    press(box, "pointermove", 40);
    flushSync();
    expect(handle.isMoved()).toBe(true);
    expect(viewBox()).toBe("-240 -150 400 300");
  });

  it("reveals a room that lies outside the window and leaves a room in view alone", () => {
    const handle = render();
    handle.zoomBy(11);
    handle.reveal("1");
    expect(handle.isMoved()).toBe(false);
    // At level 11 room 2 is 196 px from the middle and its box is 71 px wide: 14 units of drawing too far.
    handle.reveal("2");
    flushSync();
    expect(handle.isMoved()).toBe(true);
    const shown = handle.drawnWindow({ width: 400, height: 300 });
    expect(shown.x).toBeCloseTo(14, 5);
    expect(shown.y).toBeCloseTo(0, 5);
  });

  it("describes the window it shows, with the size it was told while unmeasured", () => {
    const handle = render({ zoom: 9 });
    expect(handle.drawnWindow()).toEqual({ width: 0, height: 0, x: 0, y: 0 });
    expect(handle.drawnWindow({ width: 400, height: 300 })).toEqual({
      width: 200,
      height: 150,
      x: 0,
      y: 0,
    });
  });
});

describe("LocalMap glide", () => {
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

  it("glides back to the room, then stops", () => {
    const clock = frames();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const handle = render();
    handle.panBy(40, 0);
    flushSync();
    handle.glideBack();
    clock.run(100);
    expect(handle.isMoved()).toBe(true);
    expect(viewBox()).not.toBe("-240 -150 400 300");
    for (let step = 0; step < 40; step++) clock.run(100);
    expect(handle.isMoved()).toBe(false);
    expect(clock.pending()).toBe(0);
  });

  it("jumps with reduced motion", () => {
    const clock = frames();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    const handle = render();
    handle.panBy(40, 0);
    handle.glideBack();
    flushSync();
    expect(handle.isMoved()).toBe(false);
    expect(clock.pending()).toBe(0);
  });

  it("does nothing when the map is not moved", () => {
    const clock = frames();
    const handle = render();
    handle.glideBack();
    expect(clock.pending()).toBe(0);
  });

  it("stops gliding when the user takes the map", () => {
    const clock = frames();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const handle = render();
    handle.panBy(40, 0);
    handle.glideBack();
    expect(clock.pending()).toBe(1);
    handle.panBy(1, 0);
    expect(clock.pending()).toBe(0);
  });

  it("stops its frame when the window goes away", async () => {
    const clock = frames();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const handle = render();
    handle.panBy(40, 0);
    handle.glideBack();
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    await tick();
    expect(clock.pending()).toBe(0);
  });
});
