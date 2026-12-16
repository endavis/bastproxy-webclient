import { getContext, setContext } from "svelte";

const LINE_LIMIT = Symbol("view-line-limit");

/** Gives the view's descendants the window's max_lines setting, read when they render. */
export function setLineLimitContext(get: () => number | undefined): void {
  setContext(LINE_LIMIT, get);
}

/** The line limit getter of the enclosing window; it returns undefined (no limit) outside one. */
export function lineLimit(): () => number | undefined {
  return getContext<(() => number | undefined) | undefined>(LINE_LIMIT) ?? (() => undefined);
}

/** The last `max` lines, or all of them when `max` is undefined. */
export function newestLines<T>(lines: readonly T[], max: number | undefined): readonly T[] {
  if (max === undefined || lines.length <= max) return lines;
  return max <= 0 ? [] : lines.slice(-max);
}
