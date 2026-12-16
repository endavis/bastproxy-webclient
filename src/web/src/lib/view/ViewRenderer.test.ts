/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallError } from "../protocol/connection";
import type { Reply } from "../protocol/types";
import InputLine from "../terminal/InputLine.svelte";
import { onLinkResult } from "./linkResult";
import { parseView } from "./model";
import LiveViewShell from "./testing/LiveViewShell.svelte";
import {
  cancelPrompt,
  fillPrompt,
  mountPromptHost,
  openedPrompt,
  promptDialog,
  stubDialog,
  submitPrompt,
} from "./testing/promptHost";
import ViewShell from "./testing/ViewShell.svelte";

type Call = (command: string, args?: string | string[] | null) => Promise<Reply>;

const rect = { x: 10, y: 10, width: 400, height: 300 };
const dir = join(process.cwd(), "src", "lib", "protocol", "views");

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let warn: ReturnType<typeof vi.spyOn>;
const ontab = vi.fn();

function example(name: string): unknown {
  return JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8"));
}

function show(value: unknown, extra: Record<string, unknown> = {}): void {
  const view = parseView(value);
  if (view === null) throw new Error("not a view");
  app = mount(ViewShell, {
    target,
    props: {
      view,
      title: "T",
      name: "test.view",
      rect,
      onmove: vi.fn(),
      onclose: vi.fn(),
      ontab,
      ...extra,
    },
  });
  flushSync();
}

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

const tab = (label: string, body: unknown[]): Record<string, unknown> => ({
  type: "tab",
  id: label.toLowerCase(),
  label,
  body,
});

const link = (
  label: string,
  command = "go",
  args?: string | string[],
): Record<string, unknown> => ({
  type: "text",
  lines: [{ spans: [span(label, { link: args === undefined ? { command } : { command, args } })] }],
});

function windowTabButtons(): HTMLButtonElement[] {
  return [...target.querySelectorAll<HTMLButtonElement>(".tabs button")];
}

function contentTabButtons(): HTMLButtonElement[] {
  return [...target.querySelectorAll<HTMLButtonElement>(".body [role=tablist] button")];
}

// What the renderer published as the reply to a link (the main output shows it).
let published: Reply["lines"][] = [];
let stopResults: () => void;

function status(): string {
  const last = published.at(-1) ?? [];
  return last.map((line) => line.map((span) => span.text).join("")).join("\n");
}

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  ontab.mockReset();
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1000 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  target = document.createElement("div");
  document.body.append(target);
  published = [];
  stopResults = onLinkResult((lines) => published.push(lines));
});

afterEach(() => {
  stopResults();
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

describe("the vendored example views", () => {
  it("renders text with a coloured span", () => {
    show(example("text"));
    expect(target.querySelector(".fg-10")).not.toBeNull();
    expect(target.querySelectorAll(".line").length).toBeGreaterThan(0);
  });

  it("renders a table with headers, widths, alignment, a header row and a footer", () => {
    show(example("table"));
    expect(target.querySelectorAll("thead tr:first-child th")).toHaveLength(3);
    const cols = target.querySelectorAll<HTMLElement>("col");
    expect(cols[1]?.style.width).toBe("8ch");
    expect(cols[0]?.style.width).toBe("");
    expect(target.querySelectorAll("thead tr")).toHaveLength(2);
    expect(target.querySelectorAll("tfoot tr")).toHaveLength(1);
    expect(target.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(target.querySelector("th.right")?.textContent?.trim()).toBe("Size");
    expect(target.querySelector("th.center")?.textContent?.trim()).toBe("State");
    expect(target.querySelector("tbody td.right")?.textContent?.trim()).toBe("120");
  });

  it("renders tabs into the window's tab bar and switches between them", () => {
    show(example("tabs"));
    const buttons = windowTabButtons();
    expect(buttons.length).toBeGreaterThan(1);
    expect(contentTabButtons()).toHaveLength(0);
    const first = target.querySelector(".body")?.textContent;
    buttons[1]?.click();
    flushSync();
    expect(target.querySelector(".body")?.textContent).not.toBe(first);
    expect(ontab).toHaveBeenCalledWith("details");
  });

  it("renders a header centred and bold and a footer right-aligned", () => {
    show(example("header-footer"));
    const lines = [...target.querySelectorAll<HTMLElement>(".line")];
    expect(lines[0]?.classList.contains("center")).toBe(true);
    expect(lines[0]?.querySelector(".bold")).not.toBeNull();
    expect(lines.at(-1)?.classList.contains("right")).toBe(true);
  });

  it("renders the full view: tabs, a table, a footer and an underlined link", () => {
    show(example("full"));
    expect(windowTabButtons().map((b) => b.textContent?.trim())).toEqual(["Overview", "Actions"]);
    expect(target.querySelector("table")).not.toBeNull();
    expect(target.textContent).toContain("data from the example provider");
    windowTabButtons()[1]?.click();
    flushSync();
    const button = target.querySelector<HTMLButtonElement>("button.link");
    expect(button?.textContent?.trim()).toBe("show details");
    expect(button?.classList.contains("underline")).toBe(true);
  });
});

describe("links", () => {
  it("runs the command with its args once and shows the reply", async () => {
    const call = vi.fn<Call>().mockResolvedValue({
      lines: [[{ text: "done", fg: 10, bg: null, bold: false }]],
      data: null,
    });
    show(view([link("go", "status", ["--verbose"])]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("done");
    });
    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith("status", ["--verbose"]);
    expect(published.at(-1)?.[0]?.[0]?.fg).toBe(10);
  });

  it("passes no args when the link has none", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    show(view([link("go", "ping")]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("ping", undefined);
    });
  });

  it("shows the refusal text of a view-only session", async () => {
    const call = vi.fn<Call>().mockRejectedValue(new CallError("view_only", "this is view only"));
    show(view([link("go")]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("this is view only");
    });
  });

  it("shows the reply lines of a refused command", async () => {
    const reply = {
      lines: [[{ text: "no such thing", fg: null, bg: null, bold: false }]],
      data: null,
    };
    const call = vi.fn<Call>().mockRejectedValue(new CallError("failed", "refused", reply));
    show(view([link("go")]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("no such thing");
    });
  });

  it("shows the message when the refused command has no reply lines", async () => {
    const reply = { lines: [], data: null };
    const call = vi.fn<Call>().mockRejectedValue(new CallError("failed", "refused", reply));
    show(view([link("go")]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("refused");
    });
  });

  it("shows a thrown value that is not an error as text", async () => {
    const call = vi.fn<Call>().mockRejectedValue("boom");
    show(view([link("go")]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("boom");
    });
  });

  it("says it needs a connection when there is no call", async () => {
    show(view([link("go")]));
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("Links need a connection.");
    });
  });

  it("returns the keyboard to the input line", async () => {
    const input = mount(InputLine, { target, props: { send: vi.fn() } });
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    show(view([link("go")]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalled();
    });
    await tick();
    expect(document.activeElement).toBe(target.querySelector("input"));
    void unmount(input);
  });
});

describe("a link result", () => {
  it("is not shown in the window: no status line and no dismiss button", async () => {
    const call = vi.fn<Call>().mockResolvedValue({
      lines: [[{ text: "done", fg: null, bg: null, bold: false }]],
      data: null,
    });
    show(view([link("go")]), { call });
    expect(target.querySelector('[role="status"]')).toBeNull();
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("done");
    });
    expect(target.querySelector('[role="status"]')).toBeNull();
    expect(target.querySelector("button.dismiss")).toBeNull();
    expect(target.textContent).not.toContain("done");
  });
});

describe("text is only ever text", () => {
  const attack = "<script>alert(1)</script>";

  it("shows markup in lines, tab labels and column headers as text", () => {
    show(
      view([
        text(attack, "<b>x</b>"),
        {
          type: "table",
          columns: [{ id: "a", header: [span("<b>head</b>")] }],
          rows: [{ type: "row", cells: [[span(attack)]] }],
        },
        { type: "tabs", tabs: [tab("<b>one</b>", [text("a")]), tab("two", [text("b")])] },
      ]),
    );
    expect(target.textContent).toContain(attack);
    expect(target.textContent).toContain("<b>x</b>");
    expect(target.textContent).toContain("<b>head</b>");
    expect(target.textContent).toContain("<b>one</b>");
    expect(target.querySelector("script")).toBeNull();
    expect(target.querySelector("b")).toBeNull();
  });

  it("shows markup in the window's tab labels as text", () => {
    show(view([{ type: "tabs", tabs: [tab("<b>one</b>", []), tab("two", [])] }]));
    expect(windowTabButtons()[0]?.textContent?.trim()).toBe("<b>one</b>");
    expect(target.querySelector("b")).toBeNull();
  });

  it("writes no style attribute except on a column", () => {
    show(example("full"));
    for (const element of target.querySelectorAll("[style]")) {
      expect(["SECTION", "COL"]).toContain(element.tagName);
    }
    expect(target.querySelectorAll("col[style]").length).toBeGreaterThan(0);
  });
});

describe("unknown and malformed parts", () => {
  it("renders the known nodes around an unknown one, with one warning", () => {
    show(view([text("before"), { type: "chart" }, text("after")]));
    expect(target.textContent).toContain("before");
    expect(target.textContent).toContain("after");
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockClear();
  });

  it("renders the known nodes around an unknown one inside a tab", () => {
    show(
      view([{ type: "tabs", tabs: [tab("A", [{ type: "chart" }, text("kept")]), tab("B", [])] }]),
    );
    expect(target.textContent).toContain("kept");
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockClear();
  });

  it("renders the rest of a table with a malformed row", () => {
    show(
      view([
        {
          type: "table",
          columns: [{ id: "a", header: [span("A")] }],
          rows: [{ type: "row" }, { type: "row", cells: [[span("fine")]] }],
        },
      ]),
    );
    expect(target.querySelectorAll("tbody tr")).toHaveLength(1);
    expect(target.textContent).toContain("fine");
    warn.mockClear();
  });

  it("leaves a cell empty when a row has fewer cells than columns", () => {
    show(
      view([
        {
          type: "table",
          columns: [
            { id: "a", header: [span("A")] },
            { id: "b", header: [span("B")] },
          ],
          rows: [{ type: "row", cells: [[span("only")]] }],
        },
      ]),
    );
    expect(target.querySelectorAll("tbody td")).toHaveLength(2);
  });
});

describe("tabs", () => {
  const nested = view([
    {
      type: "tabs",
      tabs: [
        tab("Outer", [
          {
            type: "tabs",
            tabs: [
              tab("One", [text("first")]),
              tab("Two", [text("second")]),
              tab("Three", [text("third")]),
            ],
          },
        ]),
        tab("Other", [text("elsewhere")]),
      ],
    },
  ]);

  function press(button: HTMLElement | undefined, key: string): void {
    button?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    flushSync();
  }

  it("draws nested tabs as an in-content tab strip", async () => {
    show(nested);
    expect(windowTabButtons().map((b) => b.textContent?.trim())).toEqual(["Outer", "Other"]);
    const inner = contentTabButtons();
    expect(inner.map((b) => b.textContent?.trim())).toEqual(["One", "Two", "Three"]);
    expect(target.textContent).toContain("first");
    inner[1]?.click();
    flushSync();
    expect(target.querySelector(".body")?.textContent).toContain("second");
    expect(target.querySelector(".body")?.textContent).not.toContain("first");
    expect(ontab).not.toHaveBeenCalled();
    press(contentTabButtons()[1], "ArrowRight");
    expect(target.querySelector(".body")?.textContent).toContain("third");
    press(contentTabButtons()[2], "ArrowRight");
    expect(target.querySelector(".body")?.textContent).toContain("first");
    press(contentTabButtons()[0], "ArrowLeft");
    expect(target.querySelector(".body")?.textContent).toContain("third");
    press(contentTabButtons()[2], "Home");
    expect(target.querySelector(".body")?.textContent).toContain("first");
    press(contentTabButtons()[0], "End");
    expect(target.querySelector(".body")?.textContent).toContain("third");
    press(contentTabButtons()[2], "x");
    expect(target.querySelector(".body")?.textContent).toContain("third");
    await tick();
    expect(document.activeElement).toBe(contentTabButtons()[2]);
    expect(contentTabButtons()[2]?.getAttribute("aria-selected")).toBe("true");
    expect(contentTabButtons()[0]?.getAttribute("tabindex")).toBe("-1");
  });

  it("does not use the window's tab bar for tabs next to other nodes", () => {
    show(
      view([text("above"), { type: "tabs", tabs: [tab("A", [text("a")]), tab("B", [text("b")])] }]),
    );
    expect(windowTabButtons()).toHaveLength(0);
    expect(contentTabButtons().map((b) => b.textContent?.trim())).toEqual(["A", "B"]);
    expect(target.textContent).toContain("above");
  });

  it("falls back to an in-content strip when two tabs share a label", () => {
    show(
      view([
        {
          type: "tabs",
          tabs: [
            { ...tab("Same", [text("x")]), id: "one" },
            { ...tab("Same", [text("y")]), id: "two" },
          ],
        },
      ]),
    );
    expect(windowTabButtons()).toHaveLength(0);
    expect(contentTabButtons()).toHaveLength(2);
  });

  it("falls back to the first tab when the saved one is gone", () => {
    show(example("tabs"), { activeTab: "no such tab" });
    expect(windowTabButtons()[0]?.getAttribute("aria-selected")).toBe("true");
  });

  it("shows the saved tab", () => {
    show(view([{ type: "tabs", tabs: [tab("A", [text("a")]), tab("B", [text("b")])] }]), {
      activeTab: "B",
    });
    expect(target.querySelector(".body")?.textContent).toContain("b");
    expect(windowTabButtons()[1]?.getAttribute("aria-selected")).toBe("true");
  });

  it("shows a view with one tab without a tab bar", () => {
    show(view([{ type: "tabs", tabs: [tab("Only", [text("alone")])] }]));
    expect(windowTabButtons()).toHaveLength(0);
    expect(target.textContent).toContain("alone");
  });

  it("shows nothing for a tabs node with no tabs", () => {
    show(view([{ type: "tabs", tabs: [] }, text("rest")]));
    expect(contentTabButtons()).toHaveLength(0);
    expect(target.textContent).toContain("rest");
  });
});

describe("tab ids, selected and coloured labels", () => {
  const labelled = (id: string, label: unknown, body: unknown[]): Record<string, unknown> => ({
    type: "tab",
    id,
    label,
    body,
  });
  const tabsView = (
    labels: Record<string, unknown>,
    selected?: string,
    ids: string[] = ["one", "two", "three"],
  ): Record<string, unknown> =>
    view([
      {
        type: "tabs",
        ...(selected === undefined ? {} : { selected }),
        tabs: ids.map((id) => labelled(id, labels[id] ?? id, [text(`body ${id}`)])),
      },
    ]);
  const body = (): string => target.querySelector(".body")?.textContent ?? "";
  const selectedIds = (): string[] =>
    windowTabButtons()
      .filter((b) => b.getAttribute("aria-selected") === "true")
      .map((b) => b.textContent?.trim() ?? "");

  let live: { setView(value: unknown): void } | undefined;

  function showLive(value: Record<string, unknown>, extra: Record<string, unknown> = {}): void {
    const parsed = parseView(value);
    if (parsed === null) throw new Error("not a view");
    app = mount(LiveViewShell, {
      target,
      props: {
        view: parsed,
        title: "T",
        name: "test.view",
        rect,
        onmove: vi.fn(),
        onclose: vi.fn(),
        ontab,
        ...extra,
      },
    });
    live = app as unknown as { setView(value: unknown): void };
    flushSync();
  }

  function update(value: Record<string, unknown>): void {
    live?.setView(parseView(value));
    flushSync();
  }

  it("keeps the selection when only a label changes", () => {
    showLive(tabsView({}));
    windowTabButtons()[1]?.click();
    flushSync();
    update(tabsView({ two: "Two:12m" }));
    expect(windowTabButtons()[1]?.textContent?.trim()).toBe("Two:12m");
    expect(selectedIds()).toEqual(["Two:12m"]);
    expect(body()).toContain("body two");
  });

  it("switches to the selected tab on first sight and saves it", () => {
    showLive(tabsView({}, "two"));
    expect(body()).toContain("body two");
    expect(ontab).toHaveBeenCalledWith("two");
  });

  it("yields to a saved choice on first sight", () => {
    showLive(tabsView({}, "two"), { activeTab: "three" });
    expect(body()).toContain("body three");
    expect(ontab).not.toHaveBeenCalled();
  });

  it("switches when selected changes, even over a saved choice", () => {
    showLive(tabsView({}, "one"));
    update(tabsView({}, "three"));
    expect(body()).toContain("body three");
    expect(ontab).toHaveBeenLastCalledWith("three");
  });

  it("leaves a click standing until selected changes", () => {
    showLive(tabsView({}, "three"));
    windowTabButtons()[0]?.click();
    flushSync();
    expect(body()).toContain("body one");
    update(tabsView({ three: "Three:11m" }, "three"));
    expect(body()).toContain("body one");
    update(tabsView({}, "two"));
    expect(body()).toContain("body two");
  });

  it("keeps a selection when the label changes and selected stays the same", () => {
    showLive(tabsView({}, "three"));
    update(tabsView({ three: "Three:12m" }, "three"));
    expect(body()).toContain("body three");
    expect(selectedIds()).toEqual(["Three:12m"]);
  });

  it("restores a saved choice stored as the old label text", () => {
    showLive(tabsView({ two: "Second" }), { activeTab: "Second" });
    expect(body()).toContain("body two");
  });

  it("draws span labels with their colours in the window's tab bar", () => {
    const spans = [span("Quest ", { fg: 10 }), span("12m", { fg: 11, bold: true })];
    show(tabsView({ one: spans }));
    const first = windowTabButtons()[0];
    expect(first?.textContent?.trim()).toBe("Quest 12m");
    expect(first?.querySelector(".fg-10")?.textContent).toBe("Quest ");
    expect(first?.querySelector(".fg-11.bold")?.textContent).toBe("12m");
  });

  it("draws span labels and follows selected in an in-content strip", () => {
    const spans = [span("Quest ", { fg: 10 }), span("12m", { fg: 11 })];
    const nested = (selected?: string): Record<string, unknown> =>
      view([
        text("above"),
        {
          type: "tabs",
          ...(selected === undefined ? {} : { selected }),
          tabs: [labelled("a", spans, [text("body a")]), labelled("b", "B", [text("body b")])],
        },
      ]);
    showLive(nested("b"));
    expect(contentTabButtons()[0]?.querySelector(".fg-10")?.textContent).toBe("Quest ");
    expect(body()).toContain("body b");
    contentTabButtons()[0]?.click();
    flushSync();
    expect(body()).toContain("body a");
    update(nested("b"));
    expect(body()).toContain("body a");
    update(nested("a"));
    update(nested("b"));
    expect(body()).toContain("body b");
    expect(ontab).not.toHaveBeenCalled();
  });

  describe("a removed shown tab", () => {
    const ids = (...list: string[]): Record<string, unknown> => tabsView({}, undefined, list);
    const withSelected = (selected: string, ...list: string[]): Record<string, unknown> =>
      tabsView({}, selected, list);
    const strip = (selected: string | undefined, ...list: string[]): Record<string, unknown> =>
      view([
        text("above"),
        {
          type: "tabs",
          ...(selected === undefined ? {} : { selected }),
          tabs: list.map((id) => labelled(id, id, [text(`body ${id}`)])),
        },
      ]);
    const click = (index: number): void => {
      windowTabButtons()[index]?.click();
      flushSync();
    };

    it("shows the tab that took its place, and saves it", () => {
      showLive(ids("one", "two", "three"));
      click(1);
      ontab.mockClear();
      update(ids("one", "three"));
      expect(body()).toContain("body three");
      expect(ontab).toHaveBeenLastCalledWith("three");
    });

    it("shows the new last tab when the shown last tab is removed", () => {
      showLive(ids("one", "two", "three"));
      click(2);
      update(ids("one", "two"));
      expect(body()).toContain("body two");
      expect(ontab).toHaveBeenLastCalledWith("two");
    });

    it("stays on the shown tab when a hidden tab is removed", () => {
      showLive(ids("one", "two", "three"));
      click(1);
      ontab.mockClear();
      update(ids("one", "two"));
      expect(body()).toContain("body two");
      expect(ontab).not.toHaveBeenCalled();
    });

    it("uses the old position when several tabs go at once", () => {
      showLive(ids("one", "two", "three", "four"));
      click(1);
      update(ids("one", "four"));
      expect(body()).toContain("body four");
    });

    it("shows the new last tab when every tab after the removed one is gone too", () => {
      showLive(ids("one", "two", "three", "four"));
      click(1);
      update(ids("one"));
      expect(body()).toContain("body one");
    });

    it("lets a changed selected win", () => {
      showLive(withSelected("three", "one", "two", "three"));
      click(1);
      update(withSelected("one", "one", "three"));
      expect(body()).toContain("body one");
      expect(ontab).toHaveBeenLastCalledWith("one");
    });

    it("lets a selected that first appears in the same update win", () => {
      showLive(ids("one", "two", "three", "four"));
      click(2);
      update(withSelected("one", "one", "two", "four"));
      expect(body()).toContain("body one");
      expect(ontab).toHaveBeenLastCalledWith("one");
    });

    it("shows the selected tab when it is also the neighbour and selected is unchanged", () => {
      showLive(withSelected("three", "one", "two", "three"));
      click(1);
      update(withSelected("three", "one", "three"));
      expect(body()).toContain("body three");
      expect(ontab).toHaveBeenLastCalledWith("three");
    });

    it("leaves a stale saved choice on the first tab", () => {
      showLive(ids("one", "two", "three"), { activeTab: "no such tab" });
      update(ids("one", "three"));
      expect(body()).toContain("body one");
    });

    it("does nothing for an empty new list", () => {
      showLive(ids("one", "two"));
      click(1);
      ontab.mockClear();
      update(ids());
      expect(ontab).not.toHaveBeenCalled();
    });

    it("shows the tab that took its place in an in-content strip", () => {
      showLive(strip(undefined, "a", "b", "c"));
      contentTabButtons()[1]?.click();
      flushSync();
      update(strip(undefined, "a", "c"));
      expect(body()).toContain("body c");
      expect(ontab).not.toHaveBeenCalled();
    });

    it("shows the new last tab of an in-content strip", () => {
      showLive(strip(undefined, "a", "b", "c"));
      contentTabButtons()[2]?.click();
      flushSync();
      update(strip(undefined, "a", "b"));
      expect(body()).toContain("body b");
    });

    it("keeps an in-content strip on a shown tab when a hidden one is removed", () => {
      showLive(strip(undefined, "a", "b", "c"));
      contentTabButtons()[1]?.click();
      flushSync();
      update(strip(undefined, "b", "c"));
      expect(body()).toContain("body b");
    });

    it("uses the old position in an in-content strip when several go at once", () => {
      showLive(strip(undefined, "a", "b", "c", "d"));
      contentTabButtons()[1]?.click();
      flushSync();
      update(strip(undefined, "a", "d"));
      expect(body()).toContain("body d");
    });

    it("lets a changed selected win in an in-content strip", () => {
      showLive(strip("b", "a", "b", "c"));
      update(strip("a", "a", "c"));
      expect(body()).toContain("body a");
    });

    it("shows an unchanged selected that is also the neighbour in an in-content strip", () => {
      showLive(strip("c", "a", "b", "c"));
      contentTabButtons()[1]?.click();
      flushSync();
      update(strip("c", "a", "c"));
      expect(body()).toContain("body c");
    });
  });

  it("starts an in-content strip on its first tab without selected", () => {
    show(view([text("x"), { type: "tabs", tabs: [tab("A", [text("a")]), tab("B", [text("b")])] }]));
    expect(contentTabButtons()[0]?.getAttribute("aria-selected")).toBe("true");
  });
});

describe("countdowns", () => {
  // The example's first end is 1780000000 s; start 65 s before it.
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime((1780000000 - 65) * 1000);
  });

  afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    vi.useRealTimers();
  });

  function tick1(seconds = 1): void {
    vi.advanceTimersByTime(seconds * 1000);
    flushSync();
  }

  function bold(): string {
    return target.querySelector(".line .fg-11")?.textContent ?? "";
  }

  it("shows the time left in place of the text and ticks", () => {
    show(example("countdown"));
    expect(bold()).toBe("1:05");
    tick1();
    expect(bold()).toBe("1:04");
    tick1(4);
    expect(bold()).toBe("1:00");
  });

  it("writes each format", () => {
    show(example("countdown"));
    const cells = [...target.querySelectorAll("tbody td")].map((td) => td.textContent?.trim());
    expect(cells).toEqual(["Sync", "1:01:05", "Prune", "06:05"]);
  });

  it("shows the text at the end and stops the timer when none is left", () => {
    show(
      view([{ type: "text", lines: [{ spans: [span("go!", { countdown: 1780000000 - 63 })] }] }]),
    );
    expect(target.textContent).toContain("0:02");
    expect(vi.getTimerCount()).toBe(1);
    tick1(2);
    expect(target.textContent).toContain("go!");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shares one timer between several countdowns", () => {
    show(example("countdown"));
    expect(vi.getTimerCount()).toBe(1);
  });

  it("clears the timer when the view goes away", () => {
    show(example("countdown"));
    expect(vi.getTimerCount()).toBe(1);
    if (app) void unmount(app);
    app = undefined;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows the text with no timer when the end has passed", () => {
    show(view([{ type: "text", lines: [{ spans: [span("over", { countdown: 5 })] }] }]));
    expect(target.textContent).toContain("over");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps a link span with a countdown clickable", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [] } as unknown as Reply);
    show(
      view([
        {
          type: "text",
          lines: [
            {
              spans: [span("x", { countdown: 1780000000, link: { command: "go" } })],
            },
          ],
        },
      ]),
      { call },
    );
    const button = target.querySelector<HTMLButtonElement>("button.link");
    expect(button?.textContent?.trim()).toBe("1:05");
    button?.click();
    await tick();
    expect(call).toHaveBeenCalledWith("go", undefined);
  });

  it("adds no style attribute", () => {
    show(example("countdown"));
    expect(target.querySelector(".line .fg-11")?.hasAttribute("style")).toBe(false);
  });
});

describe("center", () => {
  it("wraps a flagged view's content in one centred block", () => {
    show(view([text("ab", "cd")], { center: true }));
    const block = target.querySelector(".center .fill .block");
    expect(block).not.toBeNull();
    expect(block?.textContent).toContain("ab");
    expect(block?.textContent).toContain("cd");
  });

  it("leaves an unflagged view unwrapped", () => {
    show(view([text("ab")]));
    expect(target.querySelector(".center")).toBeNull();
    expect(target.textContent).toContain("ab");
  });
});

describe("follow_end", () => {
  const rows = (prefix: string): unknown =>
    text(...Array.from({ length: 5 }, (_, i) => `${prefix} ${i}`));
  const flagged = (extra: Record<string, unknown> = {}): Record<string, unknown> =>
    view([rows("row")], { follow_end: true, ...extra });
  const tabbed = (selected?: string): Record<string, unknown> =>
    view(
      [
        {
          type: "tabs",
          ...(selected === undefined ? {} : { selected }),
          tabs: [tab("One", [rows("one")]), tab("Two", [rows("two")])],
        },
      ],
      { follow_end: true },
    );
  const height = { value: 1000 };
  let live: { setView(value: unknown): void } | undefined;

  function scroller(): HTMLElement {
    const body = target.querySelector<HTMLElement>(".body");
    if (body === null) throw new Error("no body");
    return body;
  }

  /** Sizes the window's scroller; the follow wrapper's parent is the one scrolled. */
  function size(): HTMLElement {
    const body = scroller();
    Object.defineProperty(body, "scrollHeight", { get: () => height.value, configurable: true });
    Object.defineProperty(body, "clientHeight", { value: 100, configurable: true });
    return body;
  }

  async function showLive(value: Record<string, unknown>): Promise<HTMLElement> {
    height.value = 1000;
    const parsed = parseView(value);
    if (parsed === null) throw new Error("not a view");
    app = mount(LiveViewShell, {
      target,
      props: {
        view: parsed,
        title: "T",
        name: "test.view",
        rect,
        onmove: vi.fn(),
        onclose: vi.fn(),
        ontab,
      },
    });
    live = app as unknown as { setView(value: unknown): void };
    flushSync();
    const body = size();
    await tick();
    return body;
  }

  async function update(value: Record<string, unknown>): Promise<void> {
    live?.setView(parseView(value));
    flushSync();
    await tick();
  }

  function scrollUp(body: HTMLElement, top: number): void {
    body.scrollTop = top;
    body.dispatchEvent(new Event("scroll"));
  }

  it("opens at the bottom", async () => {
    const body = await showLive(flagged());
    expect(target.querySelector(".body > .follow")).not.toBeNull();
    expect(body.scrollTop).toBe(1000);
  });

  it("stays at the bottom when the view grows", async () => {
    const body = await showLive(flagged());
    height.value = 1400;
    await update(view([rows("row"), rows("more")], { follow_end: true }));
    expect(body.scrollTop).toBe(1400);
  });

  it("keeps the position of a reader who scrolled up", async () => {
    const body = await showLive(flagged());
    scrollUp(body, 100);
    height.value = 1400;
    await update(view([rows("row"), rows("more")], { follow_end: true }));
    expect(body.scrollTop).toBe(100);
  });

  it("opens another window tab at the bottom", async () => {
    const body = await showLive(tabbed());
    scrollUp(body, 100);
    windowTabButtons()[1]?.click();
    flushSync();
    await tick();
    expect(body.scrollTop).toBe(1000);
  });

  const nested = (selected?: string): Record<string, unknown> =>
    view(
      [
        text("lead"),
        {
          type: "tabs",
          ...(selected === undefined ? {} : { selected }),
          tabs: [tab("One", [rows("one")]), tab("Two", [rows("two")])],
        },
      ],
      { follow_end: true },
    );

  it("opens another tab inside the view at the bottom", async () => {
    const body = await showLive(nested());
    scrollUp(body, 100);
    contentTabButtons()[1]?.click();
    flushSync();
    await tick();
    expect(body.scrollTop).toBe(1000);
  });

  it("opens a tab the provider selects inside the view at the bottom", async () => {
    const body = await showLive(nested("one"));
    scrollUp(body, 100);
    await update(nested("two"));
    expect(body.scrollTop).toBe(1000);
  });

  const three = (...ids: string[]): Record<string, unknown> =>
    view([{ type: "tabs", tabs: ids.map((id) => tab(id, [rows(id)])) }], { follow_end: true });

  it("opens the tab that took the place of a removed one at the bottom", async () => {
    const body = await showLive(three("A", "B", "C"));
    windowTabButtons()[1]?.click();
    flushSync();
    await tick();
    scrollUp(body, 100);
    await update(three("A", "C"));
    expect(body.scrollTop).toBe(1000);
  });

  it("opens a tab the view selects at the bottom", async () => {
    const body = await showLive(tabbed("one"));
    scrollUp(body, 100);
    await update(tabbed("two"));
    expect(body.scrollTop).toBe(1000);
  });

  it("changes nothing for a view without the flag", async () => {
    show(view([rows("row")]));
    expect(target.querySelector(".follow")).toBeNull();
    expect(target.textContent).toContain("row 0");
  });

  it("yields to center when both are set", () => {
    show(flagged({ center: true }));
    expect(target.querySelector(".center")).not.toBeNull();
    expect(target.querySelector(".follow")).toBeNull();
  });

  // #181: the fill from the bottom is the first child's auto margin in a flex column; jsdom lays
  // nothing out (fill-from-bottom.spec.ts measures it), so this checks the child is an element.
  it("starts the follow wrapper with an element when there is no header", () => {
    show(view([text("a")], { follow_end: true }));
    expect(target.querySelector(".follow")?.firstElementChild?.textContent).toBe("a");
  });

  it("starts the follow wrapper with the header's element", () => {
    show(view([text("a")], { follow_end: true, header: [{ spans: [span("Head")] }] }));
    expect(target.querySelector(".follow")?.firstElementChild?.textContent).toBe("Head");
  });

  it("keeps the details gutter on the follow wrapper", () => {
    const section = { type: "details", summary: { spans: [span("More")] }, body: [text("in")] };
    show(view([section], { follow_end: true }));
    expect(target.querySelector(".follow.gutter")).not.toBeNull();
  });
});

describe("header rows", () => {
  const head = (...texts: string[]): unknown[] => texts.map((t) => ({ spans: [span(t)] }));
  const band = (): HTMLElement | null => target.querySelector<HTMLElement>(".headerband");

  it.each([
    ["short", ["Room"], 1],
    ["long", ["A very long room name, ".repeat(20)], 1],
  ])("wraps a %s header in a band with the row count", (_name, texts, lines) => {
    show(view([text("body")], { header: head(...texts), header_rows: 2 }));
    expect(band()?.style.getPropertyValue("--view-header-rows")).toBe("2");
    expect(band()?.querySelectorAll(".line").length).toBe(lines);
  });

  it("shows an empty band with no lines", () => {
    show(view([text("body")], { header: [], header_rows: 3 }));
    expect(band()?.style.getPropertyValue("--view-header-rows")).toBe("3");
    expect(band()?.querySelectorAll(".line").length).toBe(0);
  });

  it("keeps the span classes in the band", () => {
    show(
      view([text("body")], {
        header: [{ spans: [span("Hot", { fg: 9, bold: true })] }],
        header_rows: 1,
      }),
    );
    expect(band()?.querySelector(".fg-9.bold")?.textContent).toBe("Hot");
  });

  it("puts the band first in centre mode too", () => {
    show(view([text("body")], { header: head("Room"), header_rows: 2, center: true }));
    expect(target.querySelector(".center > .headerband")).not.toBeNull();
  });

  it("draws no band without the field", () => {
    show(view([text("body")], { header: head("Room") }));
    expect(band()).toBeNull();
    expect(target.textContent).toContain("Room");
  });
});

describe("link tooltips", () => {
  const hinted = (extra: Record<string, unknown>): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [span("go", { link: { command: "demo.go", ...extra } })] }],
  });
  const button = (): HTMLButtonElement | null =>
    target.querySelector<HTMLButtonElement>("button.link");

  it("shows the hint as the title and the description, keeping the link text as the name", () => {
    show(view([hinted({ args: ["x"], hint: "#bp.demo.go x" })]));
    expect(button()?.getAttribute("title")).toBe("#bp.demo.go x");
    expect(button()?.getAttribute("aria-description")).toBe("#bp.demo.go x");
    expect(button()?.textContent.trim()).toBe("go");
    expect(button()?.hasAttribute("aria-label")).toBe(false);
    expect(button()?.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("falls back to the command and args without a hint", () => {
    show(view([hinted({ args: ["a", "b"] })]));
    expect(button()?.getAttribute("title")).toBe("demo.go a b");
    expect(button()?.getAttribute("aria-description")).toBe("demo.go a b");
  });

  it("falls back to the command alone when there are no args", () => {
    show(view([hinted({})]));
    expect(button()?.getAttribute("title")).toBe("demo.go");
  });
});

describe("span tooltips", () => {
  const one = (label: string, extra: Record<string, unknown>): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [span(label, extra)] }],
  });

  it("puts the tooltip on a plain span", () => {
    show(view([one("tip", { tooltip: "Line one\nLine two" })]));
    expect(target.querySelector("span[title]")?.getAttribute("title")).toBe("Line one\nLine two");
  });

  it("gives a plain span without a tooltip no title", () => {
    show(view([one("tip", {})]));
    expect(target.textContent).toContain("tip");
    expect(target.querySelector("span[title]")).toBeNull();
  });

  it("shows the tooltip above the link hint on a link", () => {
    show(
      view([one("go", { tooltip: "Runs it", link: { command: "demo.go", hint: "#bp.demo.go" } })]),
    );
    const button = target.querySelector<HTMLButtonElement>("button.link");
    expect(button?.getAttribute("title")).toBe("Runs it\n#bp.demo.go");
    expect(button?.getAttribute("aria-description")).toBe("Runs it\n#bp.demo.go");
  });

  it("shows the tooltip above the command line when the link has no hint", () => {
    show(view([one("go", { tooltip: "Runs it", link: { command: "demo.go", args: ["x"] } })]));
    expect(target.querySelector("button.link")?.getAttribute("title")).toBe("Runs it\ndemo.go x");
  });

  it("leaves a link without a tooltip as it was", () => {
    show(view([one("go", { link: { command: "demo.go", hint: "#bp.demo.go" } })]));
    expect(target.querySelector("button.link")?.getAttribute("title")).toBe("#bp.demo.go");
  });

  it("shows the tooltip above the copy hint on a copy button", () => {
    show(view([one("addr", { tooltip: "The address", copy: "a" })]));
    const button = target.querySelector<HTMLButtonElement>("button.copy");
    expect(button?.getAttribute("title")).toBe("The address\nCopy to clipboard");
    expect(button?.getAttribute("aria-description")).toBe("The address\nCopy to clipboard");
  });

  it("puts the tooltip on a table header and a row cell", () => {
    show(
      view([
        {
          type: "table",
          columns: [{ id: "c", header: [span("Col", { tooltip: "Header tip" })] }],
          rows: [{ cells: [[span("cell", { tooltip: "Cell tip" })]] }],
        },
      ]),
    );
    const titles = [...target.querySelectorAll("[title]")].map((el) => el.getAttribute("title"));
    expect(titles).toContain("Header tip");
    expect(titles).toContain("Cell tip");
  });

  it("puts the tooltip on a countdown span", () => {
    show(view([one("end", { tooltip: "Time left", countdown: 1065 })]));
    expect(target.querySelector("span[title]")?.getAttribute("title")).toBe("Time left");
  });

  it("puts the tooltip on a details summary", () => {
    show(
      view([
        {
          type: "details",
          summary: { spans: [span("More", { tooltip: "Summary tip" })] },
          body: [],
        },
      ]),
    );
    expect(target.querySelector("summary [title]")?.getAttribute("title")).toBe("Summary tip");
  });
});

describe("details", () => {
  const details = (
    summary: string,
    body: unknown[],
    extra: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    type: "details",
    summary: { spans: [span(summary)] },
    body,
    ...extra,
  });

  const sections = (): HTMLDetailsElement[] => [
    ...target.querySelectorAll<HTMLDetailsElement>("details.details"),
  ];

  it("renders collapsed by default, with the summary and the body in the document", () => {
    show(view([details("More", [text("inside")])]));
    const [section] = sections();
    expect(section?.open).toBe(false);
    expect(section?.querySelector("summary")?.textContent).toBe("More");
    expect(section?.textContent).toContain("inside");
  });

  it("is open when the node says open", () => {
    show(view([details("More", [text("inside")], { open: true })]));
    expect(sections()[0]?.open).toBe(true);
  });

  it("toggles when the summary is clicked", () => {
    show(view([details("More", [text("inside")])]));
    const section = sections()[0];
    section?.querySelector("summary")?.click();
    flushSync();
    expect(section?.open).toBe(true);
    section?.querySelector("summary")?.click();
    flushSync();
    expect(section?.open).toBe(false);
  });

  it("keeps the user's toggling when the same view arrives again", async () => {
    show(view([details("More", [text("inside")])]));
    const section = sections()[0];
    section?.querySelector("summary")?.click();
    flushSync();
    await tick();
    expect(sections()[0]?.open).toBe(true);
  });

  it("owns focus, so a key on the summary is not sent to the input", () => {
    show(view([details("More", [])]));
    expect(sections()[0]?.hasAttribute("data-owns-focus")).toBe(true);
  });

  it("renders nested details", () => {
    show(
      view([details("Outer", [details("Inner", [text("deep")], { open: true })], { open: true })]),
    );
    const [outer, inner] = sections();
    expect(outer?.contains(inner ?? null)).toBe(true);
    expect(inner?.open).toBe(true);
    expect(inner?.textContent).toContain("deep");
  });

  it("renders tabs and tables in a body", () => {
    show(
      view([
        details("More", [
          { type: "tabs", tabs: [tab("One", [text("first")])] },
          {
            type: "table",
            columns: [{ id: "c", header: [span("Col")] }],
            rows: [{ cells: [[span("cell")]] }],
          },
        ]),
      ]),
    );
    expect(target.querySelector("details table")).not.toBeNull();
    expect(target.querySelector("details [role=tablist]")).not.toBeNull();
  });

  it("draws the summary with colours and bold, and with no buttons", () => {
    show(
      view([
        {
          type: "details",
          summary: {
            spans: [
              span("Hot", { fg: 9, bold: true }),
              span("go", { link: { command: "go" } }),
              span("cp", { copy: "x" }),
            ],
          },
          body: [],
        },
      ]),
    );
    const summary = target.querySelector("summary");
    expect(summary?.querySelector(".fg-9.bold")?.textContent).toBe("Hot");
    expect(summary?.querySelector("button")).toBeNull();
    expect(summary?.textContent).toBe("Hotgocp");
  });

  it("keeps a countdown running in the summary", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    try {
      show(
        view([
          {
            type: "details",
            summary: { spans: [span("t", { countdown: 1065 })] },
            body: [],
          },
        ]),
      );
      expect(target.querySelector("summary")?.textContent).toBe("1:05");
    } finally {
      if (app) void unmount(app);
      app = undefined;
      vi.useRealTimers();
    }
  });

  it("puts a link in the body to work as usual", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    show(view([details("More", [link("go", "ping")], { open: true })]), { call });
    target.querySelector<HTMLButtonElement>("details button.link")?.click();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("ping", undefined);
    });
  });

  it("renders the vendored example: the first section open, the others collapsed, one nested", () => {
    show(example("details"));
    expect(sections().map((section) => section.open)).toEqual([true, false, false, false]);
    expect(sections()[0]?.textContent).toContain("Uptime: 3 days");
    expect(sections()[1]?.contains(sections()[2] ?? null)).toBe(true);
    expect(sections()[3]?.querySelector("summary")?.textContent).toBe("Empty section");
  });

  it("writes no style attribute", () => {
    show(view([details("More", [text("inside")], { open: true })]));
    expect(target.querySelectorAll("details [style], details[style], summary[style]")).toHaveLength(
      0,
    );
  });

  it("still skips an unknown node, with one warning", () => {
    show(view([{ type: "mystery" }, text("kept")]));
    expect(target.textContent).toContain("kept");
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockClear();
  });
});

describe("details gutter", () => {
  const section = {
    type: "details",
    summary: { spans: [span("More")] },
    body: [text("inside")],
  };

  it("reserves the marker margin only when the view has a details node", () => {
    show(view([text("plain"), section]));
    expect(target.querySelector(".gutter")).not.toBeNull();
  });

  it("adds nothing to a view without one", () => {
    show(view([text("plain")]));
    expect(target.querySelector(".gutter")).toBeNull();
  });

  it("finds a details node inside a tabs panel", () => {
    show(view([{ type: "tabs", tabs: [tab("A", [text("1")]), tab("B", [section])] }]));
    expect(target.querySelector(".gutter")).not.toBeNull();
  });

  it("puts the margin on the centre box itself, with no extra wrapper", () => {
    show(view([section], { center: true }));
    expect(target.querySelector(".center.gutter")).not.toBeNull();
    expect(target.querySelectorAll(".gutter")).toHaveLength(1);
  });

  it("adds nothing to a centred view without one", () => {
    show(view([text("plain")], { center: true }));
    expect(target.querySelector(".center")).not.toBeNull();
    expect(target.querySelector(".gutter")).toBeNull();
  });
});

describe("copy spans", () => {
  const copySpan = (label: string, copy: string, extra: Record<string, unknown> = {}): unknown =>
    view([
      {
        type: "text",
        lines: [{ spans: [span("pre "), span(label, { copy, ...extra }), span(" post")] }],
      },
    ]);

  const writeText = vi.fn<(value: string) => Promise<void>>();

  beforeEach(() => {
    writeText.mockReset();
    writeText.mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const copyButton = (): HTMLButtonElement | null =>
    target.querySelector<HTMLButtonElement>("button.copy");
  const copied = (): string => target.querySelector(".copied")?.textContent ?? "";

  it("renders a button with the text, a cue, a tooltip and no stray whitespace", () => {
    show(copySpan("addr", "localhost:9999", { underline: true }));
    const button = copyButton();
    expect(button?.textContent).toBe("addr");
    expect(button?.getAttribute("title")).toBe("Copy to clipboard");
    expect(button?.getAttribute("aria-description")).toBe("Copy to clipboard");
    expect(button?.querySelector(".underline")?.textContent).toBe("addr");
    expect(target.querySelector(".line")?.textContent).toBe("pre addr post");
    expect(button?.hasAttribute("aria-label")).toBe(false);
  });

  it("writes the copy value, not the shown text, and shows Copied", async () => {
    show(copySpan("Sample", "host = x\nport = 1"));
    expect(copied()).toBe("");
    copyButton()?.click();
    await vi.waitFor(() => {
      expect(copied()).toBe("Copied");
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith("host = x\nport = 1");
    expect(target.querySelector(".copied")?.getAttribute("aria-live")).toBe("polite");
    expect(target.querySelector("textarea")).toBeNull();
  });

  it("clears Copied after a moment and restarts the wait on a second click", async () => {
    vi.useFakeTimers();
    try {
      show(copySpan("addr", "a"));
      copyButton()?.click();
      await vi.advanceTimersByTimeAsync(1000);
      expect(copied()).toBe("Copied");
      copyButton()?.click();
      await vi.advanceTimersByTimeAsync(1000);
      expect(copied()).toBe("Copied");
      await vi.advanceTimersByTimeAsync(600);
      expect(copied()).toBe("");
    } finally {
      if (app) void unmount(app);
      app = undefined;
      vi.useRealTimers();
    }
  });

  it("leaves no timer behind when the view goes away", async () => {
    vi.useFakeTimers();
    try {
      show(copySpan("addr", "a"));
      copyButton()?.click();
      await vi.advanceTimersByTimeAsync(10);
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      if (app) void unmount(app);
      app = undefined;
      flushSync();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("works with no connection: it calls nothing on the proxy", async () => {
    const call = vi.fn<Call>();
    show(copySpan("addr", "a"), { call });
    copyButton()?.click();
    await vi.waitFor(() => {
      expect(copied()).toBe("Copied");
    });
    expect(call).not.toHaveBeenCalled();
  });

  it("shows the text selected in a read-only box when the clipboard refuses", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    show(copySpan("Sample", "line one\nline two"));
    copyButton()?.click();
    await vi.waitFor(() => {
      expect(target.querySelector("textarea")).not.toBeNull();
    });
    const box = target.querySelector("textarea");
    expect(box?.readOnly).toBe(true);
    expect(box?.value).toBe("line one\nline two");
    expect(box?.getAttribute("aria-label")).toBe("Text to copy");
    expect(box?.rows).toBe(2);
    expect(box?.hasAttribute("style")).toBe(false);
    expect(document.activeElement).toBe(box);
    expect(box?.selectionStart).toBe(0);
    expect(box?.selectionEnd).toBe("line one\nline two".length);
    expect(copied()).toBe("");
  });

  it("falls back the same way when there is no Clipboard API", async () => {
    vi.stubGlobal("navigator", {});
    show(copySpan("addr", "a"));
    copyButton()?.click();
    await vi.waitFor(() => {
      expect(target.querySelector("textarea")).not.toBeNull();
    });
  });

  it("limits the fallback box to eight rows", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    show(copySpan("big", Array.from({ length: 20 }, (_, i) => String(i)).join("\n")));
    copyButton()?.click();
    await vi.waitFor(() => {
      expect(target.querySelector("textarea")?.rows).toBe(8);
    });
  });

  it("removes the fallback box on Escape and on blur", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    show(copySpan("addr", "a"));
    for (const dismiss of ["escape", "blur"]) {
      copyButton()?.click();
      await vi.waitFor(() => {
        expect(target.querySelector("textarea")).not.toBeNull();
      });
      const box = target.querySelector("textarea");
      if (dismiss === "escape") {
        box?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      } else {
        box?.dispatchEvent(new FocusEvent("blur"));
      }
      flushSync();
      expect(target.querySelector("textarea")).toBeNull();
    }
  });

  it("copies from a table cell and from inside an open details body", async () => {
    show(
      view([
        {
          type: "table",
          columns: [{ id: "c", header: [span("Col")] }],
          rows: [{ cells: [[span("cell", { copy: "from table" })]] }],
        },
        {
          type: "details",
          summary: { spans: [span("More")] },
          body: [{ type: "text", lines: [{ spans: [span("in", { copy: "from details" })] }] }],
          open: true,
        },
      ]),
    );
    const buttons = target.querySelectorAll<HTMLButtonElement>("button.copy");
    expect(buttons).toHaveLength(2);
    buttons[1]?.click();
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("from details");
    });
  });

  it("shows the countdown inside a copy button and copies the value", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    try {
      show(copySpan("end", "the end", { countdown: 1065 }));
      expect(copyButton()?.textContent).toBe("1:05");
      copyButton()?.click();
      await vi.advanceTimersByTimeAsync(0);
      expect(writeText).toHaveBeenCalledWith("the end");
    } finally {
      if (app) void unmount(app);
      app = undefined;
      vi.useRealTimers();
    }
  });

  it("renders a span with both link and copy as a link only", () => {
    show(copySpan("both", "c", { link: { command: "go" } }));
    expect(target.querySelector("button.link")).not.toBeNull();
    expect(copyButton()).toBeNull();
  });

  it("writes no style attribute", () => {
    show(copySpan("addr", "a"));
    expect(target.querySelectorAll(".body [style]")).toHaveLength(0);
  });

  it("renders the vendored example: two copy buttons, the shown text unchanged", () => {
    show(example("copy"));
    const buttons = [...target.querySelectorAll<HTMLButtonElement>("button.copy")];
    expect(buttons.map((b) => b.textContent)).toEqual(["localhost:9999", "Sample config"]);
    expect(buttons[0]?.querySelector(".underline")).not.toBeNull();
  });
});

describe("links with a prompt", () => {
  let unstub: () => void;
  let unmountHost: () => void;
  const prompt = [
    { name: "who", label: "Who" },
    { name: "n", label: "Count", required: false },
  ];
  const asking = (): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [span("ask", { link: { command: "mute", args: ["chat"], prompt } })] }],
  });
  const click = (): void => {
    target.querySelector<HTMLButtonElement>("button.link")?.click();
  };

  beforeEach(() => {
    unstub = stubDialog();
    unmountHost = mountPromptHost();
  });

  afterEach(() => {
    unmountHost();
    unstub();
  });

  it("asks first and calls with the fixed args and the typed values after OK", async () => {
    const call = vi.fn<Call>().mockResolvedValue({
      lines: [[{ text: "muted", fg: null, bg: null, bold: false }]],
      data: null,
    });
    show(view([asking()]), { call });
    click();
    await openedPrompt();
    expect(call).not.toHaveBeenCalled();
    await fillPrompt(["  Bob ", ""]);
    await submitPrompt();
    await vi.waitFor(() => {
      expect(status()).toBe("muted");
    });
    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith("mute", ["chat", "Bob"]);
  });

  it("calls nothing after Cancel and publishes no result", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    show(view([asking()]), { call });
    click();
    await openedPrompt();
    await cancelPrompt();
    await tick();
    expect(promptDialog()).toBeNull();
    expect(call).not.toHaveBeenCalled();
    expect(published).toEqual([]);
  });

  describe("with a dropdown that starts on the shown tab", () => {
    const select = [
      {
        name: "tab",
        label: "Tab",
        choices: [
          { value: "overview", label: "Overview" },
          { value: "actions", label: "Actions" },
        ],
        default: "overview",
        default_selected_tab: true,
      },
    ];
    const chooser = (): Record<string, unknown> => ({
      type: "text",
      lines: [{ spans: [span("pick", { link: { command: "pick", prompt: select } })] }],
    });
    const selected = (): string => {
      const dropdown = promptDialog()?.querySelector("select");
      if (!dropdown) throw new Error("no dropdown");
      return dropdown.value;
    };

    it("preselects the window tab that is shown", async () => {
      show(
        view([
          {
            type: "tabs",
            tabs: [tab("Overview", [chooser()]), tab("Actions", [chooser()])],
          },
        ]),
      );
      windowTabButtons()[1]?.click();
      await tick();
      flushSync();
      click();
      await openedPrompt();
      expect(selected()).toBe("actions");
    });

    it("preselects the first tab before another is chosen", async () => {
      show(view([{ type: "tabs", tabs: [tab("Overview", [chooser()]), tab("Actions", [])] }]));
      click();
      await openedPrompt();
      expect(selected()).toBe("overview");
    });

    it("preselects the shown tab for a header link too", async () => {
      show(
        view([{ type: "tabs", tabs: [tab("Overview", []), tab("Actions", [])] }], {
          header: [{ spans: [span("pick", { link: { command: "pick", prompt: select } })] }],
        }),
      );
      windowTabButtons()[1]?.click();
      await tick();
      flushSync();
      click();
      await openedPrompt();
      expect(selected()).toBe("actions");
    });

    it("uses the default when the view is not one tabs node", async () => {
      show(view([chooser()]));
      click();
      await openedPrompt();
      expect(selected()).toBe("overview");
    });
  });

  it("leaves a link without a prompt unchanged: no dialog, one call", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    show(view([link("go", "status", ["--verbose"])]), { call });
    click();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("status", ["--verbose"]);
    });
    expect(promptDialog()).toBeNull();
  });
});

describe("tab reports", () => {
  const labelled = (id: string, body: unknown[]): Record<string, unknown> => ({
    type: "tab",
    id,
    label: id,
    body,
  });
  const tabsNode = (selected?: string, ids: string[] = ["one", "two", "three"]): unknown[] => [
    {
      type: "tabs",
      ...(selected === undefined ? {} : { selected }),
      tabs: ids.map((id) => labelled(id, [text(`body ${id}`)])),
    },
  ];
  const tabsView = (selected?: string, ids?: string[]): Record<string, unknown> =>
    view(tabsNode(selected, ids));
  // A window tab bar over an outer tab whose body holds a nested strip.
  const nestedView = (selected?: string): Record<string, unknown> =>
    view([
      {
        type: "tabs",
        tabs: [
          labelled("outer", [
            {
              type: "tabs",
              ...(selected === undefined ? {} : { selected }),
              tabs: ["a", "b", "c"].map((id) => labelled(id, [text(`inner ${id}`)])),
            },
          ]),
          labelled("other", [text("elsewhere")]),
        ],
      },
    ]);

  // What the window reported and forgot, in order.
  let calls: string[];
  const tabReport = {
    report: (tab: string): void => {
      calls.push(`report ${tab}`);
    },
    forget: (tab: string): void => {
      calls.push(`forget ${tab}`);
    },
  };
  const reports = (): string[] => calls.filter((call) => call.startsWith("report "));

  let live: { setView(value: unknown): void } | undefined;

  function showLive(value: Record<string, unknown>, extra: Record<string, unknown> = {}): void {
    const parsed = parseView(value);
    if (parsed === null) throw new Error("not a view");
    app = mount(LiveViewShell, {
      target,
      props: {
        view: parsed,
        title: "T",
        name: "test.view",
        rect,
        onmove: vi.fn(),
        onclose: vi.fn(),
        ontab,
        tabReport,
        ...extra,
      },
    });
    live = app as unknown as { setView(value: unknown): void };
    flushSync();
  }

  function update(value: Record<string, unknown>): void {
    live?.setView(parseView(value));
    flushSync();
  }

  function press(button: HTMLElement | undefined, key: string): void {
    button?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    flushSync();
  }

  beforeEach(() => {
    calls = [];
  });

  it("reports the first tab on first render when nothing else chose one", () => {
    showLive(tabsView());
    expect(reports()).toEqual(["report one"]);
  });

  it("reports the saved tab, not the first, on first render", () => {
    showLive(tabsView(), { activeTab: "three" });
    expect(reports()).toEqual(["report three"]);
  });

  it("reports the selected tab on first render", () => {
    showLive(tabsView("two"));
    expect(reports()).toEqual(["report two"]);
  });

  it("reports a clicked tab and forgets the one it left", () => {
    showLive(tabsView());
    calls = [];
    windowTabButtons()[2]?.click();
    flushSync();
    expect(calls).toEqual(["forget one", "report three"]);
  });

  it("reports the old tab again after going away and back", () => {
    showLive(tabsView());
    windowTabButtons()[1]?.click();
    flushSync();
    windowTabButtons()[0]?.click();
    flushSync();
    expect(reports()).toEqual(["report one", "report two", "report one"]);
  });

  it("reports the tab a changed selected moves to", () => {
    showLive(tabsView("one"));
    update(tabsView("three"));
    expect(reports()).toEqual(["report one", "report three"]);
  });

  it("sends nothing more on a re-render that shows the same tab", () => {
    showLive(tabsView("two"));
    calls = [];
    update(tabsView("two"));
    expect(calls).toEqual([]);
    update(tabsView("two", ["one", "two", "three", "four"]));
    expect(calls).toEqual([]);
  });

  it("does not report when the shown tab is not one of the view's tabs", () => {
    showLive(tabsView(), { activeTab: "no such tab" });
    expect(reports()).toEqual(["report one"]);
    calls = [];
    update(tabsView(undefined, ["x", "y"]));
    expect(reports()).toEqual(["report x"]);
  });

  it("does not report for a view with no tabs, or for tabs inside other nodes", () => {
    showLive(view([text("plain")]));
    expect(calls).toEqual([]);
  });

  it("forgets the shown tab when the window goes away", () => {
    showLive(tabsView("two"));
    calls = [];
    if (app) void unmount(app);
    app = undefined;
    expect(calls).toEqual(["forget two"]);
  });

  it("reports nothing without a reporter", () => {
    showLive(tabsView("two"), { tabReport: undefined });
    windowTabButtons()[0]?.click();
    flushSync();
    expect(calls).toEqual([]);
  });

  it("reports the tab that took the place of a removed shown tab", () => {
    showLive(tabsView());
    windowTabButtons()[1]?.click();
    flushSync();
    calls = [];
    update(tabsView(undefined, ["one", "three"]));
    expect(calls).toEqual(["forget two", "report three"]);
  });

  it("reports the new last tab when the shown last tab is removed", () => {
    showLive(tabsView("three"));
    calls = [];
    update(tabsView("three", ["one", "two"]));
    expect(calls).toEqual(["forget three", "report two"]);
  });

  it("reports the changed selected, not the neighbour, when both happen", () => {
    showLive(tabsView("two"));
    calls = [];
    update(tabsView("one", ["one", "three"]));
    expect(reports()).toEqual(["report one"]);
  });

  it("reports nothing extra when a hidden tab is removed", () => {
    showLive(tabsView("two"));
    calls = [];
    update(tabsView("two", ["two", "three"]));
    expect(calls).toEqual([]);
  });

  it("reports the neighbour of a removed strip tab", () => {
    const strip = (...list: string[]): Record<string, unknown> =>
      view([
        text("lead"),
        { type: "tabs", tabs: list.map((id) => labelled(id, [text(`inner ${id}`)])) },
      ]);
    showLive(strip("a", "b", "c"));
    contentTabButtons()[1]?.click();
    flushSync();
    calls = [];
    update(strip("a", "c"));
    expect(calls).toEqual(["forget b", "report c"]);
  });

  describe("nested strips", () => {
    it("reports the window's tab and the strip's first tab on first render", () => {
      showLive(nestedView());
      // The strip mounts before the window bar learns its tab, so the order is not fixed.
      expect([...reports()].sort()).toEqual(["report a", "report outer"]);
    });

    it("reports the strip's selected tab on first render", () => {
      showLive(nestedView("b"));
      expect([...reports()].sort()).toEqual(["report b", "report outer"]);
    });

    it("reports a clicked strip tab and forgets the one it left", () => {
      showLive(nestedView());
      calls = [];
      contentTabButtons()[2]?.click();
      flushSync();
      expect(calls).toEqual(["forget a", "report c"]);
    });

    it("reports a key move in the strip", () => {
      showLive(nestedView());
      calls = [];
      press(contentTabButtons()[0], "ArrowRight");
      expect(calls).toEqual(["forget a", "report b"]);
    });

    it("reports the tab a changed selected moves the strip to", () => {
      showLive(nestedView("a"));
      calls = [];
      update(nestedView("c"));
      expect(calls).toEqual(["forget a", "report c"]);
    });

    it("forgets the strip's tab when its window tab is left", () => {
      showLive(nestedView());
      calls = [];
      windowTabButtons()[1]?.click();
      flushSync();
      expect(calls).toContain("forget a");
      expect(calls).toContain("report other");
    });
  });
});

describe("ViewRenderer max_lines and header only", () => {
  const lines = (...texts: string[]): Record<string, unknown>[] =>
    texts.map((line) => ({ spans: [span(line)] }));
  const body = (): string => target.querySelector(".body")?.textContent ?? "";

  it("shows the last lines of each text node and leaves header and footer whole", () => {
    show(
      view([text("a1", "a2", "a3"), text("b1", "b2", "b3")], {
        header: lines("H1", "H2", "H3"),
        footer: lines("F1", "F2", "F3"),
      }),
      { maxLines: 2 },
    );
    const shown = body();
    for (const gone of ["a1", "b1"]) expect(shown).not.toContain(gone);
    for (const kept of ["a2", "a3", "b2", "b3", "H1", "H3", "F1", "F3"]) {
      expect(shown).toContain(kept);
    }
  });

  it("shows every line without a limit", () => {
    show(view([text("a1", "a2", "a3")]));
    expect(body()).toContain("a1");
  });

  it("limits a text node inside a tab", () => {
    show(view([{ type: "tabs", tabs: [tab("One", [text("x1", "x2", "x3")])] }]), { maxLines: 1 });
    expect(body()).toContain("x3");
    expect(body()).not.toContain("x2");
  });

  it("renders only the header when asked", () => {
    show(view([text("body line")], { header: lines("the header"), footer: lines("the footer") }), {
      headerOnly: true,
    });
    expect(body()).toContain("the header");
    expect(body()).not.toContain("body line");
    expect(body()).not.toContain("the footer");
  });
});
