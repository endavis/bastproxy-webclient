import { isFontFamily, isFontSize, type WindowFont } from "../windows/font";

/** Outside the `bastproxy-webclient.window.` prefix, so `hasSavedWindows` ignores it. */
const KEY = "bastproxy-webclient.output-font";

/** The saved font of the main output, each half checked on its own. Never throws. */
export function loadOutputFont(storage: Storage | null): WindowFont {
  if (storage === null) return {};
  try {
    const raw = storage.getItem(KEY);
    if (raw === null) return {};
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return {};
    const { fontFamily, fontSize } = value as Record<string, unknown>;
    return {
      ...(isFontFamily(fontFamily) ? { fontFamily } : {}),
      ...(isFontSize(fontSize) ? { fontSize } : {}),
    };
  } catch {
    return {};
  }
}

/** Save the font; an empty one removes the key. A refusing storage is ignored. */
export function saveOutputFont(storage: Storage | null, font: WindowFont): void {
  if (storage === null) return;
  try {
    if (font.fontFamily === undefined && font.fontSize === undefined) {
      storage.removeItem(KEY);
    } else {
      storage.setItem(
        KEY,
        JSON.stringify({
          ...(font.fontFamily === undefined ? {} : { fontFamily: font.fontFamily }),
          ...(font.fontSize === undefined ? {} : { fontSize: font.fontSize }),
        }),
      );
    }
  } catch {
    // Storage full or blocked: the font still applies, it just is not remembered.
  }
}
