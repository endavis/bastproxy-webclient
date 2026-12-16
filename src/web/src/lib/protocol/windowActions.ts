// The window actions a plugin can send for its own window: the vocabulary and one validator for
// the socket message and the view-menu item. windowActionsSchema.test.ts fails when a constant
// drifts from the vendored schemas; core's window_action_problem is the rule this mirrors.

/** Actions that take no value. */
export const WINDOW_ACTIONS_PLAIN = ["show", "hide", "toggle", "front", "back"] as const;
/** Actions that take true, false or no value (no value flips the option). */
export const WINDOW_ACTIONS_FLAG = [
  "shade",
  "lock",
  "titlebar",
  "tabline",
  "resize",
  "header_shade",
] as const;
/** The largest value of max_lines; 0 means no limit. */
export const MAX_WINDOW_LINES = 1000;
/** The largest value of max_tabs; 0 means no limit. */
export const MAX_WINDOW_TABS = 32;
/** Where `position` can put a window. */
export const WINDOW_POSITIONS = [
  "top_left",
  "top",
  "top_right",
  "left",
  "center",
  "right",
  "bottom_left",
  "bottom",
  "bottom_right",
] as const;
/** Every window action. */
export const WINDOW_ACTIONS = [
  ...WINDOW_ACTIONS_PLAIN,
  ...WINDOW_ACTIONS_FLAG,
  "max_lines",
  "max_tabs",
  "position",
] as const;

type PlainAction = (typeof WINDOW_ACTIONS_PLAIN)[number];
type FlagAction = (typeof WINDOW_ACTIONS_FLAG)[number];
export type WindowPosition = (typeof WINDOW_POSITIONS)[number];

/** A checked window action with its value. */
export type WindowAction =
  | { action: PlainAction }
  | { action: FlagAction; value?: boolean }
  | { action: "max_lines" | "max_tabs"; value: number }
  | { action: "position"; value: WindowPosition };

function isPlain(action: string): action is PlainAction {
  return (WINDOW_ACTIONS_PLAIN as readonly string[]).includes(action);
}

function isFlag(action: string): action is FlagAction {
  return (WINDOW_ACTIONS_FLAG as readonly string[]).includes(action);
}

function isCount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

/**
 * The action with its value when both are allowed, else null. `value` undefined means no value.
 * Plain actions take none; flag actions take none or a boolean; counts need a whole number in
 * range; position needs a known anchor.
 */
export function parseWindowAction(action: unknown, value: unknown): WindowAction | null {
  if (typeof action !== "string") return null;
  if (isPlain(action)) return value === undefined ? { action } : null;
  if (isFlag(action)) {
    if (value === undefined) return { action };
    return typeof value === "boolean" ? { action, value } : null;
  }
  if (action === "max_lines") {
    return isCount(value, MAX_WINDOW_LINES) ? { action, value } : null;
  }
  if (action === "max_tabs") {
    return isCount(value, MAX_WINDOW_TABS) ? { action, value } : null;
  }
  if (action === "position") {
    return typeof value === "string" && (WINDOW_POSITIONS as readonly string[]).includes(value)
      ? { action, value: value as WindowPosition }
      : null;
  }
  return null;
}
