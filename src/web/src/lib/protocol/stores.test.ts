import { get } from "svelte/store";
import { describe, expect, it } from "vitest";

import { createLineStore, createTopicStore } from "./stores";
import type { OutputLine } from "./types";

function line(record: string): OutputLine {
  return { spans: [], prompt: false, record };
}

describe("createLineStore", () => {
  it("keeps the newest lines up to the cap", () => {
    const store = createLineStore(2);
    store.push(line("a"));
    store.push(line("b"));
    expect(get(store).map((l) => l.record)).toEqual(["a", "b"]);
    store.push(line("c"));
    expect(get(store).map((l) => l.record)).toEqual(["b", "c"]);
  });

  it("clears", () => {
    const store = createLineStore(2);
    store.push(line("a"));
    store.clear();
    expect(get(store)).toEqual([]);
  });
});

describe("createTopicStore", () => {
  it("sets, drops and clears topics", () => {
    const store = createTopicStore();
    store.set("a", { status: "pending" });
    store.set("b", { status: "removed" });
    expect(get(store).get("a")).toEqual({ status: "pending" });
    store.drop("a");
    expect([...get(store).keys()]).toEqual(["b"]);
    store.clear();
    expect(get(store).size).toBe(0);
  });
});
