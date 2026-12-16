import { describe, expect, it } from "vitest";

import type { WindowAction } from "../protocol/windowActions";
import { windowOptionPatch } from "./actions";
import type { WindowState } from "./windowStore";

const rect = { x: 0, y: 0, width: 300, height: 200 };
const state = (extra: Partial<WindowState> = {}): WindowState => ({ open: true, rect, ...extra });
const patch = (s: WindowState | undefined, a: WindowAction): Partial<WindowState> | null =>
  windowOptionPatch(s, a);

describe("windowOptionPatch", () => {
  it("is null for plain actions and position", () => {
    for (const action of ["show", "hide", "toggle", "front", "back"] as const) {
      expect(patch(state(), { action })).toBeNull();
    }
    expect(patch(state(), { action: "position", value: "center" })).toBeNull();
  });

  it("shades, unshades and flips shade", () => {
    expect(patch(state(), { action: "shade" })).toEqual({ shaded: true });
    expect(patch(state({ shaded: true }), { action: "shade" })).toEqual({ shaded: false });
    expect(patch(state({ shaded: true }), { action: "shade", value: true })).toEqual({
      shaded: true,
    });
    expect(patch(undefined, { action: "shade", value: false })).toEqual({ shaded: false });
  });

  it("stores lock only when on", () => {
    expect(patch(state(), { action: "lock" })).toEqual({ locked: true });
    expect(patch(state({ locked: true }), { action: "lock" })).toEqual({ locked: undefined });
    expect(patch(state({ locked: true }), { action: "lock", value: true })).toEqual({
      locked: true,
    });
    expect(patch(state(), { action: "lock", value: false })).toEqual({ locked: undefined });
  });

  it.each([
    ["titlebar", "titlebar"],
    ["tabline", "tabline"],
    ["resize", "resizable"],
  ] as const)("stores %s only when off", (action, key) => {
    expect(patch(state(), { action })).toEqual({ [key]: false });
    expect(patch(state({ [key]: false }), { action })).toEqual({ [key]: undefined });
    expect(patch(state(), { action, value: true })).toEqual({ [key]: undefined });
    expect(patch(state(), { action, value: false })).toEqual({ [key]: false });
  });

  it("stores header_shade only when on", () => {
    expect(patch(state(), { action: "header_shade" })).toEqual({ headerShade: true });
    expect(patch(state({ headerShade: true }), { action: "header_shade" })).toEqual({
      headerShade: undefined,
    });
    expect(patch(state(), { action: "header_shade", value: false })).toEqual({
      headerShade: undefined,
    });
  });

  it("sets the counts and clears them with 0", () => {
    expect(patch(state(), { action: "max_lines", value: 200 })).toEqual({ maxLines: 200 });
    expect(patch(state({ maxLines: 5 }), { action: "max_lines", value: 0 })).toEqual({
      maxLines: undefined,
    });
    expect(patch(state(), { action: "max_tabs", value: 3 })).toEqual({ maxTabs: 3 });
    expect(patch(state({ maxTabs: 5 }), { action: "max_tabs", value: 0 })).toEqual({
      maxTabs: undefined,
    });
  });

  it("works from an unknown window state", () => {
    expect(patch(undefined, { action: "lock" })).toEqual({ locked: true });
    expect(patch(undefined, { action: "titlebar" })).toEqual({ titlebar: false });
  });
});
