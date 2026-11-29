export interface History {
  /** Remember a sent line; blank lines and a repeat of the last line are skipped. */
  add(line: string): void;
  /** Step back; `current` is kept as the draft on the first step. Null at the oldest. */
  older(current: string): string | null;
  /** Step forward; past the newest it returns the draft. Null when not browsing. */
  newer(): string | null;
}

/** The last `max` sent lines, walked with the arrow keys. */
export function createHistory(max = 200): History {
  const entries: string[] = [];
  let position: number | null = null;
  let draft = "";

  return {
    add(line: string): void {
      position = null;
      if (line.trim() === "" || entries[entries.length - 1] === line) return;
      entries.push(line);
      if (entries.length > max) entries.shift();
    },
    older(current: string): string | null {
      if (entries.length === 0) return null;
      if (position === null) {
        draft = current;
        position = entries.length - 1;
      } else if (position > 0) {
        position -= 1;
      } else {
        return null;
      }
      return entries[position] ?? null;
    },
    newer(): string | null {
      if (position === null) return null;
      if (position < entries.length - 1) {
        position += 1;
        return entries[position] ?? null;
      }
      position = null;
      return draft;
    },
  };
}
