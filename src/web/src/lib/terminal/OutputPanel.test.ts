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

  describe("pinning", () => {
    function sized(height: { value: number }): HTMLElement {
      const log = target.querySelector<HTMLElement>('[role="log"]');
      if (!log) throw new Error("no log");
      Object.defineProperty(log, "scrollHeight", { get: () => height.value, configurable: true });
      Object.defineProperty(log, "clientHeight", { value: 100, configurable: true });
      return log;
    }

    it("stays pinned when content grows under it without the reader scrolling", async () => {
      render({ lines: [line("a")] });
      const height = { value: 1000 };
      const log = sized(height);
      log.scrollTop = 900;
      log.dispatchEvent(new Event("scroll"));
      height.value = 1500;
      log.dispatchEvent(new Event("scroll"));
      flushSync();
      expect(target.querySelector("button")).toBeNull();
      await tick();
    });

    it("unpins when the reader scrolls up from where it was scrolled to", async () => {
      render({ lines: [line("a")] });
      const height = { value: 1000 };
      const log = sized(height);
      log.scrollTop = 900;
      log.dispatchEvent(new Event("scroll"));
      log.scrollTop = 500;
      log.dispatchEvent(new Event("scroll"));
      flushSync();
      expect(target.querySelector("button")?.textContent).toBe("Jump to newest");
      await tick();
    });

    it("scrolls once more a frame later when the content grew after the scroll", async () => {
      const frames: FrameRequestCallback[] = [];
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
        frames.push(callback),
      );
      vi.stubGlobal("cancelAnimationFrame", vi.fn());
      try {
        render({ lines: [line("a")] });
        const height = { value: 1000 };
        const log = sized(height);
        log.scrollTop = 0;
        log.dispatchEvent(new Event("scroll"));
        flushSync();
        target.querySelector("button")?.click();
        flushSync();
        expect(frames).toHaveLength(1);
        height.value = 1600;
        frames[0]?.(0);
        expect(log.scrollTop).toBe(1600);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("does not scroll again a frame later when already at the end", async () => {
      const frames: FrameRequestCallback[] = [];
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
        frames.push(callback),
      );
      vi.stubGlobal("cancelAnimationFrame", vi.fn());
      try {
        render({ lines: [line("a")] });
        const log = sized({ value: 1000 });
        target.querySelector("button")?.click();
        await tick();
        const sets = vi.fn();
        const descriptor = { get: () => 900, set: sets, configurable: true };
        Object.defineProperty(log, "scrollTop", descriptor);
        for (const frame of frames.splice(0)) frame(0);
        expect(sets).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("cancels a pending follow-up scroll on unmount", async () => {
      const cancel = vi.fn();
      vi.stubGlobal("requestAnimationFrame", () => 7);
      vi.stubGlobal("cancelAnimationFrame", cancel);
      try {
        render({ lines: [line("a")] });
        await tick();
        void unmount(app as ReturnType<typeof mount>);
        app = undefined;
        expect(cancel).toHaveBeenCalledWith(7);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("works where requestAnimationFrame is missing", async () => {
      vi.stubGlobal("requestAnimationFrame", undefined);
      try {
        expect(() => render({ lines: [line("a")] })).not.toThrow();
        await tick();
      } finally {
        vi.unstubAllGlobals();
      }
    });

    describe("with a ResizeObserver", () => {
      let callback: (() => void) | undefined;
      const disconnect = vi.fn();

      beforeEach(() => {
        callback = undefined;
        disconnect.mockClear();
        vi.stubGlobal(
          "ResizeObserver",
          class {
            constructor(cb: () => void) {
              callback = cb;
            }
            observe(): void {}
            disconnect = disconnect;
          },
        );
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it("scrolls to the end on resize while pinned", async () => {
        render({ lines: [line("a")] });
        await tick();
        const log = sized({ value: 1000 });
        callback?.();
        expect(log.scrollTop).toBe(1000);
      });

      it("does not scroll on resize once the reader scrolled up", async () => {
        render({ lines: [line("a")] });
        await tick();
        const log = sized({ value: 1000 });
        log.scrollTop = 900;
        log.dispatchEvent(new Event("scroll"));
        log.scrollTop = 0;
        log.dispatchEvent(new Event("scroll"));
        flushSync();
        callback?.();
        expect(log.scrollTop).toBe(0);
      });

      it("disconnects on unmount", () => {
        render({ lines: [line("a")] });
        void unmount(app as ReturnType<typeof mount>);
        app = undefined;
        expect(disconnect).toHaveBeenCalled();
      });
    });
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
