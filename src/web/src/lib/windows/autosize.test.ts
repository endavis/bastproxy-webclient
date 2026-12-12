import { afterEach, describe, expect, it } from "vitest";

import { measureHeight, measureTabsWidth, measureTitleWidth, measureWidth } from "./autosize";

function sized(element: HTMLElement, offsetWidth: number, clientWidth: number): void {
  Object.defineProperty(element, "offsetWidth", { value: offsetWidth, configurable: true });
  Object.defineProperty(element, "clientWidth", { value: clientWidth, configurable: true });
}

const realRatio = window.devicePixelRatio;

function ratio(value: number): void {
  Object.defineProperty(window, "devicePixelRatio", { value, configurable: true });
}

afterEach(() => {
  ratio(realRatio);
});

describe("measureWidth", () => {
  it("adds one pixel of slack at a fractional devicePixelRatio", () => {
    ratio(1.5);
    const section = document.createElement("section");
    const body = document.createElement("div");
    sized(section, 302, 300);
    sized(body, 100, 85);
    body.getBoundingClientRect = (): DOMRect => ({ width: 200.2 }) as DOMRect;
    expect(measureWidth(section, body)).toBe(201 + 15 + 2 + 1);
  });

  it("adds no slack at an integer devicePixelRatio", () => {
    ratio(2);
    const section = document.createElement("section");
    const body = document.createElement("div");
    sized(section, 302, 300);
    sized(body, 100, 85);
    body.getBoundingClientRect = (): DOMRect => ({ width: 200.2 }) as DOMRect;
    expect(measureWidth(section, body)).toBe(201 + 15 + 2);
  });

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

describe("measureTitleWidth", () => {
  it("adds one pixel of slack at a fractional devicePixelRatio", () => {
    ratio(1.25);
    const section = document.createElement("section");
    const bar = document.createElement("div");
    sized(section, 302, 300);
    bar.getBoundingClientRect = (): DOMRect => ({ width: 200.2 }) as DOMRect;
    expect(measureTitleWidth(section, bar)).toBe(201 + 2 + 1);
  });

  it("adds the border to the title bar's max-content width", () => {
    const section = document.createElement("section");
    const bar = document.createElement("div");
    sized(section, 302, 300);
    bar.getBoundingClientRect = (): DOMRect => ({ width: 200.2 }) as DOMRect;
    expect(measureTitleWidth(section, bar)).toBe(201 + 2);
  });

  it("measures with width: max-content and leaves no width behind", () => {
    const section = document.createElement("section");
    const bar = document.createElement("div");
    let seen = "";
    bar.getBoundingClientRect = (): DOMRect => {
      seen = bar.style.getPropertyValue("width");
      return { width: 50 } as DOMRect;
    };
    measureTitleWidth(section, bar);
    expect(seen).toBe("max-content");
    expect(bar.style.getPropertyValue("width")).toBe("");
  });

  it("removes the width even when measuring throws", () => {
    const section = document.createElement("section");
    const bar = document.createElement("div");
    bar.getBoundingClientRect = (): DOMRect => {
      throw new Error("boom");
    };
    expect(() => measureTitleWidth(section, bar)).toThrow("boom");
    expect(bar.style.getPropertyValue("width")).toBe("");
  });
});

describe("measureTabsWidth", () => {
  it("adds the border to the tab bar's max-content width", () => {
    const section = document.createElement("section");
    const tabs = document.createElement("div");
    sized(section, 302, 300);
    tabs.getBoundingClientRect = (): DOMRect => ({ width: 250.2 }) as DOMRect;
    expect(measureTabsWidth(section, tabs)).toBe(251 + 2);
  });

  it("adds one pixel of slack at a fractional devicePixelRatio", () => {
    ratio(1.25);
    const section = document.createElement("section");
    const tabs = document.createElement("div");
    sized(section, 302, 300);
    tabs.getBoundingClientRect = (): DOMRect => ({ width: 250.2 }) as DOMRect;
    expect(measureTabsWidth(section, tabs)).toBe(251 + 2 + 1);
  });

  it("measures with width: max-content and leaves no width behind", () => {
    const section = document.createElement("section");
    const tabs = document.createElement("div");
    let seen = "";
    tabs.getBoundingClientRect = (): DOMRect => {
      seen = tabs.style.getPropertyValue("width");
      return { width: 50 } as DOMRect;
    };
    measureTabsWidth(section, tabs);
    expect(seen).toBe("max-content");
    expect(tabs.style.getPropertyValue("width")).toBe("");
  });
});

describe("measureHeight", () => {
  function heights(section: number, body: number): [HTMLElement, HTMLElement] {
    const outer = document.createElement("section");
    const inner = document.createElement("div");
    Object.defineProperty(outer, "offsetHeight", { value: section, configurable: true });
    Object.defineProperty(inner, "offsetHeight", { value: body, configurable: true });
    return [outer, inner];
  }

  it("adds the chrome to the ceiling of the body's content height", () => {
    const [section, body] = heights(200, 150);
    body.getBoundingClientRect = (): DOMRect => ({ height: 90.2 }) as DOMRect;
    expect(measureHeight(section, body)).toBe(91 + 50);
  });

  it("measures with flex: none and leaves no flex behind", () => {
    const [section, body] = heights(200, 150);
    let seen = "";
    body.getBoundingClientRect = (): DOMRect => {
      seen = body.style.getPropertyValue("flex");
      return { height: 50 } as DOMRect;
    };
    measureHeight(section, body);
    expect(seen).toBe("0 0 auto"); // jsdom expands `none`
    expect(body.style.getPropertyValue("flex")).toBe("");
  });

  it("removes the flex even when measuring throws", () => {
    const [section, body] = heights(200, 150);
    body.getBoundingClientRect = (): DOMRect => {
      throw new Error("boom");
    };
    expect(() => measureHeight(section, body)).toThrow("boom");
    expect(body.style.getPropertyValue("flex")).toBe("");
  });

  it("covers fractional chrome that offsetHeight rounds away", () => {
    const [section, body] = heights(378, 325);
    section.getBoundingClientRect = (): DOMRect => ({ height: 378 }) as DOMRect;
    body.getBoundingClientRect = (): DOMRect =>
      ({ height: body.style.getPropertyValue("flex") !== "" ? 324.75 : 324.5625 }) as DOMRect;
    expect(measureHeight(section, body)).toBe(379);
  });

  it("keeps the offset-based result when the rect chrome is smaller", () => {
    const [section, body] = heights(200, 150);
    section.getBoundingClientRect = (): DOMRect => ({ height: 200 }) as DOMRect;
    body.getBoundingClientRect = (): DOMRect =>
      ({ height: body.style.getPropertyValue("flex") !== "" ? 90.2 : 150 }) as DOMRect;
    expect(measureHeight(section, body)).toBe(91 + 50);
  });
});
