import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PromptField } from "./model";
import {
  askPrompt,
  onPromptRequest,
  promptArgs,
  promptLink,
  promptReady,
  type PromptRequest,
} from "./prompt";

const field = (name: string, required = true): PromptField => ({ name, label: name, required });

describe("promptArgs", () => {
  it("appends the typed values after a list of args", () => {
    expect(promptArgs(["a", "b"], ["x", "y"])).toEqual(["a", "b", "x", "y"]);
  });

  it("counts a text args as one element and no args as none", () => {
    expect(promptArgs("a b", ["x"])).toEqual(["a b", "x"]);
    expect(promptArgs(undefined, ["x"])).toEqual(["x"]);
  });

  it("trims the values and drops trailing blanks, keeping a gap before a value", () => {
    expect(promptArgs(["a"], ["  x  ", "  ", ""])).toEqual(["a", "x"]);
    expect(promptArgs(undefined, ["", "x"])).toEqual(["", "x"]);
    expect(promptArgs(["a"], ["", ""])).toEqual(["a"]);
  });

  it("does not change the args it was given", () => {
    const args = ["a"];
    promptArgs(args, ["x"]);
    expect(args).toEqual(["a"]);
  });
});

describe("promptReady", () => {
  it("needs every required field filled", () => {
    const fields = [field("a"), field("b")];
    expect(promptReady(fields, ["x", "y"])).toBe(true);
    expect(promptReady(fields, ["x", ""])).toBe(false);
    expect(promptReady(fields, ["x", "   "])).toBe(false);
    expect(promptReady(fields, ["x"])).toBe(false);
  });

  it("lets an optional field stay blank at the end", () => {
    const fields = [field("a"), field("b", false), field("c", false)];
    expect(promptReady(fields, ["x", "", ""])).toBe(true);
    expect(promptReady(fields, ["x", "y", ""])).toBe(true);
  });

  it("blocks a blank optional field before a filled one", () => {
    const fields = [field("a"), field("b", false), field("c", false)];
    expect(promptReady(fields, ["x", "", "z"])).toBe(false);
    expect(promptReady(fields, ["x", " ", "z"])).toBe(false);
  });
});

describe("askPrompt and promptLink", () => {
  let requests: PromptRequest[];
  let stop: (() => void) | undefined;
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    requests = [];
    warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    stop?.();
    stop = undefined;
    warn.mockRestore();
  });

  function mountHost(): void {
    stop = onPromptRequest((request) => requests.push(request));
  }

  it("warns and resolves null when no dialog is mounted", async () => {
    expect(await askPrompt("T", "h", [field("a")])).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("hands the request to the dialog and resolves with the values it settles", async () => {
    mountHost();
    const answer = askPrompt("Title", "#bp.a", [field("a")]);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ title: "Title", hint: "#bp.a" });
    requests[0]?.settle(["x"]);
    expect(await answer).toEqual(["x"]);
  });

  it("resolves a request the dialog is still showing to null when a new one arrives", async () => {
    mountHost();
    const first = askPrompt("One", "h", [field("a")]);
    const second = askPrompt("Two", "h", [field("a")]);
    expect(await first).toBeNull();
    requests[1]?.settle(["y"]);
    expect(await second).toEqual(["y"]);
  });

  it("resolves the pending request to null when the dialog goes away", async () => {
    mountHost();
    const answer = askPrompt("T", "h", [field("a")]);
    stop?.();
    stop = undefined;
    expect(await answer).toBeNull();
  });

  it("does not remove a newer dialog when an older one goes away", async () => {
    const older = onPromptRequest(() => undefined);
    mountHost();
    older();
    const answer = askPrompt("T", "h", [field("a")]);
    expect(requests).toHaveLength(1);
    requests[0]?.settle(["x"]);
    expect(await answer).toEqual(["x"]);
  });

  it("returns a link without a prompt unchanged and asks nothing", async () => {
    mountHost();
    const link = { command: "a", args: ["x"] };
    expect(await promptLink(link)).toBe(link);
    expect(requests).toHaveLength(0);
  });

  it("returns the command with the typed values appended, without the prompt", async () => {
    mountHost();
    const result = promptLink(
      {
        command: "a",
        args: ["fixed"],
        hint: "#bp.a fixed",
        prompt: [field("a"), field("b", false)],
      },
      "Ask",
    );
    expect(requests[0]).toMatchObject({ title: "Ask", hint: "#bp.a fixed" });
    expect(requests[0]?.fields).toHaveLength(2);
    requests[0]?.settle([" one ", ""]);
    expect(await result).toEqual({ command: "a", args: ["fixed", "one"], hint: "#bp.a fixed" });
  });

  it("describes the command line when the link has no hint, and titles with the command", async () => {
    mountHost();
    const result = promptLink({ command: "a", args: ["fixed"], prompt: [field("a")] });
    expect(requests[0]).toMatchObject({ title: "a", hint: "a fixed" });
    requests[0]?.settle(["x"]);
    expect(await result).toEqual({ command: "a", args: ["fixed", "x"] });
  });

  it("returns null on cancel so nothing runs", async () => {
    mountHost();
    const result = promptLink({ command: "a", prompt: [field("a")] });
    requests[0]?.settle(null);
    expect(await result).toBeNull();
  });
});
