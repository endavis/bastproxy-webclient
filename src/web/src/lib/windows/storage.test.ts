import { describe, expect, it, vi } from "vitest";

import { browserStorage, loadWindow, saveWindow } from "./storage";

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

const record = { open: true, x: 1, y: 2, width: 300, height: 200 };

describe("loadWindow and saveWindow", () => {
  it("round-trips a record", () => {
    const storage = memory();
    saveWindow(storage, "test.alpha", record);
    expect(loadWindow(storage, "test.alpha")).toEqual(record);
    expect(loadWindow(storage, "test.beta")).toBeNull();
  });

  it("returns null for malformed or wrongly typed values", () => {
    const storage = memory();
    const key = "bastproxy-webclient.window.test.alpha";
    for (const raw of [
      "not json",
      "null",
      "5",
      JSON.stringify({ ...record, open: "yes" }),
      JSON.stringify({ ...record, x: "1" }),
      JSON.stringify({ ...record, width: null }),
      JSON.stringify({ open: true }),
    ]) {
      storage.setItem(key, raw);
      expect(loadWindow(storage, "test.alpha")).toBeNull();
    }
  });

  it("round-trips the autoOpen choice and loads a record without it", () => {
    const storage = memory();
    saveWindow(storage, "test.alpha", { ...record, autoOpen: false });
    expect(loadWindow(storage, "test.alpha")).toEqual({ ...record, autoOpen: false });
    saveWindow(storage, "test.alpha", record);
    expect(loadWindow(storage, "test.alpha")).toEqual(record);
  });

  it("ignores an autoOpen that is not a boolean without rejecting the record", () => {
    const storage = memory();
    storage.setItem(
      "bastproxy-webclient.window.test.alpha",
      JSON.stringify({ ...record, autoOpen: "no" }),
    );
    expect(loadWindow(storage, "test.alpha")).toEqual(record);
  });

  it("round-trips shaded and activeTab", () => {
    const storage = memory();
    saveWindow(storage, "test.alpha", { ...record, shaded: true, activeTab: "Two" });
    expect(loadWindow(storage, "test.alpha")).toEqual({
      ...record,
      shaded: true,
      activeTab: "Two",
    });
  });

  it("loads a record saved before shaded and activeTab existed", () => {
    const storage = memory();
    storage.setItem(
      "bastproxy-webclient.window.test.alpha",
      JSON.stringify({ open: false, x: 1, y: 2, width: 300, height: 200, autoOpen: true }),
    );
    expect(loadWindow(storage, "test.alpha")).toEqual({
      open: false,
      x: 1,
      y: 2,
      width: 300,
      height: 200,
      autoOpen: true,
    });
  });

  it("drops a shaded or activeTab of the wrong type and keeps the record", () => {
    const storage = memory();
    storage.setItem(
      "bastproxy-webclient.window.test.alpha",
      JSON.stringify({ ...record, shaded: "yes", activeTab: 3 }),
    );
    expect(loadWindow(storage, "test.alpha")).toEqual(record);
  });

  describe("autoWidth", () => {
    it("round-trips", () => {
      const storage = memory();
      saveWindow(storage, "test.alpha", { ...record, autoWidth: true });
      expect(loadWindow(storage, "test.alpha")).toEqual({ ...record, autoWidth: true });
    });

    it("loads a record saved before it existed", () => {
      const storage = memory();
      storage.setItem("bastproxy-webclient.window.test.alpha", JSON.stringify(record));
      expect(loadWindow(storage, "test.alpha")).toEqual(record);
    });

    it("drops a non-boolean value and keeps the rest", () => {
      const storage = memory();
      storage.setItem(
        "bastproxy-webclient.window.test.alpha",
        JSON.stringify({ ...record, shaded: true, autoWidth: "yes" }),
      );
      expect(loadWindow(storage, "test.alpha")).toEqual({ ...record, shaded: true });
    });
  });

  it("round-trips fontFamily and fontSize", () => {
    const storage = memory();
    saveWindow(storage, "test.alpha", { ...record, fontFamily: "consolas", fontSize: 130 });
    expect(loadWindow(storage, "test.alpha")).toEqual({
      ...record,
      fontFamily: "consolas",
      fontSize: 130,
    });
  });

  it("drops an unknown fontFamily or an out-of-range fontSize and keeps the record", () => {
    const storage = memory();
    for (const bad of [
      { fontFamily: "Comic Sans", fontSize: 500 },
      { fontFamily: 3, fontSize: "big" },
      { fontSize: 10.5 },
    ]) {
      storage.setItem(
        "bastproxy-webclient.window.test.alpha",
        JSON.stringify({ ...record, ...bad }),
      );
      expect(loadWindow(storage, "test.alpha")).toEqual(record);
    }
  });

  it("swallows a throwing storage", () => {
    const storage = memory();
    vi.spyOn(storage, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    expect(loadWindow(storage, "test.alpha")).toBeNull();
    expect(() => {
      saveWindow(storage, "test.alpha", record);
    }).not.toThrow();
  });

  it("does nothing without a storage", () => {
    expect(loadWindow(null, "test.alpha")).toBeNull();
    expect(() => {
      saveWindow(null, "test.alpha", record);
    }).not.toThrow();
  });
});

describe("layer", () => {
  it("round-trips a layer and loads old records without one", () => {
    const storage = memory();
    saveWindow(storage, "test.alpha", { ...record, layer: 3 });
    expect(loadWindow(storage, "test.alpha")).toEqual({ ...record, layer: 3 });
    saveWindow(storage, "test.beta", record);
    expect(loadWindow(storage, "test.beta")).toEqual(record);
  });

  it("drops an invalid layer and keeps the rest of the record", () => {
    const storage = memory();
    for (const layer of [0, -1, 1.5, "2", null, Number.MAX_SAFE_INTEGER + 1]) {
      storage.setItem(
        "bastproxy-webclient.window.test.alpha",
        JSON.stringify({ ...record, layer }),
      );
      expect(loadWindow(storage, "test.alpha")).toEqual(record);
    }
  });
});

describe("browserStorage", () => {
  it("returns the storage, or null when the getter throws", () => {
    expect(browserStorage()).not.toBeNull();
    const spy = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(browserStorage()).toBeNull();
    spy.mockRestore();
  });
});
