import { describe, expect, it } from "vitest";

import { proxyLinks } from "./proxyLinks";

describe("proxyLinks", () => {
  it("follows an http origin with a port", () => {
    expect(proxyLinks({ origin: "http://localhost:9999" })).toEqual({
      pages: "http://localhost:9999/",
      data: "http://localhost:9999/data/",
    });
  });

  it("follows an https origin with a non-default port", () => {
    expect(proxyLinks({ origin: "https://proxy.example.com:8443" })).toEqual({
      pages: "https://proxy.example.com:8443/",
      data: "https://proxy.example.com:8443/data/",
    });
  });
});
