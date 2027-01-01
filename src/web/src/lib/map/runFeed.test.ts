import { describe, expect, it, vi } from "vitest";

import { followRuns, RUN_TOPIC } from "./runFeed";

/** A watch that hands the test its two callbacks. */
function feed(): {
  source: Parameters<typeof followRuns>[0];
  stop: ReturnType<typeof vi.fn>;
  snapshot: (data: unknown) => void;
  update: (data: unknown) => void;
  topic: () => string | undefined;
} {
  let onupdate: ((data: unknown) => void) | undefined;
  let onsnapshot: ((data: unknown) => void) | undefined;
  let topic: string | undefined;
  const stop = vi.fn();
  return {
    source: {
      watch: (name, update, snap) => {
        topic = name;
        onupdate = update;
        onsnapshot = snap;
        return stop;
      },
    },
    stop,
    snapshot: (data) => onsnapshot?.(data),
    update: (data) => onupdate?.(data),
    topic: () => topic,
  };
}

describe("followRuns", () => {
  it("watches the run topic and returns the stop function", () => {
    const run = feed();
    const stop = followRuns(run.source, vi.fn());
    expect(run.topic()).toBe(RUN_TOPIC);
    expect(RUN_TOPIC).toBe("client.mapper.run");
    expect(stop).toBe(run.stop);
  });

  it("does not take a snapshot for a run, whatever it carries", () => {
    const run = feed();
    const onrun = vi.fn();
    followRuns(run.source, onrun);
    run.snapshot({ id: "a" });
    run.snapshot(null);
    run.snapshot({ id: "b" });
    expect(onrun).not.toHaveBeenCalled();
  });

  it("takes an update with a new id for a run", () => {
    const run = feed();
    const onrun = vi.fn();
    followRuns(run.source, onrun);
    run.snapshot(null);
    run.update({ id: "a" });
    expect(onrun).toHaveBeenCalledTimes(1);
    run.update({ id: "b" });
    expect(onrun).toHaveBeenCalledTimes(2);
  });

  it("ignores an update with the id the snapshot carried", () => {
    const run = feed();
    const onrun = vi.fn();
    followRuns(run.source, onrun);
    run.snapshot({ id: "a" });
    run.update({ id: "a" });
    expect(onrun).not.toHaveBeenCalled();
    run.update({ id: "b" });
    expect(onrun).toHaveBeenCalledTimes(1);
  });

  it("ignores a repeated id", () => {
    const run = feed();
    const onrun = vi.fn();
    followRuns(run.source, onrun);
    run.update({ id: "a" });
    run.update({ id: "a" });
    expect(onrun).toHaveBeenCalledTimes(1);
  });

  it("remembers the id of a later snapshot, as after a reconnect", () => {
    const run = feed();
    const onrun = vi.fn();
    followRuns(run.source, onrun);
    run.snapshot({ id: "a" });
    run.snapshot({ id: "b" });
    expect(onrun).not.toHaveBeenCalled();
    run.update({ id: "b" });
    expect(onrun).not.toHaveBeenCalled();
    run.update({ id: "c" });
    expect(onrun).toHaveBeenCalledTimes(1);
  });

  it("takes anything but an id for no run", () => {
    const run = feed();
    const onrun = vi.fn();
    followRuns(run.source, onrun);
    for (const data of [null, undefined, "a", 5, [], { id: 5 }, { id: null }, {}]) {
      run.update(data);
    }
    expect(onrun).not.toHaveBeenCalled();
  });

  it("counts the run after an update that carried no id", () => {
    const run = feed();
    const onrun = vi.fn();
    followRuns(run.source, onrun);
    run.update({ id: "a" });
    run.update(null);
    run.update({ id: "a" });
    expect(onrun).toHaveBeenCalledTimes(2);
  });
});
