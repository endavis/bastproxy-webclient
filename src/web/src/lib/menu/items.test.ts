import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { appendUnique, type MenuItem } from "./items";

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
});

function action(label: string): MenuItem {
  return { label, select: () => undefined };
}

describe("appendUnique", () => {
  it("keeps the base items and then the extra ones, in order", () => {
    const result = appendUnique([action("a"), action("b")], [action("c"), action("d")]);
    expect(result.map((item) => item.label)).toEqual(["a", "b", "c", "d"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("drops an extra item whose label is in the base, with a warning", () => {
    const result = appendUnique([action("Shade")], [action("Shade"), action("Mine")]);
    expect(result.map((item) => item.label)).toEqual(["Shade", "Mine"]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("Shade");
  });

  it("drops a later extra item that repeats an earlier extra label", () => {
    const result = appendUnique([], [action("x"), action("x")]);
    expect(result).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("returns the base items for no extras", () => {
    expect(appendUnique([action("a")], [])).toHaveLength(1);
  });
});
