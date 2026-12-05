import { describe, expect, it } from "vitest";

import { loadOutputFont, saveOutputFont } from "./outputFont";

const KEY = "bastproxy-webclient.output-font";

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

const refusing = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
} as unknown as Storage;

describe("output font storage", () => {
  it("round-trips both halves", () => {
    const storage = memory();
    saveOutputFont(storage, { fontFamily: "courier", fontSize: 120 });
    expect(loadOutputFont(storage)).toEqual({ fontFamily: "courier", fontSize: 120 });
  });

  it("round-trips one half", () => {
    const storage = memory();
    saveOutputFont(storage, { fontSize: 80 });
    expect(JSON.parse(storage.getItem(KEY) ?? "")).toEqual({ fontSize: 80 });
    expect(loadOutputFont(storage)).toEqual({ fontSize: 80 });
  });

  it("drops an invalid half and keeps the valid one", () => {
    const storage = memory();
    storage.setItem(KEY, JSON.stringify({ fontFamily: "comic", fontSize: 120 }));
    expect(loadOutputFont(storage)).toEqual({ fontSize: 120 });
    storage.setItem(KEY, JSON.stringify({ fontFamily: "sans", fontSize: 500 }));
    expect(loadOutputFont(storage)).toEqual({ fontFamily: "sans" });
    storage.setItem(KEY, JSON.stringify({ fontFamily: 3, fontSize: "big" }));
    expect(loadOutputFont(storage)).toEqual({});
  });

  it("ignores bad JSON and non-objects", () => {
    const storage = memory();
    storage.setItem(KEY, "{nope");
    expect(loadOutputFont(storage)).toEqual({});
    storage.setItem(KEY, "null");
    expect(loadOutputFont(storage)).toEqual({});
    storage.setItem(KEY, "5");
    expect(loadOutputFont(storage)).toEqual({});
  });

  it("copes with null and throwing storage", () => {
    expect(loadOutputFont(null)).toEqual({});
    expect(() => {
      saveOutputFont(null, { fontSize: 90 });
    }).not.toThrow();
    expect(loadOutputFont(refusing)).toEqual({});
    expect(() => {
      saveOutputFont(refusing, { fontSize: 90 });
    }).not.toThrow();
  });

  it("removes the key when the font is empty", () => {
    const storage = memory();
    saveOutputFont(storage, { fontSize: 90 });
    saveOutputFont(storage, {});
    expect(storage.getItem(KEY)).toBeNull();
  });
});
