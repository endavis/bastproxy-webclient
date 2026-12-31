import { get } from "svelte/store";
import { describe, expect, it, vi } from "vitest";

import { loadWindow, saveWindow } from "./storage";
import { createWindowStore, fromRecord, toRecord } from "./windowStore";

function memory(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => {
      map.clear();
    },
    getItem: (key: string) => map.get(key) ?? null,
    key: () => null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

const rect = { x: 1, y: 2, width: 300, height: 200 };

describe("createWindowStore", () => {
  it("restores saved windows once per topic, including shaded and activeTab", () => {
    const storage = memory();
    saveWindow(storage, "a", { open: true, ...rect, shaded: true, activeTab: "Two" });
    const store = createWindowStore(() => storage);
    store.restore(["a", "b"]);
    expect(get(store)).toEqual({
      a: { open: true, rect, shaded: true, activeTab: "Two" },
    });
    saveWindow(storage, "b", { open: false, ...rect });
    store.restore(["a", "b"]);
    expect(get(store)["b"]).toBeUndefined();
  });

  it("lets what is in memory win over what is saved", () => {
    const storage = memory();
    saveWindow(storage, "a", { open: true, ...rect });
    const store = createWindowStore(() => storage);
    store.set("a", { open: false, rect });
    store.restore(["a"]);
    expect(get(store)["a"]).toEqual({ open: false, rect });
  });

  it("saves on set and on patch, keeping the other fields", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: true, rect, autoOpen: false });
    store.patch("a", { shaded: true });
    store.patch("a", { activeTab: "One" });
    expect(loadWindow(storage, "a")).toEqual({
      open: true,
      ...rect,
      autoOpen: false,
      shaded: true,
      activeTab: "One",
    });
    expect(get(store)["a"]).toEqual({
      open: true,
      rect,
      autoOpen: false,
      shaded: true,
      activeTab: "One",
    });
  });

  it("saves and restores the font, and a patch with undefined removes it", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: true, rect });
    store.patch("a", { fontFamily: "sans", fontSize: 120 });
    expect(loadWindow(storage, "a")).toEqual({
      open: true,
      ...rect,
      fontFamily: "sans",
      fontSize: 120,
    });
    const again = createWindowStore(() => storage);
    again.restore(["a"]);
    expect(get(again)["a"]).toEqual({ open: true, rect, fontFamily: "sans", fontSize: 120 });
    store.patch("a", { fontFamily: undefined, fontSize: undefined });
    expect(loadWindow(storage, "a")).toEqual({ open: true, ...rect });
  });

  it("saves and restores autoWidth, and a patch with undefined removes it", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: true, rect });
    store.patch("a", { autoWidth: true });
    expect(loadWindow(storage, "a")).toEqual({ open: true, ...rect, autoWidth: true });
    const again = createWindowStore(() => storage);
    again.restore(["a"]);
    expect(get(again)["a"]).toEqual({ open: true, rect, autoWidth: true });
    store.patch("a", { autoWidth: undefined });
    expect(loadWindow(storage, "a")).toEqual({ open: true, ...rect });
  });

  it("ignores a patch for an unknown topic", () => {
    const storage = memory();
    const setItem = vi.spyOn(storage, "setItem");
    const store = createWindowStore(() => storage);
    store.patch("nope", { shaded: true });
    expect(get(store)).toEqual({});
    expect(setItem).not.toHaveBeenCalled();
  });

  it("works without storage", () => {
    const store = createWindowStore(() => null);
    store.restore(["a"]);
    store.set("a", { open: true, rect });
    store.patch("a", { shaded: true });
    expect(get(store)["a"]).toEqual({ open: true, rect, shaded: true });
  });

  describe("raise and lower", () => {
    const layers = (
      store: ReturnType<typeof createWindowStore>,
    ): Record<string, number | undefined> =>
      Object.fromEntries(Object.entries(get(store)).map(([topic, state]) => [topic, state.layer]));

    function three(storage: Storage): ReturnType<typeof createWindowStore> {
      const store = createWindowStore(() => storage);
      for (const topic of ["a", "b", "c"]) store.set(topic, { open: true, rect });
      return store;
    }

    it("ranks every topic 1..N and puts the raised one last", () => {
      const storage = memory();
      const store = three(storage);
      store.raise("a");
      expect(layers(store)).toEqual({ a: 3, b: 1, c: 2 });
      store.raise("b");
      expect(layers(store)).toEqual({ a: 2, b: 3, c: 1 });
      expect(loadWindow(storage, "b")?.layer).toBe(3);
      expect(loadWindow(storage, "a")?.layer).toBe(2);
    });

    it("lowers a topic to layer 1 and shifts the others up", () => {
      const store = three(memory());
      store.raise("a");
      store.lower("a");
      expect(layers(store)).toEqual({ a: 1, b: 2, c: 3 });
    });

    it("writes nothing when the topic is already the sole top or bottom", () => {
      const storage = memory();
      const store = three(storage);
      store.raise("c");
      store.lower("a");
      const setItem = vi.spyOn(storage, "setItem");
      store.raise("c");
      store.lower("a");
      expect(setItem).not.toHaveBeenCalled();
    });

    it("saves only the topics whose layer changed", () => {
      const storage = memory();
      const store = three(storage);
      store.raise("c");
      const setItem = vi.spyOn(storage, "setItem");
      store.raise("b");
      expect(setItem).toHaveBeenCalledTimes(2);
      expect(layers(store)).toEqual({ a: 1, b: 3, c: 2 });
    });

    it("restores the saved layer and ignores an unknown topic", () => {
      const storage = memory();
      const store = three(storage);
      store.raise("a");
      const setItem = vi.spyOn(storage, "setItem");
      store.raise("nope");
      store.lower("nope");
      expect(setItem).not.toHaveBeenCalled();
      const again = createWindowStore(() => storage);
      again.restore(["a", "b", "c"]);
      expect(layers(again)).toEqual({ a: 3, b: 1, c: 2 });
    });
  });
});

describe("toRecord and fromRecord", () => {
  it("round-trip every field", () => {
    const state = {
      open: true,
      rect,
      autoOpen: false,
      shaded: true,
      autoWidth: true,
      activeTab: "Two",
      fontFamily: "courier",
      fontSize: 120,
      layer: 3,
    };
    expect(toRecord(state)).toEqual({
      open: true,
      ...rect,
      autoOpen: false,
      shaded: true,
      autoWidth: true,
      activeTab: "Two",
      fontFamily: "courier",
      fontSize: 120,
      layer: 3,
    });
    expect(fromRecord(toRecord(state))).toEqual(state);
  });

  it("leave out what is not set", () => {
    expect(toRecord({ open: false, rect })).toEqual({ open: false, ...rect });
    expect(fromRecord({ open: false, ...rect })).toEqual({ open: false, rect });
  });
});

describe("snapshot and apply", () => {
  it("snapshot is the windows as records", () => {
    const store = createWindowStore(() => memory());
    store.set("a", { open: true, rect, layer: 1 });
    store.set("b", { open: false, rect });
    expect(store.snapshot()).toEqual({
      a: { open: true, ...rect, layer: 1 },
      b: { open: false, ...rect },
    });
  });

  it("apply sets the topics of the records and saves them", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: false, rect, fontSize: 80 });
    store.apply({ a: { open: true, ...rect, x: 9 }, c: { open: true, ...rect } });
    expect(get(store)["a"]).toEqual({ open: true, rect: { ...rect, x: 9 } });
    expect(get(store)["c"]).toEqual({ open: true, rect });
    expect(loadWindow(storage, "a")).toEqual({ open: true, ...rect, x: 9 });
    expect(loadWindow(storage, "c")).toEqual({ open: true, ...rect });
  });

  it("apply closes an open topic that is not in the records, keeping its rect", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: true, rect, layer: 2 });
    store.set("b", { open: false, rect });
    store.apply({ c: { open: true, ...rect } });
    expect(get(store)["a"]).toEqual({ open: false, rect, layer: 2 });
    expect(get(store)["b"]).toEqual({ open: false, rect });
    expect(loadWindow(storage, "a")?.open).toBe(false);
  });

  it("apply closes an absent popped-out topic exactly as a listed-closed one (#204)", () => {
    const popped = { open: true, rect, layer: 3, activeTab: "t1", poppedOut: true };
    const absent = createWindowStore(() => memory());
    absent.set("a", popped);
    absent.apply({ c: { open: true, ...rect } });
    const listed = createWindowStore(() => memory());
    listed.set("a", popped);
    listed.apply({
      a: { open: false, ...rect, layer: 3, activeTab: "t1" },
      c: { open: true, ...rect },
    });
    expect(get(absent)["a"]).toEqual(get(listed)["a"]);
    expect(get(absent)["a"]).toEqual({ open: false, rect, layer: 3, activeTab: "t1" });
    expect(get(absent)["a"]).not.toHaveProperty("poppedOut");
  });

  it("an absent topic reopens without poppedOut, so its window can draw (#204)", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: true, rect, poppedOut: true });
    store.apply({});
    store.patch("a", { open: true });
    expect(get(store)["a"]).toEqual({ open: true, rect });
    expect(loadWindow(storage, "a")).toEqual({ open: true, ...rect });
    store.apply({ a: { open: true, ...rect } });
    expect(get(store)["a"]).toEqual({ open: true, rect });
  });

  it("apply wins over a later restore of the same topic", () => {
    const storage = memory();
    saveWindow(storage, "a", { open: false, ...rect });
    const store = createWindowStore(() => storage);
    store.apply({ a: { open: true, ...rect } });
    store.restore(["a"]);
    expect(get(store)["a"]?.open).toBe(true);
  });
});

describe("colors, transparency and patchAll", () => {
  it("converts colours and transparency to and from a record", () => {
    const state = {
      open: true,
      rect,
      colors: { background: "#336699" },
      transparency: 25 as const,
    };
    expect(toRecord(state)).toEqual({
      open: true,
      ...rect,
      colors: { background: "#336699" },
      transparency: 25,
    });
    expect(fromRecord(toRecord(state))).toEqual(state);
  });

  it("patchAll patches and saves every known topic, open or closed", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: true, rect });
    store.set("b", { open: false, rect, layer: 2 });
    store.patchAll({ colors: { text: "#ffffff" } });
    expect(get(store)["a"]).toEqual({ open: true, rect, colors: { text: "#ffffff" } });
    expect(get(store)["b"]).toEqual({ open: false, rect, layer: 2, colors: { text: "#ffffff" } });
    expect(loadWindow(storage, "a")?.colors).toEqual({ text: "#ffffff" });
    expect(loadWindow(storage, "b")?.colors).toEqual({ text: "#ffffff" });
    store.patchAll({ colors: undefined });
    expect(loadWindow(storage, "b")?.colors).toBeUndefined();
  });
});

describe("poppedOut", () => {
  it("round-trips through record, state, snapshot and storage while open", () => {
    const state = { open: true, rect, poppedOut: true };
    expect(toRecord(state)).toEqual({ open: true, ...rect, poppedOut: true });
    expect(fromRecord(toRecord(state))).toEqual(state);
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", state);
    expect(store.snapshot()["a"]).toEqual({ open: true, ...rect, poppedOut: true });
    expect(loadWindow(storage, "a")?.poppedOut).toBe(true);
  });

  it("is not stored for a closed window or when cleared", () => {
    expect(toRecord({ open: false, rect, poppedOut: true })).toEqual({ open: false, ...rect });
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("a", { open: true, rect, poppedOut: true });
    store.patch("a", { poppedOut: undefined });
    expect(loadWindow(storage, "a")?.poppedOut).toBeUndefined();
  });

  it("is kept by apply for a record that has it", () => {
    const store = createWindowStore(() => null);
    store.apply({ a: { open: true, ...rect, poppedOut: true } });
    expect(get(store)["a"]?.poppedOut).toBe(true);
  });
});

describe("window options in the store", () => {
  const options = {
    locked: true,
    titlebar: false,
    tabline: false,
    resizable: false,
    headerShade: true,
    maxLines: 500,
    maxTabs: 4,
  };

  it("round-trip through toRecord and fromRecord", () => {
    const state = { open: true, rect, ...options };
    expect(toRecord(state)).toEqual({ open: true, ...rect, ...options });
    expect(fromRecord(toRecord(state))).toEqual(state);
  });

  it("leave out an option that is undefined", () => {
    const state = { open: true, rect, locked: undefined, maxLines: undefined };
    expect(toRecord(state)).toEqual({ open: true, ...rect });
    expect(fromRecord({ open: true, ...rect })).toEqual({ open: true, rect });
  });

  it("are saved by patch and loaded by restore", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("t", { open: true, rect });
    store.patch("t", { locked: true, maxLines: 50 });
    expect(loadWindow(storage, "t")).toEqual({ open: true, ...rect, locked: true, maxLines: 50 });
    const again = createWindowStore(() => storage);
    again.restore(["t"]);
    expect(get(again)["t"]).toEqual({ open: true, rect, locked: true, maxLines: 50 });
  });

  it("drops an option patched back to undefined", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("t", { open: true, rect, locked: true });
    store.patch("t", { locked: undefined });
    expect(loadWindow(storage, "t")).toEqual({ open: true, ...rect });
  });
});

describe("map zoom in the store", () => {
  it("round-trips through toRecord and fromRecord", () => {
    const state = { open: true, rect, mapZoom: -2 };
    expect(toRecord(state)).toEqual({ open: true, ...rect, mapZoom: -2 });
    expect(fromRecord(toRecord(state))).toEqual(state);
  });

  it("is saved by patch, loaded by restore and dropped when patched to undefined", () => {
    const storage = memory();
    const store = createWindowStore(() => storage);
    store.set("t", { open: true, rect });
    store.patch("t", { mapZoom: 4 });
    expect(loadWindow(storage, "t")).toEqual({ open: true, ...rect, mapZoom: 4 });
    const again = createWindowStore(() => storage);
    again.restore(["t"]);
    expect(get(again)["t"]).toEqual({ open: true, rect, mapZoom: 4 });
    store.patch("t", { mapZoom: undefined });
    expect(loadWindow(storage, "t")).toEqual({ open: true, ...rect });
  });

  it("is kept in a snapshot and by apply", () => {
    const store = createWindowStore(() => null);
    store.apply({ a: { open: true, ...rect, mapZoom: 5 } });
    expect(get(store)["a"]?.mapZoom).toBe(5);
    expect(store.snapshot()["a"]?.mapZoom).toBe(5);
  });
});
