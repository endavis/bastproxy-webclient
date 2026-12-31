// The room actions game plugins add to the Map window's menu. The proxy lists them with
// `client.mapper.actions`; the client knows no action by name. It draws one form from each
// action's argument list and sends the typed values back as they are.
//
// Everything in a list is untrusted text. Names are only ever used as map keys through
// Object.fromEntries and Object.hasOwn, so a name such as `__proto__` is just a name.

import type { LocalRoom } from "./localMap";

type ArgType = "exit" | "int" | "text" | "bool";

const TYPES: readonly string[] = ["exit", "int", "text", "bool"];
const INTEGER = /^-?\d+$/;

/** One argument an action asks for. */
interface ActionArg {
  name: string;
  label: string;
  type: ArgType;
  required: boolean;
  min?: number;
  max?: number;
}

/** One action the proxy offers for a room. */
export interface MapAction {
  name: string;
  label: string;
  args: ActionArg[];
  /** The values the room has now, as the proxy sent them; read through `currentValue`. */
  current: unknown;
}

/** What a form field holds: text, a ticked box, or null for an optional box nobody set. */
export type FormValue = string | boolean | null;

/** One field of a form. */
export interface FormField {
  /** The action argument it sends as; empty for the fields of the built-in forms. */
  name: string;
  type: ArgType;
  label: string;
  required: boolean;
  min?: number;
  max?: number;
  /** The exits an `exit` field chooses from. */
  choices?: readonly string[];
  /** A text field that may not be blank. */
  nonEmpty?: boolean;
  /** The text field had a value when the form opened, so emptying it is a change to send. */
  had?: boolean;
}

/** The fields of a form and what each holds, in the same order. */
export interface FormModel {
  fields: FormField[];
  values: FormValue[];
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isType(value: string): value is ArgType {
  return TYPES.includes(value);
}

function bound(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function parseArg(value: unknown): ActionArg | null {
  if (!isRecord(value)) return null;
  const { name, label, type } = value;
  if (typeof name !== "string" || name === "") return null;
  if (typeof type !== "string" || !isType(type)) return null;
  const arg: ActionArg = {
    name,
    label: typeof label === "string" && label !== "" ? label : name,
    type,
    required: value["required"] === true,
  };
  const min = bound(value["min"]);
  const max = bound(value["max"]);
  if (min !== undefined) arg.min = min;
  if (max !== undefined) arg.max = max;
  return arg;
}

/** Whether a list holds an argument that is required but of a type this client cannot draw. */
function hasUnknownRequired(args: unknown[]): boolean {
  return args.some(
    (arg) =>
      isRecord(arg) &&
      arg["required"] === true &&
      !(typeof arg["type"] === "string" && isType(arg["type"])),
  );
}

function parseAction(value: unknown): MapAction | null {
  if (!isRecord(value)) return null;
  const { name, label } = value;
  if (typeof name !== "string" || name === "") return null;
  const raw = value["args"] ?? [];
  if (!Array.isArray(raw) || hasUnknownRequired(raw)) return null;
  const args: ActionArg[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const arg = parseArg(item);
    if (arg === null) continue;
    if (seen.has(arg.name)) return null;
    seen.add(arg.name);
    args.push(arg);
  }
  return {
    name,
    label: typeof label === "string" && label !== "" ? label : name,
    args,
    current: value["current"],
  };
}

/**
 * The actions in a proxy's list. A malformed action is left out, and so is one with a required
 * argument of a type unknown here: it could not be filled in.
 */
export function parseActions(data: unknown): MapAction[] {
  if (!Array.isArray(data)) return [];
  const actions: MapAction[] = [];
  for (const item of data) {
    const action = parseAction(item);
    if (action !== null) actions.push(action);
  }
  return actions;
}

/** The distinct exit directions of a room, in order. */
export function exitChoices(room: LocalRoom): string[] {
  return [...new Set(room.exits.map((exit) => exit.dir))];
}

/**
 * The value an action's `current` holds for an argument. With an exit argument it is
 * `{dir: {arg: value}}`, and the flat `{arg: value}` is also read; without one only the flat shape.
 */
function currentValue(action: MapAction, dir: string | null, arg: string): unknown {
  const current = action.current;
  if (!isRecord(current)) return undefined;
  if (dir !== null && Object.hasOwn(current, dir)) {
    const perExit = current[dir];
    if (isRecord(perExit) && Object.hasOwn(perExit, arg)) return perExit[arg];
  }
  return Object.hasOwn(current, arg) ? current[arg] : undefined;
}

function textOf(value: unknown): string | null {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : null;
}

function fieldOf(arg: ActionArg, value: unknown): { field: FormField; value: FormValue } {
  const field: FormField = {
    name: arg.name,
    type: arg.type,
    label: arg.label,
    required: arg.required,
  };
  if (arg.min !== undefined) field.min = arg.min;
  if (arg.max !== undefined) field.max = arg.max;
  if (arg.type === "bool") {
    return { field, value: typeof value === "boolean" ? value : arg.required ? false : null };
  }
  const text = textOf(value);
  if (arg.type === "int") return { field, value: text ?? "" };
  field.had = text !== null && text !== "";
  return { field, value: text ?? "" };
}

/**
 * The form for an action, prefilled for one exit. The first `exit` argument is a select, and
 * choosing another exit calls this again with it: the other fields take that exit's values.
 */
export function actionForm(action: MapAction, room: LocalRoom, exit?: string): FormModel {
  const choices = exitChoices(room);
  const selected = exit !== undefined && choices.includes(exit) ? exit : (choices[0] ?? "");
  const hasExit = action.args.some((arg) => arg.type === "exit");
  const fields: FormField[] = [];
  const values: FormValue[] = [];
  for (const arg of action.args) {
    if (arg.type === "exit") {
      fields.push({
        name: arg.name,
        type: "exit",
        label: arg.label,
        required: arg.required,
        choices,
      });
      // Only the first exit argument drives the prefill; the others start on the same exit.
      values.push(selected);
      continue;
    }
    const built = fieldOf(arg, currentValue(action, hasExit ? selected : null, arg.name));
    fields.push(built.field);
    values.push(built.value);
  }
  return { fields, values };
}

function intProblem(field: FormField, text: string): string | null {
  const trimmed = text.trim();
  if (trimmed === "") return field.required ? `${field.label} is required.` : null;
  const number = Number(trimmed);
  const low = field.min;
  const high = field.max;
  const range =
    low !== undefined && high !== undefined
      ? ` from ${String(low)} to ${String(high)}`
      : low !== undefined
        ? ` of at least ${String(low)}`
        : high !== undefined
          ? ` of at most ${String(high)}`
          : "";
  const bad = `${field.label} must be a whole number${range}.`;
  if (!INTEGER.test(trimmed) || !Number.isSafeInteger(number)) return bad;
  if (low !== undefined && number < low) return bad;
  if (high !== undefined && number > high) return bad;
  return null;
}

/** What is wrong with one field's value, or null. */
export function fieldProblem(field: FormField, value: FormValue): string | null {
  if (field.type === "int") return intProblem(field, typeof value === "string" ? value : "");
  if (field.type === "exit" && (typeof value !== "string" || value === "")) {
    return `${field.label} is required.`;
  }
  if (field.nonEmpty === true && (typeof value !== "string" || value.trim() === "")) {
    return `${field.label} is required.`;
  }
  return null;
}

/** The first problem in a form, or null when it can be sent. */
export function formProblem(model: FormModel): string | null {
  for (const [index, field] of model.fields.entries()) {
    const problem = fieldProblem(field, model.values[index] ?? null);
    if (problem !== null) return problem;
  }
  return null;
}

/**
 * The `args` an action is sent with. An int goes as a number; an empty optional int or text, and
 * an optional box nobody set, are left out, except that emptying a text that had a value sends "".
 */
export function actionArgs(model: FormModel): Record<string, unknown> {
  const entries: [string, unknown][] = [];
  for (const [index, field] of model.fields.entries()) {
    if (field.name === "") continue;
    const value = model.values[index] ?? null;
    if (field.type === "bool") {
      if (typeof value === "boolean") entries.push([field.name, value]);
    } else if (field.type === "int") {
      const text = typeof value === "string" ? value.trim() : "";
      if (text !== "") entries.push([field.name, Number(text)]);
    } else {
      const text = typeof value === "string" ? value : "";
      if (text !== "" || field.required || field.type === "exit" || field.had === true) {
        entries.push([field.name, text]);
      }
    }
  }
  return Object.fromEntries(entries);
}
