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

describe("createLineStore append and replace", () => {
  it("appends in order and keeps the newest lines up to the cap", () => {
    const store = createLineStore(3);
    store.push(line("a"));
    store.append([line("b"), line("c")]);
    expect(get(store).map((l) => l.record)).toEqual(["a", "b", "c"]);
    store.append([line("d"), line("e")]);
    expect(get(store).map((l) => l.record)).toEqual(["c", "d", "e"]);
  });

  it("replaces the content, keeping the newest lines up to the cap", () => {
    const store = createLineStore(2);
    store.push(line("x"));
    store.replace([line("a"), line("b"), line("c")]);
    expect(get(store).map((l) => l.record)).toEqual(["b", "c"]);
  });

  it("notifies once per append and per replace", () => {
    const store = createLineStore(10);
    let calls = 0;
    const stop = store.subscribe(() => {
      calls += 1;
    });
    calls = 0;
    store.append([line("a"), line("b")]);
    store.replace([line("c"), line("d")]);
    stop();
    expect(calls).toBe(2);
  });
});
