import { vi, type Mock } from "vitest";

/**
 * Stands in for `setPointerCapture`, which throws for the made-up pointer events of a test: no
 * pointer is active. Returns the mock, so a test can check who captured which pointer, and a
 * function that puts the original back.
 */
export function stubPointerCapture(): {
  capture: Mock<(this: Element, pointerId: number) => void>;
  restore: () => void;
} {
  const original = Object.getOwnPropertyDescriptor(Element.prototype, "setPointerCapture");
  const capture = vi.fn<(this: Element, pointerId: number) => void>();
  Object.defineProperty(Element.prototype, "setPointerCapture", {
    configurable: true,
    writable: true,
    value: capture,
  });
  return {
    capture,
    restore: () => {
      if (original) Object.defineProperty(Element.prototype, "setPointerCapture", original);
      else Reflect.deleteProperty(Element.prototype, "setPointerCapture");
    },
  };
}
