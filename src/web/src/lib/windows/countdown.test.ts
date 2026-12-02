import { describe, expect, it } from "vitest";

import { formatRemaining, remainingSeconds } from "./countdown";

describe("remainingSeconds", () => {
  it("counts the whole seconds to the end time", () => {
    expect(remainingSeconds(1065, 1_000_000)).toBe(65);
  });

  it("rounds a part second up, so zero means the end has come", () => {
    expect(remainingSeconds(1000.4, 1_000_000)).toBe(1);
    expect(remainingSeconds(1000, 1_000_000)).toBe(0);
  });

  it("is zero, not negative, after the end time", () => {
    expect(remainingSeconds(900, 1_000_000)).toBe(0);
  });
});

describe("formatRemaining", () => {
  it.each([
    [0, "0:00"],
    [5, "0:05"],
    [59, "0:59"],
    [60, "1:00"],
    [65, "1:05"],
    [3599, "59:59"],
    [3600, "1:00:00"],
    [3661, "1:01:01"],
    [-4, "0:00"],
  ])("formats %s as %s", (seconds, text) => {
    expect(formatRemaining(seconds)).toBe(text);
  });

  it.each([
    [0, "mm:ss", "00:00"],
    [65, "mm:ss", "01:05"],
    [3599, "mm:ss", "59:59"],
    [3661, "mm:ss", "61:01"],
    [6000, "mm:ss", "100:00"],
    [-4, "mm:ss", "00:00"],
    [0, "h:mm:ss", "0:00:00"],
    [65, "h:mm:ss", "0:01:05"],
    [3661, "h:mm:ss", "1:01:01"],
    [65, "auto", "1:05"],
    [3661, "auto", "1:01:01"],
  ] as const)("formats %s as %s: %s", (seconds, format, text) => {
    expect(formatRemaining(seconds, format)).toBe(text);
  });
});
