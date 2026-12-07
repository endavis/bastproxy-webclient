import { describe, expect, it } from "vitest";

import {
  appearancePatch,
  effectiveAppearance,
  isEmptyAppearance,
  loadAppearance,
  ownAppearance,
  parseAppearance,
  saveAppearance,
} from "./appearance";

const KEY = "bastproxy-webclient.appearance";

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

function refusing(): Storage {
  const fail = (): never => {
    throw new Error("blocked");
  };
  return {
    get length() {
      return fail();
    },
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  };
}

describe("parseAppearance", () => {
  it("keeps valid fields and lower-cases colours", () => {
    expect(
      parseAppearance({
        fontFamily: "courier",
        fontSize: 120,
        colors: { text: "#FFAA00" },
        transparency: 50,
      }),
    ).toEqual({
      fontFamily: "courier",
      fontSize: 120,
      colors: { text: "#ffaa00" },
      transparency: 50,
    });
  });

  it("drops each bad field on its own", () => {
    expect(
      parseAppearance({
        fontFamily: "comic",
        fontSize: 300,
        colors: { text: "red" },
        transparency: 60,
      }),
    ).toEqual({});
    expect(parseAppearance({ fontFamily: "courier", fontSize: 300 })).toEqual({
      fontFamily: "courier",
    });
  });

  it("drops transparency 0, since the global default is opaque when absent", () => {
    expect(parseAppearance({ transparency: 0 })).toEqual({});
  });

  it("gives an empty appearance for what is not an object", () => {
    for (const value of [null, undefined, 5, "x", []]) expect(parseAppearance(value)).toEqual({});
  });
});

describe("isEmptyAppearance", () => {
  it("is true only when no field is set", () => {
    expect(isEmptyAppearance({})).toBe(true);
    expect(isEmptyAppearance({ fontSize: 100 })).toBe(false);
    expect(isEmptyAppearance({ transparency: 10 })).toBe(false);
  });
});

describe("loadAppearance and saveAppearance", () => {
  it("round-trips and removes the key when empty", () => {
    const storage = memory();
    saveAppearance(storage, { fontSize: 110, colors: { border: "#123456" } });
    expect(JSON.parse(storage.getItem(KEY) ?? "null")).toEqual({
      fontSize: 110,
      colors: { border: "#123456" },
    });
    expect(loadAppearance(storage)).toEqual({ fontSize: 110, colors: { border: "#123456" } });
    saveAppearance(storage, {});
    expect(storage.getItem(KEY)).toBeNull();
    expect(loadAppearance(storage)).toEqual({});
  });

  it("never throws for null, unreadable or refusing storage", () => {
    expect(loadAppearance(null)).toEqual({});
    expect(() => {
      saveAppearance(null, { fontSize: 100 });
    }).not.toThrow();
    const bad = memory();
    bad.setItem(KEY, "{not json");
    expect(loadAppearance(bad)).toEqual({});
    expect(loadAppearance(refusing())).toEqual({});
    expect(() => {
      saveAppearance(refusing(), { fontSize: 100 });
    }).not.toThrow();
  });
});

describe("effectiveAppearance", () => {
  it("prefers the window's own fonts and falls back to the defaults", () => {
    const defaults = { fontFamily: "courier", fontSize: 120 };
    expect(effectiveAppearance(defaults, { fontSize: 80 })).toEqual({
      fontFamily: "courier",
      fontSize: 80,
    });
  });

  it("merges the colours with the window's own on top", () => {
    const merged = effectiveAppearance(
      { colors: { text: "#111111", border: "#222222" } },
      { colors: { text: "#333333" } },
    );
    expect(merged.colors).toEqual({ text: "#333333", border: "#222222" });
  });

  it("keeps the global transparency when the window has none and treats 0 as opaque", () => {
    expect(effectiveAppearance({ transparency: 50 }, {}).transparency).toBe(50);
    expect(effectiveAppearance({ transparency: 50 }, { transparency: 25 }).transparency).toBe(25);
    expect(effectiveAppearance({ transparency: 50 }, { transparency: 0 })).toEqual({});
  });

  it("is empty when neither sets anything", () => {
    expect(effectiveAppearance({}, {})).toEqual({});
  });
});

describe("ownAppearance and appearancePatch", () => {
  it("copies the four fields and drops the rest", () => {
    const state = {
      fontFamily: "sans",
      fontSize: 90,
      colors: { text: "#ffffff" },
      transparency: 10 as const,
      layer: 3,
    };
    expect(ownAppearance(state)).toEqual({
      fontFamily: "sans",
      fontSize: 90,
      colors: { text: "#ffffff" },
      transparency: 10,
    });
    expect(ownAppearance(undefined)).toEqual({});
  });

  it("gives all four keys, undefined where absent", () => {
    const patch = appearancePatch({ fontSize: 90 });
    expect(Object.keys(patch).sort()).toEqual(["colors", "fontFamily", "fontSize", "transparency"]);
    expect(patch).toEqual({
      fontFamily: undefined,
      fontSize: 90,
      colors: undefined,
      transparency: undefined,
    });
  });
});
