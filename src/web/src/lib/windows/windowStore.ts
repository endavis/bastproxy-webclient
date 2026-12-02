import { get, writable, type Readable } from "svelte/store";

import type { Rect } from "./geometry";
import { loadWindow, saveWindow } from "./storage";

/** Everything remembered about one topic's window. */
export interface WindowState {
  open: boolean;
  rect: Rect;
  autoOpen?: boolean;
  shaded?: boolean;
  activeTab?: string;
  fontFamily?: string;
  fontSize?: number;
}

export interface WindowStore extends Readable<Record<string, WindowState>> {
  /** Load what was saved for each topic not seen before; what is in memory wins. */
  restore(topics: readonly string[]): void;
  /** Replace a topic's state and save it. */
  set(topic: string, state: WindowState): void;
  /** Change part of a topic's state and save it; nothing happens for an unknown topic. */
  patch(topic: string, partial: Partial<WindowState>): void;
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
      ...(state.activeTab === undefined ? {} : { activeTab: state.activeTab }),
      ...(state.fontFamily === undefined ? {} : { fontFamily: state.fontFamily }),
      ...(state.fontSize === undefined ? {} : { fontSize: state.fontSize }),
    });
  }

  function set(topic: string, state: WindowState): void {
    store.update((all) => ({ ...all, [topic]: state }));
    persist(topic, state);
  }

  return {
    subscribe: store.subscribe,
    set,
    patch(topic, partial) {
      const existing = get(store)[topic];
      if (existing === undefined) return;
      set(topic, { ...existing, ...partial });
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
          ...(record.activeTab === undefined ? {} : { activeTab: record.activeTab }),
          ...(record.fontFamily === undefined ? {} : { fontFamily: record.fontFamily }),
          ...(record.fontSize === undefined ? {} : { fontSize: record.fontSize }),
        };
      }
      if (Object.keys(loaded).length > 0) store.update((all) => ({ ...loaded, ...all }));
    },
  };
}
