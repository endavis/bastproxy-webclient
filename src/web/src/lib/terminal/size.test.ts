import { describe, expect, it } from "vitest";

import { gridSize } from "./size";

describe("gridSize", () => {
  it("divides the box by the character size, rounding down", () => {
    expect(gridSize(805, 410, 8, 20)).toEqual({ cols: 100, rows: 20 });
  });

  it("is at least one by one", () => {
    expect(gridSize(2, 3, 8, 20)).toEqual({ cols: 1, rows: 1 });
  });

  it("is null before the character has a size", () => {
    expect(gridSize(800, 400, 0, 20)).toBeNull();
    expect(gridSize(800, 400, 8, 0)).toBeNull();
    expect(gridSize(800, 400, Number.NaN, 20)).toBeNull();
  });
});
