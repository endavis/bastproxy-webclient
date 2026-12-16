// Structured views: what a data provider can send instead of plain data (core ADR-0028, schema
// view-v1.schema.json). `parseView` turns the raw value into typed nodes and keeps what is well
// formed: an unknown or malformed part is skipped with a console warning, so one bad part never
// costs the window the parts that are fine.

import { parseWindowAction, type WindowAction } from "../protocol/windowActions";
import { COUNTDOWN_FORMATS, type CountdownFormat } from "../windows/countdown";
import type { WindowTab } from "../windows/tabs";

/** The view format version this client renders; schema.test.ts checks it against the schema. */
export const VIEW_VERSION = 1;
/** The body node types this client renders; schema.test.ts checks them against the schema. */
export const NODE_TYPES = ["text", "table", "tabs", "details"] as const;
/** The alignments of a line or column; schema.test.ts checks them against the schema. */
export const ALIGNS = ["left", "center", "right"] as const;
/** The keys of a view span; schema.test.ts checks them against the schema. */
export const SPAN_KEYS = [
  "text",
  "fg",
  "bg",
  "bold",
  "italic",
  "underline",
  "link",
  "copy",
  "tooltip",
  "countdown",
  "format",
] as const;

/** The keys of a view menu item; schema.test.ts checks them against the schema. */
export const MENU_ITEM_KEYS = [
  "label",
  "command",
  "args",
  "hint",
  "prompt",
  "checked",
  "items",
  "window_action",
  "window_value",
] as const;
/** The keys of an item inside a submenu: a menu item without `items`; schema.test.ts checks them. */
export const SUBMENU_ITEM_KEYS = [
  "label",
  "command",
  "args",
  "hint",
  "prompt",
  "checked",
  "window_action",
  "window_value",
] as const;
/** The keys of a prompt field; schema.test.ts checks them against the schema. */
export const PROMPT_FIELD_KEYS = [
  "name",
  "label",
  "placeholder",
  "default",
  "required",
  "choices",
  "default_selected_tab",
  "default_from",
  "multiple",
  "kind",
] as const;
/** The prompt field kinds the client knows; schema.test.ts checks them against the schema. */
export const PROMPT_FIELD_KINDS = ["colour"] as const;
/**
 * One foreground colour code as core accepts it in a colour field: `@` and a letter of
 * krgybmcwDRGYBMCW, or `@x` and three digits 000 to 255. Unanchored; schema.test.ts checks it.
 */
export const PROMPT_COLOUR_PATTERN =
  "@(?:[krgybmcwDRGYBMCW]|x(?:[01][0-9]{2}|2[0-4][0-9]|25[0-5]))";
const COLOUR_CODE = new RegExp(`^(?:${PROMPT_COLOUR_PATTERN})$`);
/** Whether the whole text is one colour code a colour field takes. */
export function isColourCode(text: string): boolean {
  return COLOUR_CODE.test(text);
}
/** The keys of a prompt choice the client reads; others are ignored. schema.test.ts checks them against the schema. */
export const PROMPT_CHOICE_KEYS = ["value", "label", "fill", "options"] as const;
/** The most choices a prompt field may offer; schema.test.ts checks it against the schema. */
export const MAX_PROMPT_CHOICES = 64;
/** The most choices a multiple (checkbox list) prompt field may offer; schema.test.ts checks it. */
export const MAX_PROMPT_MULTI_CHOICES = 256;
/** The most fields a prompt may ask for; schema.test.ts checks it against the schema. */
export const MAX_PROMPT_FIELDS = 4;
/** The longest prompt field name; schema.test.ts checks it against the schema. */
export const MAX_PROMPT_NAME = 64;
/** The longest prompt label, placeholder or default; schema.test.ts checks it. */
export const MAX_PROMPT_TEXT = 128;
/** The most menu items a view may carry; schema.test.ts checks it against the schema. */
export const MAX_MENU_ITEMS = 32;
/** The keys of a badge span; schema.test.ts checks them against the schema. */
export const BADGE_SPAN_KEYS = ["text", "fg", "bg", "bold"] as const;

type Align = (typeof ALIGNS)[number];

/** One option of a prompt field that offers choices: the value sent and the label shown. */
interface PromptChoice {
  value: string;
  label: string;
  /** What a field with `default_from` starts on when this is picked; empty is allowed. */
  fill?: string;
  /** What a multiple field with `default_from` starts ticked on when this is picked (choice values). */
  fillTicks?: string[];
  /**
   * The multiple field's choice values to list while this is picked (core #1098); absent lists
   * them all, empty lists none.
   */
  options?: string[];
}

/** One input a prompt asks for before its link or menu item runs. */
export interface PromptField {
  name: string;
  label: string;
  placeholder?: string;
  default?: string;
  /** Whether the field must be filled; true unless the proxy sent `required: false`. */
  required: boolean;
  /** When present the field is a dropdown of these choices (unique values) and sends a value. */
  choices?: PromptChoice[];
  /** Start on the choice whose value is the shown tab's id; needs `choices`. */
  defaultSelectedTab?: boolean;
  /** The name of an earlier choices field whose pick (its fill, else its label) starts this text field. */
  defaultFrom?: string;
  /** A checkbox list: any number of the choices are ticked and each ticked value is sent. Last field only. */
  multiple?: true;
  /** The choice values a multiple field starts ticked on, from its list `default`. */
  defaultTicks?: string[];
  /** A colour picker: the value is one `@` colour code (core #1102); needs a colour default or `default_from`. */
  kind?: "colour";
}

export interface ViewLink {
  command: string;
  args?: string | string[];
  /** The full command line the link runs, for a tooltip; absent from an older proxy. */
  hint?: string;
  /** Fields to ask for before running; the typed values are appended to the args. */
  prompt?: PromptField[];
}

/**
 * An item a view adds to its window's menu: a link (with a command), or a display-only line
 * (without one), optionally shown as a toggle; or a submenu, which holds only a label and `items`.
 */
export interface ViewMenuItem {
  label: string;
  /** The leaf items of a submenu, one level only; a submenu carries no command, args, hint or checked. */
  items?: ViewMenuItem[];
  command?: string;
  args?: string | string[];
  hint?: string;
  prompt?: PromptField[];
  checked?: boolean;
  /** A leaf that acts on the plugin's own window instead of running a command; has no other field. */
  windowAction?: WindowAction;
}

/** A run of the title-bar badge: text with a palette colour and bold. */
export interface ViewBadgeSpan {
  text: string;
  fg: number | null;
  bg: number | null;
  bold: boolean;
}

export interface ViewSpan {
  text: string;
  fg: number | null;
  bg: number | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  link?: ViewLink;
  /** Text a click puts on the clipboard; never set together with `link`. */
  copy?: string;
  /** Hover text over the span; independent of `link` and `copy`. */
  tooltip?: string;
  /** End time in epoch seconds: the time left is shown in place of the text, which shows at the end. */
  countdown?: number;
  format?: CountdownFormat;
}

/** The latest countdown end the schema allows (the year 9999, in epoch seconds). */
const MAX_COUNTDOWN = 253402300799;

export interface ViewLine {
  spans: ViewSpan[];
  align: Align;
}

export interface TextNode {
  type: "text";
  lines: ViewLine[];
}

interface ViewColumn {
  id: string;
  header: ViewSpan[];
  align: Align;
  /** The column width in characters. */
  width?: number;
}

export interface ViewRow {
  cells: ViewSpan[][];
}

export interface TableNode {
  type: "table";
  columns: ViewColumn[];
  rows: ViewRow[];
  header?: ViewRow;
  footer?: ViewRow;
}

export interface ViewTab {
  id: string;
  /** The label's plain text: the spans joined, the label's text for a string label. */
  label: string;
  /** The label as drawn: one unstyled span for a string label. */
  spans: ViewSpan[];
  body: ViewNode[];
}

export interface TabsNode {
  type: "tabs";
  tabs: ViewTab[];
  /** The id of the tab the view asks to show; only ever the id of a kept tab. */
  selected?: string;
}

/** A collapsible section: a one-line summary that is always shown and a body shown when open. */
interface DetailsNode {
  type: "details";
  summary: ViewLine;
  body: ViewNode[];
  /** The initial state only; the user's toggling is the client's own. */
  open: boolean;
}

export type ViewNode = TextNode | TableNode | TabsNode | DetailsNode;

export interface View {
  title?: string;
  header: ViewLine[];
  /** The header is a fixed band this many rows tall; set only with a header, as a whole number >= 1. */
  headerRows?: number;
  footer: ViewLine[];
  body: ViewNode[];
  /** The body is centred as one block in the window's content area. */
  center?: boolean;
  /** The window's scroller stays pinned to the bottom of the view, as a log's does. */
  followEnd?: boolean;
  /** Items for the window's menu; an empty list means none. */
  menu?: ViewMenuItem[];
  /** Spans shown in the window's title bar; absent when the view has none worth showing. */
  badge?: ViewBadgeSpan[];
}

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function warn(message: string): void {
  console.warn(`view: ${message}`);
}

/** True when the value declares itself a version 1 view; anything else is not one. */
export function isView(value: unknown): boolean {
  return isRecord(value) && value["type"] === "view" && value["v"] === VIEW_VERSION;
}

function palette(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 255
    ? value
    : null;
}

/** The most code points a span's copy text may hold; schema.test.ts checks it against the schema. */
export const MAX_COPY_TEXT = 4096;

// Every control character but \n, as the schema's copy pattern does.
// eslint-disable-next-line no-control-regex
const COPY_CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/;

/** The most code points a span's tooltip may hold; schema.test.ts checks it against the schema. */
export const MAX_TOOLTIP_TEXT = 1024;

/** The tooltip of a span, or undefined when it is not a usable one. */
function parseTooltip(value: unknown): string | undefined {
  if (typeof value !== "string" || value === "" || COPY_CONTROL.test(value)) return undefined;
  return [...value].length <= MAX_TOOLTIP_TEXT ? value : undefined;
}

/** The copy text of a span, or undefined when it is not a usable one. */
function parseCopy(value: unknown): string | undefined {
  if (typeof value !== "string" || value === "" || COPY_CONTROL.test(value)) return undefined;
  return [...value].length <= MAX_COPY_TEXT ? value : undefined;
}

/** The longest hint the schema allows. */
const MAX_HINT = 1024;

function promptText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string" || value === "" || /[\r\n]/.test(value)) return undefined;
  return value.length <= max ? value : undefined;
}

/** A choice's fill: one line of 0 to MAX_PROMPT_TEXT characters; empty is allowed. */
function promptFill(value: unknown): string | undefined {
  if (typeof value !== "string" || /[\r\n]/.test(value)) return undefined;
  return value.length <= MAX_PROMPT_TEXT ? value : undefined;
}

/** A list of 0 to MAX_PROMPT_MULTI_CHOICES unique one-line texts, or undefined when it is not one. */
function promptList(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_PROMPT_MULTI_CHOICES) return undefined;
  const list: string[] = [];
  const seen = new Set<string>();
  for (const entry of value as unknown[]) {
    const text = promptText(entry, MAX_PROMPT_TEXT);
    if (text === undefined || seen.has(text)) return undefined;
    seen.add(text);
    list.push(text);
  }
  return list;
}

function parsePromptChoices(
  value: unknown,
  fallback: string | undefined,
  max: number,
): PromptChoice[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > max) return null;
  const choices: PromptChoice[] = [];
  const seen = new Set<string>();
  for (const entry of value as unknown[]) {
    if (!isRecord(entry)) return null;
    const choiceValue = promptText(entry["value"], MAX_PROMPT_TEXT);
    const label = promptText(entry["label"], MAX_PROMPT_TEXT);
    if (choiceValue === undefined || label === undefined || seen.has(choiceValue)) return null;
    const choice: PromptChoice = { value: choiceValue, label };
    const rawFill: unknown = entry["fill"];
    if (Array.isArray(rawFill)) {
      const ticks = promptList(rawFill);
      if (ticks === undefined) return null;
      choice.fillTicks = ticks;
    } else if (rawFill !== undefined) {
      const fill = promptFill(rawFill);
      if (fill === undefined) return null;
      choice.fill = fill;
    }
    const rawOptions: unknown = entry["options"];
    if (rawOptions !== undefined) {
      const options = promptList(rawOptions);
      if (options === undefined) return null;
      choice.options = options;
    }
    seen.add(choiceValue);
    choices.push(choice);
  }
  if (fallback !== undefined && !seen.has(fallback)) return null;
  return choices;
}

function parsePromptField(value: unknown): PromptField | null {
  if (!isRecord(value)) return null;
  const name = promptText(value["name"], MAX_PROMPT_NAME);
  const label = promptText(value["label"], MAX_PROMPT_TEXT);
  if (name === undefined || label === undefined) return null;
  const required = value["required"];
  if (required !== undefined && typeof required !== "boolean") return null;
  const rawKind: unknown = value["kind"];
  if (rawKind !== undefined && !(PROMPT_FIELD_KINDS as readonly unknown[]).includes(rawKind)) {
    return null;
  }
  const colour = rawKind === "colour";
  if (colour && (required === false || value["multiple"] !== undefined)) return null;
  if (colour && (value["choices"] !== undefined || value["default_selected_tab"] !== undefined)) {
    return null;
  }
  const flag = value["multiple"];
  if (flag !== undefined && (typeof flag !== "boolean" || value["choices"] === undefined)) {
    return null;
  }
  const multiple = flag === true;
  const field: PromptField = { name, label, required: required ?? true };
  if (value["placeholder"] !== undefined) {
    const text = promptText(value["placeholder"], MAX_PROMPT_TEXT);
    if (text === undefined) return null;
    field.placeholder = text;
  }
  const rawDefault: unknown = value["default"];
  if (rawDefault !== undefined && !multiple) {
    const text = promptText(rawDefault, MAX_PROMPT_TEXT);
    if (text === undefined) return null;
    field.default = text;
  }
  if (value["choices"] !== undefined) {
    const choices = parsePromptChoices(
      value["choices"],
      field.default,
      multiple ? MAX_PROMPT_MULTI_CHOICES : MAX_PROMPT_CHOICES,
    );
    if (choices === null) return null;
    field.choices = choices;
  }
  const byTab = value["default_selected_tab"];
  if (byTab !== undefined) {
    if (typeof byTab !== "boolean" || field.choices === undefined || multiple) return null;
    field.defaultSelectedTab = byTab;
  }
  if (multiple) {
    const ticks = rawDefault === undefined ? undefined : promptList(rawDefault);
    const values = new Set((field.choices ?? []).map((choice) => choice.value));
    if (rawDefault !== undefined) {
      if (ticks === undefined || ticks.some((tick) => !values.has(tick))) return null;
      if (value["default_from"] !== undefined) return null;
      field.defaultTicks = ticks;
    } else if (value["default_from"] === undefined) {
      return null;
    }
    field.multiple = true;
  }
  if (value["default_from"] !== undefined) {
    const from = promptText(value["default_from"], MAX_PROMPT_NAME);
    if (from === undefined || field.default !== undefined) return null;
    if (field.choices !== undefined && !multiple) return null;
    field.defaultFrom = from;
  }
  if (colour) {
    if (field.default === undefined && field.defaultFrom === undefined) return null;
    if (field.default !== undefined && !isColourCode(field.default)) return null;
    field.kind = "colour";
  }
  return field;
}

/** Whether the list fills of a source field's choices fit the fields that start from it (core prompt_fills). */
function fillsFit(fields: readonly PromptField[]): boolean {
  return fields.every((source, index) => {
    const choices = source.choices;
    if (choices === undefined) return true;
    const targets = fields.filter((other, at) => at > index && other.defaultFrom === source.name);
    const multi = targets.filter((target) => target.multiple === true);
    // A colour field takes a colour code from every pick, so every choice needs one as its fill.
    if (targets.some((target) => target.kind === "colour")) {
      if (!choices.every((choice) => choice.fill !== undefined && isColourCode(choice.fill))) {
        return false;
      }
    }
    const allowed = new Set(multi.flatMap((target) => (target.choices ?? []).map((c) => c.value)));
    return choices.every((choice) => {
      const text = targets.length > multi.length;
      const options = choice.options;
      // options is allowed only where a list fill is, names choice values of the multiple field,
      // and holds every fill entry (core #1098).
      if (options !== undefined) {
        if (multi.length === 0 || text || !options.every((entry) => allowed.has(entry))) {
          return false;
        }
        if (choice.fillTicks?.some((tick) => !options.includes(tick)) === true) return false;
      }
      if (choice.fillTicks !== undefined) {
        return multi.length > 0 && !text && choice.fillTicks.every((tick) => allowed.has(tick));
      }
      return !(multi.length > 0 && choice.fill !== undefined);
    });
  });
}

/**
 * The prompt of a link or leaf menu item, or null when it is not a usable one: 1 to
 * MAX_PROMPT_FIELDS fields, unique names, no required field after an optional one, a multiple
 * field only last, and list fills that fit the multiple field that uses them.
 */
export function parsePrompt(value: unknown): PromptField[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_PROMPT_FIELDS) return null;
  const fields: PromptField[] = [];
  const names = new Set<string>();
  const choiceNames = new Set<string>();
  let optional = false;
  for (const entry of value as unknown[]) {
    const field = parsePromptField(entry);
    if (field === null || names.has(field.name) || (optional && field.required)) return null;
    if (fields.some((earlier) => earlier.multiple === true)) return null;
    if (field.defaultFrom !== undefined && !choiceNames.has(field.defaultFrom)) return null;
    names.add(field.name);
    if (field.choices !== undefined) choiceNames.add(field.name);
    if (!field.required) optional = true;
    fields.push(field);
  }
  return fillsFit(fields) ? fields : null;
}

/**
 * The link of a span or menu item, or undefined when it is not a usable one: a prompt that is
 * present but malformed makes the whole link unusable rather than running it without input.
 */
export function parseLink(value: unknown): ViewLink | undefined {
  if (!isRecord(value)) return undefined;
  const command = value["command"];
  if (typeof command !== "string" || command === "") return undefined;
  const link: ViewLink = { command };
  const args = value["args"];
  if (typeof args === "string") link.args = args;
  else if (Array.isArray(args) && args.every((arg) => typeof arg === "string")) {
    link.args = [...(args as string[])];
  }
  const hint = value["hint"];
  if (typeof hint === "string" && hint !== "" && hint.length <= MAX_HINT && !/[\r\n]/.test(hint)) {
    link.hint = hint;
  }
  if (value["prompt"] !== undefined) {
    const prompt = parsePrompt(value["prompt"]);
    if (prompt === null) return undefined;
    link.prompt = prompt;
  }
  return link;
}

function parseWindowItem(value: Record<string, unknown>, label: string): ViewMenuItem | null {
  if (value["window_action"] === undefined) {
    warn("skipped a menu item with window_value but no window_action");
    return null;
  }
  if (["command", "args", "hint", "prompt", "checked"].some((key) => value[key] !== undefined)) {
    warn("skipped a window-action menu item that also carries command fields or checked");
    return null;
  }
  const windowAction = parseWindowAction(value["window_action"], value["window_value"]);
  if (windowAction === null) {
    warn("skipped a menu item with a window action that is not usable");
    return null;
  }
  return { label, windowAction };
}

function parseMenuItem(value: unknown, nested = false): ViewMenuItem | null {
  const label = isRecord(value) ? value["label"] : undefined;
  if (!isRecord(value) || typeof label !== "string" || label === "" || label.includes("\n")) {
    warn("skipped a menu item without a one-line label");
    return null;
  }
  if (Array.isArray(value["items"])) {
    if (value["window_action"] !== undefined || value["window_value"] !== undefined) {
      warn("skipped a submenu that carries a window action");
      return null;
    }
    if (nested) {
      warn("skipped a submenu inside a submenu: one level only");
      return null;
    }
    const children: ViewMenuItem[] = [];
    for (const entry of value["items"] as unknown[]) {
      const child = parseMenuItem(entry, true);
      if (child !== null) children.push(child);
    }
    if (children.length === 0) {
      warn("skipped a submenu without usable items");
      return null;
    }
    return { label, items: children };
  }
  if (value["window_action"] !== undefined || value["window_value"] !== undefined) {
    return parseWindowItem(value, label);
  }
  let item: ViewMenuItem;
  if (value["command"] === undefined) {
    if (value["args"] !== undefined) {
      warn("skipped a menu item with args but no command");
      return null;
    }
    item = { label };
  } else {
    const link = parseLink(value);
    if (link === undefined) {
      warn("skipped a menu item with a command that is not usable");
      return null;
    }
    item = { label, ...link };
  }
  const checked = value["checked"];
  if (typeof checked === "boolean") item.checked = checked;
  return item;
}

function parseBadgeSpan(value: unknown): ViewBadgeSpan | null {
  if (!isRecord(value)) {
    warn("skipped a badge span that is not an object");
    return null;
  }
  const text = value["text"];
  if (typeof text !== "string" || text.includes("\n")) {
    warn("skipped a badge span without one-line text");
    return null;
  }
  return { text, fg: palette(value["fg"]), bg: palette(value["bg"]), bold: value["bold"] === true };
}

function parseBadge(value: unknown[]): ViewBadgeSpan[] {
  const spans: ViewBadgeSpan[] = [];
  for (const entry of value) {
    const span = parseBadgeSpan(entry);
    if (span !== null) spans.push(span);
  }
  return spans;
}

/** The plain text of a badge, for a window's accessible name. */
export function badgeText(badge: readonly ViewBadgeSpan[]): string {
  return badge
    .map((span) => span.text)
    .join("")
    .trim();
}

function parseMenu(value: unknown[]): ViewMenuItem[] {
  const items: ViewMenuItem[] = [];
  // The cap counts the items inside submenus too, as the proxy's validation does.
  let total = 0;
  for (const entry of value) {
    const item = parseMenuItem(entry);
    if (item === null) continue;
    const size = item.items === undefined ? 1 : 1 + item.items.length;
    if (total + size > MAX_MENU_ITEMS) {
      warn(`skipped menu items past the first ${String(MAX_MENU_ITEMS)}`);
      break;
    }
    total += size;
    items.push(item);
  }
  return items;
}

function parseSpan(value: unknown): ViewSpan | null {
  if (!isRecord(value) || typeof value["text"] !== "string") {
    warn("skipped a span without text");
    return null;
  }
  const span: ViewSpan = {
    text: value["text"],
    fg: palette(value["fg"]),
    bg: palette(value["bg"]),
    bold: value["bold"] === true,
    italic: value["italic"] === true,
    underline: value["underline"] === true,
  };
  const link = parseLink(value["link"]);
  if (link !== undefined) span.link = link;
  else {
    const copy = parseCopy(value["copy"]);
    if (copy !== undefined) span.copy = copy;
  }
  const tooltip = parseTooltip(value["tooltip"]);
  if (tooltip !== undefined) span.tooltip = tooltip;
  const countdown = value["countdown"];
  if (
    typeof countdown === "number" &&
    Number.isFinite(countdown) &&
    countdown >= 0 &&
    countdown <= MAX_COUNTDOWN
  ) {
    span.countdown = countdown;
    const format = value["format"];
    if (COUNTDOWN_FORMATS.includes(format as CountdownFormat)) {
      span.format = format as CountdownFormat;
    }
  }
  return span;
}

function parseSpans(value: unknown): ViewSpan[] {
  if (!Array.isArray(value)) return [];
  const spans: ViewSpan[] = [];
  for (const item of value) {
    const span = parseSpan(item);
    if (span !== null) spans.push(span);
  }
  return spans;
}

function parseAlign(value: unknown): Align {
  return ALIGNS.find((align) => align === value) ?? "left";
}

function parseLine(value: unknown): ViewLine | null {
  if (!isRecord(value)) {
    warn("skipped a line that is not an object");
    return null;
  }
  return { spans: parseSpans(value["spans"]), align: parseAlign(value["align"]) };
}

function parseLines(value: unknown): ViewLine[] {
  if (!Array.isArray(value)) return [];
  const lines: ViewLine[] = [];
  for (const item of value) {
    const line = parseLine(item);
    if (line !== null) lines.push(line);
  }
  return lines;
}

function parseText(value: Fields): TextNode {
  return { type: "text", lines: parseLines(value["lines"]) };
}

function parseColumn(value: unknown): ViewColumn | null {
  if (!isRecord(value) || typeof value["id"] !== "string") {
    warn("skipped a column without an id");
    return null;
  }
  const column: ViewColumn = {
    id: value["id"],
    header: parseSpans(value["header"]),
    align: parseAlign(value["align"]),
  };
  const width = value["width"];
  if (typeof width === "number" && Number.isInteger(width) && width >= 1 && width <= 1000) {
    column.width = width;
  }
  return column;
}

function parseRow(value: unknown): ViewRow | null {
  if (!isRecord(value) || !Array.isArray(value["cells"])) {
    warn("skipped a row without cells");
    return null;
  }
  return { cells: (value["cells"] as unknown[]).map((cell) => parseSpans(cell)) };
}

function parseTable(value: Fields): TableNode | null {
  if (!Array.isArray(value["columns"]) || !Array.isArray(value["rows"])) {
    warn("skipped a table without columns and rows");
    return null;
  }
  const columns: ViewColumn[] = [];
  for (const item of value["columns"] as unknown[]) {
    const column = parseColumn(item);
    if (column !== null) columns.push(column);
  }
  const rows: ViewRow[] = [];
  for (const item of value["rows"] as unknown[]) {
    const row = parseRow(item);
    if (row !== null) rows.push(row);
  }
  const table: TableNode = { type: "table", columns, rows };
  const header = value["header"] === undefined ? null : parseRow(value["header"]);
  if (header !== null) table.header = header;
  const footer = value["footer"] === undefined ? null : parseRow(value["footer"]);
  if (footer !== null) table.footer = footer;
  return table;
}

/** The plain text of spans, joined. */
export function spansText(spans: readonly ViewSpan[]): string {
  return spans.map((span) => span.text).join("");
}

/** The label spans of a tab: a non-empty string is one unstyled span, a span list is parsed. */
function parseTabLabel(value: unknown): ViewSpan[] {
  if (typeof value === "string") {
    return value === ""
      ? []
      : [{ text: value, fg: null, bg: null, bold: false, italic: false, underline: false }];
  }
  return parseSpans(value);
}

function parseTab(value: unknown): ViewTab | null {
  if (!isRecord(value) || typeof value["id"] !== "string") {
    warn("skipped a tab without an id and a label");
    return null;
  }
  const spans = parseTabLabel(value["label"]);
  const label = spansText(spans);
  if (label === "") {
    warn("skipped a tab without an id and a label");
    return null;
  }
  return { id: value["id"], label, spans, body: parseNodes(value["body"]) };
}

function parseTabs(value: Fields): TabsNode | null {
  if (!Array.isArray(value["tabs"])) {
    warn("skipped a tabs node without tabs");
    return null;
  }
  const tabs: ViewTab[] = [];
  for (const item of value["tabs"] as unknown[]) {
    const tab = parseTab(item);
    if (tab === null) continue;
    if (tabs.some((kept) => kept.id === tab.id)) {
      warn(`skipped a tab whose id ${tab.id} is already used`);
      continue;
    }
    tabs.push(tab);
  }
  const node: TabsNode = { type: "tabs", tabs };
  const selected = value["selected"];
  if (typeof selected === "string" && tabs.some((tab) => tab.id === selected)) {
    node.selected = selected;
  }
  return node;
}

function parseDetails(value: Fields): DetailsNode | null {
  const summary = isRecord(value["summary"]) ? parseLine(value["summary"]) : null;
  if (summary === null) {
    warn("skipped a details node without a summary");
    return null;
  }
  return {
    type: "details",
    summary,
    body: parseNodes(value["body"]),
    open: value["open"] === true,
  };
}

function parseNode(value: unknown): ViewNode | null {
  if (!isRecord(value)) {
    warn("skipped a node that is not an object");
    return null;
  }
  const type = NODE_TYPES.find((known) => known === value["type"]);
  if (type === undefined) {
    warn(`skipped a node of unknown type ${String(value["type"])}`);
    return null;
  }
  if (type === "text") return parseText(value);
  if (type === "table") return parseTable(value);
  if (type === "tabs") return parseTabs(value);
  return parseDetails(value);
}

function parseNodes(value: unknown): ViewNode[] {
  if (!Array.isArray(value)) return [];
  const nodes: ViewNode[] = [];
  for (const item of value) {
    const node = parseNode(item);
    if (node !== null) nodes.push(node);
  }
  return nodes;
}

/** The typed view for a raw value, or null when it is not a version 1 view. */
export function parseView(value: unknown): View | null {
  if (!isRecord(value) || !isView(value)) return null;
  const view: View = {
    header: parseLines(value["header"]),
    footer: parseLines(value["footer"]),
    body: parseNodes(value["body"]),
  };
  if (typeof value["title"] === "string" && value["title"] !== "") view.title = value["title"];
  if (value["center"] === true) view.center = true;
  if (value["follow_end"] === true) view.followEnd = true;
  const rows = value["header_rows"];
  if (
    Array.isArray(value["header"]) &&
    typeof rows === "number" &&
    Number.isSafeInteger(rows) &&
    rows >= 1
  ) {
    view.headerRows = rows;
  }
  if (Array.isArray(value["menu"])) view.menu = parseMenu(value["menu"] as unknown[]);
  if (Array.isArray(value["badge"])) {
    const badge = parseBadge(value["badge"] as unknown[]);
    if (badge.length > 0) view.badge = badge;
  }
  return view;
}

/** The CSS classes of a span: its palette colours, bold, italic and underline. */
export function viewSpanClass(span: ViewSpan): string {
  const classes: string[] = [];
  if (span.fg !== null) classes.push(`fg-${span.fg}`);
  if (span.bg !== null) classes.push(`bg-${span.bg}`);
  if (span.bold) classes.push("bold");
  if (span.italic) classes.push("italic");
  if (span.underline) classes.push("underline");
  return classes.join(" ");
}

/**
 * The window tabs a view asks for: its tabs (id and label) with their bodies, and the id it asks
 * to show, when its whole body is one tabs node with at least one tab and no two the same label,
 * else null. Any other tabs node is drawn inside the content, because the window's tab bar is one
 * level deep and holds one set of names.
 */
export function windowTabs(view: View): {
  tabs: WindowTab[];
  labels: string[];
  bodies: ViewNode[][];
  selected?: string;
} | null {
  const [only, ...rest] = view.body;
  if (only?.type !== "tabs" || rest.length > 0 || only.tabs.length === 0) return null;
  const labels = only.tabs.map((tab) => tab.label);
  if (new Set(labels).size !== labels.length) return null;
  const found = {
    tabs: only.tabs.map((tab) => ({ id: tab.id, label: tab.label, spans: tab.spans })),
    labels,
    bodies: only.tabs.map((tab) => tab.body),
  };
  return only.selected === undefined ? found : { ...found, selected: only.selected };
}

/**
 * Whether a view body holds a details node at the top level or in a tabs panel. A details body is
 * not searched: its own indent already makes room for the marker (#161).
 */
export function hasDetails(nodes: readonly ViewNode[]): boolean {
  return nodes.some(
    (node) =>
      node.type === "details" ||
      (node.type === "tabs" && node.tabs.some((t) => hasDetails(t.body))),
  );
}

/** Set a column's width in characters through CSSOM, which a strict `style-src` allows. */
export function applyWidth(element: HTMLElement, width: number | undefined): void {
  if (width === undefined) element.style.removeProperty("width");
  else element.style.setProperty("width", `${width}ch`);
}

/** Set the header band's row count as a custom property through CSSOM, which a strict `style-src` allows. */
export function applyHeaderRows(element: HTMLElement, rows: number): void {
  element.style.setProperty("--view-header-rows", String(rows));
}
