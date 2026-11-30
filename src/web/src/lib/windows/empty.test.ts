import { describe, expect, it } from "vitest";

import { isEmpty, isRecord } from "./empty";

describe("isEmpty", () => {
  it.each([[null], [undefined], [[]], [{}]])("is true for %j", (value) => {
    expect(isEmpty(value)).toBe(true);
  });

  it.each([[0], [""], [false], [[0]], [{ a: null }], ["text"], [5]])("is false for %j", (value) => {
    expect(isEmpty(value)).toBe(false);
  });
});

describe("isRecord", () => {
  it("accepts plain objects only", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
    expect(isRecord("x")).toBe(false);
  });
});
