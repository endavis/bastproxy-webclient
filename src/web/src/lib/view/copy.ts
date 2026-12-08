// Puts text on the clipboard for a view's copy span.

/**
 * Writes the text with the Clipboard API. True when it was written; false when the API is
 * missing (an insecure page) or refuses (no permission, no focus), so the caller can show the
 * text for the user to copy by hand.
 */
export async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
