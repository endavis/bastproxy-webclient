import { describe, expect, it, vi } from "vitest";

import { isGroup, type MenuAction, type MenuGroup } from "../menu/items";
import { pluginMenuItems } from "./menu";
import { parsePluginState } from "./plugins";

const entry = (id: string, pkg: string, name: string, purpose = ""): Record<string, unknown> => ({
  id,
  name,
  short_name: name,
  package: pkg,
  version: "1",
  purpose,
  can_reload: true,
  can_unload: true,
});

const state = parsePluginState({
  plugins: [
    entry("t.a", "plugins.test", "Alpha"),
    entry("c.w", "plugins.core", "Web", "Serves the web client"),
    entry("c.l", "plugins.core", "Layouts"),
    entry("x.y", "", "Loose"),
  ],
});

describe("pluginMenuItems", () => {
  it("has a disabled waiting item before the first snapshot", () => {
    const items = pluginMenuItems(null, vi.fn());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ label: "Waiting for plugins...", disabled: true });
  });

  it("has a disabled note when no plugin is loaded", () => {
    const items = pluginMenuItems({ plugins: [], settings: {} }, vi.fn());
    expect(items[0]).toMatchObject({ label: "No plugins loaded", disabled: true });
  });

  it("groups the plugins by package, sorted, with unnamed packages as Other", () => {
    const items = pluginMenuItems(state, vi.fn());
    expect(items.map((item) => item.label)).toEqual(["Other", "plugins.core", "plugins.test"]);
    const core = items[1] as MenuGroup;
    expect(isGroup(core)).toBe(true);
    expect(core.items.map((item) => item.label)).toEqual(["Layouts", "Web"]);
  });

  it("opens the chosen plugin by id", () => {
    const open = vi.fn();
    const core = pluginMenuItems(state, open)[1] as MenuGroup;
    (core.items[1] as MenuAction).select();
    expect(open).toHaveBeenCalledWith("c.w");
  });

  it("gives the purpose as the hint where there is one", () => {
    const core = pluginMenuItems(state, vi.fn())[1] as MenuGroup;
    expect((core.items[1] as MenuAction).hint).toBe("Serves the web client");
    expect((core.items[0] as MenuAction).hint).toBeUndefined();
  });
});

describe("pluginMenuItems popped out", () => {
  function find(items: ReturnType<typeof pluginMenuItems>, label: string): MenuAction | undefined {
    for (const item of items) {
      if (!isGroup(item)) continue;
      const hit = item.items.find((entryItem) => entryItem.label === label);
      if (hit !== undefined && !isGroup(hit)) return hit;
    }
    return undefined;
  }

  it("labels a popped plugin and brings it back instead of opening it", () => {
    const open = vi.fn();
    const bringBack = vi.fn();
    const items = pluginMenuItems(state, open, new Set(["c.w"]), bringBack);
    expect(find(items, "Web")).toBeUndefined();
    find(items, "Web (popped out)")?.select();
    expect(bringBack).toHaveBeenCalledWith("c.w");
    expect(open).not.toHaveBeenCalled();
    find(items, "Layouts")?.select();
    expect(open).toHaveBeenCalledWith("c.l");
  });
});
