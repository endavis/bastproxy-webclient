import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PromptField } from "./model";
import {
  askPrompt,
  choiceFill,
  followChoice,
  initialValue,
  initialValues,
  listedChoices,
  listedTicks,
  onPromptRequest,
  promptArgs,
  promptLink,
  promptReady,
  promptValues,
  startTicks,
  fieldFilled,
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

describe("initialValue", () => {
  const choices = [
    { value: "one", label: "One" },
    { value: "two", label: "Two" },
  ];
  const select = (extra: Partial<PromptField> = {}): PromptField => ({
    name: "tab",
    label: "Tab",
    required: true,
    choices,
    ...extra,
  });

  it("starts a text field on its default or empty", () => {
    expect(initialValue({ ...field("a"), default: "d" }, "two")).toBe("d");
    expect(initialValue(field("a"), null)).toBe("");
  });

  it("starts on the shown tab when the flag is set and a choice has its id", () => {
    expect(initialValue(select({ defaultSelectedTab: true, default: "one" }), "two")).toBe("two");
  });

  it("falls back to the default when no choice is the shown tab or there is none", () => {
    const flagged = select({ defaultSelectedTab: true, default: "two" });
    expect(initialValue(flagged, "other")).toBe("two");
    expect(initialValue(flagged, null)).toBe("two");
  });

  it("ignores the shown tab without the flag", () => {
    expect(initialValue(select({ default: "one" }), "two")).toBe("one");
    expect(initialValue(select({ defaultSelectedTab: false }), "two")).toBe("one");
  });

  it("falls back to the first choice when required, to no choice when optional", () => {
    expect(initialValue(select({ defaultSelectedTab: true }), "other")).toBe("one");
    expect(initialValue(select({ required: false, defaultSelectedTab: true }), "other")).toBe("");
  });
});

describe("tab on a prompt request", () => {
  let requests: PromptRequest[];
  let stop: () => void;

  beforeEach(() => {
    requests = [];
    stop = onPromptRequest((request) => requests.push(request));
  });

  afterEach(() => {
    stop();
  });

  it("carries the shown tab, or null when none is given", () => {
    void askPrompt("T", "h", [field("a")], "api");
    void askPrompt("T", "h", [field("a")]);
    expect(requests.map((request) => request.tab)).toEqual(["api", null]);
  });

  it("promptLink forwards the tab", () => {
    void promptLink({ command: "a", prompt: [field("a")] }, "Ask", "events");
    expect(requests[0]?.tab).toBe("events");
    void promptLink({ command: "a", prompt: [field("a")] });
    expect(requests[1]?.tab).toBeNull();
  });
});

describe("default_from", () => {
  const source: PromptField = {
    name: "tab",
    label: "Tab",
    required: true,
    choices: [
      { value: "one", label: "One", fill: "First" },
      { value: "two", label: "Two", fill: "" },
      { value: "three", label: "Three" },
    ],
  };
  const dependent = (name: string): PromptField => ({ ...field(name), defaultFrom: "tab" });
  const fields = [source, dependent("a"), dependent("b")];

  it("fills from the choice's fill, else its label, else empty", () => {
    expect(choiceFill(source, "one")).toBe("First");
    expect(choiceFill(source, "two")).toBe("");
    expect(choiceFill(source, "three")).toBe("Three");
    expect(choiceFill(source, "")).toBe("");
    expect(choiceFill(source, "missing")).toBe("");
  });

  it("starts each field, a dependent on the first choice's fill", () => {
    expect(initialValues(fields, null)).toEqual(["one", "First", "First"]);
    expect(initialValues([{ ...source, default: "three" }, dependent("a")], null)).toEqual([
      "three",
      "Three",
    ]);
  });

  it("starts a dependent on the shown tab's fill", () => {
    const byTab = { ...source, defaultSelectedTab: true };
    expect(initialValues([byTab, dependent("a")], "two")).toEqual(["two", ""]);
    expect(initialValues([byTab, dependent("a")], "three")).toEqual(["three", "Three"]);
  });

  it("starts a dependent of an optional blank source empty", () => {
    expect(initialValues([{ ...source, required: false }, dependent("a")], null)).toEqual(["", ""]);
  });

  it("starts the other fields as initialValue does", () => {
    expect(initialValues([{ ...field("p"), default: "d" }, field("q")], null)).toEqual(["d", ""]);
  });

  it("updates every unedited dependent when the pick changes", () => {
    expect(
      followChoice(fields, ["one", "First", "First"], [false, false, false], 0, "three"),
    ).toEqual(["three", "Three", "Three"]);
  });

  it("leaves an edited dependent alone and updates the others", () => {
    expect(followChoice(fields, ["one", "typed", "First"], [false, true, false], 0, "two")).toEqual(
      ["two", "typed", ""],
    );
  });

  it("blanks an unedited dependent when the optional source goes blank", () => {
    const optional = [{ ...source, required: false }, dependent("a")];
    expect(followChoice(optional, ["one", "First"], [false, false], 0, "")).toEqual(["", ""]);
  });

  it("does not change what it was given", () => {
    const values = ["one", "First", "First"];
    const edited = [false, false, false];
    followChoice(fields, values, edited, 0, "two");
    expect(values).toEqual(["one", "First", "First"]);
    expect(edited).toEqual([false, false, false]);
  });
});

describe("multiple fields", () => {
  const choices = [
    { value: "a", label: "A" },
    { value: "b", label: "B" },
    { value: "c", label: "C" },
  ];
  const multi = (extra: Partial<PromptField> = {}): PromptField => ({
    name: "m",
    label: "M",
    required: true,
    choices,
    multiple: true,
    defaultTicks: ["a", "c"],
    ...extra,
  });
  const source: PromptField = {
    name: "tab",
    label: "Tab",
    required: true,
    choices: [
      { value: "all", label: "All", fillTicks: ["a", "b", "c"] },
      { value: "some", label: "Some", fillTicks: ["b"] },
      { value: "blank", label: "Blank", fillTicks: [] },
      { value: "plain", label: "Plain" },
    ],
  };
  const from = multi({ defaultFrom: "tab", defaultTicks: undefined });

  it("leaves the multiple field's slot empty at the start", () => {
    expect(initialValues([field("t"), multi()], null)).toEqual(["", ""]);
    expect(initialValues([source, from], null)).toEqual(["all", ""]);
  });

  it("does not let a pick fill the multiple field's slot", () => {
    expect(followChoice([source, from], ["all", ""], [false, false], 0, "some")).toEqual([
      "some",
      "",
    ]);
  });

  it("starts ticks from the default, in choice order", () => {
    expect(startTicks([multi()], [""])).toEqual([true, false, true]);
    expect(startTicks([multi({ defaultTicks: [] })], [""])).toEqual([false, false, false]);
  });

  it("starts ticks from the picked source choice's fill", () => {
    expect(startTicks([source, from], ["all", ""])).toEqual([true, true, true]);
    expect(startTicks([source, from], ["some", ""])).toEqual([false, true, false]);
    expect(startTicks([source, from], ["blank", ""])).toEqual([false, false, false]);
    expect(startTicks([source, from], ["plain", ""])).toEqual([false, false, false]);
    expect(startTicks([source, from], ["", ""])).toEqual([false, false, false]);
  });

  it("has no ticks without a multiple field", () => {
    expect(startTicks([field("a")], ["x"])).toEqual([]);
  });

  it("counts a multiple field filled when one choice is ticked", () => {
    expect(fieldFilled(multi(), "", [false, true, false])).toBe(true);
    expect(fieldFilled(multi(), "", [false, false, false])).toBe(false);
    expect(fieldFilled(field("a"), " x ", [])).toBe(true);
    expect(fieldFilled(field("a"), "  ", [])).toBe(false);
  });

  it("needs a tick when the multiple field is required, not when optional", () => {
    expect(promptReady([multi()], [""], [false, false, false])).toBe(false);
    expect(promptReady([multi()], [""], [false, true, false])).toBe(true);
    expect(promptReady([multi({ required: false })], [""], [false, false, false])).toBe(true);
  });

  it("blocks a blank optional field before a ticked multiple field", () => {
    const fields = [field("a", false), multi({ required: false })];
    expect(promptReady(fields, ["", ""], [true, false, false])).toBe(false);
    expect(promptReady(fields, ["x", ""], [true, false, false])).toBe(true);
  });

  it("sends the single values in field order, then the ticked choices in choice order", () => {
    expect(promptValues([field("t"), multi()], ["x", ""], [true, false, true])).toEqual([
      "x",
      "a",
      "c",
    ]);
    expect(promptValues([multi()], [""], [false, false, false])).toEqual([]);
    expect(promptValues([field("t")], ["x"], [])).toEqual(["x"]);
  });

  it("does not change what it was given", () => {
    const values = ["x", ""];
    const ticked = [true, false, true];
    promptValues([field("t"), multi()], values, ticked);
    startTicks([field("t"), multi()], values);
    expect(values).toEqual(["x", ""]);
    expect(ticked).toEqual([true, false, true]);
  });
});

describe("per-choice options of a multiple field", () => {
  const choices = [
    { value: "a", label: "A" },
    { value: "b", label: "B" },
    { value: "c", label: "C" },
  ];
  const multi: PromptField = {
    name: "m",
    label: "M",
    required: true,
    choices,
    multiple: true,
    defaultFrom: "tab",
  };
  const source: PromptField = {
    name: "tab",
    label: "Tab",
    required: true,
    choices: [
      { value: "all", label: "All" },
      { value: "ac", label: "AC", fillTicks: ["c"], options: ["c", "a"] },
      { value: "none", label: "None", options: [] },
    ],
  };
  const fields = [source, multi];

  it("lists every choice when the pick has no options", () => {
    expect(listedChoices(fields, ["all", ""])).toEqual([true, true, true]);
  });

  it("lists the subset in the field's choice order", () => {
    expect(listedChoices(fields, ["ac", ""])).toEqual([true, false, true]);
  });

  it("lists nothing for empty options", () => {
    expect(listedChoices(fields, ["none", ""])).toEqual([false, false, false]);
  });

  it("lists every choice for a blank or unknown pick", () => {
    expect(listedChoices(fields, ["", ""])).toEqual([true, true, true]);
    expect(listedChoices(fields, ["zzz", ""])).toEqual([true, true, true]);
  });

  it("lists every choice of a multiple field with a plain default", () => {
    const plain: PromptField = { ...multi, defaultFrom: undefined, defaultTicks: ["a"] };
    expect(listedChoices([plain], [""])).toEqual([true, true, true]);
  });

  it("lists nothing when no field is multiple", () => {
    expect(listedChoices([field("a")], ["x"])).toEqual([]);
  });

  it("unticks every choice that is not listed", () => {
    expect(listedTicks(fields, ["ac", ""], [true, true, true])).toEqual([true, false, true]);
    expect(listedTicks(fields, ["none", ""], [true, true, true])).toEqual([false, false, false]);
    expect(listedTicks(fields, ["all", ""], [true, false, true])).toEqual([true, false, true]);
  });

  it("starts ticks from a fill within the options", () => {
    expect(startTicks(fields, ["ac", ""])).toEqual([false, false, true]);
  });

  it("sends only ticked choices that are listed", () => {
    expect(promptValues(fields, ["ac", ""], [true, true, true])).toEqual(["ac", "a", "c"]);
    expect(promptValues(fields, ["none", ""], [true, true, true])).toEqual(["none"]);
  });
});

describe("colour fields", () => {
  const source: PromptField = {
    name: "tab",
    label: "Tab",
    required: true,
    choices: [
      { value: "chat", label: "Chat", fill: "@g" },
      { value: "say", label: "Say", fill: "@x214" },
    ],
  };
  const colour: PromptField = {
    name: "c",
    label: "Colour",
    required: true,
    kind: "colour",
    defaultFrom: "tab",
  };

  it("starts a colour field with its default, like a text field", () => {
    expect(initialValue({ ...field("c"), kind: "colour", default: "@R" }, null)).toBe("@R");
  });

  it("starts a dependent colour field on the first choice's fill", () => {
    expect(initialValues([source, colour], null)).toEqual(["chat", "@g"]);
  });

  it("follows the picked choice until the colour is picked", () => {
    const fields = [source, colour];
    expect(followChoice(fields, ["chat", "@g"], [false, false], 0, "say")).toEqual([
      "say",
      "@x214",
    ]);
    expect(followChoice(fields, ["chat", "@R"], [false, true], 0, "say")).toEqual(["say", "@R"]);
  });
});
