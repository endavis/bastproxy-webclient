import { describe, expect, it } from "vitest";

import { measureWidth } from "./autosize";

function sized(element: HTMLElement, offsetWidth: number, clientWidth: number): void {
  Object.defineProperty(element, "offsetWidth", { value: offsetWidth, configurable: true });
  Object.defineProperty(element, "clientWidth", { value: clientWidth, configurable: true });
}

describe("measureWidth", () => {
  it("adds the scrollbar and the border to the content's max-content width", () => {
    const section = document.createElement("section");
    const body = document.createElement("div");
    sized(section, 302, 300);
    sized(body, 100, 85);
    body.getBoundingClientRect = (): DOMRect => ({ width: 200.2 }) as DOMRect;
    expect(measureWidth(section, body)).toBe(201 + 15 + 2);
  });

  it("measures with width: max-content and leaves no width behind", () => {
    const section = document.createElement("section");
    const body = document.createElement("div");
    let seen = "";
    body.getBoundingClientRect = (): DOMRect => {
      seen = body.style.getPropertyValue("width");
      return { width: 50 } as DOMRect;
    };
    measureWidth(section, body);
    expect(seen).toBe("max-content");
    expect(body.style.getPropertyValue("width")).toBe("");
  });

  it("removes the width even when measuring throws", () => {
    const section = document.createElement("section");
    const body = document.createElement("div");
    body.getBoundingClientRect = (): DOMRect => {
      throw new Error("boom");
    };
    expect(() => measureWidth(section, body)).toThrow("boom");
    expect(body.style.getPropertyValue("width")).toBe("");
  });

  it("leaves the font properties alone", () => {
    const section = document.createElement("section");
    const body = document.createElement("div");
    body.style.setProperty("font-size", "120%");
    body.style.setProperty("font-family", "monospace");
    body.getBoundingClientRect = (): DOMRect => ({ width: 10 }) as DOMRect;
    measureWidth(section, body);
    expect(body.style.getPropertyValue("font-size")).toBe("120%");
    expect(body.style.getPropertyValue("font-family")).toBe("monospace");
  });
});
