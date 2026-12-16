import { describe, expect, it } from "vitest";

import {
  MAX_WINDOW_LINES,
  MAX_WINDOW_TABS,
  WINDOW_ACTIONS,
  WINDOW_ACTIONS_FLAG,
  WINDOW_ACTIONS_PLAIN,
  WINDOW_POSITIONS,
  parseWindowAction,
} from "./windowActions";

describe("the vocabulary", () => {
  it("lists all fourteen actions once", () => {
    expect(WINDOW_ACTIONS).toHaveLength(14);
    expect(new Set(WINDOW_ACTIONS).size).toBe(14);
    expect(WINDOW_POSITIONS).toHaveLength(9);
    expect(MAX_WINDOW_LINES).toBe(1000);
    expect(MAX_WINDOW_TABS).toBe(32);
  });
});

describe("parseWindowAction", () => {
  it.each(WINDOW_ACTIONS_PLAIN)("takes %s without a value only", (action) => {
    expect(parseWindowAction(action, undefined)).toEqual({ action });
    expect(parseWindowAction(action, true)).toBeNull();
    expect(parseWindowAction(action, 1)).toBeNull();
    expect(parseWindowAction(action, null)).toBeNull();
  });

  it.each(WINDOW_ACTIONS_FLAG)("takes %s with none or a boolean", (action) => {
    expect(parseWindowAction(action, undefined)).toEqual({ action });
    expect(parseWindowAction(action, true)).toEqual({ action, value: true });
    expect(parseWindowAction(action, false)).toEqual({ action, value: false });
    expect(parseWindowAction(action, 1)).toBeNull();
    expect(parseWindowAction(action, "true")).toBeNull();
  });

  it.each([
    ["max_lines", MAX_WINDOW_LINES],
    ["max_tabs", MAX_WINDOW_TABS],
  ])("takes %s as a whole number from 0 to %i", (action, max) => {
    expect(parseWindowAction(action, 0)).toEqual({ action, value: 0 });
    expect(parseWindowAction(action, max)).toEqual({ action, value: max });
    expect(parseWindowAction(action, max + 1)).toBeNull();
    expect(parseWindowAction(action, -1)).toBeNull();
    expect(parseWindowAction(action, 1.5)).toBeNull();
    expect(parseWindowAction(action, true)).toBeNull();
    expect(parseWindowAction(action, "5")).toBeNull();
    expect(parseWindowAction(action, undefined)).toBeNull();
  });

  it.each(WINDOW_POSITIONS)("takes the position %s", (value) => {
    expect(parseWindowAction("position", value)).toEqual({ action: "position", value });
  });

  it("refuses a position that is not an anchor or is missing", () => {
    expect(parseWindowAction("position", "middle")).toBeNull();
    expect(parseWindowAction("position", undefined)).toBeNull();
    expect(parseWindowAction("position", 3)).toBeNull();
  });

  it("refuses an unknown or non-string action", () => {
    expect(parseWindowAction("explode", undefined)).toBeNull();
    expect(parseWindowAction(3, undefined)).toBeNull();
    expect(parseWindowAction(undefined, undefined)).toBeNull();
  });
});
