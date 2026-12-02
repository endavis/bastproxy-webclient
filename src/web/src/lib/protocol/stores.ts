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

/** The newest `max` output lines. The oldest go first. */
export function createLineStore(max: number): LineStore {
  const { subscribe, update, set } = writable<readonly OutputLine[]>([]);
  const newest = (lines: readonly OutputLine[]): readonly OutputLine[] =>
    lines.length > max ? lines.slice(lines.length - max) : lines;
  return {
    subscribe,
    push(line: OutputLine): void {
      update((lines) => newest([...lines, line]));
    },
    append(added: readonly OutputLine[]): void {
      update((lines) => newest([...lines, ...added]));
    },
    replace(all: readonly OutputLine[]): void {
      set(newest([...all]));
    },
    clear(): void {
      set([]);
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
