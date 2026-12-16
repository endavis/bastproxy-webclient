import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { newestLines } from "./lineLimit";
import LineLimitProbe from "./testing/LineLimitProbe.svelte";

describe("newestLines", () => {
  const lines = ["a", "b", "c", "d"];

  it("keeps the last lines up to the limit", () => {
    expect(newestLines(lines, 2)).toEqual(["c", "d"]);
    expect(newestLines(lines, 1)).toEqual(["d"]);
  });

  it("keeps all lines without a limit or under it", () => {
    expect(newestLines(lines, undefined)).toBe(lines);
    expect(newestLines(lines, 4)).toBe(lines);
    expect(newestLines(lines, 10)).toBe(lines);
  });

  it("does not change its input", () => {
    newestLines(lines, 2);
    expect(lines).toEqual(["a", "b", "c", "d"]);
  });
});

describe("lineLimit", () => {
  let target: HTMLDivElement;
  let app: ReturnType<typeof mount> | undefined;

  function shown(props: { max?: number; provide?: boolean }): string | null {
    app = mount(LineLimitProbe, { target, props });
    flushSync();
    return target.querySelector("output")?.textContent ?? null;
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

  it("is unlimited outside a window's context", () => {
    expect(shown({ provide: false })).toBe("undefined");
  });

  it("reads the limit the window provides", () => {
    expect(shown({ max: 25 })).toBe("25");
  });

  it("reads the window's unlimited setting", () => {
    expect(shown({})).toBe("undefined");
  });
});
