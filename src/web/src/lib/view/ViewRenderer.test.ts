/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallError } from "../protocol/connection";
import type { Reply } from "../protocol/types";
import { noteInputSent } from "../terminal/activity";
import InputLine from "../terminal/InputLine.svelte";
import { parseView } from "./model";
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

function status(): string {
  return target.querySelector('[role="status"]')?.textContent?.trim() ?? "";
}

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  ontab.mockReset();
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1000 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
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
    expect(ontab).toHaveBeenCalledWith(buttons[1]?.textContent?.trim());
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
    expect(target.querySelector('[role="status"] .fg-10')).not.toBeNull();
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

describe("clearing a link result", () => {
  const dismiss = (): HTMLButtonElement | null =>
    target.querySelector<HTMLButtonElement>("button.dismiss");

  async function shown(): Promise<void> {
    const call = vi.fn<Call>().mockResolvedValue({
      lines: [[{ text: "done", fg: null, bg: null, bold: false }]],
      data: null,
    });
    show(view([link("go")]), { call });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await vi.waitFor(() => {
      expect(status()).toBe("done");
    });
  }

  it("clears when the user sends a command", async () => {
    await shown();
    noteInputSent();
    flushSync();
    expect(status()).toBe("");
  });

  it("clears on the dismiss button", async () => {
    await shown();
    expect(dismiss()?.getAttribute("aria-label")).toBe("Dismiss link result");
    dismiss()?.click();
    flushSync();
    expect(status()).toBe("");
    expect(dismiss()).toBeNull();
  });

  it("has no dismiss button while there is no result", () => {
    show(view([link("go")]));
    expect(dismiss()).toBeNull();
    expect(target.querySelector('[role="status"]')).not.toBeNull();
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
