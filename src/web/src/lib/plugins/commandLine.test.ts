import { describe, expect, it } from "vitest";

import { buildCommand, isMulti, isSwitch, missingRequired, quoteArgument } from "./commandLine";
import type { PluginArgument, PluginCommand } from "./plugins";

const argument = (name: string, extra: Partial<PluginArgument> = {}): PluginArgument => ({
  name,
  help: "",
  required: false,
  flags: [],
  default: null,
  nargs: null,
  choices: null,
  ...extra,
});

const command = (...args: PluginArgument[]): PluginCommand => ({
  name: "c",
  command: "#bp.c",
  group: "",
  shortHelp: "",
  description: "",
  arguments: args,
});

describe("quoteArgument", () => {
  it.each([
    ["plain", "plain"],
    ["", '""'],
    ["two words", '"two words"'],
    ['say "hi"', '"say \\"hi\\""'],
    ["back\\slash", '"back\\\\slash"'],
    ["it's", '"it\'s"'],
  ])("quotes %j as %j", (value, expected) => {
    expect(quoteArgument(value)).toBe(expected);
  });
});

describe("kinds of argument", () => {
  it("knows a switch by its flag and a zero nargs or boolean default", () => {
    expect(isSwitch(argument("v", { flags: ["-v"], nargs: 0, default: false }))).toBe(true);
    expect(isSwitch(argument("v", { flags: ["-v"], default: true }))).toBe(true);
    expect(isSwitch(argument("v", { flags: ["-v"] }))).toBe(false);
    expect(isSwitch(argument("v", { nargs: 0 }))).toBe(false);
  });

  it("knows an argument that takes several values", () => {
    expect(isMulti(argument("a", { nargs: "*" }))).toBe(true);
    expect(isMulti(argument("a", { nargs: "+" }))).toBe(true);
    expect(isMulti(argument("a", { nargs: 2 }))).toBe(true);
    expect(isMulti(argument("a", { nargs: 1 }))).toBe(false);
    expect(isMulti(argument("a", { nargs: "?" }))).toBe(false);
    expect(isMulti(argument("a"))).toBe(false);
  });
});

describe("missingRequired", () => {
  const cmd = command(
    argument("who", { required: true }),
    argument("loud", { required: true, flags: ["--loud"], nargs: 0, default: false }),
    argument("how"),
  );

  it("lists the required arguments without a value, never a switch", () => {
    expect(missingRequired(cmd, {})).toEqual(["who"]);
    expect(missingRequired(cmd, { who: "  " })).toEqual(["who"]);
    expect(missingRequired(cmd, { who: "bob" })).toEqual([]);
  });
});

describe("buildCommand", () => {
  it("is the bare command with no values", () => {
    expect(buildCommand(command(argument("a")), {})).toBe("#bp.c");
  });

  it("puts positionals in order, quoted when needed", () => {
    const cmd = command(argument("a"), argument("b"));
    expect(buildCommand(cmd, { a: "one", b: "two words" })).toBe('#bp.c one "two words"');
  });

  it("leaves out an empty optional value", () => {
    const cmd = command(argument("a"), argument("b"));
    expect(buildCommand(cmd, { a: "", b: "x" })).toBe("#bp.c x");
  });

  it("writes an option with its first flag and a switch alone", () => {
    const cmd = command(
      argument("name", { flags: ["-n", "--name"] }),
      argument("loud", { flags: ["--loud"], nargs: 0, default: false }),
      argument("quiet", { flags: ["--quiet"], nargs: 0, default: false }),
    );
    expect(buildCommand(cmd, { name: "bob", loud: true, quiet: false })).toBe(
      "#bp.c -n bob --loud",
    );
  });

  it("splits a multi value at spaces and quotes each part", () => {
    const cmd = command(
      argument("items", { nargs: "+" }),
      argument("t", { flags: ["-t"], nargs: "*" }),
    );
    expect(buildCommand(cmd, { items: " a  b ", t: "x y" })).toBe("#bp.c a b -t x y");
  });

  it("puts options first and a -- before positionals that start with a dash", () => {
    const cmd = command(argument("a"), argument("n", { flags: ["--n"] }));
    expect(buildCommand(cmd, { a: "-5", n: "1" })).toBe("#bp.c --n 1 -- -5");
  });

  it("keeps a choice value as typed", () => {
    const cmd = command(argument("mode", { choices: ["fast", "slow"] }));
    expect(buildCommand(cmd, { mode: "slow" })).toBe("#bp.c slow");
  });
});
