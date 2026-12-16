import { describe, expect, it } from "vitest";

import { parseTopicHints } from "./hints";

const full = {
  title: "Test quest",
  fields: [
    { name: "a", label: "Alpha" },
    { name: "b", label: "Beta" },
  ],
  countdown: ["b"],
  open_on_change: true,
  empty: "Nothing here",
};

describe("parseTopicHints", () => {
  it("keeps well-formed hints by topic", () => {
    expect(parseTopicHints({ "test.quest": full })).toEqual({ "test.quest": full });
  });

  it.each([undefined, null, 5, "x", [], [full]])("gives {} for %s", (value) => {
    expect(parseTopicHints(value)).toEqual({});
  });

  it("drops a topic whose entry is not an object or has no usable key", () => {
    expect(parseTopicHints({ a: 1, b: null, c: [], d: {}, e: { other: 1 } })).toEqual({});
  });

  it.each([
    ["an empty title", { title: "" }],
    ["a non-string title", { title: 3 }],
    ["fields that are not an array", { fields: "a" }],
    ["a fields item without name", { fields: [{ label: "A" }] }],
    ["a fields item with an empty name", { fields: [{ name: "", label: "A" }] }],
    ["a fields item with a non-string label", { fields: [{ name: "a", label: 1 }] }],
    ["a countdown entry that is not a string", { countdown: ["a", 2] }],
    ["a non-boolean open_on_change", { open_on_change: "yes" }],
    ["an empty empty", { empty: "" }],
  ])("drops just the key with %s", (_name, bad) => {
    expect(parseTopicHints({ t: { ...full, ...bad } })).toEqual({
      t: Object.fromEntries(
        Object.entries(full).filter(([key]) => !(key in (bad as Record<string, unknown>))),
      ),
    });
  });

  it("ignores unknown keys and extra keys of a field", () => {
    const parsed = parseTopicHints({
      t: { title: "T", future: 1, fields: [{ name: "a", label: "A", extra: true }] },
    });
    expect(parsed).toEqual({ t: { title: "T", fields: [{ name: "a", label: "A" }] } });
  });

  it("keeps a label that is an empty string", () => {
    expect(parseTopicHints({ t: { fields: [{ name: "a", label: "" }] } })).toEqual({
      t: { fields: [{ name: "a", label: "" }] },
    });
  });
});

describe("parseTopicHints open_on_first_view", () => {
  it("keeps a boolean open_on_first_view", () => {
    expect(parseTopicHints({ t: { open_on_first_view: true } })).toEqual({
      t: { open_on_first_view: true },
    });
    expect(parseTopicHints({ t: { open_on_first_view: false } })).toEqual({
      t: { open_on_first_view: false },
    });
  });

  it.each(["yes", 1, null])("drops a non-boolean open_on_first_view (%s)", (bad) => {
    expect(parseTopicHints({ t: { title: "T", open_on_first_view: bad } })).toEqual({
      t: { title: "T" },
    });
  });

  it("keeps both flags when both are true", () => {
    expect(parseTopicHints({ t: { open_on_change: true, open_on_first_view: true } })).toEqual({
      t: { open_on_change: true, open_on_first_view: true },
    });
  });
});
