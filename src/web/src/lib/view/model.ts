// Structured views: what a data provider can send instead of plain data (core ADR-0028, schema
// view-v1.schema.json). `parseView` turns the raw value into typed nodes and keeps what is well
// formed: an unknown or malformed part is skipped with a console warning, so one bad part never
// costs the window the parts that are fine.

import { COUNTDOWN_FORMATS, type CountdownFormat } from "../windows/countdown";

/** The view format version this client renders; schema.test.ts checks it against the schema. */
export const VIEW_VERSION = 1;
/** The body node types this client renders; schema.test.ts checks them against the schema. */
export const NODE_TYPES = ["text", "table", "tabs"] as const;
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
  "countdown",
  "format",
] as const;

/** The keys of a view menu item; schema.test.ts checks them against the schema. */
export const MENU_ITEM_KEYS = ["label", "command", "args", "checked"] as const;
/** The most menu items a view may carry; schema.test.ts checks it against the schema. */
export const MAX_MENU_ITEMS = 32;

type Align = (typeof ALIGNS)[number];

export interface ViewLink {
  command: string;
  args?: string | string[];
}

/** An item a view adds to its window's menu: a link, optionally shown as a toggle. */
interface ViewMenuItem extends ViewLink {
  label: string;
  checked?: boolean;
}

export interface ViewSpan {
  text: string;
  fg: number | null;
  bg: number | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  link?: ViewLink;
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
  label: string;
  body: ViewNode[];
}

export interface TabsNode {
  type: "tabs";
  tabs: ViewTab[];
}

export type ViewNode = TextNode | TableNode | TabsNode;

export interface View {
  title?: string;
  header: ViewLine[];
  footer: ViewLine[];
  body: ViewNode[];
  /** The body is centred as one block in the window's content area. */
  center?: boolean;
  /** Items for the window's menu; an empty list means none. */
  menu?: ViewMenuItem[];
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

/** The link of a span or menu item, or undefined when it is not a usable one. */
export function parseLink(value: unknown): ViewLink | undefined {
  if (!isRecord(value)) return undefined;
  const command = value["command"];
  if (typeof command !== "string" || command === "") return undefined;
  const args = value["args"];
  if (typeof args === "string") return { command, args };
  if (Array.isArray(args) && args.every((arg) => typeof arg === "string")) {
    return { command, args: [...(args as string[])] };
  }
  return { command };
}

function parseMenuItem(value: unknown): ViewMenuItem | null {
  const label = isRecord(value) ? value["label"] : undefined;
  const link = parseLink(value);
  if (typeof label !== "string" || label === "" || label.includes("\n") || link === undefined) {
    warn("skipped a menu item without a one-line label and a command");
    return null;
  }
  const item: ViewMenuItem = { label, ...link };
  const checked = (value as Fields)["checked"];
  if (typeof checked === "boolean") item.checked = checked;
  return item;
}

function parseMenu(value: unknown[]): ViewMenuItem[] {
  const items: ViewMenuItem[] = [];
  for (const entry of value) {
    const item = parseMenuItem(entry);
    if (item === null) continue;
    if (items.length >= MAX_MENU_ITEMS) {
      warn(`skipped menu items past the first ${String(MAX_MENU_ITEMS)}`);
      break;
    }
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

function parseTab(value: unknown): ViewTab | null {
  if (
    !isRecord(value) ||
    typeof value["id"] !== "string" ||
    typeof value["label"] !== "string" ||
    value["label"] === ""
  ) {
    warn("skipped a tab without an id and a label");
    return null;
  }
  return { id: value["id"], label: value["label"], body: parseNodes(value["body"]) };
}

function parseTabs(value: Fields): TabsNode | null {
  if (!Array.isArray(value["tabs"])) {
    warn("skipped a tabs node without tabs");
    return null;
  }
  const tabs: ViewTab[] = [];
  for (const item of value["tabs"] as unknown[]) {
    const tab = parseTab(item);
    if (tab !== null) tabs.push(tab);
  }
  return { type: "tabs", tabs };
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
  return parseTabs(value);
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
  if (Array.isArray(value["menu"])) view.menu = parseMenu(value["menu"] as unknown[]);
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
 * The window tabs a view asks for: the labels of its tabs when its whole body is one tabs node
 * with at least one tab and no two the same label, else null. Any other tabs node is drawn inside
 * the content, because the window's tab bar is one level deep and holds one set of names.
 */
export function windowTabs(view: View): { labels: string[]; bodies: ViewNode[][] } | null {
  const [only, ...rest] = view.body;
  if (only?.type !== "tabs" || rest.length > 0 || only.tabs.length === 0) return null;
  const labels = only.tabs.map((tab) => tab.label);
  if (new Set(labels).size !== labels.length) return null;
  return { labels, bodies: only.tabs.map((tab) => tab.body) };
}

/** Set a column's width in characters through CSSOM, which a strict `style-src` allows. */
export function applyWidth(element: HTMLElement, width: number | undefined): void {
  if (width === undefined) element.style.removeProperty("width");
  else element.style.setProperty("width", `${width}ch`);
}
