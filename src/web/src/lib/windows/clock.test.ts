import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clock } from "./clock";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("clock", () => {
  it("starts no timer before it is subscribed", () => {
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shares one timer between subscribers", () => {
    const stopA = clock.subscribe(() => undefined);
    const stopB = clock.subscribe(() => undefined);
    expect(vi.getTimerCount()).toBe(1);
    stopA();
    stopB();
  });

  it("advances once a second", () => {
    const seen: number[] = [];
    const stop = clock.subscribe((now) => seen.push(now));
    vi.advanceTimersByTime(2000);
    stop();
    expect(seen).toEqual([1_000_000, 1_001_000, 1_002_000]);
  });

  it("stops the timer after the last unsubscribe and starts it again", () => {
    const stopA = clock.subscribe(() => undefined);
    const stopB = clock.subscribe(() => undefined);
    stopA();
    expect(vi.getTimerCount()).toBe(1);
    stopB();
    expect(vi.getTimerCount()).toBe(0);
    const stopC = clock.subscribe(() => undefined);
    expect(vi.getTimerCount()).toBe(1);
    stopC();
    expect(vi.getTimerCount()).toBe(0);
  });
});
