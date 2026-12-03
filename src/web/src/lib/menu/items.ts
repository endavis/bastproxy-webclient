/** A leaf entry: running it closes the whole menu. */
export interface MenuAction {
  label: string;
  select: () => void;
  checked?: boolean;
  disabled?: boolean;
}

/** An entry that opens a nested menu of its own. */
export interface MenuGroup {
  label: string;
  items: readonly MenuItem[];
  disabled?: boolean;
}

export type MenuItem = MenuAction | MenuGroup;

export function isGroup(item: MenuItem): item is MenuGroup {
  return "items" in item;
}
