import { describe, expect, it } from "vitest";

import { contrastRatio } from "../view/contrast";
import { DISTINCT_ROLES, PLUGIN_ROLES, roleColours, roleValue } from "./roles";

describe("PLUGIN_ROLES", () => {
  it("has a fallback of at least 4.5:1 against the default window background", () => {
    for (const role of PLUGIN_ROLES) {
      expect(contrastRatio(role.fallback, "#1a1a1a"), role.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives each role that tells kinds of text apart a colour of its own", () => {
    const colours = DISTINCT_ROLES.map((id) => {
      const role = PLUGIN_ROLES.find((entry) => entry.id === id);
      if (!role) throw new Error(`no role ${id}`);
      return role.fallback.toLowerCase();
    });
    expect(DISTINCT_ROLES).toHaveLength(7);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it("has a unique id per role", () => {
    const ids = PLUGIN_ROLES.map((role) => role.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("roleValue", () => {
  it("follows the window colour where the role has one, with the fallback behind it", () => {
    expect(roleValue({ id: "x", theme: "--window-link", fallback: "#8fb4ff" })).toBe(
      "var(--window-link, #8fb4ff)",
    );
    expect(roleValue({ id: "x", fallback: "#c9c9c9" })).toBe("#c9c9c9");
  });
});

describe("roleColours", () => {
  it("sets a --plugin-* property per role and removes them again", () => {
    const element = document.createElement("div");
    const cleanup = roleColours(element);
    for (const role of PLUGIN_ROLES) {
      expect(element.style.getPropertyValue(`--plugin-${role.id}`), role.id).toBe(roleValue(role));
    }
    if (typeof cleanup === "function") cleanup();
    expect(element.style.getPropertyValue("--plugin-help")).toBe("");
  });
});
