import { describe, expect, it, vi } from "vitest";

import { checkSession, loginUrl } from "./session";

const answer = (status: number): typeof fetch =>
  vi.fn(() => Promise.resolve({ status } as Response)) as unknown as typeof fetch;

describe("checkSession", () => {
  it("says expired on a 401", async () => {
    expect(await checkSession(answer(401))).toBe("expired");
  });

  it("says valid on a 200", async () => {
    expect(await checkSession(answer(200))).toBe("valid");
  });

  it.each([500, 404, 0, 302])("says unknown on status %i", async (status) => {
    expect(await checkSession(answer(status))).toBe("unknown");
  });

  it("says unknown when the fetch rejects", async () => {
    const failing = vi.fn(() =>
      Promise.reject(new TypeError("offline")),
    ) as unknown as typeof fetch;
    expect(await checkSession(failing)).toBe("unknown");
  });

  it("asks /data/ with the cookie, without following redirects or caching", async () => {
    const fetchFn = answer(200);
    await checkSession(fetchFn);
    expect(fetchFn).toHaveBeenCalledWith("/data/", {
      credentials: "same-origin",
      redirect: "manual",
      cache: "no-store",
    });
  });

  it("uses the global fetch by default", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue({ status: 401 } as Response);
    expect(await checkSession()).toBe("expired");
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe("loginUrl", () => {
  it.each([
    ["/webclient/", "/login?next=/webclient/"],
    ["/webclient/index.html", "/login?next=/webclient/"],
    ["/", "/login?next=/"],
  ])("for %s is %s", (pathname, expected) => {
    expect(loginUrl({ pathname })).toBe(expected);
  });
});

describe("loginUrl with a query", () => {
  it("keeps the directory and the query in next, encoded", () => {
    expect(loginUrl({ pathname: "/webclient/index.html" }, "window=a%20b&x=1")).toBe(
      `/login?next=${encodeURIComponent("/webclient/?window=a%20b&x=1")}`,
    );
  });

  it("is what it was with no query or an empty one", () => {
    expect(loginUrl({ pathname: "/webclient/" }, undefined)).toBe("/login?next=/webclient/");
    expect(loginUrl({ pathname: "/webclient/" }, "")).toBe("/login?next=/webclient/");
  });
});
