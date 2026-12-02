import { writable, type Readable } from "svelte/store";

import type { ErrorCode, OutputLine } from "./types";

export interface LineStore extends Readable<readonly OutputLine[]> {
  push(line: OutputLine): void;
  /** Add lines after the existing ones, in one update. */
  append(lines: readonly OutputLine[]): void;
  /** Make these lines the whole content, in one update. */
  replace(lines: readonly OutputLine[]): void;
  clear(): void;
}

/** Run `flush` once, later; the returned function cancels it. */
export type Scheduler = (flush: () => void) => () => void;

/** One flush per animation frame, or about 16 ms apart where there is no frame clock. */
export const defaultSchedule: Scheduler = (flush) => {
  if (typeof requestAnimationFrame === "function") {
    const handle = requestAnimationFrame(flush);
    return () => {
      cancelAnimationFrame(handle);
    };
  }
  const handle = setTimeout(flush, 16);
  return () => {
    clearTimeout(handle);
  };
};

/**
 * The newest `max` output lines. The oldest go first.
 *
 * `push` collects lines and publishes them once per scheduled flush, so a burst of output
 * costs one array copy and one notification per frame. Reading the store (`subscribe`)
 * publishes what is waiting first, so a reader never sees stale lines. `append`, `replace`
 * and `clear` are synchronous.
 */
export function createLineStore(max: number, schedule: Scheduler = defaultSchedule): LineStore {
  const { subscribe, set } = writable<readonly OutputLine[]>([]);
  let current: readonly OutputLine[] = [];
  let pending: OutputLine[] = [];
  let cancel: (() => void) | null = null;

  const newest = <T>(lines: readonly T[]): readonly T[] =>
    lines.length > max ? lines.slice(lines.length - max) : lines;
  const publish = (lines: readonly OutputLine[]): void => {
    current = lines;
    set(lines);
  };
  const drop = (): void => {
    cancel?.();
    cancel = null;
    pending = [];
  };
  const flush = (): void => {
    cancel = null;
    if (pending.length === 0) return;
    const added = pending;
    pending = [];
    publish(newest([...current, ...added]));
  };
  const flushNow = (): void => {
    cancel?.();
    flush();
  };

  return {
    subscribe(run, invalidate) {
      flushNow();
      return subscribe(run, invalidate);
    },
    push(line: OutputLine): void {
      pending.push(line);
      // Lines past the cap can never show; keep the buffer bounded during a long burst.
      if (pending.length > 2 * max) pending = pending.slice(pending.length - max);
      cancel ??= schedule(flush);
    },
    append(added: readonly OutputLine[]): void {
      flushNow();
      publish(newest([...current, ...added]));
    },
    replace(all: readonly OutputLine[]): void {
      drop();
      publish(newest([...all]));
    },
    clear(): void {
      drop();
      publish([]);
    },
  };
}

/** What the client knows of one subscribed topic. */
export type TopicState =
  | { status: "pending" }
  | { status: "ready"; data: unknown; unavailable: string | null }
  | { status: "error"; code: ErrorCode; message: string }
  | { status: "removed" };

export const PENDING: TopicState = { status: "pending" };

export interface TopicStore extends Readable<ReadonlyMap<string, TopicState>> {
  set(topic: string, state: TopicState): void;
  drop(topic: string): void;
  clear(): void;
}

/** The state of every topic the client follows, by topic name. */
export function createTopicStore(): TopicStore {
  const { subscribe, update, set } = writable<ReadonlyMap<string, TopicState>>(new Map());
  return {
    subscribe,
    set(topic: string, state: TopicState): void {
      update((topics) => new Map(topics).set(topic, state));
    },
    drop(topic: string): void {
      update((topics) => {
        const next = new Map(topics);
        next.delete(topic);
        return next;
      });
    },
    clear(): void {
      set(new Map());
    },
  };
}
