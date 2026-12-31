import { describe, expect, it } from "vitest";

import { createVisits, pageVisits, RECENT_MS } from "./visits";

function history(limit = 500): { now: { value: number }; visits: ReturnType<typeof createVisits> } {
  const now = { value: 1000 };
  return { now, visits: createVisits(() => now.value, limit) };
}

describe("createVisits", () => {
  it("counts the room the character is in", () => {
    const { visits, now } = history();
    visits.seen("a");
    now.value += 10 * RECENT_MS;
    expect([...visits.recent(now.value)]).toEqual(["a"]);
  });

  it("stamps the room just left and the new one", () => {
    const { visits, now } = history();
    visits.seen("a");
    now.value += 60_000;
    visits.seen("b");
    now.value += RECENT_MS - 30_000;
    // a was stamped 60 s after the start, so it is 150 s old now; b is current.
    expect([...visits.recent(now.value)].sort()).toEqual(["a", "b"]);
    now.value += 40_000;
    expect([...visits.recent(now.value)]).toEqual(["b"]);
  });

  it("stamps a room when it is left, not when it is seen again", () => {
    const { visits, now } = history();
    visits.seen("a");
    now.value += 100_000;
    visits.seen("a");
    now.value += 100_000;
    visits.seen("b");
    now.value += RECENT_MS - 1;
    expect(visits.recent(now.value).has("a")).toBe(true);
    now.value += 1;
    expect(visits.recent(now.value).has("a")).toBe(false);
  });

  it("stops following: the room it was in expires like any other", () => {
    const { visits, now } = history();
    visits.seen("a");
    now.value += 500_000;
    visits.stop();
    expect(visits.recent(now.value).has("a")).toBe(true);
    now.value += RECENT_MS;
    expect(visits.recent(now.value).size).toBe(0);
    visits.stop();
    visits.seen("a");
    expect(visits.recent(now.value).has("a")).toBe(true);
  });

  it("keeps at most the limit, dropping the oldest", () => {
    const { visits, now } = history(3);
    for (const uid of ["a", "b", "c", "d", "e"]) {
      visits.seen(uid);
      now.value += 1;
    }
    expect([...visits.recent(now.value)].sort()).toEqual(["c", "d", "e"]);
  });

  it("takes any text as a uid", () => {
    const { visits } = history();
    visits.seen("constructor");
    expect(visits.recent(1000).has("constructor")).toBe(true);
    expect(visits.recent(1000).has("toString")).toBe(false);
  });
});

describe("pageVisits", () => {
  it("is one history for the page", () => {
    pageVisits.seen("page-visits-test");
    expect(pageVisits.recent(Date.now()).has("page-visits-test")).toBe(true);
    pageVisits.stop();
  });
});
