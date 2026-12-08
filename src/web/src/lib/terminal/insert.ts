// Puts text into the input bar without sending it, for the Plugin window's Insert button.

type Listener = (text: string) => void;

const listeners = new Set<Listener>();

/** Runs `listener` with the text to put in the input bar; returns the function that stops it. */
export function onInsertText(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Asks the input bar to take this text as its content. */
export function insertText(text: string): void {
  for (const listener of [...listeners]) listener(text);
}
