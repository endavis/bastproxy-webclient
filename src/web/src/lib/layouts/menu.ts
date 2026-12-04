import type { MenuAction, MenuGroup, MenuItem } from "../menu/items";
import type { LayoutAccess, LayoutList } from "./layouts";

export interface LayoutMenuState extends LayoutList {
  access: LayoutAccess;
}

export interface LayoutActions {
  load: (name: string) => void;
  /** Open the dialog that asks for a name and saves the windows under it. */
  save: () => void;
  rename: (name: string) => void;
  remove: (name: string) => void;
  setDefault: (name: string) => void;
  clearDefault: () => void;
}

function names(
  list: LayoutList,
  run: (name: string) => void,
  checked?: (name: string) => boolean,
): MenuAction[] {
  return list.layouts.map(({ name }) => ({
    label: name,
    ...(checked === undefined ? {} : { checked: checked(name) }),
    select: () => {
      run(name);
    },
  }));
}

function group(label: string, items: MenuAction[]): MenuGroup {
  return { label, items, disabled: items.length === 0 };
}

/**
 * The Layouts entry of the Window menu, as a list of items to append: empty until the session's
 * access is known and while the proxy has no layouts plugin. A view-only session gets Load only.
 * Rename, Delete and Set as default list the layout names; Clear default shows when one is set.
 */
export function layoutMenuItems(state: LayoutMenuState, actions: LayoutActions): MenuItem[] {
  if (state.access === "unknown" || state.access === "unavailable") return [];
  const items: MenuItem[] = [group("Load", names(state, actions.load))];
  if (state.access === "full") {
    items.push({ label: "Save as...", select: actions.save });
    items.push(group("Rename", names(state, actions.rename)));
    items.push(group("Delete", names(state, actions.remove)));
    items.push(
      group(
        "Set as default",
        names(state, actions.setDefault, (name) => name === state.default),
      ),
    );
    if (state.default !== null) {
      items.push({ label: "Clear default", select: actions.clearDefault });
    }
  }
  return [{ label: "Layouts", items }];
}
