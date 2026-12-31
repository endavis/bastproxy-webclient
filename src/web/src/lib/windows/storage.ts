import { MAX_WINDOW_LINES, MAX_WINDOW_TABS } from "../protocol/windowActions";
import { isTransparency, parseColors, type Transparency, type WindowColors } from "./colors";
import { isFontFamily, isFontSize } from "./font";
import { isMapZoom } from "../map/panZoom";
import type { Rect } from "./geometry";

export interface WindowRecord extends Rect {
  open: boolean;
  /** The user's choice about opening on change; absent when never chosen. */
  autoOpen?: boolean;
  /** Whether the window is shaded to its titlebar; absent when never shaded. */
  shaded?: boolean;
  /** Whether the window sizes its width to its content; absent when off. */
  autoWidth?: boolean;
  /** The tab the user chose; absent when never chosen. */
  activeTab?: string;
  /** A family id from the fixed list; absent when never chosen. */
  fontFamily?: string;
  /** The font size in percent, 50 to 200; absent when never chosen. */
  fontSize?: number;
  /** The stacking position, a positive integer; higher is in front. Absent when never set. */
  layer?: number;
  /** The colour of each part the user chose; absent when none. */
  colors?: WindowColors;
  /** How much of the background shows through, in percent: 10, 25, 50 or 75; absent when opaque. */
  transparency?: Transparency;
  /** Whether the window is shown in its own browser tab; kept only when true and `open` is true. */
  poppedOut?: boolean;
  /** Whether the user's drag and keys are blocked; absent when unlocked. */
  locked?: boolean;
  /** False hides the titlebar; absent when shown. */
  titlebar?: boolean;
  /** False hides the tab strip; absent when shown. */
  tabline?: boolean;
  /** False blocks resizing; absent when resizable. */
  resizable?: boolean;
  /** Whether the header shades to a peek; absent when off. */
  headerShade?: boolean;
  /** The most lines a window keeps, 1 to 1000; absent when unlimited. */
  maxLines?: number;
  /** The most tabs a window shows, 1 to 32; absent when unlimited. */
  maxTabs?: number;
  /** The map zoom level, an integer from -6 to 11; absent at the default level 0. */
  mapZoom?: number;
}

const PREFIX = "bastproxy-webclient.window.";

/** The browser's localStorage, or null when the browser refuses access to it. */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isLayer(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

function isCount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** A window record from an untrusted value, or null when it lacks a field or has a wrong type. */
export function parseWindowRecord(value: unknown): WindowRecord | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const { open, x, y, width, height } = record;
  if (
    typeof open !== "boolean" ||
    !isFiniteNumber(x) ||
    !isFiniteNumber(y) ||
    !isFiniteNumber(width) ||
    !isFiniteNumber(height)
  ) {
    return null;
  }
  const {
    autoOpen,
    shaded,
    autoWidth,
    activeTab,
    fontFamily,
    fontSize,
    layer,
    transparency,
    poppedOut,
    locked,
    titlebar,
    tabline,
    resizable,
    headerShade,
    maxLines,
    maxTabs,
    mapZoom,
  } = record;
  const colors = parseColors(record.colors);
  return {
    open,
    x,
    y,
    width,
    height,
    ...(typeof autoOpen === "boolean" ? { autoOpen } : {}),
    ...(typeof shaded === "boolean" ? { shaded } : {}),
    ...(typeof autoWidth === "boolean" ? { autoWidth } : {}),
    ...(typeof activeTab === "string" ? { activeTab } : {}),
    ...(isFontFamily(fontFamily) ? { fontFamily } : {}),
    ...(isFontSize(fontSize) ? { fontSize } : {}),
    ...(isLayer(layer) ? { layer } : {}),
    ...(colors === undefined ? {} : { colors }),
    ...(isTransparency(transparency) ? { transparency } : {}),
    ...(open && poppedOut === true ? { poppedOut } : {}),
    ...(typeof locked === "boolean" ? { locked } : {}),
    ...(typeof titlebar === "boolean" ? { titlebar } : {}),
    ...(typeof tabline === "boolean" ? { tabline } : {}),
    ...(typeof resizable === "boolean" ? { resizable } : {}),
    ...(typeof headerShade === "boolean" ? { headerShade } : {}),
    ...(isCount(maxLines, MAX_WINDOW_LINES) ? { maxLines } : {}),
    ...(isCount(maxTabs, MAX_WINDOW_TABS) ? { maxTabs } : {}),
    ...(isMapZoom(mapZoom) ? { mapZoom } : {}),
  };
}

/** What was saved for a topic, or null when nothing usable is there. Never throws. */
export function loadWindow(storage: Storage | null, topic: string): WindowRecord | null {
  if (storage === null) return null;
  try {
    const raw = storage.getItem(PREFIX + topic);
    if (raw === null) return null;
    return parseWindowRecord(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Whether any window key is saved, usable or not. False when storage is null or refuses. */
export function hasSavedWindows(storage: Storage | null): boolean {
  if (storage === null) return false;
  try {
    for (let index = 0; index < storage.length; index += 1) {
      if (storage.key(index)?.startsWith(PREFIX) === true) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Save a topic's window; a refusing storage is ignored. */
export function saveWindow(storage: Storage | null, topic: string, record: WindowRecord): void {
  if (storage === null) return;
  try {
    storage.setItem(PREFIX + topic, JSON.stringify(record));
  } catch {
    // Storage full or blocked: the window still works, it just is not remembered.
  }
}
