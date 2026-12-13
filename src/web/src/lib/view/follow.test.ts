import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EndFollower, atBottom } from "./follow";

let el: HTMLElement;
const height = { value: 1000 };

function scrollTo(top: number): void {
  el.scrollTop = top;
  el.dispatchEvent(new Event("scroll"));
}

beforeEach(() => {
  el = document.createElement("div");
  height.value = 1000;
  Object.defineProperty(el, "scrollHeight", { get: () => height.value, configurable: true });
  Object.defineProperty(el, "clientHeight", { value: 100, configurable: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("atBottom", () => {
  it("allows 4 pixels of slack and no more", () => {
    el.scrollTop = 900;
    expect(atBottom(el)).toBe(true);
    el.scrollTop = 896;
    expect(atBottom(el)).toBe(true);
    el.scrollTop = 895;
    expect(atBottom(el)).toBe(false);
  });
});

describe("EndFollower", () => {
  it("scrolls to the end when attached", async () => {
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    expect(el.scrollTop).toBe(1000);
    stop();
  });

  it("follows the end when the content grows while pinned", async () => {
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    height.value = 1500;
    follower.update();
    await tick();
    expect(el.scrollTop).toBe(1500);
    stop();
  });

  it("leaves the position after the reader scrolled up", async () => {
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    scrollTo(200);
    expect(follower.pinned).toBe(false);
    height.value = 1500;
    follower.update();
    await tick();
    expect(el.scrollTop).toBe(200);
    stop();
  });

  it("pins again when the reader scrolls back to the end", async () => {
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    scrollTo(200);
    scrollTo(900);
    expect(follower.pinned).toBe(true);
    stop();
  });

  it("reveal pins and scrolls to the end", async () => {
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    scrollTo(200);
    follower.reveal();
    await tick();
    expect(follower.pinned).toBe(true);
    expect(el.scrollTop).toBe(1000);
    stop();
  });

  it("scrolls once more a frame later when the content grew after the scroll", async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    expect(frames).toHaveLength(1);
    height.value = 1600;
    frames[0]?.(0);
    expect(el.scrollTop).toBe(1600);
    stop();
  });

  it("works where requestAnimationFrame is missing", async () => {
    vi.stubGlobal("requestAnimationFrame", undefined);
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    expect(el.scrollTop).toBe(1000);
    stop();
  });

  it("stops listening to scrolls once cleaned up", async () => {
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    scrollTo(200);
    expect(follower.pinned).toBe(false);
    stop();
    scrollTo(900);
    expect(follower.pinned).toBe(false);
  });

  it("cancels a pending frame when cleaned up", async () => {
    const cancel = vi.fn();
    vi.stubGlobal("requestAnimationFrame", () => 7);
    vi.stubGlobal("cancelAnimationFrame", cancel);
    const follower = new EndFollower();
    const stop = follower.attach(el);
    await tick();
    stop();
    expect(cancel).toHaveBeenCalledWith(7);
  });
});
