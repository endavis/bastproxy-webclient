import { describe, expect, it } from "vitest";

import { parsePackages, parseServerMessage } from "./types";

const span = { text: "hi", fg: 3, bg: null, bold: false };
const reply = { lines: [[span]], data: null };

function frame(extra: Record<string, unknown>): string {
  return JSON.stringify({ v: 1, ...extra });
}

const valid: Record<string, string> = {
  hello: frame({
    type: "hello",
    protocol: 1,
    proxy: "1.0",
    connection: "c1",
    topics: ["a"],
    view_only: false,
  }),
  topics: frame({ type: "topics", topics: ["a", "b"] }),
  topicsFull: frame({
    type: "topics",
    topics: [],
    topic_hints: { a: { title: "A" } },
    packages: [{ name: "p", version: "1" }],
  }),
  output: frame({ type: "output", spans: [span], prompt: false, record: "r1" }),
  snapshot: frame({ type: "snapshot", topic: "t", data: [1] }),
  snapshotUnavailable: frame({ type: "snapshot", topic: "t", data: null, unavailable: "no" }),
  update: frame({ type: "update", topic: "t", data: { a: 1 } }),
  resultOk: frame({ type: "result", id: 1, ok: true, reply }),
  resultFailed: frame({ type: "result", id: "x", ok: false, reply, reason: "failed" }),
  responseOk: frame({ type: "response", id: 1, name: "web.layouts.list", ok: true, data: null }),
  responseOkData: frame({ type: "response", id: "a", name: "n.x", ok: true, data: { a: [1] } }),
  responseFailed: frame({
    type: "response",
    id: 2,
    name: "web.layouts.save",
    ok: false,
    code: "bad_name",
    message: "m",
  }),
  unknownRequest: frame({ type: "error", code: "unknown_request", message: "m", id: 3 }),
  error: frame({ type: "error", code: "bad_message", message: "m", for: "call", id: 4 }),
  errorTopic: frame({ type: "error", code: "unknown_topic", message: "m", topic: "t" }),
  pong: frame({ type: "pong", id: 5 }),
  pongString: frame({ type: "pong", id: "hb-1" }),
};

describe("parseServerMessage", () => {
  it.each(Object.entries(valid))("accepts %s", (_name, raw) => {
    expect(parseServerMessage(raw)).not.toBeNull();
  });

  it("returns the parsed fields", () => {
    expect(parseServerMessage(valid["resultFailed"] ?? "")).toMatchObject({
      type: "result",
      ok: false,
      reason: "failed",
    });
  });

  it("rejects a type it does not know", () => {
    expect(parseServerMessage(frame({ type: "future" }))).toBeNull();
  });

  it("tolerates a field the schema does not list", () => {
    const hello = frame({
      type: "hello",
      protocol: 1,
      proxy: "p",
      connection: "c",
      topics: [],
      view_only: false,
      extra: true,
    });
    expect(parseServerMessage(hello)).not.toBeNull();
  });

  it.each([
    ["not json", "{nope"],
    ["not an object", "[1]"],
    ["null", "null"],
    ["another version", JSON.stringify({ v: 2, type: "hello" })],
    ["no type", frame({})],
    ["a client type", frame({ type: "input", text: "x" })],
    ["a missing field", frame({ type: "hello", protocol: 1 })],
    [
      "topics that are not strings",
      frame({ type: "hello", protocol: 1, proxy: "p", connection: "c", topics: [1] }),
    ],
    ["a topics message without topics", frame({ type: "topics" })],
    ["a topics message with topics that are not strings", frame({ type: "topics", topics: [1] })],
    ["a topics message whose topics are not a list", frame({ type: "topics", topics: "a" })],
    [
      "output spans of the wrong shape",
      frame({ type: "output", spans: [{}], prompt: false, record: "r" }),
    ],
    [
      "a span colour that is not an integer",
      frame({
        type: "output",
        spans: [{ text: "a", fg: 1.5, bg: null, bold: false }],
        prompt: false,
        record: "r",
      }),
    ],
    [
      "output spans that are not a list",
      frame({ type: "output", spans: 1, prompt: false, record: "r" }),
    ],
    ["a snapshot topic that is not a string", frame({ type: "snapshot", topic: 1, data: null })],
    [
      "an unavailable that is not a string",
      frame({ type: "update", topic: "t", data: null, unavailable: 1 }),
    ],
    [
      "a result without a reason when it failed",
      frame({ type: "result", id: 1, ok: false, reply }),
    ],
    [
      "a result with an unknown reason",
      frame({ type: "result", id: 1, ok: false, reply, reason: "x" }),
    ],
    ["a result with a bad id", frame({ type: "result", id: 1.5, ok: true, reply })],
    [
      "a result with a bad reply",
      frame({ type: "result", id: 1, ok: true, reply: { lines: 1, data: 1 } }),
    ],
    ["a reply without data", frame({ type: "result", id: 1, ok: true, reply: { lines: [] } })],
    ["a reply that is not an object", frame({ type: "result", id: 1, ok: true, reply: [] })],
    ["an unknown error code", frame({ type: "error", code: "nope", message: "m" })],
    [
      "an error id that is not an id",
      frame({ type: "error", code: "internal", message: "m", id: [] }),
    ],
    ["a pong without an id", frame({ type: "pong" })],
    ["a pong with a bad id", frame({ type: "pong", id: 1.5 })],
    [
      "an error for that is not a string",
      frame({ type: "error", code: "internal", message: "m", for: 1 }),
    ],
  ])("rejects %s", (_name, raw) => {
    expect(parseServerMessage(raw)).toBeNull();
  });
});

describe("parseServerMessage replay", () => {
  const item = (record: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    v: 1,
    type: "output",
    spans: [span],
    prompt: false,
    record,
    ...extra,
  });

  it("accepts a replay of output lines", () => {
    const message = parseServerMessage(frame({ type: "replay", lines: [item("a"), item("b")] }));
    expect(message).toMatchObject({ type: "replay" });
  });

  it.each([true, false])("accepts resumed %s", (resumed) => {
    const message = parseServerMessage(frame({ type: "replay", lines: [], resumed }));
    expect(message).toMatchObject({ type: "replay", resumed });
  });

  it.each([["yes"], [1], [null]])("rejects resumed %j that is not a boolean", (resumed) => {
    expect(parseServerMessage(frame({ type: "replay", lines: [], resumed }))).toBeNull();
  });

  it("accepts an empty replay", () => {
    expect(parseServerMessage(frame({ type: "replay", lines: [] }))).not.toBeNull();
  });

  it.each([
    ["lines that are not an array", frame({ type: "replay", lines: "x" })],
    ["no lines", frame({ type: "replay" })],
    [
      "an item without a record",
      frame({ type: "replay", lines: [{ v: 1, type: "output", spans: [], prompt: false }] }),
    ],
    [
      "an item that is not output",
      frame({ type: "replay", lines: [item("a", { type: "update" })] }),
    ],
    ["an item of another version", frame({ type: "replay", lines: [item("a", { v: 2 })] })],
    ["an item with bad spans", frame({ type: "replay", lines: [item("a", { spans: [{}] })] })],
  ])("rejects %s", (_name, raw) => {
    expect(parseServerMessage(raw)).toBeNull();
  });
});

describe("response messages", () => {
  it("keeps the fields of a failed response", () => {
    const raw = frame({ type: "response", id: 2, name: "n", ok: false, code: "c", message: "m" });
    expect(parseServerMessage(raw)).toMatchObject({ ok: false, code: "c", message: "m" });
  });

  it.each([
    ["an ok response without data", { type: "response", id: 1, name: "n", ok: true }],
    ["no name", { type: "response", id: 1, ok: true, data: 1 }],
    ["no id", { type: "response", name: "n", ok: true, data: 1 }],
    ["a bad id", { type: "response", id: 1.5, name: "n", ok: true, data: 1 }],
    [
      "a failed one without a code",
      { type: "response", id: 1, name: "n", ok: false, message: "m" },
    ],
    [
      "a failed one with an empty code",
      { type: "response", id: 1, name: "n", ok: false, code: "", message: "m" },
    ],
    [
      "a failed one without a message",
      { type: "response", id: 1, name: "n", ok: false, code: "c" },
    ],
    ["an ok that is not a boolean", { type: "response", id: 1, name: "n", ok: 1, data: 1 }],
  ])("rejects %s", (_name, fields) => {
    expect(parseServerMessage(frame(fields))).toBeNull();
  });
});

describe("the hello view_only flag", () => {
  const fields = { type: "hello", protocol: 1, proxy: "p", connection: "c", topics: [] };

  it.each([true, false])("keeps %s", (flag) => {
    expect(parseServerMessage(frame({ ...fields, view_only: flag }))).toMatchObject({
      view_only: flag,
    });
  });

  it.each([
    ["missing", fields],
    ["not a boolean", { ...fields, view_only: "yes" }],
  ])("rejects a hello with view_only %s", (_name, body) => {
    expect(parseServerMessage(frame(body))).toBeNull();
  });
});

describe("parseServerMessage with a link", () => {
  const linked = { ...span, link: { command: "demo.go", args: ["a", "b"] } };

  it("keeps the link of an output span", () => {
    const parsed = parseServerMessage(
      frame({ type: "output", spans: [linked], prompt: false, record: "r1" }),
    );
    expect(parsed).toMatchObject({ type: "output", spans: [linked] });
  });

  it("keeps the link of a replayed line", () => {
    const line = { v: 1, type: "output", spans: [linked], prompt: false, record: "r1" };
    const parsed = parseServerMessage(frame({ type: "replay", lines: [line] }));
    expect(parsed).toMatchObject({ type: "replay", lines: [{ spans: [linked] }] });
  });
});

describe("hello packages", () => {
  const base = {
    type: "hello",
    protocol: 1,
    proxy: "1.0",
    connection: "c1",
    topics: [],
    view_only: false,
  };

  it.each(["bad", 5, {}, [1, null], [{ name: "a" }]])("never rejects a hello with %j", (value) => {
    const message = parseServerMessage(frame({ ...base, packages: value }));
    expect(message?.type).toBe("hello");
  });

  it("accepts valid and absent packages", () => {
    const valid = frame({ ...base, packages: [{ name: "a", version: "1" }] });
    expect(parseServerMessage(valid)?.type).toBe("hello");
    expect(parseServerMessage(frame(base))?.type).toBe("hello");
  });
});

describe("parsePackages", () => {
  const ok = { name: "a", version: "1.0" };

  it.each(["bad", 5, null, undefined, {}, []])("gives none for %j", (value) => {
    expect(parsePackages(value)).toEqual([]);
  });

  it("keeps the order received", () => {
    const list = [
      { name: "z", version: "1" },
      { name: "a", version: "2" },
    ];
    expect(parsePackages(list)).toEqual(list);
  });

  it.each([
    [{ version: "1" }],
    [{ name: "", version: "1" }],
    [{ name: 5, version: "1" }],
    [{ name: "x".repeat(101), version: "1" }],
    [{ name: "a" }],
    [{ name: "a", version: "" }],
    [{ name: "a", version: 1 }],
    [{ name: "a", version: "v".repeat(101) }],
    [null],
    [[1]],
  ])("drops the entry %j", (entry) => {
    expect(parsePackages([entry, ok])).toEqual([ok]);
  });

  it("keeps a name and a version of the longest length", () => {
    const long = { name: "n".repeat(100), version: "v".repeat(100) };
    expect(parsePackages([long])).toEqual([long]);
  });

  it.each([
    "http://example.org/x",
    "javascript:alert(1)",
    "https://",
    5,
    `https://example.org/${"x".repeat(300)}`,
    "not a url",
  ])("drops the url %j but keeps the entry", (url) => {
    expect(parsePackages([{ ...ok, url }])).toEqual([ok]);
  });

  it("keeps an https url", () => {
    const entry = { ...ok, url: "https://example.org/x" };
    expect(parsePackages([entry])).toEqual([entry]);
  });
});

describe("a topics message", () => {
  it("never rejects bad packages or topic_hints", () => {
    const parsed = parseServerMessage(
      frame({ type: "topics", topics: ["a"], packages: "bad", topic_hints: 5 }),
    );
    expect(parsed?.type).toBe("topics");
  });
});

describe("window_action messages", () => {
  const ok = (extra: Record<string, unknown>): boolean =>
    parseServerMessage(frame({ type: "window_action", topic: "t", ...extra })) !== null;

  it("accepts a plain action, a flag with and without a value, a count and a position", () => {
    expect(ok({ action: "show" })).toBe(true);
    expect(ok({ action: "shade" })).toBe(true);
    expect(ok({ action: "lock", value: false })).toBe(true);
    expect(ok({ action: "max_lines", value: 0 })).toBe(true);
    expect(ok({ action: "position", value: "center" })).toBe(true);
  });

  it("refuses a bad action, value or topic", () => {
    expect(ok({ action: "explode" })).toBe(false);
    expect(ok({ action: "show", value: true })).toBe(false);
    expect(ok({ action: "max_tabs", value: 33 })).toBe(false);
    expect(ok({ action: "max_lines" })).toBe(false);
    expect(ok({ action: "position", value: "middle" })).toBe(false);
    expect(ok({ action: "show", topic: "" })).toBe(false);
    expect(ok({ action: "show", topic: 5 })).toBe(false);
    expect(parseServerMessage(frame({ type: "window_action", topic: "t" }))).toBeNull();
    expect(parseServerMessage(frame({ type: "window_action", action: "show" }))).toBeNull();
  });
});
