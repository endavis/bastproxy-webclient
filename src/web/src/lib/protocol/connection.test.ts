import { get } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CallError,
  createConnection,
  NOT_SENT_TEXT,
  RequestError,
  socketUrl,
  type Connection,
  type SocketLike,
} from "./connection";

class MockSocket implements SocketLike {
  static all: MockSocket[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  sent: Record<string, unknown>[] = [];
  closedWith: number | undefined;
  /** Whether a ping gets a pong, as a live proxy does; a test turns it off for a silent link. */
  answerPings = true;

  constructor(readonly url: string) {
    MockSocket.all.push(this);
  }

  send(data: string): void {
    const message = JSON.parse(data) as Record<string, unknown>;
    this.sent.push(message);
    if (message["type"] === "ping" && this.answerPings) {
      this.receive({ type: "pong", id: message["id"] });
    }
  }

  close(code?: number): void {
    this.closedWith = code;
  }

  receive(message: Record<string, unknown>): void {
    this.onmessage?.(new MessageEvent("message", { data: JSON.stringify({ v: 1, ...message }) }));
  }

  receiveRaw(data: unknown): void {
    this.onmessage?.(new MessageEvent("message", { data }));
  }

  serverClose(code: number, reason = "", wasClean = false): void {
    this.onclose?.(new CloseEvent("close", { code, reason, wasClean }));
  }

  hello(topics: string[] = ["t1", "t2"], protocol = 1, extra: Record<string, unknown> = {}): void {
    this.receive({
      type: "hello",
      protocol,
      proxy: "9.9",
      connection: "c",
      topics,
      view_only: false,
      ...extra,
    });
  }
}

function last(): MockSocket {
  const socket = MockSocket.all[MockSocket.all.length - 1];
  if (socket === undefined) throw new Error("no socket was created");
  return socket;
}

const reply = { lines: [[{ text: "ok", fg: null, bg: null, bold: false }]], data: { n: 1 } };

function make(extra: { maxLines?: number } = {}): Connection {
  return createConnection({
    url: "ws://proxy/ws",
    createSocket: (url) => new MockSocket(url),
    ...extra,
  });
}

function opened(extra: { maxLines?: number } = {}): { conn: Connection; socket: MockSocket } {
  const conn = make(extra);
  conn.connect();
  const socket = last();
  socket.hello();
  return { conn, socket };
}

beforeEach(() => {
  vi.useFakeTimers();
  MockSocket.all = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe("socketUrl", () => {
  it("uses ws for http and wss for https", () => {
    expect(socketUrl({ protocol: "http:", host: "a:1" })).toBe("ws://a:1/ws");
    expect(socketUrl({ protocol: "https:", host: "b" })).toBe("wss://b/ws");
  });
});

describe("the default socket", () => {
  it("is a WebSocket", () => {
    const created: string[] = [];
    vi.stubGlobal("WebSocket", function (url: string): void {
      created.push(url);
    });
    createConnection({ url: "ws://x/ws" }).connect();
    vi.unstubAllGlobals();
    expect(created).toEqual(["ws://x/ws"]);
  });
});

describe("connecting", () => {
  it("is connecting until hello, then open with the proxy and its topics", () => {
    const conn = make();
    conn.connect();
    expect(get(conn.state).status).toBe("connecting");
    last().hello(["a", "b"]);
    expect(get(conn.state)).toMatchObject({ status: "open", proxy: "9.9", topics: ["a", "b"] });
  });

  it("ignores a second connect and frames that are not protocol messages", () => {
    const conn = make();
    conn.connect();
    conn.connect();
    expect(MockSocket.all).toHaveLength(1);
    last().receiveRaw(new ArrayBuffer(2));
    last().receiveRaw("{nope");
    expect(get(conn.state).status).toBe("connecting");
  });

  it("asks for an update on another protocol and does not reconnect", () => {
    const conn = make();
    conn.connect();
    const socket = last();
    socket.hello([], 2);
    expect(get(conn.state).status).toBe("update-client");
    expect(get(conn.state).message).toContain("protocol 2");
    expect(socket.closedWith).toBe(1000);
    vi.advanceTimersByTime(120000);
    expect(MockSocket.all).toHaveLength(1);
  });

  it("stays closed after the user closes it", () => {
    const { conn, socket } = opened();
    conn.close();
    expect(get(conn.state).status).toBe("closed");
    expect(socket.closedWith).toBe(1000);
    socket.serverClose(1006);
    vi.advanceTimersByTime(120000);
    expect(MockSocket.all).toHaveLength(1);
  });

  it("can close while waiting to reconnect", () => {
    const { conn, socket } = opened();
    socket.serverClose(1006);
    conn.close();
    vi.advanceTimersByTime(120000);
    expect(MockSocket.all).toHaveLength(1);
    expect(get(conn.state).status).toBe("closed");
  });
});

describe("reconnecting", () => {
  it("backs off 500, 1000, 2000 ms up to a cap, and resets on hello", () => {
    const conn = createConnection({
      url: "ws://proxy/ws",
      createSocket: (url) => new MockSocket(url),
      maxBackoffMs: 2000,
    });
    conn.connect();
    const delays: (number | null)[] = [];
    for (let i = 0; i < 4; i += 1) {
      last().serverClose(1006);
      expect(get(conn.state).status).toBe("reconnecting");
      const delay = get(conn.state).retryInMs;
      delays.push(delay);
      vi.advanceTimersByTime((delay ?? 0) - 1);
      expect(MockSocket.all).toHaveLength(i + 1);
      vi.advanceTimersByTime(1);
      expect(MockSocket.all).toHaveLength(i + 2);
      expect(get(conn.state).status).toBe("connecting");
    }
    expect(delays).toEqual([500, 1000, 2000, 2000]);
    last().hello();
    last().serverClose(1006);
    expect(get(conn.state).retryInMs).toBe(500);
  });

  it("does not reconnect after 4001 and says the session ended", () => {
    const { conn, socket } = opened();
    socket.serverClose(4001);
    expect(get(conn.state)).toMatchObject({ status: "session-ended", retryInMs: null });
    expect(get(conn.state).message).toContain("session");
    vi.advanceTimersByTime(120000);
    expect(MockSocket.all).toHaveLength(1);
  });

  it.each([
    [1008, "fell behind"],
    [1009, "too large"],
  ])("tells the user why close %i happened and reconnects", (code, text) => {
    const { conn, socket } = opened();
    socket.serverClose(code);
    expect(get(conn.state).message).toContain(text);
    vi.advanceTimersByTime(500);
    expect(MockSocket.all).toHaveLength(2);
  });

  it("has no message for a close code it has no text for", () => {
    const { conn, socket } = opened();
    socket.serverClose(1006);
    expect(get(conn.state).message).toBeNull();
  });
});

describe("output and input", () => {
  it("keeps the newest lines up to maxLines", () => {
    const { conn, socket } = opened({ maxLines: 2 });
    for (const record of ["a", "b", "c"]) {
      socket.receive({ type: "output", spans: [], prompt: false, record });
    }
    expect(get(conn.lines).map((l) => l.record)).toEqual(["b", "c"]);
  });

  it("notifies once per frame for a burst of output frames", () => {
    const { conn, socket } = opened();
    let calls = 0;
    const stop = conn.lines.subscribe(() => {
      calls += 1;
    });
    calls = 0;
    for (let index = 0; index < 100; index += 1) {
      socket.receive({ type: "output", spans: [], prompt: false, record: `r${index}` });
    }
    expect(calls).toBe(0);
    vi.advanceTimersByTime(32);
    expect(calls).toBe(1);
    stop();
    expect(get(conn.lines)).toHaveLength(100);
  });

  it("sends typed input and sizes while open, and nothing while not", () => {
    const conn = make();
    expect(conn.sendInput("look")).toBe(false);
    conn.connect();
    last().hello();
    expect(conn.sendInput("look")).toBe(true);
    expect(conn.sendCols(120)).toBe(true);
    expect(conn.sendCols(80, 40)).toBe(true);
    expect(last().sent).toEqual([
      { v: 1, type: "input", text: "look" },
      { v: 1, type: "cols", cols: 120 },
      { v: 1, type: "cols", cols: 80, rows: 40 },
    ]);
  });
});

describe("calls", () => {
  it("resolves with the reply and sends args only when given", async () => {
    const { conn, socket } = opened();
    const first = conn.call("core.web.status");
    const second = conn.call("core.web.set", ["a", "b"]);
    expect(socket.sent[0]).toEqual({ v: 1, type: "call", id: 1, command: "core.web.status" });
    expect(socket.sent[1]).toEqual({
      v: 1,
      type: "call",
      id: 2,
      command: "core.web.set",
      args: ["a", "b"],
    });
    socket.receive({ type: "result", id: 2, ok: true, reply });
    socket.receive({ type: "result", id: 1, ok: true, reply });
    await expect(first).resolves.toEqual(reply);
    await expect(second).resolves.toEqual(reply);
  });

  it("rejects with the reason when the command fails", async () => {
    const { conn, socket } = opened();
    const promise = conn.call("nope");
    socket.receive({ type: "result", id: 1, ok: false, reply, reason: "unknown_command" });
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CallError);
    expect(error).toMatchObject({ reason: "unknown_command", reply });
  });

  it("rejects with the code of an error that carries the call id", async () => {
    const { conn, socket } = opened();
    const promise = conn.call("x", "args");
    socket.receive({ type: "error", code: "view_only", message: "no", for: "call", id: 1 });
    await expect(promise).rejects.toMatchObject({ reason: "view_only", reply: null });
  });

  it("times out, and ignores a late result", async () => {
    const { conn, socket } = opened();
    const promise = conn.call("slow");
    const caught = promise.catch((e: unknown) => e);
    vi.advanceTimersByTime(30000);
    await expect(caught).resolves.toMatchObject({ reason: "timeout" });
    socket.receive({ type: "result", id: 1, ok: true, reply });
    expect(get(conn.state).status).toBe("open");
  });

  it("honours callTimeoutMs", async () => {
    const conn = createConnection({
      url: "u",
      createSocket: (url) => new MockSocket(url),
      callTimeoutMs: 100,
    });
    conn.connect();
    last().hello();
    const caught = conn.call("slow").catch((e: unknown) => e);
    vi.advanceTimersByTime(100);
    await expect(caught).resolves.toMatchObject({ reason: "timeout" });
  });

  it("rejects while the socket is not open", async () => {
    const conn = make();
    await expect(conn.call("x")).rejects.toMatchObject({ reason: "disconnected" });
    conn.connect();
    await expect(conn.call("x")).rejects.toMatchObject({ reason: "disconnected" });
  });

  it("rejects pending calls with disconnected when the socket closes", async () => {
    const { conn, socket } = opened();
    const promise = conn.call("x");
    socket.serverClose(1006);
    await expect(promise).rejects.toMatchObject({ reason: "disconnected" });
  });

  it("rejects pending calls when the user closes", async () => {
    const { conn } = opened();
    const promise = conn.call("x");
    conn.close();
    await expect(promise).rejects.toMatchObject({ reason: "disconnected" });
  });

  it("ignores a result or error for a call it does not know", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "result", id: 99, ok: true, reply });
    socket.receive({ type: "error", code: "internal", message: "m", id: 99 });
    expect(get(conn.state).message).toBe("internal: m");
  });
});

describe("subscriptions", () => {
  it("is pending, then ready with a snapshot, then follows updates", () => {
    const { conn, socket } = opened();
    const topic = conn.subscribe("t1");
    expect(get(topic)).toEqual({ status: "pending" });
    expect(socket.sent).toEqual([{ v: 1, type: "subscribe", topic: "t1" }]);
    socket.receive({ type: "snapshot", topic: "t1", data: [1] });
    expect(get(topic)).toEqual({ status: "ready", data: [1], unavailable: null });
    socket.receive({ type: "update", topic: "t1", data: null, unavailable: "later" });
    expect(get(topic)).toEqual({ status: "ready", data: null, unavailable: "later" });
  });

  it("ignores data for a topic it does not follow", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "update", topic: "other", data: 1 });
    expect(get(conn.subscribe("other"))).toEqual({ status: "pending" });
  });

  it("subscribes after hello when asked before, and again after a reconnect", () => {
    const conn = make();
    conn.connect();
    conn.subscribe("t1");
    expect(last().sent).toEqual([]);
    last().hello();
    expect(last().sent).toEqual([{ v: 1, type: "subscribe", topic: "t1" }]);
    last().serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello();
    expect(last().sent).toEqual([{ v: 1, type: "subscribe", topic: "t1" }]);
  });

  it("drops a removed topic and does not resubscribe it", () => {
    const { conn, socket } = opened();
    const topic = conn.subscribe("t1");
    socket.receive({ type: "error", code: "topic_removed", message: "gone", topic: "t1" });
    expect(get(topic)).toEqual({ status: "removed" });
    socket.serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello();
    expect(last().sent).toEqual([]);
  });

  it("drops an unknown topic with an error state", () => {
    const { conn, socket } = opened();
    const topic = conn.subscribe("zz");
    socket.receive({ type: "error", code: "unknown_topic", message: "no", topic: "zz" });
    expect(get(topic)).toEqual({ status: "error", code: "unknown_topic", message: "no" });
    socket.serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello();
    expect(last().sent).toEqual([]);
  });

  it("keeps a topic whose snapshot failed, and recovers on the next update", () => {
    const { conn, socket } = opened();
    const topic = conn.subscribe("t1");
    socket.receive({ type: "error", code: "snapshot_failed", message: "boom", topic: "t1" });
    expect(get(topic)).toMatchObject({ status: "error", code: "snapshot_failed" });
    socket.receive({ type: "update", topic: "t1", data: 5 });
    expect(get(topic)).toMatchObject({ status: "ready", data: 5 });
  });

  it("starts over from pending when a failed topic is subscribed again", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    socket.receive({ type: "error", code: "snapshot_failed", message: "boom", topic: "t1" });
    expect(get(conn.subscribe("t1"))).toEqual({ status: "pending" });
  });

  it("keeps the state of a ready topic when subscribed again", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    socket.receive({ type: "snapshot", topic: "t1", data: 1 });
    expect(get(conn.subscribe("t1"))).toMatchObject({ status: "ready" });
  });

  it("unsubscribes", () => {
    const { conn, socket } = opened();
    const topic = conn.subscribe("t1");
    conn.unsubscribe("t1");
    expect(socket.sent[1]).toEqual({ v: 1, type: "unsubscribe", topic: "t1" });
    expect(get(topic)).toEqual({ status: "pending" });
    socket.receive({ type: "update", topic: "t1", data: 1 });
    expect(get(topic)).toEqual({ status: "pending" });
  });
});

describe("topic hints", () => {
  it("is empty before a hello and when the hello has none", () => {
    const conn = make();
    expect(get(conn.state).topicHints).toEqual({});
    conn.connect();
    last().hello();
    expect(get(conn.state).topicHints).toEqual({});
  });

  it("takes the hints of each hello, replacing the last", () => {
    const conn = make();
    conn.connect();
    last().hello(["t1"], 1, { topic_hints: { t1: { title: "One" } } });
    expect(get(conn.state).topicHints).toEqual({ t1: { title: "One" } });
    last().hello(["t1"]);
    expect(get(conn.state).topicHints).toEqual({});
  });

  it("opens even when topic_hints is malformed, keeping what is usable", () => {
    const conn = make();
    conn.connect();
    last().hello(["t1", "t2"], 1, { topic_hints: { t1: { title: 5, empty: "none" }, t2: 7 } });
    expect(get(conn.state).status).toBe("open");
    expect(get(conn.state).topicHints).toEqual({ t1: { empty: "none" } });
    last().hello(["t1"], 1, { topic_hints: "bad" });
    expect(get(conn.state).status).toBe("open");
    expect(get(conn.state).topicHints).toEqual({});
  });
});

describe("topic list changes", () => {
  it("replaces topics, hints and packages, and left-out fields mean none", () => {
    const conn = make();
    conn.connect();
    last().hello(["t1"], 1, {
      topic_hints: { t1: { title: "One" } },
      packages: [{ name: "a", version: "1" }],
    });
    last().receive({
      type: "topics",
      topics: ["t1", "t2"],
      topic_hints: { t2: { title: "Two" } },
      packages: [{ name: "b", version: "2" }],
    });
    const state = get(conn.state);
    expect(state.topics).toEqual(["t1", "t2"]);
    expect(state.topicHints).toEqual({ t2: { title: "Two" } });
    expect(state.packages).toEqual([{ name: "b", version: "2" }]);
    last().receive({ type: "topics", topics: ["t2"] });
    const next = get(conn.state);
    expect(next.topics).toEqual(["t2"]);
    expect(next.topicHints).toEqual({});
    expect(next.packages).toEqual([]);
  });

  it("subscribes a watched topic when it is newly listed, once", () => {
    const { conn, socket } = opened();
    conn.watch("t3", () => undefined);
    const subscribe = { v: 1, type: "subscribe", topic: "t3" };
    expect(socket.sent).toEqual([subscribe]);
    socket.receive({ type: "topics", topics: ["t1", "t3"] });
    expect(socket.sent).toEqual([subscribe, subscribe]);
    socket.receive({ type: "topics", topics: ["t1", "t3", "t4"] });
    expect(socket.sent).toHaveLength(2);
  });

  it("drops a topic from the list on topic_removed", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    socket.receive({ type: "error", code: "topic_removed", message: "gone", topic: "t1" });
    expect(get(conn.state).topics).toEqual(["t2"]);
  });
});

describe("packages", () => {
  const a = { name: "a", version: "1.0", url: "https://example.org/a" };

  it("is empty before a hello and when the hello has none", () => {
    const conn = make();
    expect(get(conn.state).packages).toEqual([]);
    conn.connect();
    last().hello();
    expect(get(conn.state).packages).toEqual([]);
  });

  it("takes the packages of each hello, replacing the last", () => {
    const conn = make();
    conn.connect();
    last().hello(["t1"], 1, { packages: [a] });
    expect(get(conn.state).packages).toEqual([a]);
    last().hello(["t1"], 1, { packages: [{ name: "b", version: "2" }] });
    expect(get(conn.state).packages).toEqual([{ name: "b", version: "2" }]);
    last().hello(["t1"]);
    expect(get(conn.state).packages).toEqual([]);
  });

  it("opens even when packages is malformed, keeping the valid entries", () => {
    const conn = make();
    conn.connect();
    last().hello(["t1"], 1, { packages: [a, { name: 5, version: "1" }, 7] });
    expect(get(conn.state).status).toBe("open");
    expect(get(conn.state).packages).toEqual([a]);
    last().hello(["t1"], 1, { packages: "bad" });
    expect(get(conn.state).status).toBe("open");
    expect(get(conn.state).packages).toEqual([]);
  });
});

describe("watching topics", () => {
  it("subscribes on the proxy and fires on an update, not on the snapshot", () => {
    const { conn, socket } = opened();
    const seen = vi.fn();
    conn.watch("t1", seen);
    expect(socket.sent).toEqual([{ v: 1, type: "subscribe", topic: "t1" }]);
    socket.receive({ type: "snapshot", topic: "t1", data: 1 });
    expect(seen).not.toHaveBeenCalled();
    socket.receive({ type: "update", topic: "t1", data: 2 });
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("passes the data to onupdate and to the snapshot listener", () => {
    const { conn, socket } = opened();
    const updates = vi.fn();
    const snapshots = vi.fn();
    conn.watch("t1", updates, snapshots);
    socket.receive({ type: "snapshot", topic: "t1", data: { a: 1 } });
    expect(snapshots).toHaveBeenCalledWith({ a: 1 });
    expect(updates).not.toHaveBeenCalled();
    socket.receive({ type: "update", topic: "t1", data: [] });
    expect(updates).toHaveBeenCalledWith([]);
    expect(snapshots).toHaveBeenCalledTimes(1);
  });

  it("does not run the snapshot listener for an unavailable snapshot", () => {
    const { conn, socket } = opened();
    const snapshots = vi.fn();
    conn.watch("t1", () => undefined, snapshots);
    socket.receive({ type: "snapshot", topic: "t1", data: null, unavailable: "later" });
    expect(snapshots).not.toHaveBeenCalled();
  });

  it("does not fire for an unavailable update or another topic", () => {
    const { conn, socket } = opened();
    const seen = vi.fn();
    conn.watch("t1", seen);
    socket.receive({ type: "update", topic: "t1", data: null, unavailable: "later" });
    socket.receive({ type: "update", topic: "t2", data: 1 });
    expect(seen).not.toHaveBeenCalled();
  });

  it("keeps the data it saw, for a subscribe that comes later", () => {
    const { conn, socket } = opened();
    conn.watch("t1", () => undefined);
    socket.receive({ type: "update", topic: "t1", data: 7 });
    expect(get(conn.subscribe("t1"))).toEqual({ status: "ready", data: 7, unavailable: null });
  });

  it("sends unsubscribe when the last watch stops, and no more calls", () => {
    const { conn, socket } = opened();
    const seen = vi.fn();
    const stop = conn.watch("t1", seen);
    stop();
    expect(socket.sent[1]).toEqual({ v: 1, type: "unsubscribe", topic: "t1" });
    stop();
    expect(socket.sent).toHaveLength(2);
    socket.receive({ type: "update", topic: "t1", data: 2 });
    expect(seen).not.toHaveBeenCalled();
  });

  it("stays subscribed while another watch of the topic remains", () => {
    const { conn, socket } = opened();
    const stopA = conn.watch("t1", () => undefined);
    const seen = vi.fn();
    conn.watch("t1", seen);
    stopA();
    expect(socket.sent.filter((m) => m["type"] === "unsubscribe")).toEqual([]);
    socket.receive({ type: "update", topic: "t1", data: 2 });
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("sends nothing when a watch stops but the topic is subscribed", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    const stop = conn.watch("t1", () => undefined);
    stop();
    expect(socket.sent.filter((m) => m["type"] === "unsubscribe")).toEqual([]);
    socket.receive({ type: "update", topic: "t1", data: 3 });
    expect(get(conn.subscribe("t1"))).toMatchObject({ status: "ready", data: 3 });
  });

  it("sends nothing when a watched topic is unsubscribed", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    conn.watch("t1", () => undefined);
    const before = socket.sent.length;
    conn.unsubscribe("t1");
    expect(socket.sent).toHaveLength(before);
  });

  it("resubscribes after a reconnect only when the hello lists the topic", () => {
    const { conn, socket } = opened();
    conn.watch("t1", () => undefined);
    conn.watch("zz", () => undefined);
    socket.serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello(["t1", "t2"]);
    expect(last().sent).toEqual([{ v: 1, type: "subscribe", topic: "t1" }]);
  });

  it("resubscribes a topic both subscribed and watched once", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    conn.watch("t1", () => undefined);
    socket.serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello();
    expect(last().sent).toEqual([{ v: 1, type: "subscribe", topic: "t1" }]);
  });
});

describe("other errors", () => {
  it("shows an error that names no call or topic", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "error", code: "view_only", message: "this session is view only" });
    expect(get(conn.state).message).toBe("view_only: this session is view only");
  });
});

describe("view-only", () => {
  it("starts false", () => {
    const { conn } = opened();
    expect(get(conn.state).viewOnly).toBe(false);
  });

  it("is set by a view_only error", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "error", code: "view_only", message: "no" });
    expect(get(conn.state).viewOnly).toBe(true);
  });

  it("is set by a view_only error that rejects a call", async () => {
    const { conn, socket } = opened();
    const promise = conn.call("x");
    socket.receive({ type: "error", code: "view_only", message: "no", for: "call", id: 1 });
    await expect(promise).rejects.toMatchObject({ reason: "view_only" });
    expect(get(conn.state).viewOnly).toBe(true);
  });

  it("is cleared by the hello of a reconnect", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "error", code: "view_only", message: "no" });
    socket.serverClose(1006);
    vi.advanceTimersByTime(60000);
    last().hello();
    expect(get(conn.state).viewOnly).toBe(false);
  });

  it.each([true, false])("takes view_only %s from the hello", (flag) => {
    const { conn } = opened();
    last().hello(["t1"], 1, { view_only: flag });
    expect(get(conn.state).viewOnly).toBe(flag);
  });
});

describe("replay", () => {
  const item = (record: string, text = record, prompt = false): Record<string, unknown> => ({
    v: 1,
    type: "output",
    spans: [{ text, fg: 3, bg: null, bold: false }],
    prompt,
    record,
  });
  const records = (conn: Connection): string[] => get(conn.lines).map((l) => l.record);

  it("shows the replay and then live output, without the envelope fields", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a", "A"), item("b", "B", true)] });
    socket.receive({ type: "output", spans: [], prompt: false, record: "c" });
    expect(records(conn)).toEqual(["a", "b", "c"]);
    expect(get(conn.lines)[0]).toEqual({
      spans: [{ text: "A", fg: 3, bg: null, bold: false }],
      prompt: false,
      record: "a",
    });
    expect(get(conn.lines)[1]?.prompt).toBe(true);
  });

  it("appends several replays in a row in order", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a")] });
    socket.receive({ type: "replay", lines: [item("b"), item("c")] });
    socket.receive({ type: "output", spans: [], prompt: false, record: "d" });
    expect(records(conn)).toEqual(["a", "b", "c", "d"]);
  });

  it("does not duplicate lines after a reconnect", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a"), item("b")] });
    socket.receive({ type: "output", spans: [], prompt: false, record: "c" });
    socket.serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello();
    last().receive({ type: "replay", lines: [item("a"), item("b"), item("c")] });
    last().receive({ type: "replay", lines: [item("d")] });
    expect(records(conn)).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps the lines on a reconnect that sends no replay", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a")] });
    socket.serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello();
    expect(records(conn)).toEqual(["a"]);
  });

  it("keeps the lines when the replay is empty", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "output", spans: [], prompt: false, record: "a" });
    socket.receive({ type: "replay", lines: [] });
    expect(records(conn)).toEqual(["a"]);
  });

  it("keeps at most 5000 lines across replays", () => {
    const { conn, socket } = opened();
    const first = Array.from({ length: 3000 }, (_, i) => item(`r${i}`));
    const second = Array.from({ length: 2001 }, (_, i) => item(`r${3000 + i}`));
    socket.receive({ type: "replay", lines: first });
    socket.receive({ type: "replay", lines: second });
    const kept = records(conn);
    expect(kept).toHaveLength(5000);
    expect(kept[0]).toBe("r1");
    expect(kept[4999]).toBe("r5000");
  });

  it("keeps the last maxLines of a longer replay", () => {
    const { conn, socket } = opened({ maxLines: 2 });
    socket.receive({ type: "replay", lines: [item("a"), item("b"), item("c")] });
    expect(records(conn)).toEqual(["b", "c"]);
  });
});

describe("resume", () => {
  const ID = "0123456789abcdef0123456789abcdef";
  const ID2 = "fedcba9876543210fedcba9876543210";
  const item = (record: string, text = record): Record<string, unknown> => ({
    v: 1,
    type: "output",
    spans: [{ text, fg: 3, bg: null, bold: false }],
    prompt: false,
    record,
  });
  const live = (socket: MockSocket, record: string): void => {
    socket.receive({ type: "output", spans: [], prompt: false, record });
  };
  const records = (conn: Connection): string[] => get(conn.lines).map((l) => l.record);
  const drop = (socket: MockSocket): void => {
    socket.serverClose(1006);
    vi.advanceTimersByTime(30000);
  };

  it("opens the plain URL on the first connect", () => {
    opened();
    expect(last().url).toBe("ws://proxy/ws");
  });

  it("resumes from the last live record on an automatic reconnect", () => {
    const { socket } = opened();
    live(socket, ID);
    drop(socket);
    expect(last().url).toBe(`ws://proxy/ws?resume=${ID}`);
  });

  it("resumes from the last record of a replay", () => {
    const { socket } = opened();
    socket.receive({ type: "replay", lines: [item(ID2), item(ID)] });
    drop(socket);
    expect(last().url).toBe(`ws://proxy/ws?resume=${ID}`);
  });

  it("resumes from the newest record after a second drop", () => {
    const { socket } = opened();
    live(socket, ID);
    drop(socket);
    last().hello();
    live(last(), ID2);
    drop(last());
    expect(last().url).toBe(`ws://proxy/ws?resume=${ID2}`);
  });

  it("sends no resume after close and connect", () => {
    const { conn, socket } = opened();
    live(socket, ID);
    conn.close();
    conn.connect();
    expect(last().url).toBe("ws://proxy/ws");
  });

  it("sends no resume when no output arrived", () => {
    const { socket } = opened();
    drop(socket);
    expect(last().url).toBe("ws://proxy/ws");
  });

  it.each(["r1", "0123456789ABCDEF0123456789ABCDEF", `${ID}0`, "0123456789abcdef"])(
    "sends no resume for the record %s",
    (record) => {
      const { socket } = opened();
      live(socket, record);
      drop(socket);
      expect(last().url).toBe("ws://proxy/ws");
    },
  );

  it("keeps an existing query on the URL", () => {
    const conn = createConnection({
      url: "ws://proxy/ws?x=1",
      createSocket: (url) => new MockSocket(url),
    });
    conn.connect();
    last().hello();
    live(last(), ID);
    drop(last());
    expect(last().url).toBe(`ws://proxy/ws?x=1&resume=${ID}`);
  });

  it("appends the missed lines of a resumed replay", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a"), item("b")] });
    live(socket, ID);
    drop(socket);
    last().hello();
    last().receive({ type: "replay", resumed: true, lines: [item("c"), item("d")] });
    expect(records(conn)).toEqual(["a", "b", ID, "c", "d"]);
  });

  it("keeps the panel when a resumed replay is empty", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a")] });
    drop(socket);
    last().hello();
    last().receive({ type: "replay", resumed: true, lines: [] });
    last().receive({ type: "replay", resumed: true, lines: [item("b")] });
    expect(records(conn)).toEqual(["a", "b"]);
  });

  it("does not repeat a line the panel already holds", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a"), item("b")] });
    drop(socket);
    last().hello();
    last().receive({ type: "replay", resumed: true, lines: [item("b"), item("c")] });
    expect(records(conn)).toEqual(["a", "b", "c"]);
  });

  it("replaces the panel when the resume was refused", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a"), item("b")] });
    drop(socket);
    last().hello();
    last().receive({ type: "replay", resumed: false, lines: [item("x"), item("y")] });
    expect(records(conn)).toEqual(["x", "y"]);
  });

  it("replaces the panel when a reconnect replay says nothing of resuming", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a")] });
    drop(socket);
    last().hello();
    last().receive({ type: "replay", lines: [item("x")] });
    expect(records(conn)).toEqual(["x"]);
  });

  it("appends the later replays of a resumed connection", () => {
    const { conn, socket } = opened();
    socket.receive({ type: "replay", lines: [item("a")] });
    drop(socket);
    last().hello();
    last().receive({ type: "replay", resumed: true, lines: [item("b")] });
    last().receive({ type: "replay", lines: [item("c")] });
    expect(records(conn)).toEqual(["a", "b", "c"]);
  });
});

describe("last close", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is null before any close", () => {
    const { conn } = opened();
    expect(get(conn.state).lastClose).toBeNull();
  });

  it("is set on a drop with a description, and survives the reconnect", () => {
    const { conn, socket } = opened();
    vi.setSystemTime(new Date(5000));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    socket.serverClose(1006);
    const closed = get(conn.state).lastClose;
    expect(closed).toMatchObject({ at: 5000, code: 1006, wasClean: false });
    expect(closed?.description).toContain("dropped without a close");
    vi.advanceTimersByTime(500);
    last().hello();
    expect(get(conn.state).lastClose).toEqual(closed);
  });

  it("is set by a session-ended close", () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const { conn, socket } = opened();
    socket.serverClose(4001);
    expect(get(conn.state).lastClose?.code).toBe(4001);
    expect(get(conn.state).lastClose?.description).toContain("session ended");
  });

  it("has a null description for an unknown code", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { conn, socket } = opened();
    socket.serverClose(4999);
    expect(get(conn.state).lastClose?.description).toBeNull();
  });

  it("logs a drop as a warning with the details", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { socket } = opened();
    vi.advanceTimersByTime(2000);
    socket.serverClose(1006, "gone", false);
    expect(warn).toHaveBeenCalledWith(
      "web socket closed",
      expect.objectContaining({
        code: 1006,
        reason: "gone",
        wasClean: false,
        openMs: 2000,
        reconnectInMs: 500,
      }),
    );
  });

  it("logs a normal close as info", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { socket } = opened();
    socket.serverClose(1001, "", true);
    expect(info).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it("logs nothing when the client closes", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { conn } = opened();
    conn.close();
    expect(info).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(get(conn.state).lastClose).toBeNull();
  });
});

describe("requests", () => {
  it("sends the frame, with data only when given", () => {
    const { conn, socket } = opened();
    void conn.request("web.layouts.list").catch(() => undefined);
    void conn.request("web.layouts.save", { name: "a" }).catch(() => undefined);
    expect(socket.sent[0]).toEqual({ v: 1, type: "request", id: 1, name: "web.layouts.list" });
    expect(socket.sent[1]).toEqual({
      v: 1,
      type: "request",
      id: 2,
      name: "web.layouts.save",
      data: { name: "a" },
    });
  });

  it("shares the id counter with calls, so ids never collide", () => {
    const { conn, socket } = opened();
    void conn.call("x").catch(() => undefined);
    void conn.request("web.layouts.list").catch(() => undefined);
    expect(socket.sent.map((message) => message["id"])).toEqual([1, 2]);
  });

  it("resolves with the data of an ok response", async () => {
    const { conn, socket } = opened();
    const promise = conn.request("web.layouts.list");
    socket.receive({
      type: "response",
      id: 1,
      name: "web.layouts.list",
      ok: true,
      data: { layouts: [] },
    });
    await expect(promise).resolves.toEqual({ layouts: [] });
  });

  it("does not settle a call with the response of a request", async () => {
    const { conn, socket } = opened();
    const call = conn.call("x");
    const request = conn.request("y");
    socket.receive({ type: "response", id: 2, name: "y", ok: true, data: 5 });
    await expect(request).resolves.toBe(5);
    socket.receive({ type: "result", id: 1, ok: true, reply });
    await expect(call).resolves.toEqual(reply);
  });

  it("rejects with the handler's code and message when ok is false", async () => {
    const { conn, socket } = opened();
    const promise = conn.request("web.layouts.save", {});
    socket.receive({
      type: "response",
      id: 1,
      name: "web.layouts.save",
      ok: false,
      code: "bad_name",
      message: "no",
    });
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ code: "bad_name", message: "no" });
  });

  it("rejects with the code of an error frame that carries the id", async () => {
    const { conn, socket } = opened();
    const promise = conn.request("nope");
    socket.receive({
      type: "error",
      code: "unknown_request",
      message: "none",
      for: "request",
      id: 1,
    });
    await expect(promise).rejects.toMatchObject({ code: "unknown_request" });
    expect(get(conn.state).viewOnly).toBe(false);
  });

  it("sets viewOnly on a view_only error that refuses a request", async () => {
    const { conn, socket } = opened();
    const promise = conn.request("web.layouts.save", {});
    socket.receive({ type: "error", code: "view_only", message: "no", for: "request", id: 1 });
    await expect(promise).rejects.toMatchObject({ code: "view_only" });
    expect(get(conn.state).viewOnly).toBe(true);
  });

  it("rejects on timeout, and a late response is ignored", async () => {
    const conn = createConnection({
      url: "ws://proxy/ws",
      createSocket: (url) => new MockSocket(url),
      callTimeoutMs: 1000,
    });
    conn.connect();
    const socket = last();
    socket.hello();
    const promise = conn.request("slow");
    const caught = promise.catch((e: unknown) => e);
    vi.advanceTimersByTime(1000);
    await expect(caught).resolves.toMatchObject({ code: "timeout" });
    socket.receive({ type: "response", id: 1, name: "slow", ok: true, data: 1 });
  });

  it("rejects when the connection closes while waiting", async () => {
    const { conn, socket } = opened();
    const promise = conn.request("web.layouts.list");
    socket.serverClose(1006);
    await expect(promise).rejects.toMatchObject({ code: "disconnected" });
  });

  it("rejects at once when the connection is not open", async () => {
    const conn = make();
    await expect(conn.request("x")).rejects.toMatchObject({ code: "disconnected" });
  });

  it("ignores a response with an unknown id", () => {
    const { socket } = opened();
    expect(() => {
      socket.receive({ type: "response", id: 99, name: "x", ok: true, data: null });
    }).not.toThrow();
  });
});

describe("session check", () => {
  type Check = () => Promise<"expired" | "valid" | "unknown">;

  function checked(check: Check): Connection {
    const conn = createConnection({
      url: "ws://proxy/ws",
      createSocket: (url) => new MockSocket(url),
      checkSession: check,
    });
    conn.connect();
    return conn;
  }

  async function settle(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
  }

  it("stops reconnecting when the session is expired, and keeps the last close", async () => {
    const check = vi.fn<Check>(() => Promise.resolve("expired"));
    const conn = checked(check);
    last().serverClose(1006);
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    expect(get(conn.state)).toMatchObject({
      status: "login-expired",
      retryInMs: null,
      message: "Your login has expired.",
    });
    expect(get(conn.state).lastClose?.code).toBe(1006);
    vi.advanceTimersByTime(120000);
    expect(MockSocket.all).toHaveLength(1);
  });

  it.each(["valid", "unknown"] as const)(
    "keeps reconnecting when the check says %s",
    async (answer) => {
      const conn = checked(() => Promise.resolve(answer));
      last().serverClose(1006);
      await settle();
      expect(get(conn.state).status).toBe("reconnecting");
      vi.advanceTimersByTime(500);
      expect(MockSocket.all).toHaveLength(2);
    },
  );

  it("keeps reconnecting when the check rejects", async () => {
    const conn = checked(() => Promise.reject(new Error("boom")));
    last().serverClose(1006);
    await settle();
    expect(get(conn.state).status).toBe("reconnecting");
  });

  it("makes no check for a close after a hello", async () => {
    const check = vi.fn<Check>(() => Promise.resolve("expired"));
    const conn = checked(check);
    last().hello();
    last().serverClose(1006);
    await settle();
    expect(check).not.toHaveBeenCalled();
    expect(get(conn.state).status).toBe("reconnecting");
  });

  it("makes no check for close 4001", async () => {
    const check = vi.fn<Check>(() => Promise.resolve("expired"));
    const conn = checked(check);
    last().serverClose(4001);
    await settle();
    expect(check).not.toHaveBeenCalled();
    expect(get(conn.state).status).toBe("session-ended");
  });

  it("makes no check without the option", () => {
    const conn = make();
    conn.connect();
    last().serverClose(1006);
    expect(get(conn.state).status).toBe("reconnecting");
  });

  it("ignores a result that arrives after a hello", async () => {
    let resolve: (value: "expired") => void = () => undefined;
    const conn = checked(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    last().serverClose(1006);
    vi.advanceTimersByTime(500);
    last().hello();
    resolve("expired");
    await settle();
    expect(get(conn.state).status).toBe("open");
  });

  it("ignores a result that arrives after close()", async () => {
    let resolve: (value: "expired") => void = () => undefined;
    const conn = checked(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    last().serverClose(1006);
    conn.close();
    resolve("expired");
    await settle();
    expect(get(conn.state).status).toBe("closed");
  });

  it("does not start a second check while one is in flight", async () => {
    const check = vi.fn<Check>(() => new Promise(() => undefined));
    checked(check);
    last().serverClose(1006);
    vi.advanceTimersByTime(500);
    last().serverClose(1006);
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
  });
});

describe("links in output", () => {
  const link = { command: "demo.go", args: "one" };
  const spans = [{ text: "go", fg: null, bg: null, bold: false, link }];

  it("keeps the link of live and replayed lines", () => {
    const { conn, socket } = opened();
    socket.receive({
      type: "replay",
      lines: [{ v: 1, type: "output", spans, prompt: false, record: "a" }],
    });
    socket.receive({ type: "output", spans, prompt: false, record: "b" });
    expect(get(conn.lines).map((l) => l.spans[0]?.link)).toEqual([link, link]);
  });
});

describe("reportTab", () => {
  const sentTabs = (socket: MockSocket): Record<string, unknown>[] =>
    socket.sent.filter((message) => message["type"] === "tab_selected");

  it("sends a tab_selected message with the topic and tab", () => {
    const { conn, socket } = opened();
    expect(conn.reportTab("t1", "one")).toBe(true);
    expect(sentTabs(socket)).toEqual([{ v: 1, type: "tab_selected", topic: "t1", tab: "one" }]);
  });

  it("sends a tab once, and another tab or topic separately", () => {
    const { conn, socket } = opened();
    conn.reportTab("t1", "one");
    expect(conn.reportTab("t1", "one")).toBe(false);
    conn.reportTab("t1", "two");
    conn.reportTab("t2", "one");
    expect(sentTabs(socket).map((m) => [m["topic"], m["tab"]])).toEqual([
      ["t1", "one"],
      ["t1", "two"],
      ["t2", "one"],
    ]);
  });

  it("sends a forgotten tab again", () => {
    const { conn, socket } = opened();
    conn.reportTab("t1", "one");
    conn.forgetTab("t1", "one");
    expect(conn.reportTab("t1", "one")).toBe(true);
    expect(sentTabs(socket)).toHaveLength(2);
  });

  it("forgetting a tab never reported does nothing", () => {
    const { conn, socket } = opened();
    conn.forgetTab("t1", "one");
    conn.forgetTab("t9", "one");
    expect(sentTabs(socket)).toEqual([]);
  });

  it("sends nothing before the hello, and does not remember it", () => {
    const conn = make();
    conn.connect();
    const socket = last();
    expect(conn.reportTab("t1", "one")).toBe(false);
    socket.hello();
    expect(conn.reportTab("t1", "one")).toBe(true);
    expect(sentTabs(socket)).toHaveLength(1);
  });

  it("sends again after a reconnect", () => {
    const { conn, socket } = opened();
    conn.reportTab("t1", "one");
    socket.serverClose(1006);
    vi.advanceTimersByTime(500);
    const next = last();
    next.hello();
    expect(conn.reportTab("t1", "one")).toBe(true);
    expect(sentTabs(next)).toHaveLength(1);
  });

  it("sends again after the topic is unsubscribed", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    conn.reportTab("t1", "one");
    conn.unsubscribe("t1");
    conn.subscribe("t1");
    expect(conn.reportTab("t1", "one")).toBe(true);
    expect(sentTabs(socket)).toHaveLength(2);
  });

  it("sends again after the last watch of the topic stops", () => {
    const { conn, socket } = opened();
    const stop = conn.watch("t1", () => undefined);
    conn.reportTab("t1", "one");
    stop();
    conn.watch("t1", () => undefined);
    expect(conn.reportTab("t1", "one")).toBe(true);
    expect(sentTabs(socket)).toHaveLength(2);
  });

  it("keeps the memory while another subscribe or watch still holds the topic", () => {
    const { conn } = opened();
    conn.subscribe("t1");
    const stop = conn.watch("t1", () => undefined);
    conn.reportTab("t1", "one");
    stop();
    expect(conn.reportTab("t1", "one")).toBe(false);
  });

  it("sends again after topic_removed", () => {
    const { conn, socket } = opened();
    conn.subscribe("t1");
    conn.reportTab("t1", "one");
    socket.receive({ type: "error", code: "topic_removed", message: "gone", topic: "t1" });
    conn.subscribe("t1");
    expect(conn.reportTab("t1", "one")).toBe(true);
  });

  it("still sends for a view-only client", () => {
    const conn = make();
    conn.connect();
    const socket = last();
    socket.hello(["t1"], 1, { view_only: true });
    expect(conn.reportTab("t1", "one")).toBe(true);
    expect(sentTabs(socket)).toHaveLength(1);
  });

  describe("errors for tab_selected", () => {
    const refuse = (socket: MockSocket, code: string, topic?: string): void => {
      socket.receive({
        type: "error",
        code,
        message: "no",
        for: "tab_selected",
        ...(topic === undefined ? {} : { topic }),
      });
    };

    it("leaves the topic state, the wanted set and the message alone", () => {
      const { conn, socket } = opened();
      const store = conn.subscribe("t1");
      socket.receive({ type: "snapshot", topic: "t1", data: { a: 1 } });
      const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
      conn.reportTab("t1", "one");
      refuse(socket, "unknown_topic", "t1");
      refuse(socket, "bad_message", "t1");
      refuse(socket, "unknown_tab");
      expect(get(store)).toEqual({ status: "ready", data: { a: 1 }, unavailable: null });
      expect(get(conn.state).message).toBeNull();
      expect(info).toHaveBeenCalled();
      // Still wanted: a reconnect subscribes it again.
      socket.serverClose(1006);
      vi.advanceTimersByTime(500);
      const next = last();
      next.hello();
      expect(next.sent).toContainEqual({ v: 1, type: "subscribe", topic: "t1" });
      info.mockRestore();
    });

    it("forgets the topic's tabs on unknown_tab, so the next report sends", () => {
      const { conn, socket } = opened();
      vi.spyOn(console, "info").mockImplementation(() => undefined);
      conn.reportTab("t1", "one");
      conn.reportTab("t1", "two");
      refuse(socket, "unknown_tab", "t1");
      expect(conn.reportTab("t1", "one")).toBe(true);
      expect(conn.reportTab("t1", "two")).toBe(true);
      vi.restoreAllMocks();
    });

    it("forgets every topic when the error names none", () => {
      const { conn, socket } = opened();
      vi.spyOn(console, "info").mockImplementation(() => undefined);
      conn.reportTab("t1", "one");
      conn.reportTab("t2", "one");
      refuse(socket, "bad_message");
      expect(conn.reportTab("t1", "one")).toBe(true);
      expect(conn.reportTab("t2", "one")).toBe(true);
      vi.restoreAllMocks();
    });

    it("stops sending for a refused topic until it is subscribed again", () => {
      const { conn, socket } = opened();
      vi.spyOn(console, "info").mockImplementation(() => undefined);
      conn.reportTab("t1", "one");
      refuse(socket, "unknown_topic", "t1");
      expect(conn.reportTab("t1", "two")).toBe(false);
      expect(conn.reportTab("t2", "one")).toBe(true);
      conn.subscribe("t1");
      expect(conn.reportTab("t1", "two")).toBe(true);
      vi.restoreAllMocks();
    });

    it("stops sending for a refused topic until a new socket", () => {
      const { conn, socket } = opened();
      vi.spyOn(console, "info").mockImplementation(() => undefined);
      refuse(socket, "unknown_topic", "t1");
      socket.serverClose(1006);
      vi.advanceTimersByTime(500);
      last().hello();
      expect(conn.reportTab("t1", "one")).toBe(true);
      vi.restoreAllMocks();
    });
  });
});

describe("not sent", () => {
  it("says a call or request was not sent when the socket is not open", async () => {
    const conn = make();
    await expect(conn.call("core.web.status")).rejects.toMatchObject({
      reason: "disconnected",
      message: NOT_SENT_TEXT,
    });
    await expect(conn.request("x")).rejects.toMatchObject({
      code: "disconnected",
      message: NOT_SENT_TEXT,
    });
  });

  it("keeps its own text for a call that closed in flight", async () => {
    const { conn, socket } = opened();
    const promise = conn.call("core.web.status");
    socket.serverClose(1006);
    await expect(promise).rejects.toMatchObject({
      reason: "disconnected",
      message: "The connection closed before the call finished.",
    });
  });

  it("refuses typed input while reconnecting and while connecting before hello", () => {
    const conn = make();
    conn.connect();
    expect(conn.sendInput("look")).toBe(false);
    last().hello();
    expect(conn.sendInput("look")).toBe(true);
    last().serverClose(1006);
    expect(conn.sendInput("look")).toBe(false);
    vi.advanceTimersByTime(60000);
    expect(MockSocket.all).toHaveLength(2);
    expect(conn.sendInput("look")).toBe(false);
    last().hello();
    expect(conn.sendInput("look")).toBe(true);
  });
});

describe("heartbeat", () => {
  const ID = "0123456789abcdef0123456789abcdef";
  const pings = (socket: MockSocket): Record<string, unknown>[] =>
    socket.sent.filter((message) => message["type"] === "ping");
  const silent = (extra: { maxLines?: number } = {}): { conn: Connection; socket: MockSocket } => {
    const conn = make(extra);
    conn.connect();
    const socket = last();
    socket.answerPings = false;
    socket.hello();
    return { conn, socket };
  };
  const heartbeatMake = (
    heartbeatIntervalMs: number,
    heartbeatTimeoutMs?: number,
  ): { conn: Connection; socket: MockSocket } => {
    const conn = createConnection({
      url: "ws://proxy/ws",
      createSocket: (url) => new MockSocket(url),
      heartbeatIntervalMs,
      ...(heartbeatTimeoutMs === undefined ? {} : { heartbeatTimeoutMs }),
    });
    conn.connect();
    const socket = last();
    socket.answerPings = false;
    socket.hello();
    return { conn, socket };
  };

  it("sends no ping before the hello", () => {
    const conn = make();
    conn.connect();
    vi.advanceTimersByTime(60000);
    expect(pings(last())).toHaveLength(0);
    expect(get(conn.state).status).toBe("connecting");
  });

  it("pings after 15 seconds of silence, not before, with distinct ids", () => {
    const { socket } = silent();
    vi.advanceTimersByTime(14999);
    expect(pings(socket)).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(pings(socket)).toEqual([{ v: 1, type: "ping", id: "hb-1" }]);
    socket.receive({ type: "pong", id: "hb-1" });
    vi.advanceTimersByTime(15000);
    expect(pings(socket).map((ping) => ping["id"])).toEqual(["hb-1", "hb-2"]);
  });

  it.each([
    [
      "an output frame",
      (s: MockSocket) => s.receive({ type: "output", spans: [], prompt: false, record: "r" }),
    ],
    ["an unparsable string", (s: MockSocket) => s.receiveRaw("{nope")],
    ["a binary frame", (s: MockSocket) => s.receiveRaw(new ArrayBuffer(2))],
  ])("postpones the ping when %s arrives", (_name, frame) => {
    const { socket } = silent();
    vi.advanceTimersByTime(10000);
    frame(socket);
    vi.advanceTimersByTime(14999);
    expect(pings(socket)).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(pings(socket)).toHaveLength(1);
  });

  it("sends no ping on a busy link", () => {
    const { conn, socket } = silent();
    for (let index = 0; index < 20; index += 1) {
      vi.advanceTimersByTime(5000);
      socket.receive({ type: "output", spans: [], prompt: false, record: `r${index}` });
    }
    expect(pings(socket)).toHaveLength(0);
    expect(get(conn.state).status).toBe("open");
  });

  it("stays open while its pings are answered", () => {
    const { conn, socket } = opened();
    vi.advanceTimersByTime(60000);
    expect(pings(socket).length).toBeGreaterThanOrEqual(3);
    expect(get(conn.state).status).toBe("open");
    expect(socket.closedWith).toBeUndefined();
  });

  it("stays open when any frame arrives before the deadline, even without a pong", () => {
    const { conn, socket } = silent();
    vi.advanceTimersByTime(15000);
    expect(pings(socket)).toHaveLength(1);
    vi.advanceTimersByTime(4000);
    socket.receive({ type: "output", spans: [], prompt: false, record: "r" });
    vi.advanceTimersByTime(1000);
    expect(get(conn.state).status).toBe("open");
    expect(socket.closedWith).toBeUndefined();
    // The next ping is due 15 seconds after that frame.
    vi.advanceTimersByTime(13999);
    expect(pings(socket)).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(pings(socket)).toHaveLength(2);
  });

  describe("on a silent link", () => {
    it("drops the socket 5 seconds after the ping and reconnects", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { conn, socket } = silent();
      vi.advanceTimersByTime(19999);
      expect(get(conn.state).status).toBe("open");
      vi.advanceTimersByTime(1);
      expect(socket.closedWith).toBe(1000);
      expect(get(conn.state)).toMatchObject({ status: "reconnecting", retryInMs: 500 });
      expect(get(conn.state).message).toContain("stopped answering");
      expect(get(conn.state).lastClose).toMatchObject({ code: 1006, wasClean: false });
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    it("refuses input, calls and requests, and rejects what was in flight", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { conn, socket } = silent();
      const inFlight = conn.call("core.web.status");
      const caught = inFlight.catch((error: unknown) => error);
      vi.advanceTimersByTime(20000);
      expect(await caught).toMatchObject({ reason: "disconnected" });
      expect(socket.closedWith).toBe(1000);
      expect(conn.sendInput("look")).toBe(false);
      await expect(conn.call("x")).rejects.toMatchObject({ message: NOT_SENT_TEXT });
      await expect(conn.request("x")).rejects.toMatchObject({ message: NOT_SENT_TEXT });
      vi.restoreAllMocks();
    });

    it("reconnects with the resume record and restarts the heartbeat on the new hello", () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { conn, socket } = silent();
      socket.receive({ type: "output", spans: [], prompt: false, record: ID });
      vi.advanceTimersByTime(35000 - 15000);
      expect(MockSocket.all).toHaveLength(1);
      vi.advanceTimersByTime(500);
      expect(MockSocket.all).toHaveLength(2);
      const next = last();
      expect(next.url).toBe(`ws://proxy/ws?resume=${ID}`);
      next.answerPings = false;
      next.hello();
      expect(get(conn.state).status).toBe("open");
      vi.advanceTimersByTime(15000);
      expect(pings(next)).toHaveLength(1);
      vi.advanceTimersByTime(5000);
      expect(next.closedWith).toBe(1000);
      vi.restoreAllMocks();
    });

    it("ignores a late pong or output on the dropped socket", () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { conn, socket } = silent();
      vi.advanceTimersByTime(20000);
      const before = get(conn.state);
      socket.receive({ type: "pong", id: "hb-1" });
      socket.receive({ type: "output", spans: [], prompt: false, record: "late" });
      expect(get(conn.state)).toEqual(before);
      expect(get(conn.lines)).toHaveLength(0);
      vi.restoreAllMocks();
    });
  });

  describe("against a proxy that does not know ping", () => {
    it("keeps the link open, shows no message, counts it as liveness, and logs once", () => {
      const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
      const { conn, socket } = silent();
      const refuse = (): void => {
        socket.receive({
          type: "error",
          code: "unknown_type",
          message: "unknown message type",
          for: "ping",
        });
      };
      vi.advanceTimersByTime(15000);
      refuse();
      vi.advanceTimersByTime(5000);
      expect(get(conn.state)).toMatchObject({ status: "open", message: null });
      vi.advanceTimersByTime(10000);
      expect(pings(socket)).toHaveLength(2);
      refuse();
      vi.advanceTimersByTime(15000);
      refuse();
      expect(get(conn.state)).toMatchObject({ status: "open", message: null });
      expect(info).toHaveBeenCalledTimes(1);
      info.mockRestore();
    });

    it("logs again on a new socket", () => {
      const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { socket } = silent();
      const refuse = (s: MockSocket): void => {
        s.receive({ type: "error", code: "unknown_type", message: "m", for: "ping" });
      };
      refuse(socket);
      socket.serverClose(1006);
      vi.advanceTimersByTime(500);
      const next = last();
      next.hello();
      refuse(next);
      expect(
        info.mock.calls.filter((call) => call[0] === "the proxy does not answer heartbeat pings"),
      ).toHaveLength(2);
      vi.restoreAllMocks();
    });
  });

  describe("stopping", () => {
    it("stops its timers on close()", () => {
      const { conn, socket } = silent();
      conn.close();
      vi.advanceTimersByTime(60000);
      expect(pings(socket)).toHaveLength(0);
      expect(MockSocket.all).toHaveLength(1);
      expect(get(conn.state).status).toBe("closed");
    });

    it("stops its timers when the server closes the socket", () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { socket } = silent();
      socket.serverClose(1006);
      vi.advanceTimersByTime(499);
      expect(pings(socket)).toHaveLength(0);
      vi.advanceTimersByTime(60000);
      expect(pings(socket)).toHaveLength(0);
      vi.restoreAllMocks();
    });

    it("stops its timers on a session end", () => {
      const { conn, socket } = silent();
      socket.serverClose(4001);
      vi.advanceTimersByTime(60000);
      expect(pings(socket)).toHaveLength(0);
      expect(get(conn.state).status).toBe("session-ended");
    });

    it("stops its timers when the client must be updated", () => {
      const conn = make();
      conn.connect();
      const socket = last();
      socket.answerPings = false;
      socket.hello([], 1);
      socket.hello([], 2);
      vi.advanceTimersByTime(60000);
      expect(get(conn.state).status).toBe("update-client");
      expect(pings(socket)).toHaveLength(0);
    });
  });

  it("does not double the pings on a second hello", () => {
    const { socket } = silent();
    socket.hello();
    vi.advanceTimersByTime(14000);
    socket.hello();
    vi.advanceTimersByTime(14999);
    expect(pings(socket)).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(pings(socket)).toHaveLength(1);
  });

  it("is off when the interval is 0", () => {
    const { conn, socket } = heartbeatMake(0);
    vi.advanceTimersByTime(600000);
    expect(pings(socket)).toHaveLength(0);
    expect(get(conn.state).status).toBe("open");
  });

  it("takes its interval and timeout from the options", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { conn, socket } = heartbeatMake(1000, 200);
    vi.advanceTimersByTime(999);
    expect(pings(socket)).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(pings(socket)).toHaveLength(1);
    vi.advanceTimersByTime(199);
    expect(get(conn.state).status).toBe("open");
    vi.advanceTimersByTime(1);
    expect(get(conn.state).status).toBe("reconnecting");
    warn.mockRestore();
  });
});

describe("probe before send", () => {
  const frames = (socket: MockSocket, type: string): Record<string, unknown>[] =>
    socket.sent.filter((message) => message["type"] === type);
  const quiet = (
    extra: { probeAfterMs?: number; heartbeatIntervalMs?: number } = {},
  ): { conn: Connection; socket: MockSocket } => {
    const conn = createConnection({
      url: "ws://proxy/ws",
      createSocket: (url) => new MockSocket(url),
      ...extra,
    });
    conn.connect();
    const socket = last();
    socket.answerPings = false;
    socket.hello();
    return { conn, socket };
  };

  it("sends at once when something was heard within 3 seconds", () => {
    const { conn, socket } = quiet();
    vi.advanceTimersByTime(2999);
    expect(conn.sendInput("look")).toBe(true);
    expect(frames(socket, "input")).toHaveLength(1);
    expect(frames(socket, "ping")).toHaveLength(0);
  });

  it("holds a command after 3 seconds of silence, pings, and sends it when the pong comes", async () => {
    const { conn, socket } = quiet();
    vi.advanceTimersByTime(3000);
    const result = conn.sendInput("look");
    expect(result).toBeInstanceOf(Promise);
    expect(frames(socket, "ping")).toHaveLength(1);
    expect(frames(socket, "input")).toHaveLength(0);
    socket.receive({ type: "pong", id: "hb-1" });
    await expect(result).resolves.toBe(true);
    expect(socket.sent.map((message) => message["type"])).toEqual(["ping", "input"]);
  });

  it("waits on a heartbeat ping already out instead of sending another", async () => {
    const { conn, socket } = quiet();
    vi.advanceTimersByTime(15000);
    expect(frames(socket, "ping")).toHaveLength(1);
    const result = conn.sendInput("look");
    expect(frames(socket, "ping")).toHaveLength(1);
    socket.receive({ type: "pong", id: "hb-1" });
    await expect(result).resolves.toBe(true);
    expect(frames(socket, "input")).toHaveLength(1);
  });

  it("sends held commands in order after one ping, and any frame releases them", async () => {
    const { conn, socket } = quiet();
    vi.advanceTimersByTime(4000);
    const first = conn.sendInput("one");
    const second = conn.sendInput("two");
    const third = conn.sendInput("three");
    expect(frames(socket, "ping")).toHaveLength(1);
    socket.receive({ type: "output", spans: [], prompt: false, record: "r" });
    await expect(Promise.all([first, second, third])).resolves.toEqual([true, true, true]);
    expect(frames(socket, "input").map((message) => message["text"])).toEqual([
      "one",
      "two",
      "three",
    ]);
  });

  it("refuses every held command when the pong is late, and closes and reconnects", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { conn, socket } = quiet();
    vi.advanceTimersByTime(4000);
    const first = conn.sendInput("one");
    const second = conn.sendInput("two");
    vi.advanceTimersByTime(4999);
    expect(get(conn.state).status).toBe("open");
    vi.advanceTimersByTime(1);
    await expect(Promise.all([first, second])).resolves.toEqual([false, false]);
    expect(frames(socket, "input")).toHaveLength(0);
    expect(socket.closedWith).toBe(1000);
    expect(get(conn.state).status).toBe("reconnecting");
    expect(conn.sendInput("three")).toBe(false);
    warn.mockRestore();
  });

  it("holds a call and a request too, and refuses them with the not-sent text", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { conn, socket } = quiet();
    vi.advanceTimersByTime(4000);
    const call = conn.call("test.cookbook.greet");
    const request = conn.request("thing");
    expect(frames(socket, "call")).toHaveLength(0);
    socket.receive({ type: "pong", id: "hb-1" });
    await Promise.resolve();
    await Promise.resolve();
    expect(frames(socket, "call")).toHaveLength(1);
    expect(frames(socket, "request")).toHaveLength(1);
    void call.catch(() => undefined);
    void request.catch(() => undefined);
    vi.advanceTimersByTime(60000);
    warn.mockRestore();
  });

  it("refuses a held call and request when the pong is late", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { conn } = quiet();
    vi.advanceTimersByTime(4000);
    const call = conn.call("x");
    const request = conn.request("y");
    vi.advanceTimersByTime(5000);
    await expect(call).rejects.toMatchObject({ reason: "disconnected", message: NOT_SENT_TEXT });
    await expect(request).rejects.toMatchObject({ code: "disconnected", message: NOT_SENT_TEXT });
    warn.mockRestore();
  });

  it("keeps pings at least the probe threshold apart", async () => {
    const { conn, socket } = quiet();
    for (let round = 1; round <= 6; round += 1) {
      vi.advanceTimersByTime(3000);
      const result = conn.sendInput(`c${round}`);
      socket.receive({ type: "pong", id: `hb-${round}` });
      await expect(result).resolves.toBe(true);
    }
    expect(frames(socket, "ping")).toHaveLength(6);
  });

  it("is off with a negative threshold or no heartbeat", () => {
    for (const extra of [{ probeAfterMs: -1 }, { heartbeatIntervalMs: 0 }]) {
      const { conn, socket } = quiet(extra);
      vi.advanceTimersByTime(10000);
      expect(conn.sendInput("look")).toBe(true);
      expect(frames(socket, "ping")).toHaveLength(0);
    }
  });

  it("refuses at once while the socket is not open", () => {
    const conn = make();
    conn.connect();
    vi.advanceTimersByTime(10000);
    expect(conn.sendInput("look")).toBe(false);
  });
});

describe("onWindowAction", () => {
  it("gives the listener each valid frame", () => {
    const { conn, socket } = opened();
    const seen: [string, unknown][] = [];
    conn.onWindowAction((topic, action) => seen.push([topic, action]));
    socket.receive({ type: "window_action", topic: "t1", action: "show" });
    socket.receive({ type: "window_action", topic: "t2", action: "max_lines", value: 50 });
    expect(seen).toEqual([
      ["t1", { action: "show" }],
      ["t2", { action: "max_lines", value: 50 }],
    ]);
  });

  it("reaches the listener in a view-only session", () => {
    const conn = make();
    conn.connect();
    const socket = last();
    socket.hello(["t1"], 1, { view_only: true });
    const listener = vi.fn();
    conn.onWindowAction(listener);
    socket.receive({ type: "window_action", topic: "t1", action: "toggle" });
    expect(get(conn.state).viewOnly).toBe(true);
    expect(listener).toHaveBeenCalledWith("t1", { action: "toggle" });
  });

  it("ignores an invalid frame", () => {
    const { conn, socket } = opened();
    const listener = vi.fn();
    conn.onWindowAction(listener);
    socket.receive({ type: "window_action", topic: "t1", action: "show", value: 1 });
    socket.receive({ type: "window_action", topic: "", action: "show" });
    socket.receive({ type: "window_action", topic: "t1", action: "nope" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("stops after the returned function is called", () => {
    const { conn, socket } = opened();
    const listener = vi.fn();
    const stop = conn.onWindowAction(listener);
    stop();
    socket.receive({ type: "window_action", topic: "t1", action: "show" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("sends nothing back and keeps the connection open", () => {
    const { conn, socket } = opened();
    conn.onWindowAction(() => undefined);
    const before = socket.sent.length;
    socket.receive({ type: "window_action", topic: "t1", action: "hide" });
    expect(socket.sent).toHaveLength(before);
    expect(get(conn.state).status).toBe("open");
  });

  it("lets a listener unsubscribe itself while frames are delivered", () => {
    const { conn, socket } = opened();
    const second = vi.fn();
    const stop = conn.onWindowAction(() => {
      stop();
    });
    conn.onWindowAction(second);
    socket.receive({ type: "window_action", topic: "t1", action: "show" });
    expect(second).toHaveBeenCalledTimes(1);
  });
});
