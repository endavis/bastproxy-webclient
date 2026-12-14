import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallError } from "../protocol/connection";
import { showLinkResult } from "../view/linkResult";
import type { OutputLine, Reply } from "../protocol/types";
import { noteInputSent } from "./activity";
import {
  cancelPrompt,
  fillPrompt,
  mountPromptHost,
  openedPrompt,
  promptDialog,
  stubDialog,
  submitPrompt,
} from "../view/testing/promptHost";
import InputLine from "./InputLine.svelte";
import OutputPanel from "./OutputPanel.svelte";
import type { GridSize } from "./size";
import LinesHarness from "./testing/LinesHarness.svelte";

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

  // #181: the fill from the bottom is the first line's auto margin in a flex column. jsdom lays
  // nothing out; the e2e test fill-from-bottom.spec.ts measures it. Here only the structure the
  // style relies on: the first div child of the log is a line, and the probe is a span.
  it("has a line as the first div of the log and the probe as a span", () => {
    render({ lines: [line("a"), line("b")] });
    const log = target.querySelector('[role="log"]');
    expect(log?.querySelector(":scope > div:first-of-type")?.classList.contains("line")).toBe(true);
    expect(log?.querySelector(":scope > .probe")?.tagName).toBe("SPAN");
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

    it("reports the grid again when the font changes", () => {
      layout();
      // The probe is wider once the output is at 150%.
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        const big = this.parentElement?.style.fontSize === "150%";
        return { width: big ? 160 : 80, height: 20 } as DOMRect;
      });
      const sizes: GridSize[] = [];
      const controls: { setFont?: (next: { fontFamily?: string; fontSize?: number }) => void } = {};
      app = mount(LinesHarness, {
        target,
        props: { lines: [], controls, onsize: (size: GridSize) => sizes.push(size) },
      });
      flushSync();
      expect(sizes.at(-1)).toEqual({ cols: 100, rows: 20 });
      controls.setFont?.({ fontSize: 150 });
      flushSync();
      expect(sizes.at(-1)).toEqual({ cols: 50, rows: 20 });
    });

    it("works without a listener", () => {
      layout();
      render({});
      window.dispatchEvent(new Event("resize"));
      expect(target.querySelector(".probe")).not.toBeNull();
    });
  });
});

describe("OutputPanel font", () => {
  const output = (): HTMLElement => {
    const node = target.querySelector<HTMLElement>('[role="log"]');
    if (!node) throw new Error("no log");
    return node;
  };

  it("applies a family and a size to the output", () => {
    render({ fontFamily: "courier", fontSize: 120 });
    expect(output().style.getPropertyValue("font-family")).toContain("Courier New");
    expect(output().style.getPropertyValue("font-size")).toBe("120%");
  });

  it("sets no inline font without a choice", () => {
    render({});
    expect(output().style.getPropertyValue("font-family")).toBe("");
    expect(output().style.getPropertyValue("font-size")).toBe("");
  });

  it("clears the inline font when the choice is removed", () => {
    const controls: { setFont?: (next: { fontFamily?: string; fontSize?: number }) => void } = {};
    app = mount(LinesHarness, { target, props: { lines: [], controls } });
    flushSync();
    controls.setFont?.({ fontFamily: "sans", fontSize: 80 });
    flushSync();
    expect(output().style.getPropertyValue("font-size")).toBe("80%");
    controls.setFont?.({});
    flushSync();
    expect(output().style.getPropertyValue("font-family")).toBe("");
    expect(output().style.getPropertyValue("font-size")).toBe("");
  });
});

describe("OutputPanel links", () => {
  type Call = (command: string, args?: string | string[] | null) => Promise<Reply>;
  const ok: Reply = { lines: [[{ text: "ran it", fg: null, bg: null, bold: false }]], data: null };
  const linked = (text = "go", link: unknown = { command: "demo.go", args: ["a"] }) =>
    line(text, { link } as never);
  const button = (): HTMLButtonElement | null =>
    target.querySelector<HTMLButtonElement>("button.link");

  it("shows a span with a link as a button that keeps its colour classes", () => {
    render({ lines: [linked("go")] });
    expect(button()?.textContent).toBe("go");
    expect(button()?.getAttribute("type")).toBe("button");
  });

  it("keeps the colour classes on a link", () => {
    render({ lines: [line("go", { fg: 1, bold: true, link: { command: "x" } } as never)] });
    expect([...(button()?.classList ?? [])]).toEqual(
      expect.arrayContaining(["link", "fg-1", "bold"]),
    );
  });

  it("renders a span without a link as before", () => {
    render({ lines: [line("hi")] });
    expect(button()).toBeNull();
    expect(target.querySelector(".line span")?.textContent).toBe("hi");
  });

  it.each([
    ["a string", "demo.go"],
    ["no command", { args: "x" }],
    ["an empty command", { command: "" }],
    ["a numeric command", { command: 4 }],
  ])("shows the text of a malformed link (%s) as plain text", (_name, link) => {
    render({ lines: [linked("go", link)] });
    expect(button()).toBeNull();
    expect(target.querySelector(".line")?.textContent).toBe("go");
  });

  it("runs the command and args on a click and shows the result", async () => {
    const call = vi.fn<Call>().mockResolvedValue(ok);
    render({ lines: [linked()], call });
    expect(target.querySelector('[role="status"]')).toBeNull();
    button()?.click();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo.go", ["a"]);
    });
    await vi.waitFor(() => {
      expect(target.querySelector('[role="status"]')?.textContent).toContain("ran it");
    });
  });

  it("shows the reply of a refused command, as a view-only session gets", async () => {
    const reply: Reply = {
      lines: [[{ text: "view only", fg: null, bg: null, bold: false }]],
      data: null,
    };
    const call = vi.fn<Call>().mockRejectedValue(new CallError("failed", "x", reply));
    render({ lines: [linked()], call });
    button()?.click();
    await vi.waitFor(() => {
      expect(target.querySelector('[role="status"]')?.textContent).toContain("view only");
    });
  });

  it("says a link needs a connection when there is no call", async () => {
    render({ lines: [linked()] });
    button()?.click();
    await vi.waitFor(() => {
      expect(target.querySelector('[role="status"]')?.textContent).toContain("need a connection");
    });
  });

  it("returns the keyboard to the input line after a click", async () => {
    const input = mount(InputLine, { target, props: { send: vi.fn() } });
    const call = vi.fn<Call>().mockResolvedValue(ok);
    render({ lines: [linked()], call });
    button()?.focus();
    button()?.click();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalled();
    });
    await tick();
    expect(document.activeElement).toBe(target.querySelector("input"));
    void unmount(input);
  });

  it("does not start a selection on a primary mouse press, but leaves other buttons", () => {
    render({ lines: [linked()] });
    const down = (init: MouseEventInit): MouseEvent => {
      const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true, ...init });
      button()?.dispatchEvent(event);
      return event;
    };
    expect(down({ button: 0 }).defaultPrevented).toBe(true);
    expect(down({ button: 2 }).defaultPrevented).toBe(false);
  });

  describe("a press on a link with a menu open", () => {
    const press = (): void => {
      button()?.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }),
      );
    };

    it("blurs a focused menu item so the menu can close", () => {
      render({ lines: [linked()] });
      const menu = document.createElement("div");
      menu.setAttribute("role", "menu");
      const item = document.createElement("button");
      item.setAttribute("role", "menuitem");
      menu.append(item);
      document.body.append(menu);
      item.focus();
      expect(document.activeElement).toBe(item);
      press();
      expect(document.activeElement).not.toBe(item);
      menu.remove();
    });

    it("keeps the caret of the focused input when it clears the selection", () => {
      render({ lines: [linked()] });
      const input = document.createElement("input");
      input.value = "abcd";
      document.body.append(input);
      input.focus();
      input.setSelectionRange(1, 3, "backward");
      // A browser drops the field's caret on removeAllRanges; jsdom does not, so mimic it.
      const clear = vi.spyOn(window.getSelection() as Selection, "removeAllRanges");
      clear.mockImplementation(() => {
        input.setSelectionRange(4, 4);
      });
      press();
      expect(clear).toHaveBeenCalled();
      expect([input.selectionStart, input.selectionEnd, input.selectionDirection]).toEqual([
        1,
        3,
        "backward",
      ]);
      clear.mockRestore();
      input.remove();
    });

    it("leaves the input's focus alone", () => {
      render({ lines: [linked()] });
      const input = document.createElement("input");
      document.body.append(input);
      input.focus();
      press();
      expect(document.activeElement).toBe(input);
      input.remove();
    });
  });

  describe("clearing the result", () => {
    const shown = async (): Promise<void> => {
      const call = vi.fn<Call>().mockResolvedValue(ok);
      render({ lines: [linked()], call });
      button()?.click();
      await vi.waitFor(() => {
        expect(target.querySelector('[role="status"]')?.textContent).toContain("ran it");
      });
    };

    it("clears when the user sends a command", async () => {
      await shown();
      noteInputSent();
      flushSync();
      expect(target.querySelector('[role="status"]')).toBeNull();
    });

    it("clears when a new line arrives", async () => {
      const call = vi.fn<Call>().mockResolvedValue(ok);
      const first = linked();
      const controls: { set?: (next: readonly OutputLine[]) => void } = {};
      app = mount(LinesHarness, { target, props: { lines: [first], call, controls } });
      flushSync();
      button()?.click();
      await vi.waitFor(() => {
        expect(target.querySelector('[role="status"]')).not.toBeNull();
      });
      controls.set?.([first, line("next")]);
      flushSync();
      expect(target.querySelector('[role="status"]')).toBeNull();
    });

    it("keeps the result when the same lines render again", async () => {
      const call = vi.fn<Call>().mockResolvedValue(ok);
      const first = linked();
      const controls: { set?: (next: readonly OutputLine[]) => void } = {};
      app = mount(LinesHarness, { target, props: { lines: [first], call, controls } });
      flushSync();
      button()?.click();
      await vi.waitFor(() => {
        expect(target.querySelector('[role="status"]')).not.toBeNull();
      });
      controls.set?.([first]);
      flushSync();
      expect(target.querySelector('[role="status"]')?.textContent).toContain("ran it");
    });

    it("clears on the dismiss button", async () => {
      await shown();
      const dismiss = target.querySelector<HTMLButtonElement>("button.dismiss");
      expect(dismiss?.getAttribute("aria-label")).toBe("Dismiss link result");
      dismiss?.click();
      flushSync();
      expect(target.querySelector('[role="status"]')).toBeNull();
    });
  });

  describe("clearing the result with Escape", () => {
    let inputApp: ReturnType<typeof mount> | undefined;
    afterEach(() => {
      if (inputApp) void unmount(inputApp);
      inputApp = undefined;
    });

    const shown = async (): Promise<HTMLInputElement> => {
      inputApp = mount(InputLine, { target, props: { send: vi.fn() } });
      const call = vi.fn<Call>().mockResolvedValue(ok);
      render({ lines: [linked()], call });
      button()?.click();
      await vi.waitFor(() => {
        expect(target.querySelector('[role="status"]')?.textContent).toContain("ran it");
      });
      await tick();
      const input = target.querySelector("input");
      if (!input) throw new Error("no input");
      input.value = "look";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
      return input;
    };

    const escape = (from: Element): KeyboardEvent => {
      const event = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      from.dispatchEvent(event);
      flushSync();
      return event;
    };

    it("clears in the input and keeps its text and focus", async () => {
      const input = await shown();
      escape(input);
      expect(target.querySelector('[role="status"]')).toBeNull();
      expect(input.value).toBe("look");
      expect(document.activeElement).toBe(input);
    });

    it("leaves the result when another component already handled the press", async () => {
      const input = await shown();
      input.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
      escape(input);
      expect(target.querySelector('[role="status"]')).not.toBeNull();
    });

    it("leaves the result when the press is in the copy box or a menu", async () => {
      await shown();
      const area = document.createElement("textarea");
      target.append(area);
      area.addEventListener("keydown", (event) => event.stopPropagation());
      escape(area);
      const menu = document.createElement("ul");
      menu.setAttribute("role", "menu");
      target.append(menu);
      escape(menu);
      expect(target.querySelector('[role="status"]')).not.toBeNull();
    });

    it("leaves the result while a menu or a dialog is open", async () => {
      const input = await shown();
      const menu = document.createElement("ul");
      menu.setAttribute("role", "menu");
      target.append(menu);
      const event = escape(input);
      expect(event.defaultPrevented).toBe(false);
      expect(target.querySelector('[role="status"]')).not.toBeNull();
      menu.remove();
    });

    it("does nothing without a result and does not prevent the press", () => {
      inputApp = mount(InputLine, { target, props: { send: vi.fn() } });
      render({ lines: [linked()] });
      const input = target.querySelector("input");
      if (!input) throw new Error("no input");
      input.focus();
      expect(escape(input).defaultPrevented).toBe(false);
    });
  });
});

describe("OutputPanel replies to view links", () => {
  const result = (): string =>
    target.querySelector('[aria-label="Link result"] > div')?.textContent.trim() ?? "";
  const reply = [[{ text: "from a window", fg: null, bg: null, bold: false }]];

  it("shows a published reply in the link result", () => {
    render({ lines: [line("hi")] });
    expect(result()).toBe("");
    showLinkResult(reply);
    flushSync();
    expect(result()).toBe("from a window");
  });

  it("clears a published reply on the user's next command", () => {
    render({ lines: [line("hi")] });
    showLinkResult(reply);
    flushSync();
    noteInputSent();
    flushSync();
    expect(result()).toBe("");
  });

  it("clears a published reply when a new line arrives", () => {
    const first = line("hi");
    const controls: { set?: (next: readonly OutputLine[]) => void } = {};
    app = mount(LinesHarness, { target, props: { lines: [first], controls } });
    flushSync();
    showLinkResult(reply);
    flushSync();
    controls.set?.([first, line("next")]);
    flushSync();
    expect(result()).toBe("");
  });

  it("clears a published reply on the dismiss button", () => {
    render({ lines: [line("hi")] });
    showLinkResult(reply);
    flushSync();
    target.querySelector<HTMLButtonElement>("button.dismiss")?.click();
    flushSync();
    expect(result()).toBe("");
  });

  it("clears a published reply with Escape in the input line", () => {
    const inputApp = mount(InputLine, { target, props: { send: vi.fn() } });
    render({ lines: [line("hi")] });
    showLinkResult(reply);
    flushSync();
    const input = target.querySelector("input");
    if (!input) throw new Error("no input");
    input.focus();
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    flushSync();
    expect(result()).toBe("");
    void unmount(inputApp);
  });
});

describe("OutputPanel link tooltips", () => {
  const linked = (link: unknown): OutputLine => line("go north", { link } as never);
  const button = (): HTMLButtonElement | null =>
    target.querySelector<HTMLButtonElement>("button.link");

  it("shows the hint as the title and the description", () => {
    render({ lines: [linked({ command: "demo.go", args: ["north"], hint: "#bp.demo.go north" })] });
    expect(button()?.getAttribute("title")).toBe("#bp.demo.go north");
    expect(button()?.getAttribute("aria-description")).toBe("#bp.demo.go north");
  });

  it("keeps the link text as the name: no aria-label or aria-labelledby", () => {
    render({ lines: [linked({ command: "demo.go", hint: "#bp.demo.go" })] });
    expect(button()?.textContent.trim()).toBe("go north");
    expect(button()?.hasAttribute("aria-label")).toBe(false);
    expect(button()?.hasAttribute("aria-labelledby")).toBe(false);
  });

  it.each([
    ["an args list", { command: "demo.go", args: ["a", "b"] }, "demo.go a b"],
    ["an args string", { command: "demo.go", args: "a b" }, "demo.go a b"],
    ["no args", { command: "demo.go" }, "demo.go"],
  ])("falls back to the command and %s without a hint", (_name, link, expected) => {
    render({ lines: [linked(link)] });
    expect(button()?.getAttribute("title")).toBe(expected);
    expect(button()?.getAttribute("aria-description")).toBe(expected);
  });

  it("ignores a hint that is not a one-line string", () => {
    render({ lines: [linked({ command: "demo.go", hint: "a\nb" })] });
    expect(button()?.getAttribute("title")).toBe("demo.go");
  });
});

describe("OutputPanel links with a prompt", () => {
  type Call = (command: string, args?: string | string[] | null) => Promise<Reply>;
  const ok: Reply = { lines: [[{ text: "ran it", fg: null, bg: null, bold: false }]], data: null };
  const prompt = [{ name: "who", label: "Who" }];
  const asking = (link: unknown = { command: "demo.mute", args: ["chat"], prompt }) =>
    line("mute", { link } as never);
  const button = (): HTMLButtonElement | null =>
    target.querySelector<HTMLButtonElement>("button.link");
  let unstub: () => void;
  let unmountHost: () => void;

  beforeEach(() => {
    unstub = stubDialog();
    unmountHost = mountPromptHost();
  });

  afterEach(() => {
    unmountHost();
    unstub();
  });

  it("asks, then calls with the fixed args and the typed value after OK", async () => {
    const call = vi.fn<Call>().mockResolvedValue(ok);
    render({ lines: [asking()], call });
    button()?.click();
    const dialog = await openedPrompt();
    expect(dialog.querySelector("h2")?.textContent).toBe("mute");
    expect(call).not.toHaveBeenCalled();
    await fillPrompt(["Bob"]);
    await submitPrompt();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo.mute", ["chat", "Bob"]);
    });
    await vi.waitFor(() => {
      expect(target.querySelector('[role="status"]')?.textContent).toContain("ran it");
    });
  });

  it("calls nothing after Cancel and leaves the result alone", async () => {
    const call = vi.fn<Call>().mockResolvedValue(ok);
    render({ lines: [asking()], call });
    showLinkResult(ok.lines);
    await tick();
    flushSync();
    button()?.click();
    await openedPrompt();
    await cancelPrompt();
    await tick();
    expect(promptDialog()).toBeNull();
    expect(call).not.toHaveBeenCalled();
    expect(target.querySelector('[role="status"]')?.textContent).toContain("ran it");
  });

  it("starts a dropdown on its default: an output link has no shown tab", async () => {
    const call = vi.fn<Call>().mockResolvedValue(ok);
    const choosing = [
      {
        name: "tab",
        label: "Tab",
        choices: [
          { value: "one", label: "One" },
          { value: "two", label: "Two" },
        ],
        default: "two",
        default_selected_tab: true,
      },
    ];
    render({ lines: [asking({ command: "demo.pick", prompt: choosing })], call });
    button()?.click();
    const dialog = await openedPrompt();
    expect(dialog.querySelector("select")?.value).toBe("two");
    await submitPrompt();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo.pick", ["two"]);
    });
  });

  it("stays a link with fill and default_from, and starts the field on the first fill", async () => {
    const call = vi.fn<Call>().mockResolvedValue(ok);
    const renaming = [
      {
        name: "tab",
        label: "Tab",
        choices: [
          { value: "one", label: "One", fill: "First" },
          { value: "two", label: "Two" },
        ],
      },
      { name: "label", label: "Label", default_from: "tab" },
    ];
    render({ lines: [asking({ command: "demo.rename", prompt: renaming })], call });
    button()?.click();
    const dialog = await openedPrompt();
    expect(dialog.querySelector("input")?.value).toBe("First");
    await submitPrompt();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo.rename", ["one", "First"]);
    });
  });

  it("shows a link with a malformed prompt as plain text", () => {
    render({ lines: [asking({ command: "demo.mute", prompt: [] })] });
    expect(button()).toBeNull();
  });

  it("runs a link without a prompt at once", async () => {
    const call = vi.fn<Call>().mockResolvedValue(ok);
    render({ lines: [asking({ command: "demo.go", args: ["a"] })], call });
    button()?.click();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo.go", ["a"]);
    });
    expect(promptDialog()).toBeNull();
  });
});
