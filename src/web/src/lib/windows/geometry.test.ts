import { describe, expect, it } from "vitest";

import {
  anchorRect,
  applyRect,
  clampRect,
  defaultRect,
  fitHeight,
  fitWidth,
  moveBy,
  resizeBy,
} from "./geometry";

const view = { width: 800, height: 600 };

describe("fitWidth", () => {
  const rect = { x: 10, y: 20, width: 200, height: 100 };

  it("sets the width and keeps y and height", () => {
    expect(fitWidth(rect, 300, view)).toEqual({ x: 10, y: 20, width: 300, height: 100 });
  });

  it("raises a narrow width to the minimum", () => {
    expect(fitWidth(rect, 50, view).width).toBe(160);
  });

  it("limits the width to the viewport", () => {
    expect(fitWidth(rect, 2000, view)).toEqual({ x: 0, y: 20, width: 800, height: 100 });
  });

  it("moves x left when the window would pass the right edge", () => {
    expect(fitWidth({ ...rect, x: 700 }, 300, view).x).toBe(500);
  });
});

describe("fitHeight", () => {
  const rect = { x: 10, y: 20, width: 200, height: 100 };

  it("sets the height and keeps x and width", () => {
    expect(fitHeight(rect, 300, view)).toEqual({ x: 10, y: 20, width: 200, height: 300 });
  });

  it("raises a short height to the minimum", () => {
    expect(fitHeight(rect, 20, view).height).toBe(80);
  });

  it("limits the height to the viewport", () => {
    expect(fitHeight(rect, 2000, view)).toEqual({ x: 10, y: 0, width: 200, height: 600 });
  });

  it("moves y up when the window would pass the bottom edge", () => {
    expect(fitHeight({ ...rect, y: 500 }, 300, view).y).toBe(300);
  });
});

describe("clampRect", () => {
  it("keeps a rect that fits", () => {
    expect(clampRect({ x: 10, y: 20, width: 200, height: 100 }, view)).toEqual({
      x: 10,
      y: 20,
      width: 200,
      height: 100,
    });
  });

  it("pulls a rect back from every edge", () => {
    expect(clampRect({ x: -50, y: -50, width: 200, height: 100 }, view)).toMatchObject({
      x: 0,
      y: 0,
    });
    expect(clampRect({ x: 900, y: 900, width: 200, height: 100 }, view)).toMatchObject({
      x: 600,
      y: 500,
    });
  });

  it("shrinks an oversize rect to the viewport", () => {
    expect(clampRect({ x: 0, y: 0, width: 5000, height: 5000 }, view)).toEqual({
      x: 0,
      y: 0,
      width: 800,
      height: 600,
    });
  });

  it("never goes below the minimum size", () => {
    expect(clampRect({ x: 0, y: 0, width: 1, height: 1 }, view)).toMatchObject({
      width: 160,
      height: 80,
    });
  });
});

describe("defaultRect", () => {
  it("opens at the size it is given, kept inside the viewport", () => {
    expect(defaultRect(0, view, { width: 480, height: 400 })).toMatchObject({
      width: 480,
      height: 400,
    });
    const small = defaultRect(0, { width: 300, height: 200 }, { width: 480, height: 400 });
    expect(small).toEqual({ x: 0, y: 0, width: 300, height: 200 });
  });

  it("is right-aligned and cascades with the open count", () => {
    const first = defaultRect(0, view);
    const second = defaultRect(1, view);
    expect(first.x + first.width).toBeLessThanOrEqual(view.width);
    expect(second.x).toBeLessThan(first.x);
    expect(second.y).toBeGreaterThan(first.y);
  });

  it("stays inside a small viewport", () => {
    const rect = defaultRect(9, { width: 300, height: 200 });
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(300);
    expect(rect.y + rect.height).toBeLessThanOrEqual(200);
  });
});

describe("moveBy and resizeBy", () => {
  const rect = { x: 10, y: 10, width: 200, height: 100 };

  it("move and clamp", () => {
    expect(moveBy(rect, 5, 7, view)).toMatchObject({ x: 15, y: 17 });
    expect(moveBy(rect, -100, -100, view)).toMatchObject({ x: 0, y: 0 });
  });

  it("resize and clamp", () => {
    expect(resizeBy(rect, 10, 10, view)).toMatchObject({ width: 210, height: 110 });
    expect(resizeBy(rect, -1000, -1000, view)).toMatchObject({ width: 160, height: 80 });
    expect(resizeBy(rect, 1000, 1000, view)).toMatchObject({ x: 0, y: 0, width: 800, height: 600 });
  });
});

describe("applyRect", () => {
  it("writes the geometry in pixels through the CSSOM", () => {
    const element = document.createElement("div");
    applyRect(element, { x: 1, y: 2, width: 3, height: 4 });
    expect(element.style.left).toBe("1px");
    expect(element.style.top).toBe("2px");
    expect(element.style.width).toBe("3px");
    expect(element.style.height).toBe("4px");
  });
});

describe("applyRect when shaded", () => {
  it("removes the height and keeps the rest", () => {
    const element = document.createElement("div");
    applyRect(element, { x: 1, y: 2, width: 3, height: 4 });
    applyRect(element, { x: 5, y: 6, width: 7, height: 8 }, true);
    expect(element.style.left).toBe("5px");
    expect(element.style.width).toBe("7px");
    expect(element.style.height).toBe("");
    applyRect(element, { x: 5, y: 6, width: 7, height: 8 }, false);
    expect(element.style.height).toBe("8px");
  });
});

describe("anchorRect", () => {
  const viewport = { width: 1000, height: 800 };
  const rect = { x: 123, y: 321, width: 300, height: 200 };

  it.each([
    ["top_left", 0, 0],
    ["top", 350, 0],
    ["top_right", 700, 0],
    ["left", 0, 300],
    ["center", 350, 300],
    ["right", 700, 300],
    ["bottom_left", 0, 600],
    ["bottom", 350, 600],
    ["bottom_right", 700, 600],
  ] as const)("puts %s at %i,%i and keeps the size", (anchor, x, y) => {
    expect(anchorRect(rect, anchor, viewport)).toEqual({ x, y, width: 300, height: 200 });
  });

  it("fits a window larger than the viewport before anchoring", () => {
    expect(anchorRect({ x: 5, y: 5, width: 2000, height: 2000 }, "bottom_right", viewport)).toEqual(
      { x: 0, y: 0, width: 1000, height: 800 },
    );
  });

  it("raises a window smaller than the minimum to it", () => {
    const placed = anchorRect({ x: 0, y: 0, width: 10, height: 10 }, "bottom_right", viewport);
    expect(placed).toEqual({ x: 840, y: 720, width: 160, height: 80 });
  });
});
