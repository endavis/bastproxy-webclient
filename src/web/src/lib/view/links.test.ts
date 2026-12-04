import { describe, expect, it, vi } from "vitest";

import { CallError } from "../protocol/connection";
import type { Reply } from "../protocol/types";
import { callLink } from "./links";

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

  it("returns the message of a failure without a reply", async () => {
    const call = vi.fn().mockRejectedValue(new CallError("timeout", "too slow"));
    expect(await callLink(call, { command: "demo.go" })).toEqual(plain("too slow"));
  });

  it("returns the text of a thrown non-error", async () => {
    const call = vi.fn().mockRejectedValue("oops");
    expect(await callLink(call, { command: "demo.go" })).toEqual(plain("oops"));
  });
});
