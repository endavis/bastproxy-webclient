import { describe, expect, it, vi } from "vitest";

import { CHANNEL_NAME, openPopoutChannel, parsePopoutMessage, type ChannelLike } from "./channel";

class FakeChannel implements ChannelLike {
  handlers: ((event: MessageEvent) => void)[] = [];
  posted: unknown[] = [];
  closed = false;

  postMessage(message: unknown): void {
    this.posted.push(message);
  }

  addEventListener(_type: "message", handler: (event: MessageEvent) => void): void {
    this.handlers.push(handler);
  }

  removeEventListener(_type: "message", handler: (event: MessageEvent) => void): void {
    this.handlers = this.handlers.filter((entry) => entry !== handler);
  }

  close(): void {
    this.closed = true;
  }

  deliver(data: unknown): void {
    for (const handler of this.handlers) handler(new MessageEvent("message", { data }));
  }
}

describe("parsePopoutMessage", () => {
  it("accepts each type", () => {
    expect(parsePopoutMessage({ v: 1, type: "ping" })).toEqual({ v: 1, type: "ping" });
    for (const type of ["alive", "bye", "return", "close"]) {
      expect(parsePopoutMessage({ v: 1, type, kind: "topic", id: "t" })).toEqual({
        v: 1,
        type,
        kind: "topic",
        id: "t",
      });
    }
  });

  it("accepts a result with the lines of a reply", () => {
    const lines = [[{ text: "done", fg: null, bg: null, bold: false }]];
    expect(parsePopoutMessage({ v: 1, type: "result", kind: "plugin", id: "p", lines })).toEqual({
      v: 1,
      type: "result",
      kind: "plugin",
      id: "p",
      lines,
    });
  });

  it("rejects a result whose lines are not a reply's", () => {
    for (const lines of [undefined, "x", [["x"]], [[{ text: 5 }]], [{ text: "x" }]]) {
      expect(
        parsePopoutMessage({ v: 1, type: "result", kind: "topic", id: "t", lines }),
      ).toBeNull();
    }
  });

  it("rejects what is not a message", () => {
    for (const value of [
      null,
      "x",
      {},
      { v: 2, type: "ping" },
      { v: 1, type: "nope", kind: "topic", id: "t" },
      { v: 1, type: "alive", kind: "other", id: "t" },
      { v: 1, type: "alive", kind: "topic", id: "" },
      { v: 1, type: "alive", kind: "topic", id: 5 },
      { v: 1, type: "patch", kind: "topic", id: "t" },
      { v: 1, type: "patch", kind: "topic", id: "t", patch: null },
    ]) {
      expect(parsePopoutMessage(value)).toBeNull();
    }
  });

  it("keeps only the known keys of a patch", () => {
    const parsed = parsePopoutMessage({
      v: 1,
      type: "patch",
      kind: "topic",
      id: "t",
      patch: { fontSize: 120, open: false, rect: {}, activeTab: "A", poppedOut: false },
    });
    expect(parsed).toEqual({
      v: 1,
      type: "patch",
      kind: "topic",
      id: "t",
      patch: { fontSize: 120, activeTab: "A" },
    });
  });

  it("keeps a map zoom in a patch", () => {
    const parsed = parsePopoutMessage({
      v: 1,
      type: "patch",
      kind: "topic",
      id: "t",
      patch: { mapZoom: 3, other: 1 },
    });
    expect(parsed).toEqual({ v: 1, type: "patch", kind: "topic", id: "t", patch: { mapZoom: 3 } });
  });
});

describe("openPopoutChannel", () => {
  it("is null without BroadcastChannel", () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    expect(openPopoutChannel()).toBeNull();
    vi.unstubAllGlobals();
  });

  it("opens the named channel, posts, listens for valid messages only and closes", () => {
    const fake = new FakeChannel();
    const create = vi.fn(() => fake);
    const channel = openPopoutChannel(create);
    expect(create).toHaveBeenCalledWith(CHANNEL_NAME);
    const heard = vi.fn();
    const stop = channel?.listen(heard);
    fake.deliver({ v: 1, type: "ping" });
    fake.deliver({ garbage: true });
    expect(heard).toHaveBeenCalledTimes(1);
    stop?.();
    fake.deliver({ v: 1, type: "ping" });
    expect(heard).toHaveBeenCalledTimes(1);
    channel?.post({ v: 1, type: "ping" });
    expect(fake.posted).toEqual([{ v: 1, type: "ping" }]);
    channel?.close();
    expect(fake.closed).toBe(true);
  });
});
