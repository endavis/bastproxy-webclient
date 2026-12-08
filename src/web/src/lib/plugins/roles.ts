import type { Attachment } from "svelte/attachments";

/** One colour the Plugin window uses for a kind of text. */
export interface PluginRole {
  /** The custom property that carries it: `--plugin-<id>`. */
  id: string;
  /** The window colour it follows when the user sets one, as a `--window-*` property. */
  theme?: string;
  /** The colour on the default window background, at least 4.5:1 against `#1a1a1a`. */
  fallback: string;
}

export const PLUGIN_ROLES: readonly PluginRole[] = [
  // Setting and command names.
  { id: "name", theme: "--window-link", fallback: "#8fb4ff" },
  // The type of a setting.
  { id: "type", fallback: "#c3a6ff" },
  // Current values and command line values.
  { id: "value", theme: "--window-text", fallback: "#e5e5e5" },
  // Default text, the modified marker and bar.
  { id: "default", fallback: "#e0b252" },
  // Help, description and purpose text.
  { id: "help", fallback: "#c9c9c9" },
  // Argument names, flags and the required marker.
  { id: "argument", fallback: "#8fd18f" },
  // The plugin's name and the group and help headings.
  { id: "header", fallback: "#6fd3e0" },
  // The check mark after a saved change.
  { id: "saved", fallback: "#8fd18f" },
  { id: "error", fallback: "#ff9a9a" },
];

/** The roles that tell kinds of text apart: each has a colour of its own. */
export const DISTINCT_ROLES: readonly string[] = [
  "name",
  "type",
  "value",
  "default",
  "help",
  "argument",
  "header",
];

/** The value of a role's custom property: the window colour when it has one, else the fallback. */
export function roleValue(role: PluginRole): string {
  return role.theme === undefined ? role.fallback : `var(${role.theme}, ${role.fallback})`;
}

/** The default window background and text colour the row stripe and rule are mixed from. */
const WINDOW_BACKGROUND = "#1a1a1a";
const WINDOW_TEXT = "#e5e5e5";
/** How much of the window text colour is mixed into the background, in percent. */
const STRIPE_PERCENT = 6;
const RULE_PERCENT = 25;

/** The CSS of a colour that is `percent` of the window text colour over the window background. */
function mixValue(percent: number): string {
  return `color-mix(in srgb, var(--window-text, ${WINDOW_TEXT}) ${String(percent)}%, var(--window-bg, ${WINDOW_BACKGROUND}))`;
}

/** The background of every second row, derived from the window's own colours. */
export const STRIPE_CSS = mixValue(STRIPE_PERCENT);
/** The line under each row, derived the same way. */
export const RULE_CSS = mixValue(RULE_PERCENT);

/** `#rrggbb` of `percent` of one colour mixed into another, as `color-mix(in srgb)` does. */
export function mixColours(top: string, bottom: string, percent: number): string {
  const channel = (colour: string, at: number): number => parseInt(colour.slice(at, at + 2), 16);
  const hex = [1, 3, 5].map((at) => {
    const value = Math.round(
      (channel(top, at) * percent + channel(bottom, at) * (100 - percent)) / 100,
    );
    return value.toString(16).padStart(2, "0");
  });
  return `#${hex.join("")}`;
}

/** The stripe and rule colours on the default window colours: the fallbacks the CSS uses. */
export const STRIPE_FALLBACK = mixColours(WINDOW_TEXT, WINDOW_BACKGROUND, STRIPE_PERCENT);
export const RULE_FALLBACK = mixColours(WINDOW_TEXT, WINDOW_BACKGROUND, RULE_PERCENT);

/**
 * Sets `--plugin-<role>`, `--plugin-stripe` and `--plugin-rule` on the element, through the CSSOM,
 * which a `style-src` without 'unsafe-inline' allows (as `applyColors` does for the window colours).
 */
export const roleColours: Attachment<HTMLElement> = (element) => {
  for (const role of PLUGIN_ROLES)
    element.style.setProperty(`--plugin-${role.id}`, roleValue(role));
  element.style.setProperty("--plugin-stripe", STRIPE_CSS);
  element.style.setProperty("--plugin-rule", RULE_CSS);
  return () => {
    for (const role of PLUGIN_ROLES) element.style.removeProperty(`--plugin-${role.id}`);
    element.style.removeProperty("--plugin-stripe");
    element.style.removeProperty("--plugin-rule");
  };
};
