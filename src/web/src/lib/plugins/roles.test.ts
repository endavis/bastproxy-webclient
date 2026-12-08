import { describe, expect, it } from "vitest";

import { contrastRatio } from "../view/contrast";
import {
  DISTINCT_ROLES,
  PLUGIN_ROLES,
  RULE_CSS,
  RULE_FALLBACK,
  STRIPE_CSS,
  STRIPE_FALLBACK,
  mixColours,
  roleColours,
  roleValue,
} from "./roles";

describe("PLUGIN_ROLES", () => {
  it("has a fallback of at least 4.5:1 against the default window background", () => {
    for (const role of PLUGIN_ROLES) {
      expect(contrastRatio(role.fallback, "#1a1a1a"), role.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("has a fallback of at least 4.5:1 against the stripe of the default theme", () => {
    for (const role of PLUGIN_ROLES) {
      expect(contrastRatio(role.fallback, STRIPE_FALLBACK), role.id).toBeGreaterThanOrEqual(4.5);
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

describe("row stripe and rule", () => {
  it("mixes the text colour into the background by the given percent", () => {
    expect(mixColours("#ffffff", "#000000", 0)).toBe("#000000");
    expect(mixColours("#ffffff", "#000000", 100)).toBe("#ffffff");
    expect(mixColours("#e5e5e5", "#1a1a1a", 6)).toBe("#262626");
  });

  it("has the fallbacks the stylesheets write out", () => {
    // SettingRow.svelte and CommandRow.svelte repeat these two literals as var() fallbacks.
    expect(STRIPE_FALLBACK).toBe("#262626");
    expect(RULE_FALLBACK).toBe("#4d4d4d");
  });

  it("derives the CSS from the window's own colours, so a chosen colour carries through", () => {
    expect(STRIPE_CSS).toBe(
      "color-mix(in srgb, var(--window-text, #e5e5e5) 6%, var(--window-bg, #1a1a1a))",
    );
    expect(RULE_CSS).toContain("var(--window-bg, #1a1a1a)");
    expect(RULE_CSS).toContain("25%");
  });

  it("is a visible but subtle step from the background", () => {
    expect(contrastRatio(STRIPE_FALLBACK, "#1a1a1a")).toBeGreaterThan(1);
    expect(contrastRatio(STRIPE_FALLBACK, "#1a1a1a")).toBeLessThan(1.3);
    expect(contrastRatio(RULE_FALLBACK, "#1a1a1a")).toBeGreaterThan(1.5);
  });

  it("is set as --plugin-stripe and --plugin-rule and removed again", () => {
    const element = document.createElement("div");
    const cleanup = roleColours(element);
    expect(element.style.getPropertyValue("--plugin-stripe")).toBe(STRIPE_CSS);
    expect(element.style.getPropertyValue("--plugin-rule")).toBe(RULE_CSS);
    if (typeof cleanup === "function") cleanup();
    expect(element.style.getPropertyValue("--plugin-stripe")).toBe("");
  });
});
