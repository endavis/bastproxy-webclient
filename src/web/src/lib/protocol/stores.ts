import { writable, type Readable } from "svelte/store";

import type { ErrorCode, OutputLine } from "./types";

export interface LineStore extends Readable<readonly OutputLine[]> {
  push(line: OutputLine): void;
  clear(): void;
}

/** The newest `max` output lines. The oldest go first. */
export function createLineStore(max: number): LineStore {
  const { subscribe, update, set } = writable<readonly OutputLine[]>([]);
  return {
    subscribe,
    push(line: OutputLine): void {
      update((lines) => {
        const next = [...lines, line];
        return next.length > max ? next.slice(next.length - max) : next;
      });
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
