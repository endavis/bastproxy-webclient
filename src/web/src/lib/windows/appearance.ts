import { isTransparency, parseColors, type Transparency, type WindowColors } from "./colors";
import { isFontFamily, isFontSize } from "./font";

/** Outside the `bastproxy-webclient.window.` prefix, so `hasSavedWindows` ignores it. */
const KEY = "bastproxy-webclient.appearance";

/**
 * The look of a window: a font type and size, a colour per part and a transparency. Every field
 * is optional. As the global defaults an absent field means the built-in look; as a window's own
 * value it means "use the global one".
 */
export interface Appearance {
  fontFamily?: string;
  fontSize?: number;
  colors?: WindowColors;
  transparency?: Transparency;
}

/** The four fields of an appearance as a window-state patch; an absent one is `undefined`. */
export interface AppearancePatch {
  fontFamily: string | undefined;
  fontSize: number | undefined;
  colors: WindowColors | undefined;
  transparency: Transparency | undefined;
}

/**
 * The appearance of an untrusted value: each field checked on its own, a bad one dropped.
 * Transparency 0 (opaque) is dropped too: the global default is opaque when it is absent.
 */
export function parseAppearance(value: unknown): Appearance {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const {
    fontFamily,
    fontSize,
    colors: rawColors,
    transparency,
  } = value as Record<string, unknown>;
  const colors = parseColors(rawColors);
  return {
    ...(isFontFamily(fontFamily) ? { fontFamily } : {}),
    ...(isFontSize(fontSize) ? { fontSize } : {}),
    ...(colors === undefined ? {} : { colors }),
    ...(isTransparency(transparency) && transparency > 0 ? { transparency } : {}),
  };
}

/** Whether the appearance sets nothing. */
export function isEmptyAppearance(value: Appearance): boolean {
  return (
    value.fontFamily === undefined &&
    value.fontSize === undefined &&
    value.colors === undefined &&
    value.transparency === undefined
  );
}

/** The saved global defaults. Never throws; storage that is null, empty or unreadable gives `{}`. */
export function loadAppearance(storage: Storage | null): Appearance {
  if (storage === null) return {};
  try {
    const raw = storage.getItem(KEY);
    if (raw === null) return {};
    return parseAppearance(JSON.parse(raw));
  } catch {
    return {};
  }
}

/** Save the global defaults; an empty one removes the key. A refusing storage is ignored. */
export function saveAppearance(storage: Storage | null, value: Appearance): void {
  if (storage === null) return;
  try {
    if (isEmptyAppearance(value)) storage.removeItem(KEY);
    else storage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the defaults still apply, they just are not remembered.
  }
}

/**
 * What a window shows: its own font and transparency when set, else the defaults', and the
 * defaults' colours with the window's own on top. Transparency 0 (opaque) is not a fade, so it
 * comes out as `undefined`.
 */
export function effectiveAppearance(defaults: Appearance, own: Appearance): Appearance {
  const fontFamily = own.fontFamily ?? defaults.fontFamily;
  const fontSize = own.fontSize ?? defaults.fontSize;
  const colors = { ...defaults.colors, ...own.colors };
  const transparency = own.transparency ?? defaults.transparency;
  return {
    ...(fontFamily === undefined ? {} : { fontFamily }),
    ...(fontSize === undefined ? {} : { fontSize }),
    ...(Object.keys(colors).length === 0 ? {} : { colors }),
    ...(transparency === undefined || transparency === 0 ? {} : { transparency }),
  };
}

/** The appearance fields of a window's state; the state may be absent. */
export function ownAppearance(state: Appearance | undefined): Appearance {
  if (state === undefined) return {};
  return {
    ...(state.fontFamily === undefined ? {} : { fontFamily: state.fontFamily }),
    ...(state.fontSize === undefined ? {} : { fontSize: state.fontSize }),
    ...(state.colors === undefined ? {} : { colors: state.colors }),
    ...(state.transparency === undefined ? {} : { transparency: state.transparency }),
  };
}

/** All four fields for `windowStore.patch`, `undefined` where the appearance sets none. */
export function appearancePatch(value: Appearance): AppearancePatch {
  return {
    fontFamily: value.fontFamily,
    fontSize: value.fontSize,
    colors: value.colors,
    transparency: value.transparency,
  };
}
