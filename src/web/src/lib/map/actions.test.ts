import { describe, expect, it } from "vitest";

import {
  actionArgs,
  actionForm,
  exitChoices,
  fieldProblem,
  formProblem,
  parseActions,
  type MapAction,
} from "./actions";
import type { LocalRoom } from "./localMap";

function roomWith(...dirs: string[]): LocalRoom {
  return {
    uid: "5",
    name: "Hall",
    terrain: "road",
    x: 0,
    y: 0,
    z: 0,
    flags: [],
    markers: [],
    area: "",
    note: "",
    details: "",
    kind: "",
    exits: dirs.map((dir, index) => ({
      dir,
      touid: String(index + 10),
      unexplored: false,
      hasRequirement: false,
      locked: false,
      oneWay: false,
    })),
  };
}

const sign = (current: unknown = undefined): MapAction => ({
  name: "setsign",
  label: "Set sign",
  current,
  args: [
    { name: "exit", label: "Exit", type: "exit", required: true },
    { name: "level", label: "Level", type: "int", required: true, min: 1, max: 9 },
    { name: "text", label: "Text", type: "text", required: false },
    { name: "lit", label: "Lit", type: "bool", required: false },
  ],
});

describe("parseActions", () => {
  it("reads actions with their arguments", () => {
    const [action] = parseActions([
      {
        name: "setsign",
        label: "Set sign",
        args: [{ name: "level", label: "Level", type: "int", required: true, min: 1, max: 9 }],
        current: { level: 3 },
      },
    ]);
    expect(action).toEqual({
      name: "setsign",
      label: "Set sign",
      args: [{ name: "level", label: "Level", type: "int", required: true, min: 1, max: 9 }],
      current: { level: 3 },
    });
  });

  it("is empty for anything but a list", () => {
    expect(parseActions(null)).toEqual([]);
    expect(parseActions({ name: "x" })).toEqual([]);
  });

  it("leaves out a malformed action and keeps the others", () => {
    const list = parseActions([
      null,
      { label: "No name" },
      { name: "", label: "Empty name" },
      { name: "bad", args: "no" },
      { name: "ok", label: "Fine" },
    ]);
    expect(list.map((action) => action.name)).toEqual(["ok"]);
  });

  it("uses the name when the label is missing", () => {
    expect(parseActions([{ name: "bare" }])[0]?.label).toBe("bare");
  });

  it("leaves out an action with a required argument of an unknown type", () => {
    const list = parseActions([
      { name: "a", args: [{ name: "x", type: "colour", required: true }] },
      { name: "b", args: [{ name: "x", type: "colour", required: false }] },
    ]);
    expect(list.map((action) => action.name)).toEqual(["b"]);
    expect(list[0]?.args).toEqual([]);
  });

  it("leaves out an action that repeats an argument name", () => {
    const list = parseActions([
      {
        name: "a",
        args: [
          { name: "x", type: "int", required: true },
          { name: "x", type: "text", required: true },
        ],
      },
    ]);
    expect(list).toEqual([]);
  });

  it("ignores bounds that are not finite numbers", () => {
    const [action] = parseActions([
      { name: "a", args: [{ name: "x", type: "int", required: true, min: "1", max: null }] },
    ]);
    expect(action?.args[0]).toEqual({ name: "x", label: "x", type: "int", required: true });
  });

  it("keeps an action named __proto__", () => {
    expect(parseActions([{ name: "__proto__", label: "Odd" }])[0]?.name).toBe("__proto__");
  });
});

describe("exitChoices", () => {
  it("lists each direction once", () => {
    expect(exitChoices(roomWith("n", "e", "n", "__proto__"))).toEqual(["n", "e", "__proto__"]);
  });
});

describe("actionForm", () => {
  it("builds one field per argument, starting on the first exit", () => {
    const form = actionForm(sign(), roomWith("n", "e"));
    expect(form.fields.map((field) => field.type)).toEqual(["exit", "int", "text", "bool"]);
    expect(form.fields[0]?.choices).toEqual(["n", "e"]);
    expect(form.values).toEqual(["n", "", "", null]);
  });

  it("starts a required box unticked", () => {
    const action: MapAction = {
      name: "a",
      label: "A",
      current: undefined,
      args: [{ name: "on", label: "On", type: "bool", required: true }],
    };
    expect(actionForm(action, roomWith()).values).toEqual([false]);
  });

  it("prefills from the flat shape of `current`", () => {
    const form = actionForm(sign({ level: 4, text: "hi", lit: true }), roomWith("n"));
    expect(form.values).toEqual(["n", "4", "hi", true]);
  });

  it("prefills from the per-exit shape of `current`, and refills for another exit", () => {
    const current = {
      n: { level: 2, text: "north", lit: false },
      e: { level: 7, text: "east", lit: true },
    };
    const room = roomWith("n", "e");
    expect(actionForm(sign(current), room).values).toEqual(["n", "2", "north", false]);
    expect(actionForm(sign(current), room, "e").values).toEqual(["e", "7", "east", true]);
  });

  it("falls back to the flat shape for an exit the per-exit shape lacks", () => {
    const form = actionForm(sign({ level: 5, n: { text: "x" } }), roomWith("n", "e"), "e");
    expect(form.values).toEqual(["e", "5", "", null]);
  });

  it("looks exits up as own keys only: __proto__ and constructor are not values", () => {
    const room = roomWith("__proto__", "constructor", "toString");
    for (const exit of ["__proto__", "constructor", "toString"]) {
      expect(actionForm(sign({}), room, exit).values).toEqual([exit, "", "", null]);
    }
    const own = JSON.parse('{"__proto__": {"level": 6}}') as unknown;
    expect(actionForm(sign(own), room, "__proto__").values[1]).toBe("6");
  });

  it("ignores a `current` that is not a record, and values of the wrong kind", () => {
    expect(actionForm(sign("nope"), roomWith("n")).values).toEqual(["n", "", "", null]);
    expect(actionForm(sign(null), roomWith("n")).values).toEqual(["n", "", "", null]);
    const odd = actionForm(sign({ level: {}, text: [], lit: "yes" }), roomWith("n"));
    expect(odd.values).toEqual(["n", "", "", null]);
  });

  it("has no choices for a room without exits", () => {
    const form = actionForm(sign(), roomWith());
    expect(form.fields[0]?.choices).toEqual([]);
    expect(form.values[0]).toBe("");
  });

  it("has no fields for an action without arguments", () => {
    const none: MapAction = { name: "a", label: "A", current: undefined, args: [] };
    expect(actionForm(none, roomWith("n"))).toEqual({ fields: [], values: [] });
  });
});

describe("fieldProblem", () => {
  const level = {
    name: "level",
    label: "Level",
    type: "int",
    required: true,
    min: 1,
    max: 9,
  } as const;

  it.each(["1", "9", " 5 ", "-0"])("accepts %j", (text) => {
    expect(fieldProblem({ ...level, min: -5 }, text)).toBeNull();
  });

  it.each(["", "0", "10", "1.5", "abc", "1e3", "+4", "9007199254740993"])("rejects %j", (text) => {
    expect(fieldProblem(level, text)).not.toBeNull();
  });

  it("names the bounds", () => {
    expect(fieldProblem(level, "10")).toBe("Level must be a whole number from 1 to 9.");
    expect(fieldProblem({ ...level, max: undefined }, "0")).toBe(
      "Level must be a whole number of at least 1.",
    );
    expect(fieldProblem({ ...level, min: undefined }, "10")).toBe(
      "Level must be a whole number of at most 9.",
    );
    expect(fieldProblem({ ...level, min: undefined, max: undefined }, "x")).toBe(
      "Level must be a whole number.",
    );
  });

  it("lets an optional int be empty and asks for a required one", () => {
    expect(fieldProblem({ ...level, required: false }, "")).toBeNull();
    expect(fieldProblem(level, "  ")).toBe("Level is required.");
  });

  it("asks for a text that may not be blank", () => {
    const field = {
      name: "",
      label: "Name",
      type: "text",
      required: true,
      nonEmpty: true,
    } as const;
    expect(fieldProblem(field, "  ")).toBe("Name is required.");
    expect(fieldProblem(field, "x")).toBeNull();
    expect(fieldProblem({ ...field, nonEmpty: false }, "")).toBeNull();
  });

  it("asks for an exit", () => {
    const field = { name: "exit", label: "Exit", type: "exit", required: true } as const;
    expect(fieldProblem(field, "")).toBe("Exit is required.");
    expect(fieldProblem(field, "n")).toBeNull();
  });
});

describe("formProblem", () => {
  it("reports the first problem", () => {
    const form = actionForm(sign(), roomWith("n"));
    expect(formProblem(form)).toBe("Level is required.");
    form.values[1] = "3";
    expect(formProblem(form)).toBeNull();
  });
});

describe("actionArgs", () => {
  it("sends an int as a number, the exit and a ticked box", () => {
    const form = actionForm(sign(), roomWith("n", "e"));
    form.values = ["e", " 4 ", "hello", true];
    expect(actionArgs(form)).toEqual({ exit: "e", level: 4, text: "hello", lit: true });
  });

  it("leaves out an empty optional int and text, and a box nobody set", () => {
    const form = actionForm(sign(), roomWith("n"));
    form.values = ["n", "3", "", null];
    expect(actionArgs(form)).toEqual({ exit: "n", level: 3 });
    const optionalInt = actionForm(
      {
        name: "a",
        label: "A",
        current: undefined,
        args: [{ name: "n", label: "N", type: "int", required: false }],
      },
      roomWith(),
    );
    expect(actionArgs(optionalInt)).toEqual({});
  });

  it("sends a box that was ticked and unticked", () => {
    const form = actionForm(sign(), roomWith("n"));
    form.values = ["n", "3", "", false];
    expect(actionArgs(form)).toEqual({ exit: "n", level: 3, lit: false });
  });

  it("sends an emptied text only when it had a value", () => {
    const had = actionForm(sign({ text: "old" }), roomWith("n"));
    had.values = ["n", "3", "", null];
    expect(actionArgs(had)).toEqual({ exit: "n", level: 3, text: "" });
    const none = actionForm(sign(), roomWith("n"));
    none.values = ["n", "3", "", null];
    expect(actionArgs(none)).toEqual({ exit: "n", level: 3 });
  });

  it("sends a required text even when it is empty", () => {
    const form = actionForm(
      {
        name: "a",
        label: "A",
        current: undefined,
        args: [{ name: "t", label: "T", type: "text", required: true }],
      },
      roomWith(),
    );
    expect(actionArgs(form)).toEqual({ t: "" });
  });

  it("keeps an argument named __proto__ as an own key", () => {
    const form = actionForm(
      {
        name: "a",
        label: "A",
        current: undefined,
        args: [{ name: "__proto__", label: "P", type: "text", required: true }],
      },
      roomWith(),
    );
    form.values = ["x"];
    const args = actionArgs(form);
    expect(Object.hasOwn(args, "__proto__")).toBe(true);
    expect(JSON.stringify(args)).toBe('{"__proto__":"x"}');
  });
});
