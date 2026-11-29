import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OutputLine } from "../protocol/types";
import OutputPanel from "./OutputPanel.svelte";
import type { GridSize } from "./size";

function line(text: string, extra: Partial<OutputLine["spans"][number]> = {}, prompt = false) {
  return {
    spans: [{ text, fg: null, bg: null, bold: false, ...extra }],
    prompt,
    record: "r",
  } satisfies OutputLine;
}

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function render(props: Record<string, unknown>): void {
  app = mount(OutputPanel, { target, props: { lines: [], ...props } });
  flushSync();
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  vi.restoreAllMocks();
});

describe("OutputPanel", () => {
  it("is a log with one element per line and a class per colour", () => {
    render({ lines: [line("hi", { fg: 1, bg: 2, bold: true })] });
    expect(target.querySelector('[role="log"]')).not.toBeNull();
    const span = target.querySelector(".line span");
    expect(span?.textContent).toBe("hi");
    expect([...(span?.classList ?? [])]).toEqual(expect.arrayContaining(["fg-1", "bg-2", "bold"]));
    expect(span?.hasAttribute("style")).toBe(false);
  });

  it("is reachable by keyboard so the scrollable log can be scrolled", () => {
    render({ lines: [line("hi")] });
    expect(target.querySelector('[role="log"]')?.getAttribute("tabindex")).toBe("0");
  });

  it("shows text as text, never as HTML", () => {
    render({ lines: [line("<b>world</b><img src=x onerror=alert(1)>")] });
    expect(target.querySelector(".line b")).toBeNull();
    expect(target.querySelector(".line img")).toBeNull();
    expect(target.querySelector(".line")?.textContent).toBe(
      "<b>world</b><img src=x onerror=alert(1)>",
    );
  });

  it("marks a prompt line", () => {
    render({ lines: [line("a"), line("> ", {}, true)] });
    const rows = target.querySelectorAll(".line");
    expect(rows[0]?.classList.contains("prompt")).toBe(false);
    expect(rows[1]?.classList.contains("prompt")).toBe(true);
  });

  it("shows only the newest maxLines", () => {
    render({ lines: [line("a"), line("b"), line("c")], maxLines: 2 });
    expect([...target.querySelectorAll(".line")].map((row) => row.textContent)).toEqual(["b", "c"]);
  });

  it("scrolls to the end while pinned and offers a jump after scrolling up", async () => {
    render({ lines: [line("a")] });
    const log = target.querySelector<HTMLElement>('[role="log"]');
    if (!log) throw new Error("no log");
    Object.defineProperty(log, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(log, "clientHeight", { value: 100, configurable: true });
    log.scrollTop = 0;
    log.dispatchEvent(new Event("scroll"));
    flushSync();
    const jump = target.querySelector("button");
    expect(jump?.textContent).toBe("Jump to newest");
    jump?.click();
    flushSync();
    expect(log.scrollTop).toBe(1000);
    expect(target.querySelector("button")).toBeNull();
    log.scrollTop = 900;
    log.dispatchEvent(new Event("scroll"));
    flushSync();
    expect(target.querySelector("button")).toBeNull();
    await tick();
  });

  it("does not scroll while the reader is up the log", async () => {
    const lines = [line("a")];
    app = mount(OutputPanel, { target, props: { lines } });
    flushSync();
    const log = target.querySelector<HTMLElement>('[role="log"]');
    if (!log) throw new Error("no log");
    Object.defineProperty(log, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(log, "clientHeight", { value: 100, configurable: true });
    log.scrollTop = 0;
    log.dispatchEvent(new Event("scroll"));
    flushSync();
    await tick();
    expect(log.scrollTop).toBe(0);
  });

  describe("size", () => {
    function layout(): void {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", {
        configurable: true,
        get: () => 800,
      });
      Object.defineProperty(HTMLElement.prototype, "clientHeight", {
        configurable: true,
        get: () => 400,
      });
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
        width: 80,
        height: 20,
      } as DOMRect);
    }

    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
      Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
    });

    it("reports the grid on mount and when the window resizes", () => {
      layout();
      const sizes: GridSize[] = [];
      render({ onsize: (size: GridSize) => sizes.push(size) });
      expect(sizes).toEqual([{ cols: 100, rows: 20 }]);
      window.dispatchEvent(new Event("resize"));
      flushSync();
      expect(sizes).toHaveLength(2);
    });

    it("reports nothing before the font has a size", () => {
      const sizes: GridSize[] = [];
      render({ onsize: (size: GridSize) => sizes.push(size) });
      expect(sizes).toEqual([]);
    });

    it("works without a listener", () => {
      layout();
      render({});
      window.dispatchEvent(new Event("resize"));
      expect(target.querySelector(".probe")).not.toBeNull();
    });
  });
});
