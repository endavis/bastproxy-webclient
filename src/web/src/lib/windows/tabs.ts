/**
 * The tab contract between a window's shell and its content.
 *
 * `WindowShell` passes a `WindowTabs` to its content snippet. The content calls
 * `tabs.declare([...])` from an `$effect` whenever its list of tabs changes, and renders the
 * section whose id is `tabs.active`. The shell draws the tab bar only when more than one tab is
 * declared, keeps the user's choice (and reports it through `ontab`, so it is saved), and falls
 * back to the first tab when the saved one is no longer listed. Content with no tabs never calls
 * `declare`, and nothing changes for it.
 */

import type { ViewSpan } from "../view/model";

/** A tab: the id that identifies it, and the label drawn on it (spans carry its colours). */
export interface WindowTab {
  id: string;
  label: string;
  spans?: readonly ViewSpan[];
}

export interface WindowTabs {
  /** The id of the tab to show: the saved one if it is declared, else the first; null with none. */
  readonly active: string | null;
  /** Say which tabs the content has, in order. */
  declare(tabs: readonly WindowTab[]): void;
  /**
   * Switch to the tab with this id and save the choice, as a click does; an id that is not
   * declared is ignored. With `first`, it applies only when no saved choice names a declared tab.
   */
  follow(id: string, first: boolean): void;
}

/** The tab to show given the declared names and the saved choice. */
export function pickActive(names: readonly string[], saved: string | null): string | null {
  if (saved !== null && names.includes(saved)) return saved;
  return names[0] ?? null;
}

/**
 * The declared tab a saved choice names: by id, else (a choice saved before tabs had ids) by the
 * label's text. Null when it names none.
 */
export function savedTab(tabs: readonly WindowTab[], saved: string | null): string | null {
  if (saved === null) return null;
  const byId = tabs.find((tab) => tab.id === saved);
  if (byId !== undefined) return byId.id;
  return tabs.find((tab) => tab.label === saved)?.id ?? null;
}

/** The tab to show given the declared tabs and the saved choice (an id, or a legacy label). */
export function pickTab(tabs: readonly WindowTab[], saved: string | null): string | null {
  return pickActive(
    tabs.map((tab) => tab.id),
    savedTab(tabs, saved),
  );
}

/** True when two tab lists are the same ids, labels and label spans in the same order. */
export function sameTabs(a: readonly WindowTab[], b: readonly WindowTab[]): boolean {
  return (
    a.length === b.length &&
    a.every((tab, at) => {
      const other = b[at];
      return (
        other !== undefined &&
        tab.id === other.id &&
        tab.label === other.label &&
        JSON.stringify(tab.spans ?? null) === JSON.stringify(other.spans ?? null)
      );
    })
  );
}

/**
 * The tab that takes the place of the shown one when an update removes it: the first tab of the
 * old list after the removed tab's old position that the new list still has, else the new list's
 * last tab. Null when nothing changes: the shown tab is still there, was not in the old list, or
 * the new list is empty.
 */
export function neighbourTab(
  old: readonly string[],
  next: readonly string[],
  shown: string | null,
): string | null {
  if (shown === null || next.length === 0 || next.includes(shown)) return null;
  const was = old.indexOf(shown);
  if (was === -1) return null;
  for (const id of old.slice(was + 1)) {
    if (next.includes(id)) return id;
  }
  return next[next.length - 1] ?? null;
}

/**
 * The tabs to draw under a max_tabs limit: the first `max`, plus the active tab when it falls
 * outside them. All of them when `max` is undefined.
 */
export function visibleTabs(
  tabs: readonly WindowTab[],
  active: string | null,
  max?: number,
): WindowTab[] {
  if (max === undefined || tabs.length <= max) return [...tabs];
  const shown = tabs.slice(0, max);
  const extra = tabs.find((tab) => tab.id === active);
  if (extra !== undefined && !shown.includes(extra)) shown.push(extra);
  return shown;
}
