import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class StubWebSocket {
  static urls: string[] = [];
  onmessage: unknown = null;
  onclose: unknown = null;

  constructor(url: string) {
    StubWebSocket.urls.push(url);
  }

  send(): void {}
  close(): void {}
}

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("WebSocket", StubWebSocket);
    StubWebSocket.urls = [];
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("mounts the app into #app", async () => {
    document.body.innerHTML = '<div id="app"></div>';
    await import("./main");
    expect(document.querySelector("#app h1")?.textContent).toBe("bastproxy web client");
  });

  it("connects to /ws on the page's host", async () => {
    document.body.innerHTML = '<div id="app"></div>';
    await import("./main");
    await Promise.resolve();
    expect(StubWebSocket.urls).toEqual([`ws://${window.location.host}/ws`]);
  });

  it("throws when the page has no #app element", async () => {
    await expect(import("./main")).rejects.toThrow("#app");
  });
});
