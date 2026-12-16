/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BADGE_SPAN_KEYS,
  MAX_MENU_ITEMS,
  MAX_PROMPT_CHOICES,
  MAX_PROMPT_FIELDS,
  MAX_PROMPT_MULTI_CHOICES,
  MAX_PROMPT_NAME,
  MAX_PROMPT_TEXT,
  MAX_TOOLTIP_TEXT,
  applyHeaderRows,
  applyWidth,
  badgeText,
  hasDetails,
  isView,
  parseLink,
  parsePrompt,
  parseView,
  viewSpanClass,
  spansText,
  windowTabs,
  type TableNode,
  type TabsNode,
  type TextNode,
  type View,
  type ViewSpan,
} from "./model";

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
});

const span = (text: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  text,
  fg: null,
  bg: null,
  bold: false,
  ...extra,
});

const text = (...lines: string[]): Record<string, unknown> => ({
  type: "text",
  lines: lines.map((line) => ({ spans: [span(line)] })),
});

const view = (body: unknown[], extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  v: 1,
  type: "view",
  body,
  ...extra,
});

const tab = (label: string, body: unknown[] = []): Record<string, unknown> => ({
  type: "tab",
  id: label.toLowerCase(),
  label,
  body,
});

function parsed(value: unknown): View {
  const result = parseView(value);
  if (result === null) throw new Error("not a view");
  return result;
}

describe("isView", () => {
  it("accepts a version 1 view", () => {
    expect(isView(view([]))).toBe(true);
  });

  it.each([
    ["null", null],
    ["a string", "view"],
    ["an array", [1]],
    ["another type", { v: 1, type: "table", body: [] }],
    ["another version", { v: 2, type: "view", body: [] }],
    ["no version", { type: "view", body: [] }],
  ])("refuses %s", (_name, value) => {
    expect(isView(value)).toBe(false);
  });
});

describe("parseView", () => {
  it("is null for anything that is not a view", () => {
    expect(parseView({ hp: 1 })).toBeNull();
    expect(parseView(null)).toBeNull();
  });

  it("keeps the title, header, footer and body", () => {
    const result = parsed(
      view([text("a")], { title: "T", header: [{ spans: [span("h")] }], footer: [] }),
    );
    expect(result.title).toBe("T");
    expect(result.header).toHaveLength(1);
    expect(result.footer).toEqual([]);
    expect(result.body).toHaveLength(1);
  });

  it("has no title when it is missing, empty or not a string", () => {
    expect(parsed(view([])).title).toBeUndefined();
    expect(parsed(view([], { title: "" })).title).toBeUndefined();
    expect(parsed(view([], { title: 5 })).title).toBeUndefined();
  });

  it("keeps center only when it is exactly true", () => {
    expect(parsed(view([], { center: true })).center).toBe(true);
    expect(parsed(view([])).center).toBeUndefined();
    expect(parsed(view([], { center: false })).center).toBeUndefined();
    expect(parsed(view([], { center: "yes" })).center).toBeUndefined();
  });

  it("keeps follow_end only when it is exactly true", () => {
    expect(parsed(view([], { follow_end: true })).followEnd).toBe(true);
    expect(parsed(view([])).followEnd).toBeUndefined();
    expect(parsed(view([], { follow_end: false })).followEnd).toBeUndefined();
    expect(parsed(view([], { follow_end: "yes" })).followEnd).toBeUndefined();
  });

  it("treats a body, header or footer that is not a list as empty", () => {
    const result = parsed({ v: 1, type: "view", body: "x", header: 1, footer: {} });
    expect(result.body).toEqual([]);
    expect(result.header).toEqual([]);
    expect(result.footer).toEqual([]);
  });

  it("reads span styles and keeps the palette indexes", () => {
    const result = parsed(
      view([
        {
          type: "text",
          lines: [
            {
              spans: [
                span("a", { fg: 10, bg: 255, bold: true, italic: true, underline: true }),
                span("b", { fg: 256, bg: -1 }),
                span("c", { fg: 1.5, bg: "red" }),
              ],
            },
          ],
        },
      ]),
    );
    const spans = (result.body[0] as TextNode).lines[0]?.spans ?? [];
    expect(spans[0]).toEqual({
      text: "a",
      fg: 10,
      bg: 255,
      bold: true,
      italic: true,
      underline: true,
    });
    expect(spans[1]).toMatchObject({ fg: null, bg: null, italic: false });
    expect(spans[2]).toMatchObject({ fg: null, bg: null });
  });

  it("skips a span with no text, with one warning", () => {
    const result = parsed(
      view([
        {
          type: "text",
          lines: [{ spans: [{ fg: 1 }, "x", span("kept")] }],
        },
      ]),
    );
    expect((result.body[0] as TextNode).lines[0]?.spans.map((s) => s.text)).toEqual(["kept"]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("treats spans that are not a list as empty", () => {
    const result = parsed(view([{ type: "text", lines: [{ spans: "x" }, { spans: [] }] }]));
    expect((result.body[0] as TextNode).lines.map((l) => l.spans)).toEqual([[], []]);
  });

  it("reads the line alignment and falls back to left", () => {
    const result = parsed(
      view([
        {
          type: "text",
          lines: [
            { spans: [], align: "center" },
            { spans: [], align: "right" },
            { spans: [], align: "justify" },
            { spans: [] },
          ],
        },
      ]),
    );
    expect((result.body[0] as TextNode).lines.map((l) => l.align)).toEqual([
      "center",
      "right",
      "left",
      "left",
    ]);
  });

  it("skips a line that is not an object, and text without lines is empty", () => {
    const result = parsed(view([{ type: "text", lines: [3, { spans: [] }] }, { type: "text" }]));
    expect((result.body[0] as TextNode).lines).toHaveLength(1);
    expect((result.body[1] as TextNode).lines).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("reads a link and drops a bad one but keeps its text", () => {
    const result = parsed(
      view([
        {
          type: "text",
          lines: [
            {
              spans: [
                span("one", { link: { command: "go", args: "north" } }),
                span("two", { link: { command: "go", args: ["a", "b"] } }),
                span("three", { link: { command: "go" } }),
                span("four", { link: { command: "go", args: [1] } }),
                span("five", { link: { command: "" } }),
                span("six", { link: "go" }),
                span("seven", { link: { args: "x" } }),
              ],
            },
          ],
        },
      ]),
    );
    const spans = (result.body[0] as TextNode).lines[0]?.spans ?? [];
    expect(spans.map((s) => s.link)).toEqual([
      { command: "go", args: "north" },
      { command: "go", args: ["a", "b"] },
      { command: "go" },
      { command: "go" },
      undefined,
      undefined,
      undefined,
    ]);
    expect(spans.map((s) => s.text)).toHaveLength(7);
  });

  it("keeps a countdown that is a finite number in range, with its format", () => {
    const result = parsed(
      view([
        {
          type: "text",
          lines: [
            {
              spans: [
                span("a", { countdown: 1780000000 }),
                span("b", { countdown: 12.5, format: "mm:ss" }),
                span("c", { countdown: 0, format: "h:mm:ss" }),
                span("d", { countdown: 253402300799, format: "auto" }),
              ],
            },
          ],
        },
      ]),
    );
    const spans = (result.body[0] as TextNode).lines[0]?.spans ?? [];
    expect(spans.map((s) => s.countdown)).toEqual([1780000000, 12.5, 0, 253402300799]);
    expect(spans.map((s) => s.format)).toEqual([undefined, "mm:ss", "h:mm:ss", "auto"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("drops a bad countdown or format silently and keeps the text", () => {
    const result = parsed(
      view([
        {
          type: "text",
          lines: [
            {
              spans: [
                span("a", { countdown: -1, format: "mm:ss" }),
                span("b", { countdown: 253402300800 }),
                span("c", { countdown: Infinity }),
                span("d", { countdown: NaN }),
                span("e", { countdown: "5" }),
                span("f", { countdown: 5, format: "hh" }),
                span("g", { format: "mm:ss" }),
              ],
            },
          ],
        },
      ]),
    );
    const spans = (result.body[0] as TextNode).lines[0]?.spans ?? [];
    expect(spans.map((s) => s.countdown)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      5,
      undefined,
    ]);
    expect(spans.map((s) => s.format)).toEqual(Array<undefined>(7).fill(undefined));
    expect(spans.map((s) => s.text)).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("reads a table: columns, widths, rows, header and footer", () => {
    const table = parsed(
      view([
        {
          type: "table",
          columns: [
            { id: "a", header: [span("A")], align: "right", width: 8 },
            { id: "b", header: [span("B")], width: 0 },
            { id: "c", header: [span("C")], width: 1.5 },
            { id: "d", header: "x", align: "bad", width: 1001 },
          ],
          rows: [{ type: "row", cells: [[span("1")], [span("2")]] }],
          header: { type: "row", cells: [[span("h")]] },
          footer: { type: "row", cells: [] },
        },
      ]),
    ).body[0] as TableNode;
    expect(table.columns.map((c) => c.width)).toEqual([8, undefined, undefined, undefined]);
    expect(table.columns.map((c) => c.align)).toEqual(["right", "left", "left", "left"]);
    expect(table.columns[3]?.header).toEqual([]);
    expect(table.rows[0]?.cells).toHaveLength(2);
    expect(table.header?.cells).toHaveLength(1);
    expect(table.footer?.cells).toEqual([]);
  });

  it("skips a column, row, header or footer that is malformed", () => {
    const table = parsed(
      view([
        {
          type: "table",
          columns: [{ header: [] }, 4, { id: "a", header: [] }],
          rows: [{ type: "row" }, { type: "row", cells: [] }],
          header: 7,
          footer: { type: "row" },
        },
      ]),
    ).body[0] as TableNode;
    expect(table.columns.map((c) => c.id)).toEqual(["a"]);
    expect(table.rows).toHaveLength(1);
    expect(table.header).toBeUndefined();
    expect(table.footer).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it("skips a table with no columns or rows lists", () => {
    const result = parsed(
      view([
        { type: "table", columns: [] },
        { type: "table", rows: [] },
      ]),
    );
    expect(result.body).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("reads tabs and their bodies, skipping a bad tab", () => {
    const tabs = parsed(
      view([
        {
          type: "tabs",
          tabs: [
            tab("One", [text("x")]),
            { type: "tab", id: "no-label", body: [] },
            { type: "tab", id: "empty", label: "", body: [] },
            "x",
            { type: "tab", id: "nobody", label: "Two" },
          ],
        },
      ]),
    ).body[0] as TabsNode;
    expect(tabs.tabs.map((t) => t.label)).toEqual(["One", "Two"]);
    expect(tabs.tabs[0]?.body).toHaveLength(1);
    expect(tabs.tabs[1]?.body).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it("skips tabs that is not a list", () => {
    expect(parsed(view([{ type: "tabs" }])).body).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("skips an unknown node with one warning and keeps its neighbours", () => {
    const result = parsed(view([text("a"), { type: "chart", data: [] }, text("b")]));
    expect(result.body.map((n) => n.type)).toEqual(["text", "text"]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("chart");
  });

  it("skips a node that is not an object and one with no type", () => {
    const result = parsed(view(["x", {}, text("a")]));
    expect(result.body).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("skips unknown nodes inside a tab", () => {
    const tabs = parsed(view([{ type: "tabs", tabs: [tab("One", [{ type: "x" }, text("k")])] }]))
      .body[0] as TabsNode;
    expect(tabs.tabs[0]?.body).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("viewSpanClass", () => {
  const base: ViewSpan = {
    text: "x",
    fg: null,
    bg: null,
    bold: false,
    italic: false,
    underline: false,
  };

  it("is empty for a plain span", () => {
    expect(viewSpanClass(base)).toBe("");
  });

  it("lists every style the span has", () => {
    expect(
      viewSpanClass({ ...base, fg: 10, bg: 4, bold: true, italic: true, underline: true }),
    ).toBe("fg-10 bg-4 bold italic underline");
  });
});

describe("tab labels and selected", () => {
  const labelSpans = [span("Quest: ", { fg: 10 }), span("12m", { fg: 11, bold: true })];
  const tabsOf = (tabs: unknown[], extra: Record<string, unknown> = {}): TabsNode =>
    parsed(view([{ type: "tabs", tabs, ...extra }])).body[0] as TabsNode;

  it("reads a span label with its colours and joins its text", () => {
    const [first] = tabsOf([{ type: "tab", id: "q", label: labelSpans, body: [] }]).tabs;
    expect(first?.label).toBe("Quest: 12m");
    expect(first?.spans.map((s) => s.fg)).toEqual([10, 11]);
    expect(first?.spans[1]?.bold).toBe(true);
  });

  it("reads a string label as one unstyled span", () => {
    const [first] = tabsOf([{ type: "tab", id: "a", label: "Alpha", body: [] }]).tabs;
    expect(first?.label).toBe("Alpha");
    expect(first?.spans).toEqual([
      { text: "Alpha", fg: null, bg: null, bold: false, italic: false, underline: false },
    ]);
  });

  it("skips a tab whose label has no spans or only empty text, with a warning", () => {
    const result = tabsOf([
      { type: "tab", id: "a", label: [], body: [] },
      { type: "tab", id: "b", label: [span("")], body: [] },
      { type: "tab", id: "c", label: "C", body: [] },
    ]);
    expect(result.tabs.map((t) => t.id)).toEqual(["c"]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("skips a tab whose id is already used, with a warning", () => {
    const result = tabsOf([
      { type: "tab", id: "a", label: "One", body: [text("first")] },
      { type: "tab", id: "a", label: "Two", body: [text("second")] },
    ]);
    expect(result.tabs.map((t) => t.label)).toEqual(["One"]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("keeps a selected id that names a kept tab", () => {
    expect(tabsOf([tab("One"), tab("Two")], { selected: "two" }).selected).toBe("two");
  });

  it("drops a selected id that names no kept tab, or is not a string, silently", () => {
    expect(tabsOf([tab("One")], { selected: "gone" }).selected).toBeUndefined();
    expect(tabsOf([tab("One")], { selected: 1 }).selected).toBeUndefined();
    expect(tabsOf([tab("One")]).selected).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it("leaves a view with string labels and no selected as it was", () => {
    const result = tabsOf([tab("One"), tab("Two")]);
    expect(result.tabs.map((t) => [t.id, t.label])).toEqual([
      ["one", "One"],
      ["two", "Two"],
    ]);
    expect("selected" in result).toBe(false);
  });

  it("joins span text", () => {
    expect(spansText([])).toBe("");
    const [first] = tabsOf([{ type: "tab", id: "q", label: labelSpans, body: [] }]).tabs;
    expect(spansText(first?.spans ?? [])).toBe("Quest: 12m");
  });
});

describe("windowTabs tabs and selected", () => {
  it("carries each tab's id and label, and the selected id only when there is one", () => {
    const result = windowTabs(
      parsed(view([{ type: "tabs", selected: "b", tabs: [tab("A", [text("1")]), tab("B")] }])),
    );
    expect(result?.tabs.map((t) => [t.id, t.label])).toEqual([
      ["a", "A"],
      ["b", "B"],
    ]);
    expect(result?.selected).toBe("b");
    const plain = windowTabs(parsed(view([{ type: "tabs", tabs: [tab("A")] }])));
    expect(plain).not.toBeNull();
    expect(plain !== null && "selected" in plain).toBe(false);
  });
});

describe("windowTabs", () => {
  it("is the labels and bodies of a body that is one tabs node", () => {
    const result = windowTabs(
      parsed(view([{ type: "tabs", tabs: [tab("A", [text("1")]), tab("B")] }])),
    );
    expect(result?.labels).toEqual(["A", "B"]);
    expect(result?.bodies.map((b) => b.length)).toEqual([1, 0]);
  });

  it("is null for tabs next to other nodes, a plain body, no tabs and repeated labels", () => {
    expect(windowTabs(parsed(view([{ type: "tabs", tabs: [tab("A")] }, text("x")])))).toBeNull();
    expect(windowTabs(parsed(view([text("x")])))).toBeNull();
    expect(windowTabs(parsed(view([])))).toBeNull();
    expect(windowTabs(parsed(view([{ type: "tabs", tabs: [] }])))).toBeNull();
    expect(
      windowTabs(
        parsed(
          view([
            {
              type: "tabs",
              tabs: [
                { ...tab("A"), id: "a1" },
                { ...tab("A"), id: "a2" },
              ],
            },
          ]),
        ),
      ),
    ).toBeNull();
  });
});

describe("applyWidth", () => {
  it("writes the width in characters through CSSOM and removes it", () => {
    const col = document.createElement("col");
    applyWidth(col, 8);
    expect(col.style.width).toBe("8ch");
    applyWidth(col, undefined);
    expect(col.style.width).toBe("");
    expect(col.getAttribute("style") ?? "").toBe("");
  });
});

describe("parseView menu", () => {
  const entry = (label: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    label,
    command: "demo:run",
    ...extra,
  });

  it("has no menu when the view carries none", () => {
    expect(parsed(view([])).menu).toBeUndefined();
    expect(parsed(view([], { menu: "nope" })).menu).toBeUndefined();
  });

  it("keeps a well-formed item with its args and checked state", () => {
    const result = parsed(
      view([], {
        menu: [entry("One", { args: ["a", "b"], checked: true }), entry("Two", { args: "x" })],
      }),
    );
    expect(result.menu).toEqual([
      { label: "One", command: "demo:run", args: ["a", "b"], checked: true },
      { label: "Two", command: "demo:run", args: "x" },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps an empty list as an empty menu", () => {
    expect(parsed(view([], { menu: [] })).menu).toEqual([]);
  });

  it("skips items without a one-line label or a command, with a warning each", () => {
    const result = parsed(
      view([], {
        menu: [
          entry(""),
          entry("two\nlines"),
          { command: "demo:run" },
          { label: "Empty command", command: "" },
          "text",
          entry("Fine"),
        ],
      }),
    );
    expect(result.menu).toEqual([{ label: "Fine", command: "demo:run" }]);
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it("drops a checked value that is not a boolean", () => {
    const result = parsed(view([], { menu: [entry("A", { checked: "yes" })] }));
    expect(result.menu).toEqual([{ label: "A", command: "demo:run" }]);
  });

  it("keeps at most the first 32 items, with one warning", () => {
    const menu = Array.from({ length: MAX_MENU_ITEMS + 5 }, (_, at) => entry(`Item ${String(at)}`));
    const result = parsed(view([], { menu }));
    expect(result.menu).toHaveLength(MAX_MENU_ITEMS);
    expect(result.menu?.at(-1)?.label).toBe(`Item ${String(MAX_MENU_ITEMS - 1)}`);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("parseView submenus", () => {
  const leaf = (label: string): Record<string, unknown> => ({ label, command: "demo:run" });

  it("parses a submenu with leaf children, ignoring leaf keys on the submenu itself", () => {
    const result = parsed(
      view([], {
        menu: [
          {
            label: "Stamps",
            command: "ignored",
            args: "x",
            hint: "h",
            checked: true,
            items: [
              leaf("A"),
              { label: "B", checked: true },
              { label: "C", command: "c", args: ["1"] },
            ],
          },
        ],
      }),
    );
    expect(result.menu).toEqual([
      {
        label: "Stamps",
        items: [
          { label: "A", command: "demo:run" },
          { label: "B", checked: true },
          { label: "C", command: "c", args: ["1"] },
        ],
      },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("skips a submenu inside a submenu, with a warning", () => {
    const result = parsed(
      view([], {
        menu: [{ label: "S", items: [leaf("A"), { label: "Deep", items: [leaf("X")] }] }],
      }),
    );
    expect(result.menu).toEqual([{ label: "S", items: [{ label: "A", command: "demo:run" }] }]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("skips an empty submenu, or one with no usable children, with a warning", () => {
    const result = parsed(
      view([], {
        menu: [
          { label: "Empty", items: [] },
          { label: "Bad", items: [{ label: "" }] },
          leaf("Fine"),
        ],
      }),
    );
    expect(result.menu).toEqual([{ label: "Fine", command: "demo:run" }]);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it("treats items that is not an array as a plain item", () => {
    const result = parsed(view([], { menu: [{ label: "P", command: "demo:run", items: "x" }] }));
    expect(result.menu).toEqual([{ label: "P", command: "demo:run" }]);
  });

  it("counts the items inside submenus toward the total cap", () => {
    const children = Array.from({ length: 10 }, (_, at) => leaf(`Child ${String(at)}`));
    const menu = [
      { label: "S1", items: children },
      { label: "S2", items: children },
      { label: "S3", items: children },
      leaf("Single"),
      leaf("Over"),
    ];
    // 11 + 11 = 22; S3 would make 33 > 32: the cap stops at the item that would pass it.
    const result = parsed(view([], { menu }));
    expect(result.menu?.map((item) => item.label)).toEqual(["S1", "S2"]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("parses the vendored submenu example without warnings", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const example = JSON.parse(readFileSync(join(dir, "submenu.json"), "utf8")) as unknown;
    const result = parsed(example);
    expect(result.menu?.[1]?.items?.map((item) => item.label)).toEqual([
      "Time",
      "Date and time",
      "Stamps are on",
    ]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parseView display-only menu items", () => {
  it("keeps an item without a command, with its checked state and no command", () => {
    const result = parsed(
      view([], { menu: [{ label: "Info", checked: true }, { label: "Plain" }] }),
    );
    expect(result.menu).toEqual([{ label: "Info", checked: true }, { label: "Plain" }]);
    expect(result.menu?.[0]).not.toHaveProperty("command");
    expect(warn).not.toHaveBeenCalled();
  });

  it("skips an item with args but no command, with a warning", () => {
    const result = parsed(
      view([], {
        menu: [
          { label: "Bad", args: "x" },
          { label: "Bad2", args: ["a"] },
        ],
      }),
    );
    expect(result.menu).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("skips an item whose command is not usable", () => {
    const result = parsed(view([], { menu: [{ label: "Bad", command: 3 }] }));
    expect(result.menu).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("parseView badge", () => {
  it("keeps the spans with their palette colours and bold", () => {
    const result = parsed(
      view([], {
        badge: [
          { text: "NO", fg: 9, bg: null, bold: true },
          { text: "EXP", fg: 2, bg: 0, bold: false },
        ],
      }),
    );
    expect(result.badge).toEqual([
      { text: "NO", fg: 9, bg: null, bold: true },
      { text: "EXP", fg: 2, bg: 0, bold: false },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("turns a bad colour into null", () => {
    const result = parsed(view([], { badge: [{ text: "x", fg: 300, bg: "red", bold: "yes" }] }));
    expect(result.badge).toEqual([{ text: "x", fg: null, bg: null, bold: false }]);
  });

  it("drops invalid spans with a warning each and keeps the rest", () => {
    const result = parsed(
      view([], {
        badge: [
          "text",
          { text: 4 },
          { text: "two\nlines" },
          { text: "ok", fg: 1, bg: null, bold: false },
        ],
      }),
    );
    expect(result.badge).toEqual([{ text: "ok", fg: 1, bg: null, bold: false }]);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it.each([[[]], [undefined], ["x"], [[{ text: 1 }]]])("has no badge for %j", (badge) => {
    expect(parsed(view([], { badge })).badge).toBeUndefined();
  });

  it("joins the span texts and trims them for the accessible name", () => {
    const base = { fg: null, bg: null, bold: false };
    expect(
      badgeText([
        { text: " NO", ...base },
        { text: "EXP ", ...base },
      ]),
    ).toBe("NOEXP");
    expect(badgeText([])).toBe("");
  });

  it("knows the span keys the schema lists", () => {
    expect([...BADGE_SPAN_KEYS]).toEqual(["text", "fg", "bg", "bold"]);
  });
});

describe("the vendored badge and menu examples", () => {
  const dir = join(process.cwd(), "src", "lib", "protocol", "views");
  const example = (name: string): unknown =>
    JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8"));

  it("parses the badge example with its badge and title", () => {
    const result = parsed(example("badge"));
    expect(result.title).toBe("Badge");
    expect(badgeText(result.badge ?? [])).toBe("NOEXP");
    expect(warn).not.toHaveBeenCalled();
  });

  it("parses the menu example without warnings and keeps a display-only item", () => {
    const result = parsed(example("menu"));
    expect((result.menu ?? []).length).toBeGreaterThan(0);
    expect(result.menu?.some((item) => item.command === undefined)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parseLink hint", () => {
  it("keeps a one-line hint", () => {
    expect(parseLink({ command: "a", hint: "#bp.a" })).toEqual({ command: "a", hint: "#bp.a" });
  });

  it.each([
    ["empty", ""],
    ["multi-line", "a\nb"],
    ["too long", "x".repeat(1025)],
    ["not text", 4],
  ])("drops a hint that is %s and keeps the link", (_name, hint) => {
    expect(parseLink({ command: "a", hint })).toEqual({ command: "a" });
  });

  it("keeps the hint on a menu item with a command", () => {
    const view = parseView({
      v: 1,
      type: "view",
      body: [],
      menu: [{ label: "Go", command: "a", hint: "#bp.a" }],
    });
    expect(view?.menu).toEqual([{ label: "Go", command: "a", hint: "#bp.a" }]);
  });
});

describe("parseView details", () => {
  const details = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    type: "details",
    summary: { spans: [span("More")] },
    body: [text("inside")],
    ...extra,
  });

  it("parses a collapsed details node with its summary and body", () => {
    const [node] = parsed(view([details()])).body;
    expect(node).toMatchObject({ type: "details", open: false });
    if (node?.type !== "details") throw new Error("not details");
    expect(node.summary.spans.map((s) => s.text)).toEqual(["More"]);
    expect(node.summary.align).toBe("left");
    expect(node.body).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps open only when it is exactly true", () => {
    const opens = [true, false, "true", 1, null].map((open) => {
      const [node] = parsed(view([details({ open })])).body;
      return node?.type === "details" ? node.open : undefined;
    });
    expect(opens).toEqual([true, false, false, false, false]);
  });

  it("parses nested details", () => {
    const [outer] = parsed(view([details({ body: [details({ open: true })] })])).body;
    if (outer?.type !== "details") throw new Error("not details");
    expect(outer.body[0]).toMatchObject({ type: "details", open: true });
  });

  it("makes a non-array body empty", () => {
    const [node] = parsed(view([details({ body: "nope" })])).body;
    expect(node).toMatchObject({ type: "details", body: [] });
  });

  it.each([undefined, "text", 5, null, ["a"]])(
    "skips a details node whose summary is %s, with one warning",
    (summary) => {
      expect(parsed(view([details({ summary }), text("kept")])).body).toHaveLength(1);
      expect(warn).toHaveBeenCalledTimes(1);
    },
  );

  it("skips an unknown node inside a body and keeps the rest", () => {
    const [node] = parsed(view([details({ body: [{ type: "mystery" }, text("a")] })])).body;
    if (node?.type !== "details") throw new Error("not details");
    expect(node.body).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("parses the vendored details example without warnings", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const example = JSON.parse(readFileSync(join(dir, "details.json"), "utf8")) as unknown;
    const body = parsed(example).body;
    expect(body.map((node) => node.type)).toEqual(["details", "details", "details"]);
    expect(body.map((node) => (node.type === "details" ? node.open : null))).toEqual([
      true,
      false,
      false,
    ]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parseView copy", () => {
  const copyOf = (value: unknown, extra: Record<string, unknown> = {}): string | undefined => {
    const [node] = parsed(
      view([{ type: "text", lines: [{ spans: [span("x", { copy: value, ...extra })] }] }]),
    ).body;
    return (node as TextNode).lines[0]?.spans[0]?.copy;
  };

  it("keeps a string, newlines included", () => {
    expect(copyOf("a\nb")).toBe("a\nb");
  });

  it("keeps 4096 code points and drops 4097", () => {
    expect(copyOf("a".repeat(4096))).toHaveLength(4096);
    expect(copyOf("a".repeat(4097))).toBeUndefined();
  });

  it("counts code points, not UTF-16 units", () => {
    expect(copyOf("\u{1F600}".repeat(4096))).toBeDefined();
    expect(copyOf("\u{1F600}".repeat(4097))).toBeUndefined();
  });

  it.each([
    undefined,
    "",
    5,
    true,
    null,
    ["a"],
    { a: 1 },
    "a\tb",
    "a\rb",
    "a\u0000b",
    "a\u007fb",
    "a\u0085b",
  ])("drops %j without a warning", (value) => {
    expect(copyOf(value)).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it("lets link win over copy", () => {
    const [node] = parsed(
      view([
        {
          type: "text",
          lines: [{ spans: [span("x", { copy: "c", link: { command: "go" } })] }],
        },
      ]),
    ).body;
    const kept = (node as TextNode).lines[0]?.spans[0];
    expect(kept?.link).toEqual({ command: "go" });
    expect(kept?.copy).toBeUndefined();
  });

  it("parses the vendored copy example without warnings", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const example = JSON.parse(readFileSync(join(dir, "copy.json"), "utf8")) as unknown;
    const [node] = parsed(example).body;
    const copies = (node as TextNode).lines.flatMap((line) => line.spans.map((s) => s.copy));
    expect(copies).toEqual([undefined, "localhost:9999", "host = localhost\nport = 9999"]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parseView tooltip", () => {
  const spanOf = (value: unknown, extra: Record<string, unknown> = {}): ViewSpan | undefined => {
    const [node] = parsed(
      view([{ type: "text", lines: [{ spans: [span("x", { tooltip: value, ...extra })] }] }]),
    ).body;
    return (node as TextNode).lines[0]?.spans[0];
  };

  it("keeps the text including a newline", () => {
    expect(spanOf("a\nb")?.tooltip).toBe("a\nb");
  });

  it("keeps 1024 code points and drops 1025, astral characters counting once", () => {
    expect(spanOf("a".repeat(MAX_TOOLTIP_TEXT))?.tooltip).toHaveLength(MAX_TOOLTIP_TEXT);
    expect(spanOf("a".repeat(MAX_TOOLTIP_TEXT + 1))?.tooltip).toBeUndefined();
    expect(spanOf("\u{1F600}".repeat(MAX_TOOLTIP_TEXT))?.tooltip).toBeDefined();
    expect(spanOf("\u{1F600}".repeat(MAX_TOOLTIP_TEXT + 1))?.tooltip).toBeUndefined();
  });

  it.each([
    ["empty", ""],
    ["a number", 5],
    ["null", null],
    ["a tab", "a\tb"],
    ["an escape", "a\u001bb"],
    ["DEL", "a\u007fb"],
  ])("drops %s silently", (_name, value) => {
    const kept = spanOf(value);
    expect(kept?.text).toBe("x");
    expect(kept?.tooltip).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps it with a link, a copy and a countdown", () => {
    expect(spanOf("t", { link: { command: "go" } })?.tooltip).toBe("t");
    expect(spanOf("t", { copy: "c" })?.tooltip).toBe("t");
    expect(spanOf("t", { countdown: 100 })?.tooltip).toBe("t");
  });

  it("is absent without the field", () => {
    const [node] = parsed(view([{ type: "text", lines: [{ spans: [span("x")] }] }])).body;
    expect((node as TextNode).lines[0]?.spans[0]).not.toHaveProperty("tooltip");
  });

  it("parses the vendored tooltip example without warnings", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const example = JSON.parse(readFileSync(join(dir, "tooltip.json"), "utf8")) as unknown;
    const [node] = parsed(example).body;
    const tips = (node as TextNode).lines.flatMap((line) => line.spans.map((s) => s.tooltip));
    expect(tips).toEqual([
      "Explains this label\nin two lines",
      undefined,
      "Runs the example command",
    ]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parseView header_rows", () => {
  const base = (extra: Record<string, unknown>): unknown => ({
    v: 1,
    type: "view",
    body: [],
    ...extra,
  });
  const line = { spans: [{ text: "Room", fg: null, bg: null, bold: false }] };

  it("keeps a whole number of 1 or more with a header", () => {
    expect(parseView(base({ header: [line], header_rows: 2 }))?.headerRows).toBe(2);
  });

  it("keeps it for an empty header", () => {
    expect(parseView(base({ header: [], header_rows: 3 }))?.headerRows).toBe(3);
  });

  it("drops it without a header", () => {
    expect(parseView(base({ header_rows: 2 }))?.headerRows).toBeUndefined();
  });

  it.each([0, -1, 1.5, "2", true, null, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 60])(
    "drops %s silently",
    (rows) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const view = parseView(base({ header: [line], header_rows: rows }));
      expect(view).not.toBeNull();
      expect(view?.headerRows).toBeUndefined();
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    },
  );

  it("has no headerRows key without the field", () => {
    expect(parseView(base({ header: [line] }))).not.toHaveProperty("headerRows");
  });
});

describe("applyHeaderRows", () => {
  it("sets the custom property through CSSOM", () => {
    const div = document.createElement("div");
    applyHeaderRows(div, 3);
    expect(div.style.getPropertyValue("--view-header-rows")).toBe("3");
    expect(div.getAttribute("style")).toBe("--view-header-rows: 3;");
  });
});

describe("hasDetails", () => {
  const section = (body: unknown[] = []): Record<string, unknown> => ({
    type: "details",
    summary: { spans: [span("More")] },
    body,
  });
  const has = (body: unknown[]): boolean => hasDetails(parsed(view(body)).body);

  it("is false for a body of text, tables and tabs without details", () => {
    expect(has([text("a"), { type: "tabs", tabs: [tab("A", [text("1")])] }])).toBe(false);
    expect(has([])).toBe(false);
  });

  it("is true for a details node at the top level", () => {
    expect(has([text("a"), section()])).toBe(true);
  });

  it("is true for a details node inside a tabs panel", () => {
    expect(has([{ type: "tabs", tabs: [tab("A", [text("1")]), tab("B", [section()])] }])).toBe(
      true,
    );
  });
});

describe("parsePrompt", () => {
  const field = (name: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    name,
    label: name.toUpperCase(),
    ...extra,
  });

  it("keeps the fields in order and defaults required to true", () => {
    expect(
      parsePrompt([
        field("a", { placeholder: "p", default: "d" }),
        field("b", { required: false }),
      ]),
    ).toEqual([
      { name: "a", label: "A", placeholder: "p", default: "d", required: true },
      { name: "b", label: "B", required: false },
    ]);
  });

  it("allows the most fields and no more", () => {
    const many = (count: number): unknown[] =>
      Array.from({ length: count }, (_, index) => field(`f${String(index)}`));
    expect(parsePrompt(many(MAX_PROMPT_FIELDS))).toHaveLength(MAX_PROMPT_FIELDS);
    expect(parsePrompt(many(MAX_PROMPT_FIELDS + 1))).toBeNull();
    expect(parsePrompt([])).toBeNull();
  });

  it.each([
    ["not a list", "x"],
    ["a field that is not an object", ["x"]],
    ["a missing name", [{ label: "L" }]],
    ["a missing label", [{ name: "n" }]],
    ["an empty label", [field("a", { label: "" })]],
    ["a multi-line label", [field("a", { label: "a\nb" })]],
    ["a carriage return in a default", [field("a", { default: "a\rb" })]],
    ["a multi-line placeholder", [field("a", { placeholder: "a\nb" })]],
    ["a placeholder that is not text", [field("a", { placeholder: 3 })]],
    ["a required that is not a boolean", [field("a", { required: "no" })]],
    ["a name past the limit", [field("n".repeat(MAX_PROMPT_NAME + 1))]],
    ["a label past the limit", [field("a", { label: "x".repeat(MAX_PROMPT_TEXT + 1) })]],
    ["a default past the limit", [field("a", { default: "x".repeat(MAX_PROMPT_TEXT + 1) })]],
    ["a repeated name", [field("a"), field("a")]],
    ["a required field after an optional one", [field("a", { required: false }), field("b")]],
  ])("rejects %s", (_name, value) => {
    expect(parsePrompt(value)).toBeNull();
  });

  it("accepts text exactly at the limits", () => {
    const result = parsePrompt([
      field("n".repeat(MAX_PROMPT_NAME), {
        label: "l".repeat(MAX_PROMPT_TEXT),
        default: "d".repeat(MAX_PROMPT_TEXT),
      }),
    ]);
    expect(result).toHaveLength(1);
  });
});

describe("prompts on links and menu items", () => {
  const prompt = [{ name: "who", label: "Who" }];
  const expected = [{ name: "who", label: "Who", required: true }];

  it("keeps a prompt on a link", () => {
    expect(parseLink({ command: "a", args: ["x"], prompt })).toEqual({
      command: "a",
      args: ["x"],
      prompt: expected,
    });
  });

  it("drops a link whose prompt is malformed", () => {
    expect(parseLink({ command: "a", prompt: [] })).toBeUndefined();
    expect(parseLink({ command: "a", prompt: [{ name: "x" }] })).toBeUndefined();
  });

  it("drops a span link with a malformed prompt but keeps the span", () => {
    const result = parsed(
      view([
        {
          type: "text",
          lines: [{ spans: [span("go", { link: { command: "a", prompt: [] } })] }],
        },
      ]),
    );
    const line = (result.body[0] as TextNode).lines[0];
    expect(line?.spans[0]?.text).toBe("go");
    expect(line?.spans[0]?.link).toBeUndefined();
  });

  it("keeps a prompt on a menu item and on a submenu child, and ignores one on a submenu", () => {
    const result = parsed(
      view([], {
        menu: [
          { label: "Ask", command: "a", prompt },
          {
            label: "Tools",
            prompt,
            items: [{ label: "Find", command: "f", args: ["-i"], prompt }],
          },
        ],
      }),
    );
    expect(result.menu).toEqual([
      { label: "Ask", command: "a", prompt: expected },
      { label: "Tools", items: [{ label: "Find", command: "f", args: ["-i"], prompt: expected }] },
    ]);
  });

  it("skips a menu item whose prompt is malformed, with a warning", () => {
    const result = parsed(view([], { menu: [{ label: "Ask", command: "a", prompt: [] }] }));
    expect(result.menu).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });

  it("parses the vendored prompt example without warnings", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const result = parsed(JSON.parse(readFileSync(join(dir, "prompt.json"), "utf8")));
    expect(result.menu?.[0]?.prompt).toHaveLength(2);
    expect(result.menu?.[1]?.items?.[0]?.prompt).toHaveLength(1);
    const link = (result.body[0] as TextNode).lines[0]?.spans[0]?.link;
    expect(link?.prompt?.[1]).toMatchObject({ name: "minutes", default: "30", required: false });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parsePrompt choices", () => {
  const choice = (value: string, label = value.toUpperCase()): Record<string, unknown> => ({
    value,
    label,
  });
  const field = (extra: Record<string, unknown>): Record<string, unknown> => ({
    name: "tab",
    label: "Tab",
    ...extra,
  });
  const many = (count: number): Record<string, unknown>[] =>
    Array.from({ length: count }, (_, index) => choice(`v${String(index)}`));

  it("keeps the choices, the default and the tab flag", () => {
    expect(
      parsePrompt([
        field({
          choices: [choice("one"), choice("two", "Second")],
          default: "two",
          default_selected_tab: true,
        }),
      ]),
    ).toEqual([
      {
        name: "tab",
        label: "Tab",
        required: true,
        choices: [
          { value: "one", label: "ONE" },
          { value: "two", label: "Second" },
        ],
        default: "two",
        defaultSelectedTab: true,
      },
    ]);
  });

  it("keeps a false flag and a field without one", () => {
    const result = parsePrompt([field({ choices: [choice("a")], default_selected_tab: false })]);
    expect(result?.[0]?.defaultSelectedTab).toBe(false);
    expect(parsePrompt([field({ choices: [choice("a")] })])?.[0]).not.toHaveProperty(
      "defaultSelectedTab",
    );
  });

  it("allows the most choices and no more", () => {
    expect(parsePrompt([field({ choices: many(MAX_PROMPT_CHOICES) })])).toHaveLength(1);
    expect(parsePrompt([field({ choices: many(MAX_PROMPT_CHOICES + 1) })])).toBeNull();
    expect(parsePrompt([field({ choices: [] })])).toBeNull();
  });

  it.each([
    ["choices that are not a list", { choices: "a" }],
    ["a choice that is not an object", { choices: ["a"] }],
    ["a choice without a value", { choices: [{ label: "A" }] }],
    ["a choice without a label", { choices: [{ value: "a" }] }],
    ["an empty value", { choices: [choice("")] }],
    ["an empty label", { choices: [choice("a", "")] }],
    ["a multi-line value", { choices: [choice("a\nb")] }],
    ["a multi-line label", { choices: [choice("a", "a\rb")] }],
    ["a value past the limit", { choices: [choice("v".repeat(MAX_PROMPT_TEXT + 1))] }],
    ["a label past the limit", { choices: [choice("a", "l".repeat(MAX_PROMPT_TEXT + 1))] }],
    ["a repeated value", { choices: [choice("a"), choice("a", "Again")] }],
    ["a default that is not a choice", { choices: [choice("a")], default: "b" }],
    ["a flag that is not a boolean", { choices: [choice("a")], default_selected_tab: "yes" }],
    ["a flag without choices", { default_selected_tab: true }],
  ])("rejects %s", (_name, extra) => {
    expect(parsePrompt([field(extra)])).toBeNull();
  });

  it("ignores an unknown choice key and does not copy it", () => {
    const result = parsePrompt([field({ choices: [{ value: "a", label: "A", extra: 1 }] })]);
    expect(result?.[0]?.choices).toEqual([{ value: "a", label: "A" }]);
  });

  it("still rejects a bad known key beside an unknown one", () => {
    expect(parsePrompt([field({ choices: [{ value: "a", label: "", extra: 1 }] })])).toBeNull();
    expect(
      parsePrompt([field({ choices: [{ value: "a", label: "A", fill: 5, extra: 1 }] })]),
    ).toBeNull();
  });

  it("keeps a link whose choice carries an unknown key", () => {
    const prompt = [field({ choices: [{ value: "a", label: "A", extra: 1 }] })];
    expect(parseLink({ command: "a", prompt })?.prompt?.[0]?.choices).toEqual([
      { value: "a", label: "A" },
    ]);
  });

  it("drops a link whose choices are malformed", () => {
    const prompt = [field({ choices: [] })];
    expect(parseLink({ command: "a", prompt })).toBeUndefined();
  });

  it("keeps a fill, an empty fill and no fill property when absent", () => {
    const result = parsePrompt([
      field({
        choices: [{ ...choice("a"), fill: "first" }, { ...choice("b"), fill: "" }, choice("c")],
      }),
    ]);
    const kept = result?.[0]?.choices;
    expect(kept?.[0]?.fill).toBe("first");
    expect(kept?.[1]).toHaveProperty("fill", "");
    expect(kept?.[2]).not.toHaveProperty("fill");
  });

  it("allows a fill of the most characters and no more", () => {
    const fill = (text: string): unknown[] => [
      field({ choices: [{ ...choice("a"), fill: text }] }),
    ];
    expect(parsePrompt(fill("f".repeat(MAX_PROMPT_TEXT)))).toHaveLength(1);
    expect(parsePrompt(fill("f".repeat(MAX_PROMPT_TEXT + 1)))).toBeNull();
  });

  it.each([
    ["a fill that is not text", 5],
    ["a multi-line fill", "a\nb"],
    ["a fill with a carriage return", "a\rb"],
  ])("rejects %s", (_name, fill) => {
    expect(parsePrompt([field({ choices: [{ ...choice("a"), fill }] })])).toBeNull();
  });

  it("drops a link whose fill is malformed", () => {
    const prompt = [field({ choices: [{ ...choice("a"), fill: "a\nb" }] })];
    expect(parseLink({ command: "a", prompt })).toBeUndefined();
  });

  it("parses the vendored prompt example's fill menu item", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const example = JSON.parse(readFileSync(join(dir, "prompt.json"), "utf8")) as unknown;
    const prompt = parseView(example)?.menu?.[3]?.prompt;
    expect(prompt?.[0]?.choices).toEqual([
      { value: "one", label: "One", fill: "first" },
      { value: "two", label: "Two", fill: "" },
      { value: "three", label: "Three" },
    ]);
    expect(prompt?.[1]).toMatchObject({ name: "name", defaultFrom: "tab" });
  });

  it("parses the vendored prompt example's choices", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const example = JSON.parse(readFileSync(join(dir, "prompt.json"), "utf8")) as unknown;
    const result = parseView(example);
    const select = result?.menu?.[2]?.prompt?.[0];
    expect(select?.choices).toEqual([
      { value: "one", label: "One" },
      { value: "two", label: "Two" },
    ]);
    expect(select).toMatchObject({ default: "one", defaultSelectedTab: true });
  });
});

describe("parsePrompt default_from", () => {
  const source = {
    name: "tab",
    label: "Tab",
    choices: [{ value: "one", label: "One" }],
  };
  const dependent = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    name: "label",
    label: "Label",
    default_from: "tab",
    ...extra,
  });

  it("keeps the name of an earlier choices field", () => {
    const result = parsePrompt([source, dependent()]);
    expect(result?.[1]?.defaultFrom).toBe("tab");
    expect(result?.[0]).not.toHaveProperty("defaultFrom");
  });

  it("lets several fields name one source", () => {
    const result = parsePrompt([source, dependent(), dependent({ name: "other" })]);
    expect(result?.map((entry) => entry.defaultFrom)).toEqual([undefined, "tab", "tab"]);
  });

  it("allows the longest source name and no more", () => {
    const name = "n".repeat(MAX_PROMPT_NAME);
    expect(parsePrompt([{ ...source, name }, dependent({ default_from: name })])).toHaveLength(2);
    expect(parsePrompt([{ ...source, name }, dependent({ default_from: name + "n" })])).toBeNull();
  });

  it.each([
    ["a name that is not text", { default_from: 5 }],
    ["an empty name", { default_from: "" }],
    ["a multi-line name", { default_from: "t\nb" }],
    ["a name past the limit", { default_from: "n".repeat(MAX_PROMPT_NAME + 1) }],
    ["a default beside it", { default: "x" }],
    ["choices beside it", { choices: [{ value: "a", label: "A" }] }],
    ["a name no field has", { default_from: "missing" }],
    ["the field's own name", { default_from: "label" }],
  ])("rejects %s", (_name, extra) => {
    expect(parsePrompt([source, dependent(extra)])).toBeNull();
  });

  it("rejects a source that comes later or is not a choices field", () => {
    expect(parsePrompt([dependent(), source])).toBeNull();
    expect(parsePrompt([{ name: "tab", label: "Tab" }, dependent()])).toBeNull();
  });

  it("drops a link whose default_from is malformed", () => {
    expect(parseLink({ command: "a", prompt: [dependent()] })).toBeUndefined();
  });
});

describe("parsePrompt multiple", () => {
  const choice = (value: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    value,
    label: value.toUpperCase(),
    ...extra,
  });
  const multi = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    name: "ch",
    label: "Channels",
    choices: [choice("a"), choice("b"), choice("c")],
    multiple: true,
    default: ["a", "c"],
    ...extra,
  });
  const source = (fills: Record<string, unknown>[] = []): Record<string, unknown> => ({
    name: "tab",
    label: "Tab",
    choices: [choice("all", fills[0]), choice("none", fills[1])],
  });
  const dependent = (extra: Record<string, unknown> = {}): Record<string, unknown> => {
    const field = multi({ default_from: "tab" });
    delete field["default"];
    return { ...field, ...extra };
  };
  const many = (count: number): Record<string, unknown>[] =>
    Array.from({ length: count }, (_, index) => choice(`v${String(index)}`));

  it("exports the multi choice limit", () => {
    expect(MAX_PROMPT_MULTI_CHOICES).toBe(256);
  });

  it("keeps a multiple field with its list default as ticks", () => {
    const result = parsePrompt([multi()]);
    expect(result?.[0]).toMatchObject({ multiple: true, defaultTicks: ["a", "c"] });
    expect(result?.[0]).not.toHaveProperty("default");
  });

  it("takes an empty list default", () => {
    expect(parsePrompt([multi({ default: [] })])?.[0]?.defaultTicks).toEqual([]);
  });

  it("refuses a multiple field without a default or default_from", () => {
    expect(parsePrompt([multi({ default: undefined })])).toBeNull();
  });

  it("refuses a text default, an unknown entry and a duplicate entry", () => {
    expect(parsePrompt([multi({ default: "a" })])).toBeNull();
    expect(parsePrompt([multi({ default: ["z"] })])).toBeNull();
    expect(parsePrompt([multi({ default: ["a", "a"] })])).toBeNull();
    expect(parsePrompt([multi({ default: ["a\nb"] })])).toBeNull();
  });

  it("refuses default and default_from together, and default_selected_tab", () => {
    expect(parsePrompt([source(), multi({ default_from: "tab" })])).toBeNull();
    expect(parsePrompt([multi({ default_selected_tab: true })])).toBeNull();
  });

  it("refuses multiple without choices, or not a boolean", () => {
    expect(parsePrompt([{ name: "x", label: "X", multiple: true, default: [] }])).toBeNull();
    expect(parsePrompt([{ name: "x", label: "X", multiple: false }])).toBeNull();
    expect(parsePrompt([multi({ multiple: "yes" })])).toBeNull();
  });

  it("allows a multiple field only last", () => {
    const text = { name: "t", label: "T", required: false };
    expect(parsePrompt([text, multi({ required: false })])).not.toBeNull();
    expect(parsePrompt([multi({ required: false }), text])).toBeNull();
  });

  it("allows 256 choices on a multiple field but only 64 on a dropdown", () => {
    expect(parsePrompt([multi({ choices: many(256), default: [] })])).not.toBeNull();
    expect(parsePrompt([multi({ choices: many(257), default: [] })])).toBeNull();
    expect(parsePrompt([{ name: "d", label: "D", choices: many(64) }])).not.toBeNull();
    expect(parsePrompt([{ name: "d", label: "D", choices: many(65) }])).toBeNull();
  });

  it("treats multiple false as a plain dropdown", () => {
    const result = parsePrompt([
      { name: "d", label: "D", choices: many(2), multiple: false, default: "v1" },
    ]);
    expect(result?.[0]).toMatchObject({ default: "v1" });
    expect(result?.[0]).not.toHaveProperty("multiple");
    expect(parsePrompt([{ name: "d", label: "D", choices: many(65), multiple: false }])).toBeNull();
    expect(
      parsePrompt([{ name: "d", label: "D", choices: many(2), multiple: false, default: ["v0"] }]),
    ).toBeNull();
    expect(
      parsePrompt([
        source(),
        { name: "d", label: "D", choices: many(2), multiple: false, default_from: "tab" },
      ]),
    ).toBeNull();
  });

  it("refuses a list default on a field that is not multiple", () => {
    expect(parsePrompt([{ name: "d", label: "D", choices: many(2), default: ["v0"] }])).toBeNull();
  });

  it("keeps list fills as ticks on the source of a multiple field", () => {
    const result = parsePrompt([source([{ fill: ["a", "b"] }, { fill: [] }]), dependent()]);
    expect(result?.[0]?.choices).toEqual([
      { value: "all", label: "ALL", fillTicks: ["a", "b"] },
      { value: "none", label: "NONE", fillTicks: [] },
    ]);
    expect(result?.[1]).toMatchObject({ multiple: true, defaultFrom: "tab" });
  });

  it("refuses a list fill with no multiple target, a text target or an unknown entry", () => {
    expect(parsePrompt([source([{ fill: ["a"] }])])).toBeNull();
    expect(
      parsePrompt([
        source([{ fill: ["a"] }]),
        { name: "t", label: "T", default_from: "tab", required: false },
        dependent({ name: "m2" }),
      ]),
    ).toBeNull();
    expect(parsePrompt([source([{ fill: ["z"] }]), dependent()])).toBeNull();
    expect(parsePrompt([source([{ fill: ["a", "a"] }]), dependent()])).toBeNull();
  });

  it("refuses a text fill when a multiple field starts from the source", () => {
    expect(parsePrompt([source([{ fill: "text" }]), dependent()])).toBeNull();
  });

  it("allows a source with no fills for a multiple field, and a missing source name", () => {
    expect(parsePrompt([source(), dependent()])).not.toBeNull();
    expect(parsePrompt([dependent()])).toBeNull();
  });

  it("keeps a choice's options and leaves no key when absent", () => {
    const result = parsePrompt([
      source([{ fill: ["a"], options: ["a", "b"] }, { options: [] }]),
      dependent(),
    ]);
    expect(result?.[0]?.choices).toEqual([
      { value: "all", label: "ALL", fillTicks: ["a"], options: ["a", "b"] },
      { value: "none", label: "NONE", options: [] },
    ]);
    const plain = parsePrompt([source(), dependent()]);
    expect(plain?.[0]?.choices?.[0]).not.toHaveProperty("options");
  });

  it("refuses options with no multiple target or a text target", () => {
    expect(parsePrompt([source([{ options: ["a"] }])])).toBeNull();
    expect(
      parsePrompt([
        source([{ options: ["a"] }]),
        { name: "t", label: "T", default_from: "tab", required: false },
        dependent({ name: "m2" }),
      ]),
    ).toBeNull();
  });

  it("refuses options with an unknown entry, a duplicate or a bad shape", () => {
    expect(parsePrompt([source([{ options: ["z"] }]), dependent()])).toBeNull();
    expect(parsePrompt([source([{ options: ["a", "a"] }]), dependent()])).toBeNull();
    expect(parsePrompt([source([{ options: "a" }]), dependent()])).toBeNull();
    expect(parsePrompt([source([{ options: [5] }]), dependent()])).toBeNull();
    expect(parsePrompt([source([{ options: ["a\nb"] }]), dependent()])).toBeNull();
    expect(
      parsePrompt([source([{ options: ["a".repeat(MAX_PROMPT_TEXT + 1)] }]), dependent()]),
    ).toBeNull();
  });

  it("refuses options of more than 256 entries", () => {
    const big = (count: number): Record<string, unknown>[] => [
      source([{ options: many(count).map((entry) => entry["value"]) }]),
      dependent({ choices: many(256) }),
    ];
    expect(parsePrompt(big(256))).not.toBeNull();
    expect(parsePrompt(big(257))).toBeNull();
  });

  it("refuses a fill entry that options leaves out, and takes one it holds", () => {
    expect(parsePrompt([source([{ fill: ["a", "b"], options: ["a"] }]), dependent()])).toBeNull();
    expect(
      parsePrompt([source([{ fill: ["a"], options: ["a", "c"] }]), dependent()]),
    ).not.toBeNull();
    expect(parsePrompt([source([{ fill: [], options: [] }]), dependent()])).not.toBeNull();
  });

  it("drops the link of a menu item whose multiple field is bad", () => {
    const result = parsed(
      view([], { menu: [{ label: "Pick", command: "p", prompt: [multi({ default: ["z"] })] }] }),
    );
    expect(result.menu).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });

  it("parses the multiple items of the vendored prompt example without warnings", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const result = parsed(JSON.parse(readFileSync(join(dir, "prompt.json"), "utf8")));
    const pick = result.menu?.find((item) => item.label === "Pick channels");
    expect(pick?.prompt?.[0]).toMatchObject({ multiple: true, defaultTicks: ["one", "three"] });
    const edit = result.menu?.find((item) => item.label === "Edit captures");
    expect(edit?.prompt?.[0]?.choices?.[0]?.fillTicks).toEqual(["one", "two", "three"]);
    expect(edit?.prompt?.[1]).toMatchObject({ multiple: true, defaultFrom: "tab" });
    const group = result.menu?.find((item) => item.label === "Edit captures by group");
    expect(group?.prompt?.[0]?.choices?.map((c) => c.options)).toEqual([
      ["one", "two"],
      ["three"],
      undefined,
    ]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parsePrompt colour fields", () => {
  const colour = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    name: "c",
    label: "Colour",
    kind: "colour",
    default: "@r",
    ...extra,
  });
  const source = (fills: unknown[]): Record<string, unknown> => ({
    name: "tab",
    label: "Tab",
    choices: fills.map((fill, at) => ({
      value: `v${String(at)}`,
      label: `V${String(at)}`,
      ...(fill === undefined ? {} : { fill }),
    })),
  });
  const from = (): Record<string, unknown> => ({
    name: "c",
    label: "Colour",
    kind: "colour",
    default_from: "tab",
  });

  it("keeps a colour field with a letter or grid default", () => {
    for (const code of ["@r", "@D", "@x000", "@x255", "@x196"]) {
      const result = parsePrompt([colour({ default: code })]);
      expect(result?.[0]).toMatchObject({ kind: "colour", default: code, required: true });
    }
  });

  it("drops a field with another kind, or one that is not text", () => {
    expect(parsePrompt([colour({ kind: "color" })])).toBeNull();
    expect(parsePrompt([colour({ kind: "other" })])).toBeNull();
    expect(parsePrompt([colour({ kind: 1 })])).toBeNull();
  });

  it("drops a colour field with choices, multiple, default_selected_tab or required false", () => {
    const choices = [{ value: "@r", label: "Red" }];
    expect(parsePrompt([colour({ choices })])).toBeNull();
    expect(parsePrompt([colour({ choices, multiple: true, default: undefined })])).toBeNull();
    expect(parsePrompt([colour({ default_selected_tab: true })])).toBeNull();
    expect(parsePrompt([colour({ required: false })])).toBeNull();
  });

  it("drops a colour field with neither default nor default_from", () => {
    expect(parsePrompt([colour({ default: undefined })])).toBeNull();
  });

  it("drops a default that is not a whole colour code", () => {
    for (const code of ["@K", "@x1", "@x256", "@z12", "@rr", "r", "@x1000", "@r ", " @r", "@"]) {
      expect(parsePrompt([colour({ default: code })])).toBeNull();
    }
  });

  it("keeps default_from when every fill of the source is a colour code", () => {
    const result = parsePrompt([source(["@g", "@x214"]), from()]);
    expect(result?.[1]).toMatchObject({ kind: "colour", defaultFrom: "tab" });
  });

  it("drops default_from when a fill is missing, empty, not a code or a list", () => {
    expect(parsePrompt([source(["@g", undefined]), from()])).toBeNull();
    expect(parsePrompt([source(["@g", ""]), from()])).toBeNull();
    expect(parsePrompt([source(["@g", "green"]), from()])).toBeNull();
    expect(parsePrompt([source(["@g", ["@r"]]), from()])).toBeNull();
  });

  it("does not ask a plain text field for colour fills", () => {
    const text = { name: "t", label: "T", default_from: "tab" };
    expect(parsePrompt([source(["green"]), text])).not.toBeNull();
  });

  it("keeps the colour items of the vendored prompt example without warnings", () => {
    const dir = join(process.cwd(), "src", "lib", "protocol", "views");
    const result = parsed(JSON.parse(readFileSync(join(dir, "prompt.json"), "utf8")));
    const spans = result.body.flatMap((node) =>
      node.type === "text" ? node.lines.flatMap((line) => line.spans) : [],
    );
    const link = spans.find((span) => span.text === "Set a colour")?.link;
    expect(link?.prompt?.[0]).toMatchObject({ kind: "colour", default: "@r" });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("parseView window-action menu items", () => {
  const menuOf = (menu: unknown[]): ReturnType<typeof parsed>["menu"] =>
    parsed(view([], { menu })).menu;

  it("keeps a leaf with its action, with and without a value", () => {
    expect(
      menuOf([
        { label: "Show", window_action: "show" },
        { label: "Shade", window_action: "shade", window_value: true },
        { label: "Keep", window_action: "max_lines", window_value: 500 },
        { label: "Corner", window_action: "position", window_value: "top_right" },
      ]),
    ).toEqual([
      { label: "Show", windowAction: { action: "show" } },
      { label: "Shade", windowAction: { action: "shade", value: true } },
      { label: "Keep", windowAction: { action: "max_lines", value: 500 } },
      { label: "Corner", windowAction: { action: "position", value: "top_right" } },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps a leaf inside a submenu", () => {
    expect(
      menuOf([
        {
          label: "Place",
          items: [{ label: "Mid", window_action: "position", window_value: "center" }],
        },
      ]),
    ).toEqual([
      {
        label: "Place",
        items: [{ label: "Mid", windowAction: { action: "position", value: "center" } }],
      },
    ]);
  });

  it.each([
    ["a value without an action", { label: "X", window_value: true }],
    ["a command", { label: "X", window_action: "show", command: "demo:run" }],
    ["args", { label: "X", window_action: "show", args: "a" }],
    ["a hint", { label: "X", window_action: "show", hint: "h" }],
    ["a prompt", { label: "X", window_action: "show", prompt: [] }],
    ["checked", { label: "X", window_action: "show", checked: true }],
    ["an unknown action", { label: "X", window_action: "explode" }],
    ["a value a plain action refuses", { label: "X", window_action: "show", window_value: true }],
    ["a count out of range", { label: "X", window_action: "max_tabs", window_value: 99 }],
    ["a count without a value", { label: "X", window_action: "max_lines" }],
  ])("skips an item with %s and warns", (_name, item) => {
    expect(menuOf([item, { label: "Fine", window_action: "hide" }])).toEqual([
      { label: "Fine", windowAction: { action: "hide" } },
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("skips a submenu that carries a window action", () => {
    expect(
      menuOf([
        {
          label: "Sub",
          window_action: "show",
          items: [{ label: "A", window_action: "hide" }],
        },
      ]),
    ).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
