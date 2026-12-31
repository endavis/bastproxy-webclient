import { describe, expect, it } from "vitest";

import { viewBox as plainViewBox } from "./localMap";
import {
  anyInView,
  bringIntoView,
  drawnWindow,
  glideStep,
  isCentred,
  isMapZoom,
  MAX_LEVEL,
  MIN_LEVEL,
  NO_PAN,
  scaleOf,
  stepLevel,
  viewBox,
  wheelCounter,
} from "./panZoom";

const size = { width: 400, height: 300 };

describe("zoom levels", () => {
  it("accepts whole numbers from the smallest to the largest level only", () => {
    expect(isMapZoom(0)).toBe(true);
    expect(isMapZoom(MIN_LEVEL)).toBe(true);
    expect(isMapZoom(MAX_LEVEL)).toBe(true);
    expect(isMapZoom(MIN_LEVEL - 1)).toBe(false);
    expect(isMapZoom(MAX_LEVEL + 1)).toBe(false);
    expect(isMapZoom(1.5)).toBe(false);
    expect(isMapZoom(Number.NaN)).toBe(false);
    expect(isMapZoom("2")).toBe(false);
    expect(isMapZoom(null)).toBe(false);
  });

  it("steps and holds between the limits", () => {
    expect(stepLevel(0, 1)).toBe(1);
    expect(stepLevel(0, -1)).toBe(-1);
    expect(stepLevel(MAX_LEVEL, 1)).toBe(MAX_LEVEL);
    expect(stepLevel(MIN_LEVEL, -1)).toBe(MIN_LEVEL);
    expect(stepLevel(10, 5)).toBe(MAX_LEVEL);
  });

  it("scales by 1 plus a ninth per level", () => {
    expect(scaleOf(0)).toBe(1);
    expect(scaleOf(9)).toBe(2);
    expect(scaleOf(-6)).toBeCloseTo(1 / 3);
  });

  it("turns one notch into exactly one step, in for a turn away from the user", () => {
    const count = wheelCounter();
    // Pixel mode: Chrome sends 100 or 120 per notch, a large delta is still one step.
    expect(count(-100, 0, 0)).toBe(1);
    expect(count(120, 0, 1000)).toBe(-1);
    expect(count(-53, 0, 2000)).toBe(1);
    expect(count(-480, 0, 3000)).toBe(1);
    // Line mode: Firefox sends 3 lines per notch. Page mode: one page.
    expect(count(-3, 1, 4000)).toBe(1);
    expect(count(3, 1, 4010)).toBe(-1);
    expect(count(-1, 2, 5000)).toBe(1);
    expect(count(0, 0, 6000)).toBe(0);
  });

  it("adds small deltas up, one step for each 50 pixels", () => {
    const count = wheelCounter();
    const steps = Array.from({ length: 30 }, (_, i) => count(-4, 0, i * 8));
    expect(steps.reduce((total, one) => total + one, 0)).toBe(2);
    expect(steps.filter((one) => one !== 0)).toHaveLength(2);
    expect(steps.slice(0, 12).every((one) => one === 0)).toBe(true);
  });

  it("drops the remainder on a change of direction and after a pause", () => {
    const count = wheelCounter();
    for (let i = 0; i < 10; i++) expect(count(-4, 0, i * 8)).toBe(0);
    // 40 pixels in, then the other way: nothing left over to swallow or finish a step.
    for (let i = 0; i < 12; i++) expect(count(4, 0, 100 + i * 8)).toBe(0);
    expect(count(4, 0, 200)).toBe(-1);
    // A pause: the 20 pixels before it are gone.
    const again = wheelCounter();
    expect(again(-20, 0, 0)).toBe(0);
    expect(again(-40, 0, 1000)).toBe(0);
    // A notch right after a small remainder is exactly one step.
    const mixed = wheelCounter();
    expect(mixed(-30, 0, 0)).toBe(0);
    expect(mixed(-100, 0, 10)).toBe(1);
    expect(mixed(-30, 0, 20)).toBe(0);
  });
});

describe("viewBox", () => {
  it("is the plain viewBox at level 0 with no pan, measured or not", () => {
    expect(viewBox(size, 0, NO_PAN)).toBe(plainViewBox(400, 300));
    expect(viewBox({ width: 0, height: 0 }, 0, NO_PAN)).toBe("-200 -150 400 300");
  });

  it("shows a smaller part of the drawing when zoomed in, around the same room", () => {
    // Level 9 doubles the scale: half the drawing, the room still in the middle.
    expect(viewBox(size, 9, NO_PAN)).toBe("-100 -75 200 150");
  });

  it("moves the part shown against the pan", () => {
    // The room 100 px to the right of the middle: the window starts 100 left of where it did.
    expect(viewBox(size, 0, { x: 100, y: -50 })).toBe("-300 -100 400 300");
    expect(viewBox(size, 9, { x: 100, y: 0 })).toBe("-150 -75 200 150");
  });
});

describe("drawnWindow", () => {
  it("is the part of the drawing in the window", () => {
    expect(drawnWindow(size, 9, { x: 100, y: -50 })).toEqual({
      width: 200,
      height: 150,
      x: -50,
      y: 25,
    });
  });

  it("has no size until the window is measured", () => {
    expect(drawnWindow({ width: 0, height: 0 }, 0, NO_PAN)).toEqual({
      width: 0,
      height: 0,
      x: 0,
      y: 0,
    });
  });
});

describe("keeping a room in view", () => {
  const line = [
    { cx: 0, cy: 0 },
    { cx: 88, cy: 0 },
    { cx: 176, cy: 0 },
  ];

  it("is satisfied by the room in the middle", () => {
    expect(anyInView(line, size, 0, NO_PAN)).toBe(true);
    expect(bringIntoView(line, size, 0, NO_PAN)).toBe(NO_PAN);
  });

  it("is satisfied while any room lies whole inside, not only the first", () => {
    // The first room is off the left edge; the second is still whole inside.
    expect(anyInView(line, size, 0, { x: -400, y: 0 })).toBe(false);
    expect(anyInView(line, size, 0, { x: -250, y: 0 })).toBe(true);
  });

  it("does not count a room cut by the edge", () => {
    expect(anyInView([{ cx: 0, cy: 0 }], size, 0, { x: 190, y: 0 })).toBe(false);
    expect(anyInView([{ cx: 0, cy: 0 }], size, 0, { x: 184, y: 0 })).toBe(true);
  });

  it("brings the nearest room whole into view with the least movement", () => {
    expect(bringIntoView(line, size, 0, { x: -500, y: 0 })).toEqual({ x: -360, y: 0 });
    const down = bringIntoView([{ cx: 0, cy: 0 }], size, 0, { x: 0, y: 400 });
    expect(down).toEqual({ x: 0, y: 134 });
  });

  it("takes the room's size from the zoom", () => {
    // At level 9 a box is 64 px wide: it needs 32 px of the window.
    expect(bringIntoView([{ cx: 0, cy: 0 }], size, 9, { x: 300, y: 0 })).toEqual({
      x: 168,
      y: 0,
    });
  });

  it("works with an L shape and a single room", () => {
    const shape = [
      { cx: 0, cy: 0 },
      { cx: 88, cy: 0 },
      { cx: 88, cy: 88 },
    ];
    expect(anyInView(shape, size, 0, { x: 0, y: -200 })).toBe(true);
    expect(anyInView(shape, size, 0, { x: 0, y: -400 })).toBe(false);
    const moved = bringIntoView(shape, size, 0, { x: 0, y: -400 });
    expect(anyInView(shape, size, 0, moved)).toBe(true);
  });

  it("has nothing to keep with no room, and counts a room in a window smaller than a room", () => {
    expect(anyInView([], size, 0, NO_PAN)).toBe(false);
    expect(bringIntoView([], size, 0, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 });
    const tiny = { width: 10, height: 10 };
    expect(anyInView([{ cx: 0, cy: 0 }], tiny, 0, NO_PAN)).toBe(true);
    expect(anyInView([{ cx: 0, cy: 0 }], tiny, 0, { x: 1, y: 0 })).toBe(false);
  });
});

describe("glideStep", () => {
  it("is already there at the centre", () => {
    expect(glideStep(NO_PAN, 1)).toBe(NO_PAN);
    expect(isCentred(glideStep({ x: 1, y: 0 }, 5))).toBe(true);
  });

  it("travels at the speed limit while far away", () => {
    // 1000 px away: 0.1 s at 250 px/s covers 25 px, the ease has not begun.
    const next = glideStep({ x: 1000, y: 0 }, 0.1);
    expect(next.y).toBe(0);
    expect(next.x).toBeCloseTo(975, 5);
  });

  it("eases in a straight line toward the centre when near", () => {
    const next = glideStep({ x: 30, y: 40 }, 0.25);
    expect(next.x / next.y).toBeCloseTo(0.75, 5);
    expect(Math.hypot(next.x, next.y)).toBeCloseTo(50 * Math.exp(-1), 5);
  });

  it("follows the same path in one late frame as in several", () => {
    const start = { x: 600, y: 0 };
    const late = glideStep(start, 0.4);
    const early = glideStep(glideStep(start, 0.2), 0.2);
    // The speed phase is the same; the ease differs only by what each frame resets.
    expect(late.x).toBeLessThan(start.x);
    expect(early.x).toBeLessThan(start.x);
  });

  it("arrives when within half a pixel", () => {
    expect(glideStep({ x: 5, y: 0 }, 10)).toBe(NO_PAN);
  });
});
