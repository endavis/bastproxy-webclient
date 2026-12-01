import { describe, expect, it } from "vitest";

import { pickActive } from "./tabs";

describe("pickActive", () => {
  it("keeps the saved tab when it is declared", () => {
    expect(pickActive(["a", "b", "c"], "b")).toBe("b");
  });

  it("falls back to the first tab when the saved one is not declared or absent", () => {
    expect(pickActive(["a", "b"], "gone")).toBe("a");
    expect(pickActive(["a", "b"], null)).toBe("a");
  });

  it("is null when no tab is declared", () => {
    expect(pickActive([], "a")).toBeNull();
    expect(pickActive([], null)).toBeNull();
  });
});
