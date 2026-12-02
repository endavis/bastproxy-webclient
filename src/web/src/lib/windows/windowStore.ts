import { get, writable, type Readable } from "svelte/store";

import type { Rect } from "./geometry";
import { loadWindow, saveWindow } from "./storage";

/** Everything remembered about one topic's window. */
export interface WindowState {
  open: boolean;
  rect: Rect;
  autoOpen?: boolean;
  shaded?: boolean;
  autoWidth?: boolean;
  activeTab?: string;
  fontFamily?: string;
  fontSize?: number;
  layer?: number;
}

export interface WindowStore extends Readable<Record<string, WindowState>> {
  /** Load what was saved for each topic not seen before; what is in memory wins. */
  restore(topics: readonly string[]): void;
  /** Replace a topic's state and save it. */
  set(topic: string, state: WindowState): void;
  /** Change part of a topic's state and save it; nothing happens for an unknown topic. */
  patch(topic: string, partial: Partial<WindowState>): void;
  /** Put a topic's window in front of every other; nothing happens if it already is. */
  raise(topic: string): void;
  /** Put a topic's window behind every other; nothing happens if it already is. */
  lower(topic: string): void;
}

/** The per-topic window state, backed by `storage` (looked up on each use). */
export function createWindowStore(storage: () => Storage | null): WindowStore {
  const store = writable<Record<string, WindowState>>({});
  const restored = new Set<string>();

  function persist(topic: string, state: WindowState): void {
    saveWindow(storage(), topic, {
      open: state.open,
      ...state.rect,
      ...(state.autoOpen === undefined ? {} : { autoOpen: state.autoOpen }),
      ...(state.shaded === undefined ? {} : { shaded: state.shaded }),
      ...(state.autoWidth === undefined ? {} : { autoWidth: state.autoWidth }),
      ...(state.activeTab === undefined ? {} : { activeTab: state.activeTab }),
      ...(state.fontFamily === undefined ? {} : { fontFamily: state.fontFamily }),
      ...(state.fontSize === undefined ? {} : { fontSize: state.fontSize }),
      ...(state.layer === undefined ? {} : { layer: state.layer }),
    });
  }

  function set(topic: string, state: WindowState): void {
    store.update((all) => ({ ...all, [topic]: state }));
    persist(topic, state);
  }

  // Rank every known topic 1..N (unlayered ones rank 0, so lowest), with `topic` moved to the
  // end that was asked for, and save only the topics whose layer changed.
  function reorder(topic: string, front: boolean): void {
    const all = get(store);
    if (all[topic] === undefined) return;
    const others = Object.keys(all)
      .filter((name) => name !== topic)
      .sort((a, b) => (all[a]?.layer ?? 0) - (all[b]?.layer ?? 0));
    const rank = (name: string): number => all[name]?.layer ?? 0;
    const sole = front
      ? others.every((name) => rank(name) < rank(topic))
      : others.every((name) => rank(name) > rank(topic));
    if (sole && (all[topic]?.layer !== undefined || others.length > 0)) return;
    const order = front ? [...others, topic] : [topic, ...others];
    const changed = order.filter((name, at) => all[name]?.layer !== at + 1);
    if (changed.length === 0) return;
    const next = { ...all };
    order.forEach((name, at) => {
      const state = all[name];
      if (state !== undefined) next[name] = { ...state, layer: at + 1 };
    });
    store.set(next);
    for (const name of changed) {
      const state = next[name];
      if (state !== undefined) persist(name, state);
    }
  }

  return {
    subscribe: store.subscribe,
    set,
    patch(topic, partial) {
      const existing = get(store)[topic];
      if (existing === undefined) return;
      set(topic, { ...existing, ...partial });
    },
    raise(topic) {
      reorder(topic, true);
    },
    lower(topic) {
      reorder(topic, false);
    },
    restore(topics) {
      const loaded: Record<string, WindowState> = {};
      for (const topic of topics) {
        if (restored.has(topic)) continue;
        restored.add(topic);
        const record = loadWindow(storage(), topic);
        if (record === null) continue;
        loaded[topic] = {
          open: record.open,
          rect: { x: record.x, y: record.y, width: record.width, height: record.height },
          ...(record.autoOpen === undefined ? {} : { autoOpen: record.autoOpen }),
          ...(record.shaded === undefined ? {} : { shaded: record.shaded }),
          ...(record.autoWidth === undefined ? {} : { autoWidth: record.autoWidth }),
          ...(record.activeTab === undefined ? {} : { activeTab: record.activeTab }),
          ...(record.fontFamily === undefined ? {} : { fontFamily: record.fontFamily }),
          ...(record.fontSize === undefined ? {} : { fontSize: record.fontSize }),
          ...(record.layer === undefined ? {} : { layer: record.layer }),
        };
      }
      if (Object.keys(loaded).length > 0) store.update((all) => ({ ...loaded, ...all }));
    },
  };
}
