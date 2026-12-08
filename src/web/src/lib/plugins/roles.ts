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

/**
 * Sets `--plugin-<role>` on the element for every role, through the CSSOM, which a `style-src`
 * without 'unsafe-inline' allows (as `applyColors` does for the window colours).
 */
export const roleColours: Attachment<HTMLElement> = (element) => {
  for (const role of PLUGIN_ROLES)
    element.style.setProperty(`--plugin-${role.id}`, roleValue(role));
  return () => {
    for (const role of PLUGIN_ROLES) element.style.removeProperty(`--plugin-${role.id}`);
  };
};
