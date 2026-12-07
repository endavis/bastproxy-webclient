import { describe, expect, it, vi } from "vitest";

import { isGroup, type MenuItem } from "../menu/items";

import {
  applyColors,
  colorMenu,
  COLOR_PARTS,
  defaultColor,
  drawnParts,
  isHexColor,
  isTransparency,
  mergeColors,
  parseColors,
  transparencyMenu,
  type ColorHandlers,
  type ColorPart,
} from "./colors";

const everything = new Set<ColorPart>(COLOR_PARTS.map((part) => part.id));

function handlers(extra: Partial<ColorHandlers> = {}): ColorHandlers {
  return { choose: vi.fn(), clear: vi.fn(), reset: vi.fn(), ...extra };
}

function labels(items: readonly MenuItem[]): string[] {
  return items.map((item) => item.label);
}

describe("parseColors", () => {
  it("keeps known parts with #rrggbb values, lower-cased", () => {
    expect(parseColors({ background: "#336699", text: "#ABCDEF" })).toEqual({
      background: "#336699",
      text: "#abcdef",
    });
  });

  it("drops unknown keys and non-hex values", () => {
    expect(parseColors({ background: "red", nope: "#000000", text: "#fff", border: 3 })).toBe(
      undefined,
    );
    expect(parseColors({ links: "#112233", nope: "#000000" })).toEqual({ links: "#112233" });
  });

  it.each([null, undefined, "x", 4, ["#000000"], {}])("returns undefined for %j", (value) => {
    expect(parseColors(value)).toBeUndefined();
  });
});

describe("isHexColor and isTransparency", () => {
  it("accepts only #rrggbb", () => {
    expect(isHexColor("#a1B2c3")).toBe(true);
    for (const value of ["#abc", "a1b2c3", "#a1b2c3d", 5, null])
      expect(isHexColor(value)).toBe(false);
  });

  it("accepts only 0, 10, 25, 50 and 75", () => {
    for (const value of [0, 10, 25, 50, 75]) expect(isTransparency(value)).toBe(true);
    for (const value of [100, 30, "50", null, undefined]) expect(isTransparency(value)).toBe(false);
  });
});

describe("mergeColors", () => {
  it("sets and clears parts and gives undefined when none remain", () => {
    expect(mergeColors(undefined, { text: "#ffffff" })).toEqual({ text: "#ffffff" });
    expect(mergeColors({ text: "#ffffff", border: "#000000" }, { text: undefined })).toEqual({
      border: "#000000",
    });
    expect(mergeColors({ text: "#ffffff" }, { text: undefined })).toBeUndefined();
    expect(mergeColors({ text: "#ffffff" }, null)).toBeUndefined();
  });
});

describe("defaultColor", () => {
  it("is a #rrggbb colour for every part", () => {
    for (const part of COLOR_PARTS) expect(isHexColor(defaultColor(part.id))).toBe(true);
  });
});

describe("colorMenu", () => {
  it("has a group per drawn part labelled with its current colour", () => {
    const menu = colorMenu({ background: "#336699" }, everything, handlers());
    expect(menu.label).toBe("Color");
    expect(labels(menu.items).slice(0, 2)).toEqual([
      "Background – Currently: #336699",
      "Text – Currently: Default",
    ]);
    expect(labels(menu.items)).toHaveLength(COLOR_PARTS.length + 1);
  });

  it("has Choose... always and Default only for a part with a colour", () => {
    const menu = colorMenu({ background: "#336699" }, everything, handlers());
    const [background, text] = menu.items;
    expect(background !== undefined && isGroup(background) && labels(background.items)).toEqual([
      "Choose...",
      "Default",
    ]);
    expect(text !== undefined && isGroup(text) && labels(text.items)).toEqual(["Choose..."]);
  });

  it("leaves out parts that are not drawn", () => {
    const menu = colorMenu({}, new Set<ColorPart>(["background", "tabs"]), handlers());
    expect(labels(menu.items)).toEqual([
      "Background – Currently: Default",
      "Tabs – Currently: Default",
      "Reset all colours",
    ]);
  });

  it("puts a separator before the first of Make these the global defaults and Reset all colours", () => {
    const withAll = colorMenu({}, everything, handlers({ makeGlobal: vi.fn() }));
    const tail = withAll.items.slice(-2);
    expect(labels(tail)).toEqual(["Make these the global defaults", "Reset all colours"]);
    expect(tail.map((item) => item.separatorBefore)).toEqual([true, undefined]);
    const without = colorMenu({}, everything, handlers());
    expect(without.items.at(-1)?.separatorBefore).toBe(true);
  });

  it("calls the handlers", () => {
    const set = handlers({ makeGlobal: vi.fn() });
    const menu = colorMenu({ text: "#ffffff" }, everything, set);
    const text = menu.items[1];
    if (text === undefined || !isGroup(text)) throw new Error("no group");
    for (const item of text.items) if (!isGroup(item)) item.select();
    expect(set.choose).toHaveBeenCalledWith("text");
    expect(set.clear).toHaveBeenCalledWith("text");
    for (const item of menu.items.slice(-2)) if (!isGroup(item)) item.select();
    expect(set.makeGlobal).toHaveBeenCalledTimes(1);
    expect(set.reset).toHaveBeenCalledTimes(1);
  });
});

describe("transparencyMenu", () => {
  it("lists Default and the four steps with the current one checked", () => {
    const menu = transparencyMenu(25, vi.fn());
    expect(menu.label).toBe("Transparency");
    expect(labels(menu.items)).toEqual(["Default", "Opaque", "10%", "25%", "50%", "75%"]);
    expect(menu.items.map((item) => !isGroup(item) && item.checked)).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(transparencyMenu(undefined, vi.fn()).items[0]).toMatchObject({ checked: true });
  });

  it("reports the step's value, and undefined for Default", () => {
    const onchange = vi.fn();
    const menu = transparencyMenu(undefined, onchange);
    for (const item of menu.items) if (!isGroup(item)) item.select();
    expect(onchange.mock.calls).toEqual([[undefined], [0], [10], [25], [50], [75]]);
  });
});

describe("transparencyMenu Opaque", () => {
  it("checks Opaque at 0 and reports 0 when chosen", () => {
    const onchange = vi.fn();
    const menu = transparencyMenu(0, onchange);
    const opaque = menu.items.find((item) => item.label === "Opaque");
    if (opaque === undefined || isGroup(opaque)) throw new Error("no Opaque item");
    expect(opaque.checked).toBe(true);
    expect(menu.items[0]).toMatchObject({ label: "Default", checked: false });
    opaque.select();
    expect(onchange).toHaveBeenCalledWith(0);
  });
});

describe("drawnParts", () => {
  function body(...children: HTMLElement[]): HTMLElement {
    const element = document.createElement("div");
    element.append(...children);
    return element;
  }

  function node(tag: string, attributes: Record<string, string> = {}): HTMLElement {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  it("always has the five frame parts", () => {
    expect([...drawnParts(undefined, false)]).toEqual([
      "background",
      "text",
      "border",
      "title",
      "buttons",
    ]);
    expect(drawnParts(body(node("p")), false).size).toBe(5);
  });

  it("adds Tabs for a tabbed window or a tablist in the body", () => {
    expect(drawnParts(body(), true).has("tabs")).toBe(true);
    expect(drawnParts(body(node("div", { role: "tablist" })), false).has("tabs")).toBe(true);
    expect(drawnParts(body(), false).has("tabs")).toBe(false);
  });

  it("adds Links for a .link and the table parts for a table", () => {
    const links = drawnParts(body(node("button", { class: "link" })), false);
    expect(links.has("links")).toBe(true);
    expect(links.has("header")).toBe(false);
    const table = drawnParts(body(node("table")), false);
    expect(table.has("header")).toBe(true);
    expect(table.has("cells")).toBe(true);
    expect(table.has("links")).toBe(false);
  });
});

describe("applyColors", () => {
  const read = (element: HTMLElement, name: string): string => element.style.getPropertyValue(name);

  it("sets and removes the custom properties", () => {
    const element = document.createElement("section");
    applyColors(element, { background: "#336699", text: "#eeeeee", links: "#abcdef" }, undefined);
    expect(read(element, "--window-bg")).toBe("#336699");
    expect(read(element, "--window-text")).toBe("#eeeeee");
    expect(read(element, "--window-link")).toBe("#abcdef");
    applyColors(element, { text: "#eeeeee" }, undefined);
    expect(read(element, "--window-bg")).toBe("");
    expect(read(element, "--window-link")).toBe("");
    applyColors(element, undefined, undefined);
    expect(element.getAttribute("style") ?? "").toBe("");
  });

  it("computes the text colour with pickText for the title bar, tabs and table header", () => {
    const element = document.createElement("section");
    applyColors(element, { title: "#ffffff", tabs: "#000000", header: "#ffff00" }, undefined);
    expect(read(element, "--window-title-text")).toBe("#000000");
    expect(read(element, "--window-tabs-text")).toBe("#ffffff");
    expect(read(element, "--window-th-text")).toBe("#000000");
    expect(read(element, "--window-title-bg")).toBe("#ffffff");
  });

  it("fades the background colour or the default and leaves text and title bar alone", () => {
    const element = document.createElement("section");
    applyColors(element, { background: "#ff0000", title: "#112233" }, 50);
    expect(read(element, "--window-bg")).toBe("rgba(255, 0, 0, 0.5)");
    expect(read(element, "--window-title-bg")).toBe("#112233");
    expect(read(element, "--window-text")).toBe("");
    applyColors(element, undefined, 25);
    expect(read(element, "--window-bg")).toBe("rgba(26, 26, 26, 0.75)");
    expect(read(element, "--window-tabbar-fade")).toBe("rgba(22, 27, 39, 0.75)");
    applyColors(element, { tabs: "#112233" }, 25);
    expect(read(element, "--window-tabbar-fade")).toBe("");
  });

  it("treats transparency 0 as opaque: a solid background and no tab bar fade", () => {
    const element = document.createElement("section");
    applyColors(element, { background: "#ff0000" }, 0);
    expect(read(element, "--window-bg")).toBe("#ff0000");
    expect(read(element, "--window-tabbar-fade")).toBe("");
    applyColors(element, undefined, 0);
    expect(read(element, "--window-bg")).toBe("");
    expect(read(element, "--window-tabbar-fade")).toBe("");
  });
});
