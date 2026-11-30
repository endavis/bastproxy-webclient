import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProviderHints } from "../protocol/hints";
import HintedView from "./HintedView.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function render(value: unknown, hints: ProviderHints): void {
  app = mount(HintedView, { target, props: { value, hints } });
  flushSync();
}

function texts(selector: string): string[] {
  return [...target.querySelectorAll(selector)].map((node) => node.textContent.trim());
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000_000);
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  vi.useRealTimers();
});

const nowS = 1_000_000;

describe("HintedView fields", () => {
  const hints: ProviderHints = {
    fields: [
      { name: "b", label: "Beta label" },
      { name: "a", label: "Alpha label" },
      { name: "missing", label: "Gone" },
    ],
  };

  it("shows a record in the hinted order with the hinted labels, hiding the rest", () => {
    render({ a: 1, b: "two", hidden: "secret" }, hints);
    expect(texts("dt")).toEqual(["Beta label", "Alpha label"]);
    expect(texts("dd")).toEqual(["two", "1"]);
    expect(target.textContent).not.toContain("secret");
    expect(target.textContent).not.toContain("Gone");
  });

  it("shows an array of records as a table", () => {
    render([{ a: 1, b: "x", c: 0 }, { a: 2 }], hints);
    expect(texts("th")).toEqual(["Beta label", "Alpha label", "Gone"]);
    expect(texts("tbody tr:first-child td")).toEqual(["x", "1", ""]);
    expect(texts("tbody tr:last-child td")).toEqual(["", "2", ""]);
  });

  it("labels the data's own keys by name when only a countdown is hinted", () => {
    render({ a: 1, b: 2 }, { countdown: ["zz"] });
    expect(texts("dt")).toEqual(["a", "b"]);
  });

  it("falls back to the generic view for other data", () => {
    render("plain", hints);
    expect(target.textContent.trim()).toBe("plain");
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    target.replaceChildren();
    render([1, 2], hints);
    expect(texts("li")).toEqual(["1", "2"]);
  });
});

describe("HintedView empty", () => {
  it.each([null, undefined, [], {}])("shows the empty text for %j", (value) => {
    render(value, { empty: "Nothing yet" });
    expect(target.querySelector(".note")?.textContent).toBe("Nothing yet");
  });

  it("does not show it for data", () => {
    render({ a: 1 }, { empty: "Nothing yet", fields: [{ name: "a", label: "A" }] });
    expect(target.textContent).not.toContain("Nothing yet");
  });

  it("uses the generic view for empty data without an empty text", () => {
    render(null, { fields: [{ name: "a", label: "A" }] });
    expect(target.querySelector(".note")).toBeNull();
    expect(target.textContent.trim()).toBe("null");
  });
});

describe("HintedView countdown", () => {
  const hints: ProviderHints = {
    fields: [
      { name: "left", label: "Time left" },
      { name: "other", label: "Other" },
    ],
    countdown: ["left"],
  };

  it("shows time left, counts down every second and stops at zero", () => {
    render({ left: nowS + 65, other: nowS + 65 }, hints);
    expect(texts("dd")).toEqual(["1:05", String(nowS + 65)]);
    vi.advanceTimersByTime(1000);
    flushSync();
    expect(texts("dd")[0]).toBe("1:04");
    vi.advanceTimersByTime(64_000);
    flushSync();
    expect(texts("dd")[0]).toBe("0:00");
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5000);
    flushSync();
    expect(texts("dd")[0]).toBe("0:00");
  });

  it("counts a field with no fields hint", () => {
    render({ left: nowS + 10 }, { countdown: ["left"] });
    expect(texts("dt")).toEqual(["left"]);
    expect(texts("dd")).toEqual(["0:10"]);
  });

  it("counts in table cells", () => {
    render([{ left: nowS + 3 }, { left: nowS + 90 }], hints);
    expect(texts("td")).toEqual(["0:03", "", "1:30", ""]);
  });

  it("shows a non-numeric countdown value as it is, and starts no timer", () => {
    render({ left: "soon" }, hints);
    expect(texts("dd")).toEqual(["soon"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("starts no timer for an end time already past", () => {
    render({ left: nowS - 5 }, hints);
    expect(texts("dd")).toEqual(["0:00"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timer on unmount", () => {
    render({ left: nowS + 65 }, hints);
    expect(vi.getTimerCount()).toBe(1);
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    expect(vi.getTimerCount()).toBe(0);
  });
});
