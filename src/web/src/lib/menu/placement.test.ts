import { describe, expect, it } from "vitest";

import { placeTopLevel, type Box } from "./placement";

const viewport = { width: 800, height: 600 };

function box(left: number, right: number, top = 100, bottom = 200): Box {
  return { left, right, top, bottom };
}

describe("placeTopLevel", () => {
  it("does not flip a list that fits", () => {
    const result = placeTopLevel(box(300, 400), box(380, 400, 80, 100), viewport, "end");
    expect(result).toEqual({ flipX: false, flipY: false, pinLeft: null });
  });

  it("opens an end-aligned list that runs off the left edge left-aligned to its button", () => {
    const result = placeTopLevel(box(-60, 40), box(0, 40, 80, 100), viewport, "end");
    expect(result.flipX).toBe(true);
    expect(result.pinLeft).toBeNull();
  });

  it("opens a start-aligned list that runs off the right edge right-aligned to its button", () => {
    const result = placeTopLevel(box(740, 840), box(740, 790, 80, 100), viewport, "start");
    expect(result.flipX).toBe(true);
    expect(result.pinLeft).toBeNull();
  });

  it("does not flip an end-aligned list that only runs off the right edge", () => {
    expect(placeTopLevel(box(740, 840), box(800, 840), viewport, "end").flipX).toBe(false);
  });

  it("opens upward when the list runs off the bottom and there is more room above", () => {
    const result = placeTopLevel(box(300, 400, 500, 650), box(380, 400, 480, 500), viewport, "end");
    expect(result.flipY).toBe(true);
  });

  it("stays downward when there is more room below, even if neither side fits", () => {
    const result = placeTopLevel(box(300, 400, 100, 650), box(380, 400, 80, 100), viewport, "end");
    expect(result.flipY).toBe(false);
  });

  it("pins a list wider than the viewport to the left edge instead of flipping", () => {
    const result = placeTopLevel(box(-300, 600), box(500, 540, 80, 100), viewport, "end");
    expect(result).toEqual({ flipX: false, flipY: false, pinLeft: -500 });
  });

  it("pins when flipping would run off the other edge", () => {
    const result = placeTopLevel(box(-100, 700), box(10, 50, 80, 100), viewport, "end");
    expect(result.flipX).toBe(false);
    expect(result.pinLeft).toBe(-10);
  });
});
