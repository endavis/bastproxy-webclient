import { describe, expect, it, vi } from "vitest";

import { applyFont, fontItems, isFontFamily, isFontSize, type WindowFont } from "./font";

function labels(font: WindowFont): string[] {
  return fontItems(font, () => undefined).map((item) => item.label);
}

function pick(font: WindowFont, label: string): ReturnType<typeof vi.fn> {
  const onfont = vi.fn();
  const item = fontItems(font, onfont).find((entry) => entry.label === label);
  if (item === undefined) throw new Error(`no item ${label}`);
  item.select();
  return onfont;
}

describe("fontItems", () => {
  it("lists the families and the size steps, but not Default font, when nothing is set", () => {
    expect(labels({})).toEqual([
      "Font: Default",
      "Font: Monospace",
      "Font: Courier New",
      "Font: Consolas",
      "Font: DejaVu Sans Mono",
      "Font: Sans-serif",
      "Larger font",
      "Smaller font",
    ]);
  });

  it("has unique labels", () => {
    const all = labels({ fontFamily: "sans", fontSize: 120 });
    expect(new Set(all).size).toBe(all.length);
  });

  it("checks Default when no family is set, else the chosen family", () => {
    const checked = (font: WindowFont): string[] =>
      fontItems(font, () => undefined)
        .filter((item) => item.checked === true)
        .map((item) => item.label);
    expect(checked({})).toEqual(["Font: Default"]);
    expect(checked({ fontFamily: "consolas" })).toEqual(["Font: Consolas"]);
  });

  it("selects a family by id", () => {
    expect(pick({}, "Font: DejaVu Sans Mono")).toHaveBeenCalledWith({ fontFamily: "dejavu" });
    expect(pick({ fontFamily: "sans" }, "Font: Default")).toHaveBeenCalledWith({
      fontFamily: undefined,
    });
  });

  it("steps the size by ten percent from 100", () => {
    expect(pick({}, "Larger font")).toHaveBeenCalledWith({ fontSize: 110 });
    expect(pick({ fontSize: 110 }, "Smaller font")).toHaveBeenCalledWith({ fontSize: 100 });
    expect(pick({}, "Smaller font")).toHaveBeenCalledWith({ fontSize: 90 });
  });

  it("leaves out Larger at the maximum and Smaller at the minimum", () => {
    expect(labels({ fontSize: 200 })).not.toContain("Larger font");
    expect(labels({ fontSize: 200 })).toContain("Smaller font");
    expect(labels({ fontSize: 50 })).not.toContain("Smaller font");
    expect(labels({ fontSize: 50 })).toContain("Larger font");
  });

  it("offers Default font once anything is set, and it clears both", () => {
    expect(labels({})).not.toContain("Default font");
    expect(labels({ fontSize: 120 })).toContain("Default font");
    expect(labels({ fontFamily: "sans" })).toContain("Default font");
    expect(pick({ fontSize: 120 }, "Default font")).toHaveBeenCalledWith({
      fontFamily: undefined,
      fontSize: undefined,
    });
  });
});

describe("isFontFamily and isFontSize", () => {
  it("accept only known ids and integer percentages from 50 to 200", () => {
    expect(isFontFamily("courier")).toBe(true);
    expect(isFontFamily("Comic Sans")).toBe(false);
    expect(isFontFamily(3)).toBe(false);
    expect(isFontSize(50)).toBe(true);
    expect(isFontSize(200)).toBe(true);
    expect(isFontSize(49)).toBe(false);
    expect(isFontSize(201)).toBe(false);
    expect(isFontSize(100.5)).toBe(false);
    expect(isFontSize("100")).toBe(false);
  });
});

describe("applyFont", () => {
  it("writes the family and the size through the CSSOM", () => {
    const element = document.createElement("div");
    applyFont(element, "sans", 120);
    expect(element.style.getPropertyValue("font-family")).toBe("var(--font-interface)");
    expect(element.style.getPropertyValue("font-size")).toBe("120%");
  });

  it("removes what is undefined or unknown", () => {
    const element = document.createElement("div");
    applyFont(element, "monospace", 90);
    applyFont(element, undefined, undefined);
    expect(element.style.getPropertyValue("font-family")).toBe("");
    expect(element.style.getPropertyValue("font-size")).toBe("");
    applyFont(element, "bogus");
    expect(element.style.getPropertyValue("font-family")).toBe("");
  });
});
