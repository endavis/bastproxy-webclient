import { describe, expect, it, vi } from "vitest";

import { isGroup, type MenuItem } from "../menu/items";

import {
  applyFont,
  FONT_CHOICES,
  FONT_SIZES,
  fontMenu,
  isFontFamily,
  isFontSize,
  type WindowFont,
} from "./font";

function child(group: MenuItem | undefined, label: string): MenuItem | undefined {
  return group !== undefined && isGroup(group)
    ? group.items.find((item) => item.label === label)
    : undefined;
}

/** The labels of a submenu ("Type" or "Size") of the Font group. */
function labels(font: WindowFont, submenu: string): string[] {
  const group = child(
    fontMenu(font, () => undefined),
    submenu,
  );
  return group !== undefined && isGroup(group) ? group.items.map((item) => item.label) : [];
}

function pick(font: WindowFont, submenu: string, label: string): ReturnType<typeof vi.fn> {
  const onfont = vi.fn();
  const item = child(child(fontMenu(font, onfont), submenu), label);
  if (item === undefined || isGroup(item)) throw new Error(`no item ${submenu} > ${label}`);
  item.select();
  return onfont;
}

describe("fontMenu", () => {
  it("is one Font group holding the Type and Size submenus", () => {
    const menu = fontMenu({}, () => undefined);
    expect(menu.label).toBe("Font");
    expect(menu.items.map((item) => item.label)).toEqual(["Type", "Size"]);
    expect(menu.items.every((item) => isGroup(item))).toBe(true);
  });

  it("lists Default and the families under Type", () => {
    expect(labels({}, "Type")).toEqual([
      "Default",
      "Monospace",
      "Courier New",
      "Consolas",
      "DejaVu Sans Mono",
      "Sans-serif",
    ]);
  });

  it("lists Larger and Smaller, but not Default, under Size when no size is set", () => {
    expect(labels({}, "Size")).toEqual(["Larger", "Smaller"]);
  });

  it("has unique labels in each submenu", () => {
    for (const submenu of ["Type", "Size"]) {
      const all = labels({ fontFamily: "sans", fontSize: 120 }, submenu);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it("checks Default when no family is set, else the chosen family", () => {
    const checked = (font: WindowFont): string[] => {
      const type = child(
        fontMenu(font, () => undefined),
        "Type",
      );
      if (type === undefined || !isGroup(type)) return [];
      return type.items
        .filter((item) => !isGroup(item) && item.checked === true)
        .map((item) => item.label);
    };
    expect(checked({})).toEqual(["Default"]);
    expect(checked({ fontFamily: "consolas" })).toEqual(["Consolas"]);
  });

  it("selects a family by id, and Type Default clears only the family", () => {
    expect(pick({}, "Type", "DejaVu Sans Mono")).toHaveBeenCalledWith({ fontFamily: "dejavu" });
    expect(pick({ fontFamily: "sans", fontSize: 120 }, "Type", "Default")).toHaveBeenCalledWith({
      fontFamily: undefined,
    });
  });

  it("steps the size by ten percent from 100", () => {
    expect(pick({}, "Size", "Larger")).toHaveBeenCalledWith({ fontSize: 110 });
    expect(pick({ fontSize: 110 }, "Size", "Smaller")).toHaveBeenCalledWith({ fontSize: 100 });
    expect(pick({}, "Size", "Smaller")).toHaveBeenCalledWith({ fontSize: 90 });
  });

  it("leaves out Larger at the maximum and Smaller at the minimum", () => {
    expect(labels({ fontSize: 200 }, "Size")).not.toContain("Larger");
    expect(labels({ fontSize: 200 }, "Size")).toContain("Smaller");
    expect(labels({ fontSize: 50 }, "Size")).not.toContain("Smaller");
    expect(labels({ fontSize: 50 }, "Size")).toContain("Larger");
  });

  it("offers Size Default only once a size is set, and it clears only the size", () => {
    expect(labels({}, "Size")).not.toContain("Default");
    expect(labels({ fontFamily: "sans" }, "Size")).not.toContain("Default");
    expect(labels({ fontSize: 120 }, "Size")).toContain("Default");
    expect(pick({ fontFamily: "sans", fontSize: 120 }, "Size", "Default")).toHaveBeenCalledWith({
      fontSize: undefined,
    });
  });
});

describe("fontMenu with a base size", () => {
  function sizeItems(font: WindowFont, base: number): readonly MenuItem[] {
    const group = child(
      fontMenu(font, () => undefined, base),
      "Size",
    );
    return group !== undefined && isGroup(group) ? group.items : [];
  }

  function run(font: WindowFont, base: number, label: string): ReturnType<typeof vi.fn> {
    const onfont = vi.fn();
    const group = child(fontMenu(font, onfont, base), "Size");
    const item =
      group !== undefined && isGroup(group)
        ? group.items.find((i) => i.label === label)
        : undefined;
    if (item === undefined || isGroup(item)) throw new Error(`no ${label}`);
    item.select();
    return onfont;
  }

  it("steps from the base size when the window has none", () => {
    expect(run({}, 120, "Larger")).toHaveBeenCalledWith({ fontSize: 130 });
    expect(run({}, 120, "Smaller")).toHaveBeenCalledWith({ fontSize: 110 });
  });

  it("prefers the window's own size over the base", () => {
    expect(run({ fontSize: 80 }, 120, "Larger")).toHaveBeenCalledWith({ fontSize: 90 });
  });

  it("has no Larger when the base is the maximum", () => {
    expect(sizeItems({}, 200).map((item) => item.label)).toEqual(["Smaller"]);
  });
});

describe("FONT_CHOICES and FONT_SIZES", () => {
  it("export the families and the sizes 50 to 200 in steps of ten", () => {
    expect(FONT_CHOICES.map((family) => family.id)).toContain("courier");
    expect(FONT_SIZES[0]).toBe(50);
    expect(FONT_SIZES.at(-1)).toBe(200);
    expect(FONT_SIZES).toHaveLength(16);
    expect(FONT_SIZES.every((size) => isFontSize(size))).toBe(true);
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
