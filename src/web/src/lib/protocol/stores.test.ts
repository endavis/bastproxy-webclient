import { get } from "svelte/store";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createLineStore, createTopicStore, defaultSchedule, type Scheduler } from "./stores";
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

describe("createLineStore batching", () => {
  function manual(): { schedule: Scheduler; scheduled: () => number; frame: () => void } {
    const queue = new Map<number, () => void>();
    let next = 0;
    let scheduled = 0;
    return {
      schedule: (flush) => {
        const id = (next += 1);
        scheduled += 1;
        queue.set(id, flush);
        return () => {
          queue.delete(id);
        };
      },
      scheduled: () => scheduled,
      frame: () => {
        for (const [id, flush] of [...queue]) {
          queue.delete(id);
          flush();
        }
      },
    };
  }
  const records = (lines: readonly OutputLine[]): string[] => lines.map((l) => l.record);

  it("publishes a burst once per frame, with one schedule", () => {
    const clock = manual();
    const store = createLineStore(10, clock.schedule);
    let calls = 0;
    const stop = store.subscribe(() => {
      calls += 1;
    });
    calls = 0;
    for (const record of ["a", "b", "c"]) store.push(line(record));
    expect(calls).toBe(0);
    expect(clock.scheduled()).toBe(1);
    clock.frame();
    expect(calls).toBe(1);
    store.push(line("d"));
    clock.frame();
    stop();
    expect(calls).toBe(2);
    expect(clock.scheduled()).toBe(2);
    expect(records(get(store))).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps the newest lines up to the cap when a frame flushes", () => {
    const clock = manual();
    const store = createLineStore(3, clock.schedule);
    store.append([line("a"), line("b")]);
    for (const record of ["c", "d", "e"]) store.push(line(record));
    clock.frame();
    expect(records(get(store))).toEqual(["c", "d", "e"]);
  });

  it("trims the waiting lines to the newest max during a long burst", () => {
    const clock = manual();
    const store = createLineStore(2, clock.schedule);
    for (let index = 0; index < 50; index += 1) store.push(line(`r${index}`));
    clock.frame();
    expect(records(get(store))).toEqual(["r48", "r49"]);
  });

  it("publishes waiting lines when read, and cancels the frame", () => {
    const clock = manual();
    const store = createLineStore(10, clock.schedule);
    store.push(line("a"));
    expect(records(get(store))).toEqual(["a"]);
    let calls = 0;
    const stop = store.subscribe(() => {
      calls += 1;
    });
    calls = 0;
    clock.frame();
    stop();
    expect(calls).toBe(0);
  });

  it("append keeps waiting lines before the appended ones", () => {
    const clock = manual();
    const store = createLineStore(10, clock.schedule);
    store.push(line("a"));
    store.append([line("b")]);
    clock.frame();
    expect(records(get(store))).toEqual(["a", "b"]);
  });

  it("replace and clear drop waiting lines", () => {
    const clock = manual();
    const store = createLineStore(10, clock.schedule);
    store.push(line("a"));
    store.replace([line("b")]);
    clock.frame();
    expect(records(get(store))).toEqual(["b"]);
    store.push(line("c"));
    store.clear();
    clock.frame();
    expect(get(store)).toEqual([]);
  });

  it("schedules again after a flush", () => {
    const clock = manual();
    const store = createLineStore(10, clock.schedule);
    store.push(line("a"));
    clock.frame();
    store.push(line("b"));
    expect(clock.scheduled()).toBe(2);
    clock.frame();
    expect(records(get(store))).toEqual(["a", "b"]);
  });
});

describe("defaultSchedule", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("uses requestAnimationFrame and cancels it", () => {
    const callbacks = new Map<number, () => void>();
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => {
      callbacks.set(1, fn);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      callbacks.delete(id);
    });
    const flush = vi.fn();
    defaultSchedule(flush);
    callbacks.get(1)?.();
    expect(flush).toHaveBeenCalledTimes(1);
    const cancelled = vi.fn();
    const cancel = defaultSchedule(cancelled);
    cancel();
    expect(callbacks.size).toBe(0);
  });

  it("falls back to a 16 ms timeout without a frame clock", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestAnimationFrame", undefined);
    const flush = vi.fn();
    defaultSchedule(flush);
    vi.advanceTimersByTime(16);
    expect(flush).toHaveBeenCalledTimes(1);
    const cancelled = vi.fn();
    defaultSchedule(cancelled)();
    vi.advanceTimersByTime(100);
    expect(cancelled).not.toHaveBeenCalled();
  });
});
