import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { prependUnique, type MenuItem } from "./items";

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

describe("prependUnique", () => {
  it("keeps the extra items and then the base ones, in order", () => {
    const result = prependUnique([action("c"), action("d")], [action("a"), action("b")]);
    expect(result.map((item) => item.label)).toEqual(["c", "d", "a", "b"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("drops an extra item whose label is in the base, with a warning", () => {
    const result = prependUnique([action("Layer"), action("Mine")], [action("Layer")]);
    expect(result.map((item) => item.label)).toEqual(["Mine", "Layer"]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("Layer");
  });

  it("drops a later extra item that repeats an earlier extra label", () => {
    const result = prependUnique([action("x"), action("x")], []);
    expect(result).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("returns the base items for no extras", () => {
    expect(prependUnique([], [action("a")])).toHaveLength(1);
  });
});
