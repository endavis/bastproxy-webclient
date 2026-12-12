// Carries the reply to a view link or window-menu item to the panel that shows it: the main
// output's "Link result" region (a popped-out window has no such region and relays it instead).

import type { Reply } from "../protocol/types";

type Listener = (lines: Reply["lines"]) => void;

const listeners = new Set<Listener>();

/** Runs `listener` for each link reply published; returns the function that stops it. */
export function onLinkResult(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Publishes the reply to a link a view window ran. */
export function showLinkResult(lines: Reply["lines"]): void {
  for (const listener of [...listeners]) listener(lines);
}
