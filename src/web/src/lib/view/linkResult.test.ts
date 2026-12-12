import { describe, expect, it, vi } from "vitest";

import type { Reply } from "../protocol/types";
import { onLinkResult, showLinkResult } from "./linkResult";

const lines: Reply["lines"] = [[{ text: "done", fg: null, bg: null, bold: false }]];

describe("link results", () => {
  it("hands the published lines to every listener", () => {
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = onLinkResult(first);
    const stopSecond = onLinkResult(second);
    showLinkResult(lines);
    expect(first).toHaveBeenCalledWith(lines);
    expect(second).toHaveBeenCalledWith(lines);
    stopFirst();
    stopSecond();
  });

  it("stops calling a listener once it is stopped", () => {
    const listener = vi.fn();
    onLinkResult(listener)();
    showLinkResult(lines);
    expect(listener).not.toHaveBeenCalled();
  });
});
