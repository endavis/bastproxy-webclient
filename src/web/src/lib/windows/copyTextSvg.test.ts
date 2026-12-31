import { describe, expect, it } from "vitest";

import { windowText } from "./copyText";

describe("windowText of an svg map", () => {
  it("skips the tooltip of a shape and keeps its text and the html around it", () => {
    const doc = new DOMParser().parseFromString(
      `<div><p>Heading</p><svg><g><title>1 Square\nArea: Market</title><text>1</text></g></svg></div>`,
      "text/html",
    );
    const root = doc.body.firstElementChild;
    if (root === null) throw new Error("no root");
    expect(windowText(root)).toBe("Heading\n1");
  });
});
