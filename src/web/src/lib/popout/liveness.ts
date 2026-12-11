/** How often the main page pings the popped pages. */
export const PING_EVERY_MS = 2000;
/** How long a freshly opened tab has to answer. */
export const LOAD_TIMEOUT_MS = 20000;
/** How long a popped page has to answer a ping. */
export const PING_TIMEOUT_MS = 5000;
/** How long after `bye` a reloaded page has to answer again. */
export const BYE_GRACE_MS = 2000;

export interface Liveness {
  /** A tab was just opened for the key, or the page just loaded with it flagged. */
  opened(key: string, loadTimeout?: number): void;
  /** The key's page answered: nothing is awaited from it until the next ping. */
  heard(key: string): void;
  /** The key's page said it is leaving: it has the grace to answer again. */
  bye(key: string): void;
  /** A ping went out: every tracked key not already waiting now has `PING_TIMEOUT_MS`. */
  pinged(): void;
  /** Stop tracking a key. */
  forget(key: string): void;
  /** The keys whose answer is overdue; they are forgotten. */
  tick(): string[];
  /** Whether the key is tracked. */
  has(key: string): boolean;
  /** Whether any key is tracked, so a ping is worth sending. */
  active(): boolean;
}

/** Pure bookkeeping of which popped pages still answer; `now` is the clock. */
export function createLiveness(now: () => number): Liveness {
  const deadlines = new Map<string, number>();
  const tracked = new Set<string>();
  return {
    opened(key, loadTimeout = LOAD_TIMEOUT_MS) {
      tracked.add(key);
      deadlines.set(key, now() + loadTimeout);
    },
    heard(key) {
      tracked.add(key);
      deadlines.delete(key);
    },
    bye(key) {
      tracked.add(key);
      deadlines.set(key, now() + BYE_GRACE_MS);
    },
    pinged() {
      for (const key of tracked) {
        if (!deadlines.has(key)) deadlines.set(key, now() + PING_TIMEOUT_MS);
      }
    },
    forget(key) {
      tracked.delete(key);
      deadlines.delete(key);
    },
    tick() {
      const lost = [...deadlines].filter(([, deadline]) => now() >= deadline).map(([key]) => key);
      for (const key of lost) {
        tracked.delete(key);
        deadlines.delete(key);
      }
      return lost;
    },
    has(key) {
      return tracked.has(key);
    },
    active() {
      return tracked.size > 0;
    },
  };
}
