import { get } from "svelte/store";
import { describe, expect, it, vi } from "vitest";

import { loadWindow, saveWindow } from "./storage";
import { createWindowStore } from "./windowStore";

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
