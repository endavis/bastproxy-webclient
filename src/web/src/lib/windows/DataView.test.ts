import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import DataView from "./DataView.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function render(value: unknown): void {
  app = mount(DataView, { target, props: { value } });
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

describe("DataView", () => {
  it("shows an object as a definition list, nested objects too", () => {
    render({ name: "alpha", inner: { depth: 2 } });
    const terms = [...target.querySelectorAll("dt")].map((node) => node.textContent);
    expect(terms).toEqual(["name", "inner", "depth"]);
    expect(target.textContent).toContain("alpha");
  });

  it("shows an array of primitives as a list", () => {
    render(["a", 2, true]);
    expect([...target.querySelectorAll("li")].map((node) => node.textContent?.trim())).toEqual([
      "a",
      "2",
      "true",
    ]);
  });

  it("shows an array of objects as a table", () => {
    render([
      { id: 1, label: "one" },
      { id: 2, other: "x" },
    ]);
    expect([...target.querySelectorAll("th")].map((node) => node.textContent)).toEqual([
      "id",
      "label",
      "other",
    ]);
    expect(target.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  it("shows null, booleans and numbers as text", () => {
    render(null);
    expect(target.textContent).toBe("null");
    void unmount(app as object);
    render(false);
    expect(target.textContent).toBe("false");
  });

  it("keeps HTML-like text literal", () => {
    render({ note: "<b>bold</b>" });
    expect(target.querySelector("b")).toBeNull();
    expect(target.textContent).toContain("<b>bold</b>");
  });
});
