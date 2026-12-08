import { describe, expect, it, vi } from "vitest";

import { insertText, onInsertText } from "./insert";

describe("insert", () => {
  it("gives the text to every listener", () => {
    const a = vi.fn();
    const b = vi.fn();
    const stopA = onInsertText(a);
    const stopB = onInsertText(b);
    insertText("#bp.x");
    expect(a).toHaveBeenCalledExactlyOnceWith("#bp.x");
    expect(b).toHaveBeenCalledExactlyOnceWith("#bp.x");
    stopA();
    stopB();
  });

  it("stops calling a listener once it is removed", () => {
    const listener = vi.fn();
    onInsertText(listener)();
    insertText("x");
    expect(listener).not.toHaveBeenCalled();
  });

  it("does nothing with no listeners", () => {
    expect(() => {
      insertText("x");
    }).not.toThrow();
  });
});
