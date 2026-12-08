import { afterEach, describe, expect, it, vi } from "vitest";

import { writeClipboard } from "./copy";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("writeClipboard", () => {
  it("writes the text and reports success", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await writeClipboard("a\nb")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("a\nb");
  });

  it("reports failure when there is no Clipboard API", async () => {
    vi.stubGlobal("navigator", {});
    expect(await writeClipboard("x")).toBe(false);
  });

  it("reports failure when the write is refused", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockRejectedValue(new Error("no"));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await writeClipboard("x")).toBe(false);
  });
});
