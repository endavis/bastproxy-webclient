// Which rooms the character was in lately, for the thick line of the local map. Kept outside the
// drawing model: one history per page, so it survives the window closing and opening again.

/** How long a room counts as recently visited after the character left it: 3 minutes. */
export const RECENT_MS = 180_000;
const LIMIT = 500;

export interface Visits {
  /** The character is in this room now; a new room stamps the one just left and itself. */
  seen(uid: string): void;
  /** The window stops following the character: the room it is in is stamped and none is current. */
  stop(): void;
  /** The rooms visited within `RECENT_MS` of `at`, and the room the character is in. */
  recent(at: number): ReadonlySet<string>;
}

/** A history that reads the time from `now` and keeps at most `limit` stamped rooms. */
export function createVisits(now: () => number, limit: number): Visits {
  const stamps = new Map<string, number>();
  let current: string | null = null;

  function stamp(uid: string): void {
    stamps.delete(uid);
    stamps.set(uid, now());
    while (stamps.size > limit) {
      const oldest = stamps.keys().next();
      if (oldest.done === true) break;
      stamps.delete(oldest.value);
    }
  }

  return {
    seen(uid): void {
      if (uid === current) return;
      if (current !== null) stamp(current);
      stamp(uid);
      current = uid;
    },
    stop(): void {
      if (current !== null) stamp(current);
      current = null;
    },
    recent(at): ReadonlySet<string> {
      const found = new Set<string>();
      for (const [uid, time] of stamps) if (at - time < RECENT_MS) found.add(uid);
      if (current !== null) found.add(current);
      return found;
    },
  };
}

/** The history of this page. */
export const pageVisits: Visits = createVisits(() => Date.now(), LIMIT);
