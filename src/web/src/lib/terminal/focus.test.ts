import { afterEach, describe, expect, it } from "vitest";

import { focusInput, hasSelection, isTypingKey, takesKeys, takesText } from "./focus";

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
