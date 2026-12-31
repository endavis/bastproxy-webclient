import { describe, expect, it } from "vitest";

import { addDirection, cellKey, exitFits, MAX_SPAN, pairLines, stubArrow } from "./exitLines";

const cells = (...spots: [number, number][]): Set<string> =>
  new Set(spots.map(([x, y]) => cellKey(x, y)));
const end = (
  x: number,
  y: number,
  out: { locked: boolean; oneWay: boolean } | null,
  edge = 16,
): { at: { x: number; y: number }; edge: number; out: typeof out } => ({
  at: { x, y },
  edge,
  out,
});
const plain = { locked: false, oneWay: false };

describe("addDirection", () => {
  it("is locked or one way only when every exit is", () => {
    const first = addDirection(null, { locked: true, oneWay: true });
    expect(first).toEqual({ locked: true, oneWay: true });
    expect(addDirection(first, { locked: true, oneWay: false })).toEqual({
      locked: true,
      oneWay: false,
    });
    expect(addDirection(first, { locked: false, oneWay: true })).toEqual({
      locked: false,
      oneWay: true,
    });
  });
});

describe("exitFits", () => {
  const n = [0, -1] as const;
  const se = [1, 1] as const;

  it("fits a neighbour along the vector", () => {
    expect(exitFits({ x: 0, y: 0 }, { x: 0, y: -1 }, n, cells())).toBe(true);
    expect(exitFits({ x: 2, y: 3 }, { x: 3, y: 4 }, se, cells())).toBe(true);
  });

  it("fits a room several cells away when no room sits between", () => {
    expect(exitFits({ x: 0, y: 0 }, { x: 0, y: -3 }, n, cells([0, 0], [0, -3]))).toBe(true);
    expect(exitFits({ x: 0, y: 0 }, { x: 0, y: -3 }, n, cells([0, -2]))).toBe(false);
  });

  it.each([
    ["the wrong way", { x: 0, y: 1 }],
    ["off the line", { x: 1, y: -1 }],
    ["its own cell", { x: 0, y: 0 }],
    ["a fraction away", { x: 0, y: -1.5 }],
    ["too far", { x: 0, y: -(MAX_SPAN + 1) }],
  ])("does not fit %s", (_name, to) => {
    expect(exitFits({ x: 0, y: 0 }, to, n, cells())).toBe(false);
  });

  it("fits the farthest span", () => {
    expect(exitFits({ x: 0, y: 0 }, { x: 0, y: -MAX_SPAN }, n, cells())).toBe(true);
  });
});

describe("pairLines", () => {
  it("draws one plain line", () => {
    expect(pairLines(end(0, 0, plain), end(88, 0, plain), false)).toEqual({
      lines: [{ cls: "link", x1: 0, y1: 0, x2: 88, y2: 0 }],
      arrows: [],
    });
  });

  it("marks a locked and a recent line", () => {
    const locked = { locked: true, oneWay: false };
    expect(pairLines(end(0, 0, locked), end(88, 0, locked), true).lines[0]?.cls).toBe(
      "link locked recent",
    );
  });

  it("draws a one-way exit with the arrowhead at its target's edge", () => {
    const shapes = pairLines(end(0, 0, { locked: false, oneWay: true }), end(88, 0, null), false);
    expect(shapes.lines).toHaveLength(1);
    expect(shapes.arrows).toEqual([{ cls: "arrow", points: "72,0 64,4 64,-4" }]);
  });

  it("starts the arrowhead outside the rings of the target", () => {
    const shapes = pairLines(
      end(0, 0, { locked: true, oneWay: true }),
      end(88, 0, null, 16 + 4.5),
      false,
    );
    expect(shapes.arrows[0]).toEqual({ cls: "arrow locked", points: "67.5,0 59.5,4 59.5,-4" });
  });

  it("points a diagonal arrowhead along the line", () => {
    const shapes = pairLines(end(0, 0, { locked: false, oneWay: true }), end(88, 88, null), false);
    const [tip] = (shapes.arrows[0]?.points ?? "").split(" ");
    expect(tip).toBe("72,72");
  });

  it("splits a pair with different states into two halves, each coloured for its room", () => {
    const shapes = pairLines(end(0, 0, { locked: true, oneWay: false }), end(88, 0, plain), false);
    expect(shapes.lines).toEqual([
      { cls: "link locked", x1: 0, y1: 0, x2: 44, y2: 0 },
      { cls: "link", x1: 44, y1: 0, x2: 88, y2: 0 },
    ]);
  });

  it("keeps one line when both directions say the same", () => {
    const both = { locked: true, oneWay: false };
    expect(pairLines(end(0, 0, both), end(88, 0, both), false).lines).toHaveLength(1);
  });

  it("gives rooms on the same spot a line and no arrowhead", () => {
    const shapes = pairLines(end(0, 0, { locked: false, oneWay: true }), end(0, 0, null), false);
    expect(shapes.lines).toHaveLength(1);
    expect(shapes.arrows).toEqual([]);
  });
});

describe("stubArrow", () => {
  it("points out of the room along the vector", () => {
    expect(stubArrow({ x: 0, y: -34 }, [0, -1], "arrow leaves")).toEqual({
      cls: "arrow leaves",
      points: "0,-34 4,-26 -4,-26",
    });
  });

  it("normalises a diagonal vector", () => {
    const points = stubArrow({ x: 34, y: 34 }, [1, 1], "arrow").points.split(" ");
    expect(points[0]).toBe("34,34");
  });
});
