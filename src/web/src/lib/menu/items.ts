/** A leaf entry: running it closes the whole menu. */
export interface MenuAction {
  label: string;
  select: () => void;
  /** The command line the item runs, shown as its tooltip and description. */
  hint?: string;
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

/**
 * The base items followed by the extra ones. Labels are the menu's keys, so an extra item whose
 * label is already in the menu (or earlier in the extras) is dropped with a console warning.
 */
export function appendUnique(
  base: readonly MenuItem[],
  extra: readonly MenuItem[],
): readonly MenuItem[] {
  const seen = new Set(base.map((item) => item.label));
  const kept: MenuItem[] = [];
  for (const item of extra) {
    if (seen.has(item.label)) {
      console.warn(`menu: dropped an item whose label "${item.label}" is already in the menu`);
      continue;
    }
    seen.add(item.label);
    kept.push(item);
  }
  return [...base, ...kept];
}
