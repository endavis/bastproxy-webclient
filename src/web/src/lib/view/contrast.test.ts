import { describe, expect, it } from "vitest";

import { badgeChip, contrastRatio, luminance, pickText } from "./contrast";

describe("contrast", () => {
  it("measures luminance and ratio", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 3);
    expect(contrastRatio("#ff0000", "#000000")).toBeCloseTo(5.25, 1);
  });

  it("picks black or white by contrast", () => {
    expect(pickText("#ff0000")).toBe("#000000");
    expect(pickText("#000080")).toBe("#ffffff");
    expect(pickText("#ffffff")).toBe("#000000");
  });

  it("has no chip without a colour", () => {
    expect(badgeChip(null, null)).toBeNull();
  });

  it("fills with fg and picks the text when only fg is set", () => {
    expect(badgeChip(9, null)).toEqual({ background: "#ff0000", color: "#000000" });
  });

  it("fills with bg and picks the text when only bg is set", () => {
    const chip = badgeChip(null, 4);
    expect(chip?.background).toBe("#0000ee");
    expect(chip?.color).toBe("#ffffff");
  });

  it("keeps fg as the text when it clears 4.5:1 against bg", () => {
    expect(badgeChip(15, 0)).toEqual({ background: "#000000", color: "#ffffff" });
    expect(badgeChip(11, 4)?.color).toBe("#ffff00");
  });

  it("ignores an fg that is too faint against bg", () => {
    expect(badgeChip(4, 0)).toEqual({ background: "#000000", color: "#ffffff" });
  });
});
