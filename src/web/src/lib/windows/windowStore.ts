import { get, writable, type Readable } from "svelte/store";

import type { Transparency, WindowColors } from "./colors";
import type { Rect } from "./geometry";
import { loadWindow, saveWindow, type WindowRecord } from "./storage";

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
  colors?: WindowColors;
  transparency?: Transparency;
  /** Whether the window is shown in its own browser tab; only meaningful while open. */
  poppedOut?: boolean;
  locked?: boolean;
  titlebar?: boolean;
  tabline?: boolean;
  resizable?: boolean;
  headerShade?: boolean;
  maxLines?: number;
  maxTabs?: number;
  mapZoom?: number;
}

const OPTION_KEYS = [
  "locked",
  "titlebar",
  "tabline",
  "resizable",
  "headerShade",
  "maxLines",
  "maxTabs",
  "mapZoom",
] as const;

/** The window options of a state or record that are set, copied as they are. */
function options(source: Pick<WindowState, (typeof OPTION_KEYS)[number]>): Partial<WindowState> {
  const copy: Record<string, boolean | number> = {};
  for (const key of OPTION_KEYS) {
    const value = source[key];
    if (value !== undefined) copy[key] = value;
  }
  return copy;
}

/** The storable form of a window state. */
export function toRecord(state: WindowState): WindowRecord {
  return {
    open: state.open,
    ...state.rect,
    ...(state.autoOpen === undefined ? {} : { autoOpen: state.autoOpen }),
    ...(state.shaded === undefined ? {} : { shaded: state.shaded }),
    ...(state.autoWidth === undefined ? {} : { autoWidth: state.autoWidth }),
    ...(state.activeTab === undefined ? {} : { activeTab: state.activeTab }),
    ...(state.fontFamily === undefined ? {} : { fontFamily: state.fontFamily }),
    ...(state.fontSize === undefined ? {} : { fontSize: state.fontSize }),
    ...(state.layer === undefined ? {} : { layer: state.layer }),
    ...(state.colors === undefined ? {} : { colors: state.colors }),
    ...(state.transparency === undefined ? {} : { transparency: state.transparency }),
    ...(state.open && state.poppedOut === true ? { poppedOut: true } : {}),
    ...options(state),
  };
}

/** The window state of a stored record. */
export function fromRecord(record: WindowRecord): WindowState {
  return {
    open: record.open,
    rect: { x: record.x, y: record.y, width: record.width, height: record.height },
    ...(record.autoOpen === undefined ? {} : { autoOpen: record.autoOpen }),
    ...(record.shaded === undefined ? {} : { shaded: record.shaded }),
    ...(record.autoWidth === undefined ? {} : { autoWidth: record.autoWidth }),
    ...(record.activeTab === undefined ? {} : { activeTab: record.activeTab }),
    ...(record.fontFamily === undefined ? {} : { fontFamily: record.fontFamily }),
    ...(record.fontSize === undefined ? {} : { fontSize: record.fontSize }),
    ...(record.layer === undefined ? {} : { layer: record.layer }),
    ...(record.colors === undefined ? {} : { colors: record.colors }),
    ...(record.transparency === undefined ? {} : { transparency: record.transparency }),
    ...(record.open && record.poppedOut === true ? { poppedOut: true } : {}),
    ...options(record),
  };
}

export interface WindowStore extends Readable<Record<string, WindowState>> {
  /** Load what was saved for each topic not seen before; what is in memory wins. */
  restore(topics: readonly string[]): void;
  /** Replace a topic's state and save it. */
  set(topic: string, state: WindowState): void;
  /** Change part of a topic's state and save it; nothing happens for an unknown topic. */
  patch(topic: string, partial: Partial<WindowState>): void;
  /** Change part of every known topic's state and save each; open or closed. */
  patchAll(partial: Partial<WindowState>): void;
  /** Put a topic's window in front of every other; nothing happens if it already is. */
  raise(topic: string): void;
  /** Put a topic's window behind every other; nothing happens if it already is. */
  lower(topic: string): void;
  /** The windows now, as stored records by topic. */
  snapshot(): Record<string, WindowRecord>;
  /**
   * Make the windows these records: every record replaces its topic's state, and a topic not
   * in `records` that has a window is closed, keeping its rect. Everything changed is saved.
   */
  apply(records: Readonly<Record<string, WindowRecord>>): void;
}

/** The per-topic window state, backed by `storage` (looked up on each use). */
export function createWindowStore(storage: () => Storage | null): WindowStore {
  const store = writable<Record<string, WindowState>>({});
  const restored = new Set<string>();

  function persist(topic: string, state: WindowState): void {
    saveWindow(storage(), topic, toRecord(state));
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
    patchAll(partial) {
      const all = get(store);
      const next: Record<string, WindowState> = {};
      for (const [topic, state] of Object.entries(all)) next[topic] = { ...state, ...partial };
      store.set(next);
      for (const [topic, state] of Object.entries(next)) persist(topic, state);
    },
    raise(topic) {
      reorder(topic, true);
    },
    lower(topic) {
      reorder(topic, false);
    },
    snapshot() {
      return Object.fromEntries(
        Object.entries(get(store)).map(([topic, state]) => [topic, toRecord(state)]),
      );
    },
    apply(records) {
      const next: Record<string, WindowState> = { ...get(store) };
      const changed: string[] = [];
      for (const [topic, record] of Object.entries(records)) {
        next[topic] = fromRecord(record);
        changed.push(topic);
      }
      for (const [topic, state] of Object.entries(next)) {
        if (topic in records || !state.open) continue;
        // Closed as a listed-closed topic is: rebuilt from its record, so nothing a stored
        // closed window drops (such as poppedOut) stays in memory to differ after a reload.
        next[topic] = fromRecord(toRecord({ ...state, open: false }));
        changed.push(topic);
      }
      store.set(next);
      for (const topic of changed) {
        const state = next[topic];
        if (state !== undefined) persist(topic, state);
      }
    },
    restore(topics) {
      const loaded: Record<string, WindowState> = {};
      for (const topic of topics) {
        if (restored.has(topic)) continue;
        restored.add(topic);
        const record = loadWindow(storage(), topic);
        if (record === null) continue;
        loaded[topic] = fromRecord(record);
      }
      if (Object.keys(loaded).length > 0) store.update((all) => ({ ...loaded, ...all }));
    },
  };
}
