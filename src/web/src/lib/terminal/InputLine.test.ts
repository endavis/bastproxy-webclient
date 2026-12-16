import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NOT_SENT_TEXT } from "../protocol/connection";
import { onInputSent } from "./activity";
import InputLine from "./InputLine.svelte";
import { insertText } from "./insert";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function render(
  send: (text: string) => boolean | Promise<boolean>,
  viewOnly = false,
): HTMLInputElement {
  app = mount(InputLine, { target, props: { send, viewOnly } });
  flushSync();
  const input = target.querySelector("input");
  if (!input) throw new Error("no input");
  return input;
}

function press(input: HTMLInputElement, key: string): void {
  input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  flushSync();
}

function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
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
});

describe("InputLine", () => {
  it("takes text inserted from elsewhere without sending it, replacing what was typed", () => {
    const send = vi.fn(() => true);
    const input = render(send);
    type(input, "old");
    insertText("#bp.x.y arg");
    flushSync();
    expect(input.value).toBe("#bp.x.y arg");
    expect(send).not.toHaveBeenCalled();
  });

  it("stops listening for inserted text once unmounted", () => {
    const input = render(() => true);
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    insertText("late");
    expect(input.value).toBe("");
  });

  it("has an input with a label", () => {
    const input = render(() => true);
    expect(target.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
  });

  it("sends on Enter and clears", () => {
    const sent: string[] = [];
    const input = render((text) => (sent.push(text), true));
    type(input, "look");
    press(input, "Enter");
    expect(sent).toEqual(["look"]);
    expect(input.value).toBe("");
  });

  it("tells the panels that input was sent after a successful send", () => {
    const heard = vi.fn();
    const stop = onInputSent(heard);
    const input = render(() => true);
    type(input, "look");
    press(input, "Enter");
    stop();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("does not tell the panels when the send is refused", () => {
    const heard = vi.fn();
    const stop = onInputSent(heard);
    const input = render(() => false);
    type(input, "look");
    press(input, "Enter");
    stop();
    expect(heard).not.toHaveBeenCalled();
  });

  it("keeps the text and says so when the send fails", () => {
    const input = render(() => false);
    type(input, "look");
    press(input, "Enter");
    expect(input.value).toBe("look");
    expect(target.querySelector('[role="status"]')?.textContent).toContain("Not sent");
  });

  it("says the connection is not open, adds no history and clears the notice on typing", () => {
    const input = render(() => false);
    type(input, "look");
    press(input, "Enter");
    expect(target.querySelector('[role="status"]')?.textContent).toBe(NOT_SENT_TEXT);
    press(input, "ArrowUp");
    expect(input.value).toBe("look");
    type(input, "look n");
    expect(target.querySelector('[role="status"]')).toBeNull();
  });

  it("clears the notice after a send that works", () => {
    let ok = false;
    const input = render(() => ok);
    type(input, "look");
    press(input, "Enter");
    ok = true;
    press(input, "Enter");
    expect(target.querySelector('[role="status"]')).toBeNull();
  });

  it("walks the history with the arrows and keeps the draft", () => {
    const input = render(() => true);
    for (const text of ["one", "two"]) {
      type(input, text);
      press(input, "Enter");
    }
    type(input, "draft");
    press(input, "ArrowUp");
    expect(input.value).toBe("two");
    press(input, "ArrowUp");
    expect(input.value).toBe("one");
    press(input, "ArrowUp");
    expect(input.value).toBe("one");
    press(input, "ArrowDown");
    expect(input.value).toBe("two");
    press(input, "ArrowDown");
    expect(input.value).toBe("draft");
    press(input, "ArrowDown");
    expect(input.value).toBe("draft");
  });

  it("ignores other keys", () => {
    const input = render(() => true);
    type(input, "a");
    press(input, "x");
    expect(input.value).toBe("a");
  });

  it("is disabled with a notice when view only", () => {
    const input = render(() => true, true);
    expect(input.disabled).toBe(true);
    expect(target.querySelector('[role="status"]')?.textContent).toContain("view only");
  });
  describe("focus", () => {
    function click(element: Element, init: MouseEventInit = {}): void {
      element.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0, ...init }));
    }

    function outside(): HTMLDivElement {
      const div = document.createElement("div");
      div.tabIndex = 0;
      div.textContent = "output";
      document.body.append(div);
      div.focus();
      return div;
    }

    it("focuses the input when it mounts", () => {
      const input = render(() => true);
      expect(document.activeElement).toBe(input);
    });

    it("returns focus after a plain click elsewhere", () => {
      const input = render(() => true);
      const div = outside();
      expect(document.activeElement).toBe(div);
      click(div);
      expect(document.activeElement).toBe(input);
      div.remove();
    });

    it("keeps focus where it is while text is selected", () => {
      const input = render(() => true);
      const div = outside();
      window.getSelection()?.selectAllChildren(div);
      click(div);
      expect(document.activeElement).toBe(div);
      window.getSelection()?.removeAllRanges();
      expect(input.disabled).toBe(false);
      div.remove();
    });

    it("ignores a right click", () => {
      render(() => true);
      const div = outside();
      click(div, { button: 2 });
      expect(document.activeElement).toBe(div);
      div.remove();
    });

    it("leaves another text control alone", () => {
      render(() => true);
      const other = document.createElement("input");
      document.body.append(other);
      other.focus();
      click(other);
      expect(document.activeElement).toBe(other);
      other.remove();
    });

    it("moves a typed character to the input", () => {
      const input = render(() => true);
      const div = outside();
      div.dispatchEvent(new KeyboardEvent("keydown", { key: "x", bubbles: true }));
      expect(document.activeElement).toBe(input);
      div.remove();
    });

    it("does not move focus for Ctrl+C or Tab", () => {
      render(() => true);
      const div = outside();
      div.dispatchEvent(new KeyboardEvent("keydown", { key: "c", ctrlKey: true, bubbles: true }));
      div.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
      expect(document.activeElement).toBe(div);
      div.remove();
    });

    it("does not take focus when view only", () => {
      const input = render(() => true, true);
      const div = outside();
      click(div);
      expect(document.activeElement).toBe(div);
      expect(input.disabled).toBe(true);
      div.remove();
    });

    it("stops listening after unmount", () => {
      render(() => true);
      void unmount(app as ReturnType<typeof mount>);
      app = undefined;
      const div = outside();
      click(div);
      expect(document.activeElement).toBe(div);
      div.remove();
    });
  });
});

describe("InputLine font", () => {
  it("applies a family and a size to the input", () => {
    app = mount(InputLine, {
      target,
      props: { send: () => true, fontFamily: "dejavu", fontSize: 150 },
    });
    flushSync();
    const input = target.querySelector("input");
    expect(input?.style.getPropertyValue("font-family")).toContain("DejaVu Sans Mono");
    expect(input?.style.getPropertyValue("font-size")).toBe("150%");
  });

  it("sets no inline font without a choice", () => {
    const input = render(() => true);
    expect(input.style.getPropertyValue("font-family")).toBe("");
    expect(input.style.getPropertyValue("font-size")).toBe("");
  });

  describe("a send held for a probe of the link", () => {
    const flush = async (): Promise<void> => {
      await Promise.resolve();
      await Promise.resolve();
      flushSync();
    };

    it("keeps the text until the line is sent, then clears it", async () => {
      let answer: (sent: boolean) => void = () => undefined;
      const input = render(() => new Promise<boolean>((resolve) => (answer = resolve)));
      type(input, "look");
      press(input, "Enter");
      expect(input.value).toBe("look");
      answer(true);
      await flush();
      expect(input.value).toBe("");
    });

    it("keeps the text and says so when the line is refused", async () => {
      let answer: (sent: boolean) => void = () => undefined;
      const heard = vi.fn();
      const stop = onInputSent(heard);
      const input = render(() => new Promise<boolean>((resolve) => (answer = resolve)));
      type(input, "look");
      press(input, "Enter");
      answer(false);
      await flush();
      stop();
      expect(input.value).toBe("look");
      expect(target.querySelector('[role="status"]')?.textContent).toContain(NOT_SENT_TEXT);
      expect(heard).not.toHaveBeenCalled();
    });

    it("does not clear text typed after the line was submitted", async () => {
      let answer: (sent: boolean) => void = () => undefined;
      const input = render(() => new Promise<boolean>((resolve) => (answer = resolve)));
      type(input, "look");
      press(input, "Enter");
      type(input, "north");
      answer(true);
      await flush();
      expect(input.value).toBe("north");
    });

    it("does not queue the same text twice while it waits", () => {
      const send = vi.fn(() => new Promise<boolean>(() => undefined));
      const input = render(send);
      type(input, "look");
      press(input, "Enter");
      press(input, "Enter");
      expect(send).toHaveBeenCalledTimes(1);
    });
  });
});
