import { afterEach, describe, expect, it } from "vitest";

import {
  focusInput,
  hasSelection,
  isTypingKey,
  keepFocus,
  ownsFocus,
  takesKeys,
  takesText,
} from "./focus";

function key(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent("keydown", { key, ...init });
}

afterEach(() => {
  window.getSelection()?.removeAllRanges();
  document.body.replaceChildren();
});

describe("isTypingKey", () => {
  it("accepts a printable character", () => {
    expect(isTypingKey(key("a"))).toBe(true);
    expect(isTypingKey(key("A", { shiftKey: true }))).toBe(true);
    expect(isTypingKey(key(" "))).toBe(true);
  });

  it("rejects named keys", () => {
    for (const name of ["Tab", "ArrowUp", "Enter", "Escape", "Shift", "F5"]) {
      expect(isTypingKey(key(name))).toBe(false);
    }
  });

  it("rejects Ctrl, Cmd and Alt shortcuts", () => {
    expect(isTypingKey(key("c", { ctrlKey: true }))).toBe(false);
    expect(isTypingKey(key("c", { metaKey: true }))).toBe(false);
    expect(isTypingKey(key("f", { altKey: true }))).toBe(false);
  });

  it("accepts AltGr", () => {
    expect(isTypingKey(key("@", { ctrlKey: true, altKey: true, modifierAltGraph: true }))).toBe(
      true,
    );
  });
});

describe("hasSelection", () => {
  it("is false without a selection and true with one", () => {
    const paragraph = document.createElement("p");
    paragraph.textContent = "some text";
    document.body.append(paragraph);
    expect(hasSelection()).toBe(false);
    window.getSelection()?.selectAllChildren(paragraph);
    expect(hasSelection()).toBe(true);
  });
});

describe("takesText and takesKeys", () => {
  it("treats text controls as taking both", () => {
    for (const tag of ["input", "textarea", "select"]) {
      const element = document.createElement(tag);
      expect(takesText(element)).toBe(true);
      expect(takesKeys(element)).toBe(true);
    }
  });

  it("treats buttons and links as taking keys but not text", () => {
    const button = document.createElement("button");
    const link = document.createElement("a");
    link.setAttribute("href", "#x");
    const bare = document.createElement("a");
    for (const element of [button, link]) {
      expect(takesText(element)).toBe(false);
      expect(takesKeys(element)).toBe(true);
    }
    expect(takesKeys(bare)).toBe(false);
  });

  it("treats other targets as taking neither", () => {
    expect(takesText(document.createElement("div"))).toBe(false);
    expect(takesKeys(document.createElement("div"))).toBe(false);
    expect(takesKeys(null)).toBe(false);
  });
});

describe("focusInput", () => {
  it("does nothing without a registered input", () => {
    expect(() => {
      focusInput();
    }).not.toThrow();
  });
});

describe("ownsFocus", () => {
  it("is true inside a data-owns-focus region and false elsewhere", () => {
    const region = document.createElement("nav");
    region.setAttribute("data-owns-focus", "");
    const inside = document.createElement("button");
    region.append(inside);
    document.body.append(region);
    expect(ownsFocus(inside)).toBe(true);
    expect(ownsFocus(document.createElement("div"))).toBe(false);
    expect(ownsFocus(null)).toBe(false);
  });
});

describe("with an overlay open", () => {
  function setup(): { input: HTMLInputElement; stop: () => void } {
    const input = document.createElement("input");
    document.body.append(input);
    const cleanup = keepFocus(input);
    input.blur();
    return {
      input,
      stop: () => {
        if (typeof cleanup === "function") cleanup();
      },
    };
  }

  it("focusInput leaves the focus alone while a menu is open", () => {
    const { input, stop } = setup();
    const menu = document.createElement("ul");
    menu.setAttribute("role", "menu");
    document.body.append(menu);
    focusInput();
    expect(document.activeElement).not.toBe(input);
    menu.remove();
    focusInput();
    expect(document.activeElement).toBe(input);
    stop();
  });

  it("focusInput leaves the focus alone while a dialog is open", () => {
    const { input, stop } = setup();
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    focusInput();
    expect(document.activeElement).not.toBe(input);
    stop();
  });

  it("a click or a typed key inside an owning region does not move the focus", () => {
    const { input, stop } = setup();
    const region = document.createElement("nav");
    region.setAttribute("data-owns-focus", "");
    const inside = document.createElement("div");
    region.append(inside);
    document.body.append(region);
    inside.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
    inside.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(document.activeElement).not.toBe(input);
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
    expect(document.activeElement).toBe(input);
    stop();
  });
});

describe("returning the focus with text selected", () => {
  function setup(): { input: HTMLInputElement; stop: () => void } {
    const paragraph = document.createElement("p");
    paragraph.textContent = "selected output";
    const input = document.createElement("input");
    document.body.append(paragraph, input);
    const cleanup = keepFocus(input);
    input.blur();
    window.getSelection()?.selectAllChildren(paragraph);
    return {
      input,
      stop: () => {
        if (typeof cleanup === "function") cleanup();
      },
    };
  }

  function setVisibility(state: DocumentVisibilityState): void {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  }

  afterEach(() => {
    Reflect.deleteProperty(document, "visibilityState");
  });

  it("focusInput ignores the selection only when asked", () => {
    const { input, stop } = setup();
    focusInput();
    expect(document.activeElement).not.toBe(input);
    focusInput({ ignoreSelection: true });
    expect(document.activeElement).toBe(input);
    stop();
  });

  it("a typed key moves the focus to the input despite the selection", () => {
    const { input, stop } = setup();
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(document.activeElement).toBe(input);
    stop();
  });

  it("Ctrl+C with a selection does not move the focus", () => {
    const { input, stop } = setup();
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "c", ctrlKey: true, bubbles: true }),
    );
    expect(document.activeElement).not.toBe(input);
    stop();
  });

  it("a click with a selection keeps the selection and the focus", () => {
    const { input, stop } = setup();
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
    expect(document.activeElement).not.toBe(input);
    stop();
  });

  it("the window focus event returns the focus with a selection", () => {
    const { input, stop } = setup();
    window.dispatchEvent(new Event("focus"));
    expect(document.activeElement).toBe(input);
    stop();
  });

  it("visibilitychange returns the focus only when the page is visible", () => {
    const { input, stop } = setup();
    setVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(document.activeElement).not.toBe(input);
    setVisibility("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(document.activeElement).toBe(input);
    stop();
  });

  it("forces nothing while an overlay is open or the input is disabled", () => {
    const { input, stop } = setup();
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    window.dispatchEvent(new Event("focus"));
    expect(document.activeElement).not.toBe(input);
    dialog.remove();
    input.disabled = true;
    window.dispatchEvent(new Event("focus"));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(document.activeElement).not.toBe(input);
    stop();
  });

  it("removes the listeners on cleanup", () => {
    const { input, stop } = setup();
    stop();
    window.dispatchEvent(new Event("focus"));
    setVisibility("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(document.activeElement).not.toBe(input);
  });
});
