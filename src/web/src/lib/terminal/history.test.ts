import { describe, expect, it } from "vitest";

import { createHistory } from "./history";

describe("createHistory", () => {
  it("has nothing to walk when empty", () => {
    const history = createHistory();
    expect(history.older("x")).toBeNull();
    expect(history.newer()).toBeNull();
  });

  it("walks back and forward and returns the draft", () => {
    const history = createHistory();
    history.add("a");
    history.add("b");
    expect(history.older("draft")).toBe("b");
    expect(history.older("ignored")).toBe("a");
    expect(history.older("ignored")).toBeNull();
    expect(history.newer()).toBe("b");
    expect(history.newer()).toBe("draft");
    expect(history.newer()).toBeNull();
  });

  it("skips blank lines and an immediate repeat", () => {
    const history = createHistory();
    history.add("a");
    history.add("a");
    history.add("   ");
    expect(history.older("")).toBe("a");
    expect(history.older("")).toBeNull();
  });

  it("starts over after a line is added", () => {
    const history = createHistory();
    history.add("a");
    history.older("");
    history.add("b");
    expect(history.older("")).toBe("b");
  });

  it("keeps only the newest max lines", () => {
    const history = createHistory(2);
    history.add("a");
    history.add("b");
    history.add("c");
    expect(history.older("")).toBe("c");
    expect(history.older("")).toBe("b");
    expect(history.older("")).toBeNull();
  });
});
