// Asks for the input a view link or menu item's `prompt` names, before the call runs: the
// fields go to the prompt dialog and the typed values are appended to the link's args.

import { linkTitle } from "./links";
import type { PromptField, ViewLink } from "./model";

/** A request for input: the dialog shows it and settles it with the values, or null on cancel. */
export interface PromptRequest {
  /** What the dialog is named: the label of the link or menu item. */
  title: string;
  /** The command line the link runs, shown under the title. */
  hint: string;
  fields: readonly PromptField[];
  /** The id of the tab the window shows, or null when there is none; see initialValue. */
  tab: string | null;
  settle: (values: string[] | null) => void;
}

type Host = (request: PromptRequest) => void;

let host: Host | null = null;
let pending: PromptRequest | null = null;

/** Registers the one dialog that shows prompts; returns the function that removes it. */
export function onPromptRequest(listener: Host): () => void {
  host = listener;
  return () => {
    if (host !== listener) return;
    host = null;
    pending?.settle(null);
  };
}

/**
 * Asks for a value for each field and resolves with them in order, or null when the user
 * cancels, a newer request replaces this one or no dialog is mounted.
 */
export function askPrompt(
  title: string,
  hint: string,
  fields: readonly PromptField[],
  tab: string | null = null,
): Promise<string[] | null> {
  if (host === null) {
    console.warn("a link asked for input but no prompt dialog is mounted");
    return Promise.resolve(null);
  }
  pending?.settle(null);
  const show = host;
  return new Promise<string[] | null>((resolve) => {
    const request: PromptRequest = {
      title,
      hint,
      fields,
      tab,
      settle: (values) => {
        if (pending === request) pending = null;
        resolve(values);
      },
    };
    pending = request;
    show(request);
  });
}

/**
 * What a field starts with. A text field starts with its default. A choices field starts on the
 * choice whose value is the shown tab when `default_selected_tab` is set, else on its default,
 * else on the first choice (required) or no choice (optional). A colour field starts with its
 * default colour code, like a text field.
 */
export function initialValue(field: PromptField, tab: string | null): string {
  if (field.multiple === true) return "";
  const choices = field.choices;
  if (choices === undefined) return field.default ?? "";
  if (field.defaultSelectedTab === true && tab !== null) {
    if (choices.some((choice) => choice.value === tab)) return tab;
  }
  if (field.default !== undefined) return field.default;
  return field.required ? (choices[0]?.value ?? "") : "";
}

/**
 * What a field with `default_from` starts on for the picked `value` of its source field: the
 * choice's fill (empty allowed), else its label, and "" when no choice is picked.
 */
export function choiceFill(source: PromptField, value: string): string {
  const choice = source.choices?.find((entry) => entry.value === value);
  return choice === undefined ? "" : (choice.fill ?? choice.label);
}

/** The text a field with `default_from` starts on, given the values of the fields before it. */
function dependentValue(
  fields: readonly PromptField[],
  values: readonly string[],
  field: PromptField,
): string {
  const at = fields.findIndex((entry) => entry.name === field.defaultFrom);
  const source = fields[at];
  if (field.multiple === true) return "";
  return source === undefined ? "" : choiceFill(source, values[at] ?? "");
}

/** The starting value of every field: see initialValue; a `default_from` field follows its source. */
export function initialValues(fields: readonly PromptField[], tab: string | null): string[] {
  const values: string[] = [];
  for (const field of fields) {
    values.push(
      field.defaultFrom === undefined
        ? initialValue(field, tab)
        : dependentValue(fields, values, field),
    );
  }
  return values;
}

/**
 * The values after the user picks `value` in the field at `index`: that field takes it, and each
 * field that names it in `default_from` and is not yet edited starts on the pick's fill. Returns a
 * new array.
 */
export function followChoice(
  fields: readonly PromptField[],
  values: readonly string[],
  edited: readonly boolean[],
  index: number,
  value: string,
): string[] {
  const next = [...values];
  next[index] = value;
  const source = fields[index];
  if (source === undefined) return next;
  fields.forEach((field, at) => {
    if (field.defaultFrom === source.name && field.multiple !== true && edited[at] !== true) {
      next[at] = choiceFill(source, value);
    }
  });
  return next;
}

/**
 * The link's args with the typed values appended, one element per field. A text args counts as
 * one element and no args as none. Values are trimmed and trailing blanks dropped.
 */
export function promptArgs(
  args: string | string[] | undefined,
  values: readonly string[],
): string[] {
  const fixed = typeof args === "string" ? [args] : [...(args ?? [])];
  const typed = values.map((value) => value.trim());
  while (typed.length > 0 && typed[typed.length - 1] === "") typed.pop();
  return [...fixed, ...typed];
}

/**
 * Whether the values can be sent: every required field is filled and no gap precedes a value. A
 * multiple field counts as filled when at least one choice is ticked.
 */
export function promptReady(
  fields: readonly PromptField[],
  values: readonly string[],
  ticked: readonly boolean[] = [],
): boolean {
  const filled = fields.map((field, index) => fieldFilled(field, values[index] ?? "", ticked));
  if (fields.some((field, index) => field.required && !filled[index])) return false;
  let blank = false;
  for (const ok of filled) {
    if (!ok) blank = true;
    else if (blank) return false;
  }
  return true;
}

/** Whether a field has what it needs: a multiple field one tick, any other a non-blank value. */
export function fieldFilled(
  field: PromptField,
  value: string,
  ticked: readonly boolean[],
): boolean {
  if (field.multiple === true) return ticked.some(Boolean);
  return value.trim() !== "";
}

/**
 * Which choices of the multiple field start ticked, one flag per choice: its list `default`, else
 * the fill of the choice picked in the field it names in `default_from`; none when that is blank or
 * has no fill. Empty when no field is multiple. Never changes its inputs.
 */
export function startTicks(fields: readonly PromptField[], values: readonly string[]): boolean[] {
  const field = fields.find((entry) => entry.multiple === true);
  if (field === undefined) return [];
  const choices = field.choices ?? [];
  let ticks: readonly string[] = field.defaultTicks ?? [];
  if (field.defaultFrom !== undefined) {
    const at = fields.findIndex((entry) => entry.name === field.defaultFrom);
    const picked = fields[at]?.choices?.find((choice) => choice.value === (values[at] ?? ""));
    ticks = picked?.fillTicks ?? [];
  }
  return choices.map((choice) => ticks.includes(choice.value));
}

/**
 * Which choices of the multiple field are listed, one flag per choice: all of them, unless the
 * choice picked in the field it names in `default_from` carries `options`, which lists only the
 * choices whose value is in it (the list keeps the field's `choices` order). Empty when no field
 * is multiple.
 */
export function listedChoices(
  fields: readonly PromptField[],
  values: readonly string[],
): boolean[] {
  const field = fields.find((entry) => entry.multiple === true);
  if (field === undefined) return [];
  const choices = field.choices ?? [];
  const at = fields.findIndex((entry) => entry.name === field.defaultFrom);
  const options = fields[at]?.choices?.find(
    (choice) => choice.value === (values[at] ?? ""),
  )?.options;
  return choices.map((choice) => options === undefined || options.includes(choice.value));
}

/** The ticks with every choice that is not listed unticked, so hidden ticks never carry over. */
export function listedTicks(
  fields: readonly PromptField[],
  values: readonly string[],
  ticked: readonly boolean[],
): boolean[] {
  const listed = listedChoices(fields, values);
  return ticked.map((tick, at) => tick && listed[at] === true);
}

/**
 * What the dialog sends, one element per value: each non-multiple field's trimmed value in field
 * order, then the ticked, listed choice values of the multiple field in choice order.
 */
export function promptValues(
  fields: readonly PromptField[],
  values: readonly string[],
  ticked: readonly boolean[],
): string[] {
  const out: string[] = [];
  const multi: string[] = [];
  const listed = listedChoices(fields, values);
  fields.forEach((field, index) => {
    if (field.multiple === true) {
      (field.choices ?? []).forEach((choice, at) => {
        if (ticked[at] === true && listed[at] === true) multi.push(choice.value);
      });
    } else {
      out.push(values[index] ?? "");
    }
  });
  return [...out, ...multi];
}

/**
 * The link to run: unchanged when it has no prompt, else its command with the typed values
 * appended to the args. Null when the user cancels, so nothing runs. `tab` is the tab the
 * window shows, for a field that starts on it.
 */
export async function promptLink(
  link: ViewLink,
  title = link.command,
  tab: string | null = null,
): Promise<ViewLink | null> {
  const fields = link.prompt;
  if (fields === undefined) return link;
  const values = await askPrompt(title, linkTitle(link), fields, tab);
  if (values === null) return null;
  const run: ViewLink = { command: link.command, args: promptArgs(link.args, values) };
  if (link.hint !== undefined) run.hint = link.hint;
  return run;
}
