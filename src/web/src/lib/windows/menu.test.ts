import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isGroup, type MenuItem } from "../menu/items";

import type { ColorPart } from "./colors";
import { windowMenu, type WindowMenuInput } from "./menu";

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
});

const noop = (): void => undefined;
const toggle = { on: false, toggle: noop };

function labels(items: readonly MenuItem[]): string[] {
  return items.map((item) => item.label);
}

function inside(items: readonly MenuItem[], label: string): string[] {
  const found = items.find((item) => item.label === label);
  return found !== undefined && isGroup(found) ? labels(found.items) : [];
}

const full: WindowMenuInput = {
  plugin: [{ label: "Mine", select: noop }],
  front: noop,
  back: noop,
  autoOpen: toggle,
  autoSize: toggle,
  font: { value: {}, change: noop },
  color: {
    colors: {},
    drawn: new Set<ColorPart>(["background"]),
    handlers: { choose: noop, clear: noop, reset: noop },
  },
  transparency: { value: undefined, change: noop },
};

describe("windowMenu", () => {
  it("is the plugin items, then Layer, Auto and Appearance", () => {
    const menu = windowMenu(full);
    expect(labels(menu)).toEqual(["Mine", "Layer", "Auto", "Appearance"]);
    expect(inside(menu, "Layer")).toEqual(["Send to front", "Send to back"]);
    expect(inside(menu, "Auto")).toEqual(["Auto open/hide", "Auto size"]);
    expect(inside(menu, "Appearance")).toEqual(["Font", "Color", "Transparency"]);
  });

  it("puts Customize... last in the Appearance group and runs it", () => {
    const customize = vi.fn();
    const menu = windowMenu({ ...full, customize });
    expect(inside(menu, "Appearance")).toEqual(["Font", "Color", "Transparency", "Customize..."]);
    const group = menu.find((item) => item.label === "Appearance");
    if (group === undefined || !isGroup(group)) throw new Error("no group");
    const item = group.items.at(-1);
    if (item === undefined || isGroup(item)) throw new Error("no item");
    item.select();
    expect(customize).toHaveBeenCalledTimes(1);
    expect(inside(windowMenu({ plugin: [], customize }), "Appearance")).toEqual(["Customize..."]);
  });

  it("has no Shade entry", () => {
    expect(JSON.stringify(labels(windowMenu(full)))).not.toContain("Shade");
  });

  it("shows an entry only with its handler and drops empty groups", () => {
    const menu = windowMenu({
      plugin: [],
      back: noop,
      autoSize: toggle,
      transparency: full.transparency,
    });
    expect(labels(menu)).toEqual(["Layer", "Auto", "Appearance"]);
    expect(inside(menu, "Layer")).toEqual(["Send to back"]);
    expect(inside(menu, "Auto")).toEqual(["Auto size"]);
    expect(inside(menu, "Appearance")).toEqual(["Transparency"]);
    expect(windowMenu({ plugin: [] })).toEqual([]);
  });

  it("passes the checked state and the toggle through", () => {
    const flip = vi.fn();
    const menu = windowMenu({ plugin: [], autoOpen: { on: true, toggle: flip } });
    const group = menu[0];
    if (group === undefined || !isGroup(group)) throw new Error("no group");
    const item = group.items[0];
    expect(item).toMatchObject({ label: "Auto open/hide", checked: true });
    if (item !== undefined && !isGroup(item)) item.select();
    expect(flip).toHaveBeenCalledTimes(1);
  });

  it("drops a plugin item that uses a built-in group's label, with a warning", () => {
    const menu = windowMenu({
      ...full,
      plugin: [
        { label: "Appearance", select: noop },
        { label: "Mine", select: noop },
      ],
    });
    expect(labels(menu)).toEqual(["Mine", "Layer", "Auto", "Appearance"]);
    expect(menu.find((item) => item.label === "Appearance" && isGroup(item))).toBeDefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("windowMenu pop out", () => {
  it("lists Pop out last in the Layer group", () => {
    const menu = windowMenu({ ...full, popOut: noop });
    expect(inside(menu, "Layer")).toEqual(["Send to front", "Send to back", "Pop out"]);
  });

  it("lists Return to main page in a popped page", () => {
    const menu = windowMenu({ plugin: [], popIn: noop });
    expect(inside(menu, "Layer")).toEqual(["Return to main page"]);
  });

  it("has neither entry without a handler", () => {
    expect(inside(windowMenu(full), "Layer")).toEqual(["Send to front", "Send to back"]);
  });
});

describe("windowMenu copy text", () => {
  it("lists Copy text last, after Appearance, and runs it", () => {
    const copy = vi.fn();
    const menu = windowMenu({ ...full, copyText: copy });
    expect(labels(menu)).toEqual(["Mine", "Layer", "Auto", "Appearance", "Copy text"]);
    const item = menu[menu.length - 1];
    if (item === undefined || isGroup(item)) throw new Error("not an action");
    item.select();
    expect(copy).toHaveBeenCalledTimes(1);
  });

  it("is absent without a handler", () => {
    expect(labels(windowMenu(full))).not.toContain("Copy text");
    expect(windowMenu({ plugin: [] })).toEqual([]);
  });

  it("drops a plugin item labelled Copy text, with a warning", () => {
    const menu = windowMenu({
      plugin: [{ label: "Copy text", select: noop }],
      copyText: noop,
    });
    expect(labels(menu)).toEqual(["Copy text"]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
