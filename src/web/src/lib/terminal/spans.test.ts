import { describe, expect, it } from "vitest";

import { spanClass } from "./spans";

describe("spanClass", () => {
  it("is empty for a plain span", () => {
    expect(spanClass({ text: "a", fg: null, bg: null, bold: false })).toBe("");
  });

  it("names each colour and bold", () => {
    expect(spanClass({ text: "a", fg: 1, bg: 200, bold: true })).toBe("fg-1 bg-200 bold");
  });

  it("keeps colour 0", () => {
    expect(spanClass({ text: "a", fg: 0, bg: null, bold: false })).toBe("fg-0");
  });
});
