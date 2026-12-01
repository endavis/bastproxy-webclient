/**
 * The tab contract between a window's shell and its content.
 *
 * `WindowShell` passes a `WindowTabs` to its content snippet. The content calls
 * `tabs.declare([...])` from an `$effect` whenever its list of tab names changes, and renders the
 * section named by `tabs.active`. The shell draws the tab bar only when more than one name is
 * declared, keeps the user's choice (and reports it through `ontab`, so it is saved), and falls
 * back to the first name when the saved one is no longer listed. Content with no tabs never calls
 * `declare`, and nothing changes for it.
 */
export interface WindowTabs {
  /** The tab to show: the saved one if it is declared, else the first; null with none declared. */
  readonly active: string | null;
  /** Say which tabs the content has, in order. */
  declare(names: readonly string[]): void;
}

/** The tab to show given the declared names and the saved choice. */
export function pickActive(names: readonly string[], saved: string | null): string | null {
  if (saved !== null && names.includes(saved)) return saved;
  return names[0] ?? null;
}
