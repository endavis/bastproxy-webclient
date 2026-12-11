import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class StubWebSocket {
  static urls: string[] = [];
  static instances: StubWebSocket[] = [];
  onmessage: unknown = null;
  onclose: unknown = null;

  constructor(url: string) {
    StubWebSocket.urls.push(url);
    StubWebSocket.instances.push(this);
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

describe("main session check", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("WebSocket", StubWebSocket);
    StubWebSocket.urls = [];
    StubWebSocket.instances = [];
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("checks /data/ when the first socket closes before a hello", async () => {
    vi.useFakeTimers();
    // jsdom has no showModal on a dialog.
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute("open", "");
    };
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue({ status: 401 } as Response);
    await import("./main");
    await Promise.resolve();
    const stub = StubWebSocket.instances[0];
    (stub?.onclose as (event: CloseEvent) => void)(new CloseEvent("close", { code: 1006 }));
    expect(spy).toHaveBeenCalledWith(
      "/data/",
      expect.objectContaining({ credentials: "same-origin" }),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector("dialog")?.hasAttribute("open")).toBe(true);
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    spy.mockRestore();
    vi.useRealTimers();
  });
});

describe("main pop out", () => {
  class StubChannel {
    static names: string[] = [];
    static posted: unknown[] = [];

    constructor(name: string) {
      StubChannel.names.push(name);
    }

    postMessage(message: unknown): void {
      StubChannel.posted.push(message);
    }

    addEventListener(): void {}
    removeEventListener(): void {}
    close(): void {}
  }

  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("WebSocket", StubWebSocket);
    vi.stubGlobal("BroadcastChannel", StubChannel);
    StubWebSocket.urls = [];
    StubChannel.names = [];
    StubChannel.posted = [];
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
    document.body.innerHTML = "";
  });

  it("mounts the single-window page for ?window= and announces itself", async () => {
    window.history.replaceState(null, "", "/?window=test.alpha");
    await import("./main");
    await Promise.resolve();
    expect(document.querySelector("#app h1")?.textContent).toBe("test.alpha");
    expect(document.querySelector("#app nav")).toBeNull();
    expect(StubChannel.names).toEqual(["bastproxy-webclient.popout"]);
    expect(StubChannel.posted).toContainEqual({
      v: 1,
      type: "alive",
      kind: "topic",
      id: "test.alpha",
    });
  });

  it("mounts the single-window page for ?plugin=", async () => {
    window.history.replaceState(null, "", "/?plugin=plugins.core.web");
    await import("./main");
    expect(document.querySelector("#app h1")?.textContent).toBe("plugins.core.web");
    expect(StubChannel.posted).toContainEqual({
      v: 1,
      type: "alive",
      kind: "plugin",
      id: "plugins.core.web",
    });
  });

  it("mounts the app with no target, or one that is not valid", async () => {
    window.history.replaceState(null, "", "/?window=a&plugin=b");
    await import("./main");
    expect(document.querySelector("#app h1")?.textContent).toBe("bastproxy web client");
    expect(document.querySelector("#app nav")).not.toBeNull();
  });
});
