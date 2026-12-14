import { describe, expect, it, vi } from "vitest";

import { CallError, NOT_SENT_TEXT } from "../protocol/connection";
import type { Reply } from "../protocol/types";
import { callLink, linkTitle, notSentLines, withTooltip } from "./links";

const plain = (text: string): Reply["lines"] => [[{ text, fg: null, bg: null, bold: false }]];

describe("callLink", () => {
  it("passes the command and args and returns the reply lines", async () => {
    const call = vi.fn().mockResolvedValue({ lines: plain("done"), data: null });
    expect(await callLink(call, { command: "demo.go", args: ["a"] })).toEqual(plain("done"));
    expect(call).toHaveBeenCalledWith("demo.go", ["a"]);
  });

  it("says a link needs a connection when there is no call", async () => {
    expect(await callLink(undefined, { command: "demo.go" })).toEqual(
      plain("Links need a connection."),
    );
  });

  it("returns the reply of a refused command", async () => {
    const reply: Reply = { lines: plain("refused"), data: null };
    const call = vi.fn().mockRejectedValue(new CallError("failed", "x", reply));
    expect(await callLink(call, { command: "demo.go" })).toEqual(plain("refused"));
  });

  it("returns the not-sent lines when the connection is not open", async () => {
    const call = vi.fn().mockRejectedValue(new CallError("disconnected", NOT_SENT_TEXT));
    expect(await callLink(call, { command: "demo.go" })).toEqual(notSentLines());
    expect(notSentLines()).toEqual(plain(NOT_SENT_TEXT));
  });

  it("returns the message of a failure without a reply", async () => {
    const call = vi.fn().mockRejectedValue(new CallError("timeout", "too slow"));
    expect(await callLink(call, { command: "demo.go" })).toEqual(plain("too slow"));
  });

  it("returns the text of a thrown non-error", async () => {
    const call = vi.fn().mockRejectedValue("oops");
    expect(await callLink(call, { command: "demo.go" })).toEqual(plain("oops"));
  });
});

describe("linkTitle", () => {
  it("prefers the hint", () => {
    expect(linkTitle({ command: "a", args: ["b"], hint: "#bp.a b" })).toBe("#bp.a b");
  });

  it("joins the command and a list of args", () => {
    expect(linkTitle({ command: "a", args: ["b", "c"] })).toBe("a b c");
  });

  it("joins the command and a string arg", () => {
    expect(linkTitle({ command: "a", args: "b c" })).toBe("a b c");
  });

  it("is the command alone without args", () => {
    expect(linkTitle({ command: "a" })).toBe("a");
  });
});

describe("withTooltip", () => {
  it("puts the tooltip above the action", () => {
    expect(withTooltip("Tip", "Copy to clipboard")).toBe("Tip\nCopy to clipboard");
  });

  it("is the action alone without a tooltip", () => {
    expect(withTooltip(undefined, "Copy to clipboard")).toBe("Copy to clipboard");
    expect(withTooltip("", "Copy to clipboard")).toBe("Copy to clipboard");
  });
});
