import { describe, expect, it } from "vitest";

import {
  BYE_GRACE_MS,
  createLiveness,
  LOAD_TIMEOUT_MS,
  PING_TIMEOUT_MS,
  type Liveness,
} from "./liveness";

function make(): { live: Liveness; at: (ms: number) => void } {
  let time = 0;
  return {
    live: createLiveness(() => time),
    at: (ms) => {
      time = ms;
    },
  };
}

describe("createLiveness", () => {
  it("does not lose a fresh tab before the load timeout, then does", () => {
    const { live, at } = make();
    live.opened("k");
    at(LOAD_TIMEOUT_MS - 1);
    expect(live.tick()).toEqual([]);
    at(LOAD_TIMEOUT_MS);
    expect(live.tick()).toEqual(["k"]);
    expect(live.has("k")).toBe(false);
  });

  it("stops waiting once the page is heard", () => {
    const { live, at } = make();
    live.opened("k");
    live.heard("k");
    at(LOAD_TIMEOUT_MS * 10);
    expect(live.tick()).toEqual([]);
    expect(live.has("k")).toBe(true);
  });

  it("loses a page that does not answer a ping, after the ping timeout", () => {
    const { live, at } = make();
    live.heard("k");
    at(1000);
    live.pinged();
    at(1000 + PING_TIMEOUT_MS - 1);
    expect(live.tick()).toEqual([]);
    at(1000 + PING_TIMEOUT_MS);
    expect(live.tick()).toEqual(["k"]);
  });

  it("does not move a deadline a second ping, and a reply clears it", () => {
    const { live, at } = make();
    live.heard("k");
    live.pinged();
    at(3000);
    live.pinged();
    at(PING_TIMEOUT_MS);
    expect(live.tick()).toEqual(["k"]);
    live.heard("j");
    live.pinged();
    live.heard("j");
    at(PING_TIMEOUT_MS * 5);
    expect(live.tick()).toEqual([]);
  });

  it("gives a page that said bye a grace to answer again", () => {
    const { live, at } = make();
    live.heard("k");
    live.bye("k");
    at(BYE_GRACE_MS - 1);
    live.heard("k");
    at(BYE_GRACE_MS * 3);
    expect(live.tick()).toEqual([]);
  });

  it("loses a page that said bye and did not return", () => {
    const { live, at } = make();
    live.heard("k");
    live.bye("k");
    at(BYE_GRACE_MS);
    expect(live.tick()).toEqual(["k"]);
  });

  it("does not lose a page because the main page's timer ran late, while it was heard", () => {
    const { live, at } = make();
    live.heard("k");
    live.pinged();
    live.heard("k");
    at(60_000);
    expect(live.tick()).toEqual([]);
  });

  it("is active only while it tracks a key, and forgets one", () => {
    const { live } = make();
    expect(live.active()).toBe(false);
    live.opened("k");
    expect(live.active()).toBe(true);
    live.forget("k");
    expect(live.active()).toBe(false);
    live.pinged();
    expect(live.tick()).toEqual([]);
  });
});
