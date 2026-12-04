import { describe, expect, it, vi } from "vitest";

import { isGroup, type MenuGroup, type MenuItem } from "../menu/items";
import { layoutMenuItems, type LayoutActions } from "./menu";

const layouts = [
  { name: "Combat", updated: 1, default: true },
  { name: "Town", updated: 2, default: false },
];

function actions(): LayoutActions {
  return {
    load: vi.fn(),
    save: vi.fn(),
    rename: vi.fn(),
    remove: vi.fn(),
    setDefault: vi.fn(),
    clearDefault: vi.fn(),
  };
}

function inner(items: MenuItem[]): readonly MenuItem[] {
  const [layoutsGroup] = items;
  if (layoutsGroup === undefined || !isGroup(layoutsGroup)) throw new Error("no Layouts group");
  return layoutsGroup.items;
}

function labels(items: readonly MenuItem[]): string[] {
  return items.map((item) => item.label);
}

function groupOf(items: readonly MenuItem[], label: string): MenuGroup {
  const found = items.find((item) => item.label === label);
  if (found === undefined || !isGroup(found)) throw new Error(`no group ${label}`);
  return found;
}

describe("layoutMenuItems", () => {
  it.each(["unknown", "unavailable"] as const)("has nothing while access is %s", (access) => {
    expect(layoutMenuItems({ access, layouts, default: "Combat" }, actions())).toEqual([]);
  });

  it("gives a view-only session Load only", () => {
    const items = layoutMenuItems({ access: "view-only", layouts, default: null }, actions());
    expect(items[0]?.label).toBe("Layouts");
    expect(labels(inner(items))).toEqual(["Load"]);
    expect(labels(groupOf(inner(items), "Load").items)).toEqual(["Combat", "Town"]);
  });

  it("gives a full session every entry, with Clear default only when a default is set", () => {
    const withDefault = layoutMenuItems({ access: "full", layouts, default: "Combat" }, actions());
    expect(labels(inner(withDefault))).toEqual([
      "Load",
      "Save as...",
      "Rename",
      "Delete",
      "Set as default",
      "Clear default",
    ]);
    const without = layoutMenuItems({ access: "full", layouts, default: null }, actions());
    expect(labels(inner(without))).not.toContain("Clear default");
  });

  it("lists layout names only under the groups and checks the default", () => {
    const items = inner(layoutMenuItems({ access: "full", layouts, default: "Combat" }, actions()));
    for (const label of ["Load", "Rename", "Delete", "Set as default"]) {
      expect(labels(groupOf(items, label).items)).toEqual(["Combat", "Town"]);
    }
    const checks = groupOf(items, "Set as default").items.map((item) =>
      "checked" in item ? item.checked : undefined,
    );
    expect(checks).toEqual([true, false]);
    expect("checked" in (groupOf(items, "Load").items[0] ?? {})).toBe(false);
  });

  it("disables the name groups when there are no layouts", () => {
    const items = inner(layoutMenuItems({ access: "full", layouts: [], default: null }, actions()));
    for (const label of ["Load", "Rename", "Delete", "Set as default"]) {
      expect(groupOf(items, label).disabled).toBe(true);
    }
    expect(
      groupOf(inner(layoutMenuItems({ access: "full", layouts, default: null }, actions())), "Load")
        .disabled,
    ).toBe(false);
  });

  it("runs the matching action with the name", () => {
    const run = actions();
    const items = inner(layoutMenuItems({ access: "full", layouts, default: "Combat" }, run));
    const pick = (group: string, index: number): void => {
      const item = groupOf(items, group).items[index];
      if (item === undefined || isGroup(item)) throw new Error("no item");
      item.select();
    };
    pick("Load", 1);
    pick("Rename", 0);
    pick("Delete", 1);
    pick("Set as default", 1);
    for (const label of ["Save as...", "Clear default"]) {
      const item = items.find((entry) => entry.label === label);
      if (item === undefined || isGroup(item)) throw new Error("no item");
      item.select();
    }
    expect(run.load).toHaveBeenCalledWith("Town");
    expect(run.rename).toHaveBeenCalledWith("Combat");
    expect(run.remove).toHaveBeenCalledWith("Town");
    expect(run.setDefault).toHaveBeenCalledWith("Town");
    expect(run.save).toHaveBeenCalledTimes(1);
    expect(run.clearDefault).toHaveBeenCalledTimes(1);
  });
});
