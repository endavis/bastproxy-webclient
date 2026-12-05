// Tells the panels that show a link's result that the user sent a command, which clears it.

type Listener = () => void;

const listeners = new Set<Listener>();

/** Runs `listener` after each command the user sends; returns the function that stops it. */
export function onInputSent(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Called by the input line once a command went out. */
export function noteInputSent(): void {
  for (const listener of [...listeners]) listener();
}
