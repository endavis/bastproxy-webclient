import { describe, expect, it, vi } from "vitest";

import { noteInputSent, onInputSent } from "./activity";

describe("activity", () => {
  it("runs every listener when input is sent", () => {
    const a = vi.fn();
    const b = vi.fn();
    const stopA = onInputSent(a);
    const stopB = onInputSent(b);
    noteInputSent();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    stopA();
    stopB();
  });

  it("stops calling a listener once it is removed", () => {
    const listener = vi.fn();
    const stop = onInputSent(listener);
    stop();
    noteInputSent();
    expect(listener).not.toHaveBeenCalled();
  });

  it("lets a listener remove itself while the signal runs", () => {
    const other = vi.fn();
    const stopSelf = onInputSent(() => stopSelf());
    const stopOther = onInputSent(other);
    noteInputSent();
    expect(other).toHaveBeenCalledTimes(1);
    stopOther();
  });

  it("does nothing with no listeners", () => {
    expect(() => {
      noteInputSent();
    }).not.toThrow();
  });
});
