import type { WindowAction } from "../protocol/windowActions";
import type { WindowState } from "./windowStore";

/**
 * The state change a window action makes to a window's stored options, or null for an action
 * that is not an option (show, hide, toggle, front, back and position). Each option is stored
 * only when it differs from its default, so a default comes back as undefined.
 */
export function windowOptionPatch(
  state: WindowState | undefined,
  a: WindowAction,
): Partial<WindowState> | null {
  switch (a.action) {
    case "shade":
      return { shaded: a.value ?? !(state?.shaded === true) };
    case "lock":
      return { locked: (a.value ?? !(state?.locked === true)) || undefined };
    case "titlebar":
      return { titlebar: (a.value ?? !(state?.titlebar !== false)) ? undefined : false };
    case "tabline":
      return { tabline: (a.value ?? !(state?.tabline !== false)) ? undefined : false };
    case "resize":
      return { resizable: (a.value ?? !(state?.resizable !== false)) ? undefined : false };
    case "header_shade":
      return { headerShade: (a.value ?? !(state?.headerShade === true)) || undefined };
    case "max_lines":
      return { maxLines: a.value === 0 ? undefined : a.value };
    case "max_tabs":
      return { maxTabs: a.value === 0 ? undefined : a.value };
    default:
      return null;
  }
}
