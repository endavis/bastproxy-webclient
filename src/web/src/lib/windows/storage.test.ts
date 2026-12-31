import { describe, expect, it, vi } from "vitest";

import {
  browserStorage,
  hasSavedWindows,
  loadWindow,
  parseWindowRecord,
  saveWindow,
} from "./storage";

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

describe("parseWindowRecord", () => {
  it("accepts a record and keeps the optional fields it can use", () => {
    const full = {
      ...record,
      autoOpen: true,
      shaded: false,
      autoWidth: true,
      activeTab: "T",
      layer: 2,
    };
    expect(parseWindowRecord(full)).toEqual(full);
  });

  it("drops an optional field of the wrong type and keeps the record", () => {
    expect(parseWindowRecord({ ...record, layer: 0, fontSize: 5, fontFamily: "nope" })).toEqual(
      record,
    );
  });

  it.each([null, undefined, 5, "x", [], { ...record, open: 1 }, { ...record, x: Infinity }, {}])(
    "rejects %j",
    (value) => {
      expect(parseWindowRecord(value)).toBeNull();
    },
  );
});

describe("hasSavedWindows", () => {
  function keyed(keys: string[]): Storage {
    return {
      length: keys.length,
      key: (index: number) => keys[index] ?? null,
    } as unknown as Storage;
  }

  it("is true when a window key is there, even an unusable one", () => {
    expect(hasSavedWindows(keyed(["other", "bastproxy-webclient.window.a"]))).toBe(true);
  });

  it("is false with no window key, with no storage, and when storage throws", () => {
    expect(hasSavedWindows(keyed(["other", "bastproxy-webclient.windowx"]))).toBe(false);
    expect(hasSavedWindows(null)).toBe(false);
    const refusing = {
      get length(): number {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(hasSavedWindows(refusing)).toBe(false);
  });
});

describe("colors and transparency", () => {
  const base = { open: true, x: 1, y: 2, width: 3, height: 4 };

  it("round-trips colours and a transparency", () => {
    const storage = memory();
    const extra = {
      colors: { background: "#336699", links: "#aabbcc" },
      transparency: 50,
    } as const;
    saveWindow(storage, "test.alpha", { ...base, ...extra });
    expect(loadWindow(storage, "test.alpha")).toEqual({ ...base, ...extra });
  });

  it("loads old records without them", () => {
    expect(parseWindowRecord(base)).toEqual(base);
  });

  it("drops tampered colours per part and an invalid transparency, keeping the record", () => {
    const parsed = parseWindowRecord({
      ...base,
      colors: { background: "#ABCDEF", text: "red", border: 5, nope: "#000000", title: "#12345" },
      transparency: 60,
    });
    expect(parsed).toEqual({ ...base, colors: { background: "#abcdef" } });
    expect(parseWindowRecord({ ...base, colors: "x", transparency: "50" })).toEqual(base);
    expect(parseWindowRecord({ ...base, colors: { text: "nope" } })).toEqual(base);
  });
});

describe("poppedOut", () => {
  const base = { x: 1, y: 2, width: 3, height: 4 };

  it("is kept when true and the window is open", () => {
    expect(parseWindowRecord({ open: true, ...base, poppedOut: true })?.poppedOut).toBe(true);
  });

  it("is dropped when false, not a boolean or the window is closed", () => {
    for (const value of [false, "yes", 1, null]) {
      expect(parseWindowRecord({ open: true, ...base, poppedOut: value })).toEqual({
        open: true,
        ...base,
      });
    }
    expect(parseWindowRecord({ open: false, ...base, poppedOut: true })).toEqual({
      open: false,
      ...base,
    });
  });
});

describe("window options", () => {
  const options = {
    locked: true,
    titlebar: false,
    tabline: false,
    resizable: false,
    headerShade: true,
    maxLines: 500,
    maxTabs: 4,
  };

  it("round-trips every option", () => {
    const storage = memory();
    saveWindow(storage, "test.alpha", { ...record, ...options });
    expect(loadWindow(storage, "test.alpha")).toEqual({ ...record, ...options });
  });

  it("keeps the edges of the count ranges", () => {
    expect(parseWindowRecord({ ...record, maxLines: 1, maxTabs: 1 })).toEqual({
      ...record,
      maxLines: 1,
      maxTabs: 1,
    });
    expect(parseWindowRecord({ ...record, maxLines: 1000, maxTabs: 32 })).toEqual({
      ...record,
      maxLines: 1000,
      maxTabs: 32,
    });
  });

  it("drops an option of the wrong type or range and keeps the record", () => {
    expect(
      parseWindowRecord({
        ...record,
        locked: "yes",
        titlebar: 1,
        tabline: null,
        resizable: "no",
        headerShade: [],
        maxLines: 0,
        maxTabs: 33,
      }),
    ).toEqual(record);
    expect(parseWindowRecord({ ...record, maxLines: 1001, maxTabs: 1.5 })).toEqual(record);
    expect(parseWindowRecord({ ...record, maxLines: "5", maxTabs: -1 })).toEqual(record);
  });
});

describe("map zoom", () => {
  it("round-trips a level and keeps the edges", () => {
    const storage = memory();
    saveWindow(storage, "test.alpha", { ...record, mapZoom: 3 });
    expect(loadWindow(storage, "test.alpha")).toEqual({ ...record, mapZoom: 3 });
    for (const mapZoom of [-6, 11]) {
      expect(parseWindowRecord({ ...record, mapZoom })).toEqual({ ...record, mapZoom });
    }
  });

  it("drops a bad level and keeps the rest of the record", () => {
    for (const mapZoom of [-7, 12, 1.5, "2", null, Number.NaN, {}]) {
      expect(parseWindowRecord({ ...record, fontSize: 120, mapZoom })).toEqual({
        ...record,
        fontSize: 120,
      });
    }
  });

  it("loads an older record that has no level", () => {
    expect(parseWindowRecord(record)).toEqual(record);
  });
});
