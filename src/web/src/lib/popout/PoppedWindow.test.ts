import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createConnection, type Connection } from "../protocol";
import type { SocketLike } from "../protocol/connection";
import type { PopoutChannel, PopoutMessage } from "./channel";
import { showLinkResult } from "../view/linkResult";
import PoppedWindow from "./PoppedWindow.svelte";
import type { PopoutTarget } from "./target";

class FakeSocket implements SocketLike {
  static all: FakeSocket[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  sent: Record<string, unknown>[] = [];
  closed = false;

  constructor() {
    FakeSocket.all.push(this);
  }

  send(data: string): void {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }

  close(): void {
    this.closed = true;
  }

  receive(message: Record<string, unknown>): void {
    this.onmessage?.(new MessageEvent("message", { data: JSON.stringify({ v: 1, ...message }) }));
    flushSync();
  }
}

class FakeChannel implements PopoutChannel {
  posted: PopoutMessage[] = [];
  handlers: ((message: PopoutMessage) => void)[] = [];

  post(message: PopoutMessage): void {
    this.posted.push(message);
  }

  listen(handler: (message: PopoutMessage) => void): () => void {
    this.handlers.push(handler);
    return () => {
      this.handlers = this.handlers.filter((entry) => entry !== handler);
    };
  }

  close(): void {}

  deliver(message: PopoutMessage): void {
    for (const handler of this.handlers) handler(message);
    flushSync();
  }

  types(): string[] {
    return this.posted.map((message) => message.type);
  }
}

function last(): FakeSocket {
  const socket = FakeSocket.all[FakeSocket.all.length - 1];
  if (socket === undefined) throw new Error("no socket");
  return socket;
}

function memory(initial: Record<string, string> = {}): Storage & { writes: number } {
  const map = new Map(Object.entries(initial));
  const storage = {
    writes: 0,
    get length() {
      return map.size;
    },
    clear: () => {
      map.clear();
    },
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      storage.writes += 1;
      map.set(key, value);
    },
  };
  return storage;
}

let host: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let channel: FakeChannel;
let connection: Connection;
const closeTab = vi.fn();

function render(
  target: PopoutTarget,
  options: { storage?: Storage | null; channel?: PopoutChannel | null; expired?: boolean } = {},
): void {
  connection = createConnection({
    url: "ws://proxy/ws",
    createSocket: () => new FakeSocket(),
    ...(options.expired === true
      ? { checkSession: () => Promise.resolve("expired" as const) }
      : {}),
  });
  app = mount(PoppedWindow, {
    target: host,
    props: {
      connection,
      target,
      storage: options.storage === undefined ? memory() : options.storage,
      channel: options.channel === undefined ? channel : options.channel,
      closeTab,
    },
  });
  flushSync();
}

function hello(topics: string[], extra: Record<string, unknown> = {}): void {
  last().receive({
    type: "hello",
    protocol: 1,
    proxy: "9.9",
    connection: "c",
    topics,
    view_only: false,
    topic_hints: { "test.alpha": { title: "Alpha" } },
    ...extra,
  });
}

async function settle(): Promise<void> {
  for (let round = 0; round < 6; round += 1) {
    await tick();
    flushSync();
  }
}

const topicTarget: PopoutTarget = { kind: "topic", id: "test.alpha" };

beforeEach(() => {
  FakeSocket.all = [];
  channel = new FakeChannel();
  closeTab.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1000 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  host.remove();
  vi.restoreAllMocks();
});

describe("PoppedWindow topic", () => {
  it("shows one filled window with a hidden heading, no input and no menu bar", async () => {
    render(topicTarget);
    hello(["test.alpha"]);
    last().receive({ type: "snapshot", topic: "test.alpha", data: { hp: 5 } });
    await settle();
    expect(host.querySelectorAll("section")).toHaveLength(1);
    expect(host.querySelector("section")?.classList.contains("filled")).toBe(true);
    expect(host.querySelector("h1")?.textContent).toBe("Alpha");
    expect(host.querySelector("section")?.textContent).toContain("hp");
    expect(host.querySelector("input[type=text], #mud-input")).toBeNull();
    expect(host.querySelector("nav")).toBeNull();
    expect(document.title).toBe("Alpha - bastproxy");
    expect(last().sent.filter((message) => message["type"] === "subscribe")).toEqual([
      { v: 1, type: "subscribe", topic: "test.alpha" },
    ]);
  });

  it("names the core local map topic Local Map and draws it", async () => {
    render({ kind: "topic", id: "client.mapper.local" });
    hello(["client.mapper.local"], { topic_hints: {} });
    last().receive({
      type: "snapshot",
      topic: "client.mapper.local",
      data: {
        uid: "1",
        colors: {},
        rooms: [{ uid: "1", name: "Square", terrain: "", pos: { x: 0, y: 0, z: 0 }, exits: [] }],
      },
    });
    await settle();
    expect(host.querySelector("h1")?.textContent).toBe("Local Map");
    expect(host.querySelector("svg g.room.current")).not.toBeNull();
  });

  describe("map zoom", () => {
    const mapData = {
      uid: "1",
      colors: {},
      rooms: [{ uid: "1", name: "Square", terrain: "", pos: { x: 0, y: 0, z: 0 }, exits: [] }],
    };
    const saved = (extra: Record<string, unknown>): Storage =>
      memory({
        "bastproxy-webclient.window.client.mapper.local": JSON.stringify({
          open: true,
          x: 1,
          y: 1,
          width: 10,
          height: 10,
          poppedOut: true,
          ...extra,
        }),
      });
    const viewBox = (): string | null => host.querySelector("svg")?.getAttribute("viewBox") ?? null;

    async function drawMap(storage: Storage): Promise<void> {
      render({ kind: "topic", id: "client.mapper.local" }, { storage });
      hello(["client.mapper.local"], { topic_hints: {} });
      last().receive({ type: "snapshot", topic: "client.mapper.local", data: mapData });
      await settle();
    }

    it("draws the map at the saved zoom", async () => {
      await drawMap(memory());
      const plain = viewBox();
      void unmount(app as ReturnType<typeof mount>);
      app = undefined;
      FakeSocket.all = [];
      await drawMap(saved({ mapZoom: 4 }));
      expect(viewBox()).not.toBeNull();
      expect(viewBox()).not.toBe(plain);
    });

    it("posts a patch for a zoom change and never writes localStorage", async () => {
      const storage = memory();
      await drawMap(storage);
      host.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')?.click();
      await settle();
      const patch = channel.posted.find((message) => message.type === "patch");
      expect(patch).toEqual({
        v: 1,
        type: "patch",
        kind: "topic",
        id: "client.mapper.local",
        patch: { mapZoom: 1 },
      });
      expect(storage.writes).toBe(0);
    });
  });

  it("names the page by the view's title", async () => {
    render(topicTarget);
    hello(["test.alpha"], { topic_hints: {} });
    last().receive({
      type: "snapshot",
      topic: "test.alpha",
      data: { v: 1, type: "view", title: "Cookbook", body: [] },
    });
    await settle();
    expect(host.querySelector("h1")?.textContent).toBe("Cookbook");
    expect(document.title).toBe("Cookbook - bastproxy");
  });

  it("posts alive at start and on each ping, and bye on pagehide", () => {
    render(topicTarget);
    expect(channel.posted).toEqual([{ v: 1, type: "alive", kind: "topic", id: "test.alpha" }]);
    channel.deliver({ v: 1, type: "ping" });
    expect(channel.types()).toEqual(["alive", "alive"]);
    window.dispatchEvent(new Event("pagehide"));
    expect(channel.types()).toEqual(["alive", "alive", "bye"]);
  });

  it("closes its connection and the tab on close for its own key only", () => {
    render(topicTarget);
    hello(["test.alpha"]);
    channel.deliver({ v: 1, type: "close", kind: "topic", id: "other" });
    channel.deliver({ v: 1, type: "close", kind: "plugin", id: "test.alpha" });
    expect(closeTab).not.toHaveBeenCalled();
    channel.deliver({ v: 1, type: "close", kind: "topic", id: "test.alpha" });
    expect(closeTab).toHaveBeenCalledTimes(1);
    expect(last().closed).toBe(true);
  });

  it("returns the window from the close button", async () => {
    render(topicTarget);
    hello(["test.alpha"]);
    await settle();
    host
      .querySelector<HTMLButtonElement>('button[aria-label="Return Alpha to the main page"]')
      ?.click();
    await settle();
    expect(channel.posted.at(-1)).toEqual({
      v: 1,
      type: "return",
      kind: "topic",
      id: "test.alpha",
    });
  });

  it("posts a patch for a look change and never writes localStorage", async () => {
    const storage = memory();
    render(topicTarget, { storage });
    hello(["test.alpha"]);
    await settle();
    host.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await settle();
    const appearance = [...host.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
      (node) => node.textContent.trim() === "Appearance",
    );
    appearance?.click();
    await settle();
    [...host.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')]
      .find((node) => node.textContent.trim() === "Font")
      ?.click();
    await settle();
    [...host.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')]
      .find((node) => node.textContent.trim() === "Size")
      ?.click();
    await settle();
    [...host.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')]
      .find((node) => node.textContent.trim() === "Larger")
      ?.click();
    await settle();
    const patch = channel.posted.find((message) => message.type === "patch");
    expect(patch).toEqual({
      v: 1,
      type: "patch",
      kind: "topic",
      id: "test.alpha",
      patch: { fontSize: 110 },
    });
    expect(storage.writes).toBe(0);
  });

  it("reads the saved look and re-reads it on a storage event", async () => {
    const storage = memory({
      "bastproxy-webclient.window.test.alpha": JSON.stringify({
        open: true,
        x: 1,
        y: 1,
        width: 10,
        height: 10,
        fontSize: 150,
        poppedOut: true,
      }),
    });
    render(topicTarget, { storage });
    hello(["test.alpha"]);
    await settle();
    expect(host.querySelector<HTMLElement>(".body")?.style.fontSize).toBe("150%");
    storage.setItem(
      "bastproxy-webclient.window.test.alpha",
      JSON.stringify({ open: true, x: 1, y: 1, width: 10, height: 10, fontSize: 80 }),
    );
    window.dispatchEvent(new StorageEvent("storage"));
    await settle();
    expect(host.querySelector<HTMLElement>(".body")?.style.fontSize).toBe("80%");
  });

  it("applies the saved line limit, tab limit and tab line", async () => {
    const line = (text: string): Record<string, unknown> => ({
      spans: [{ text, fg: null, bg: null, bold: false }],
    });
    const tab = (id: string): Record<string, unknown> => ({
      type: "tab",
      id,
      label: id,
      body: [{ type: "text", lines: [line(`${id} one`), line(`${id} two`)] }],
    });
    const view = {
      v: 1,
      type: "view",
      body: [{ type: "tabs", tabs: [tab("a"), tab("b"), tab("c")] }],
    };
    const saved = (extra: Record<string, unknown>): Storage =>
      memory({
        "bastproxy-webclient.window.test.alpha": JSON.stringify({
          open: true,
          x: 1,
          y: 1,
          width: 10,
          height: 10,
          poppedOut: true,
          ...extra,
        }),
      });
    render(topicTarget, { storage: saved({ maxLines: 1, maxTabs: 2 }) });
    hello(["test.alpha"]);
    last().receive({ type: "snapshot", topic: "test.alpha", data: view });
    await settle();
    expect(host.querySelectorAll('[role="tab"]')).toHaveLength(2);
    expect(host.querySelector(".body")?.textContent).toContain("a two");
    expect(host.querySelector(".body")?.textContent).not.toContain("a one");
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    FakeSocket.all = [];
    render(topicTarget, { storage: saved({ tabline: false }) });
    hello(["test.alpha"]);
    last().receive({ type: "snapshot", topic: "test.alpha", data: view });
    await settle();
    expect(host.querySelector('[role="tablist"]')).toBeNull();
  });

  it("says so when the proxy does not list the topic, and offers the return", async () => {
    render(topicTarget);
    hello(["test.beta"]);
    await settle();
    expect(host.querySelector("section")).toBeNull();
    expect(host.textContent).toContain("does not list");
    [...host.querySelectorAll<HTMLButtonElement>("button")]
      .find((node) => node.textContent.trim() === "Return to main page")
      ?.click();
    expect(channel.posted.at(-1)?.type).toBe("return");
  });

  it("works without a channel", async () => {
    render(topicTarget, { channel: null });
    hello(["test.alpha"]);
    await settle();
    expect(host.querySelectorAll("section")).toHaveLength(1);
  });

  it("keeps the window's query on the expired-login link", async () => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute("open", "");
    };
    render({ kind: "topic", id: "a b" }, { expired: true });
    last().onclose?.(new CloseEvent("close", { code: 1006 }));
    await settle();
    const href = host.querySelector("dialog a")?.getAttribute("href");
    expect(href).toBe(`/login?next=${encodeURIComponent("/?window=a+b")}`);
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  });
});

describe("PoppedWindow link results", () => {
  const lines = [[{ text: "done", fg: null, bg: null, bold: false }]];

  it("relays a reply to a link on the channel instead of showing it", async () => {
    render(topicTarget);
    hello(["test.alpha"]);
    await settle();
    showLinkResult(lines);
    expect(channel.posted).toContainEqual({ v: 1, type: "result", ...topicTarget, lines });
    expect(host.textContent).not.toContain("done");
  });

  it("stops relaying once the page is gone", async () => {
    render(topicTarget);
    hello(["test.alpha"]);
    await settle();
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    showLinkResult(lines);
    expect(channel.types()).not.toContain("result");
  });
});

describe("PoppedWindow tab reports", () => {
  const tabsView = {
    v: 1,
    type: "view",
    body: [
      {
        type: "tabs",
        tabs: ["one", "two"].map((id) => ({
          type: "tab",
          id,
          label: id,
          body: [{ type: "text", lines: [{ spans: [{ text: `body ${id}` }] }] }],
        })),
      },
    ],
  };
  const sentTabs = (): Record<string, unknown>[] =>
    last().sent.filter((message) => message["type"] === "tab_selected");

  it("reports the shown tab on its own socket, with no channel message", async () => {
    render(topicTarget);
    hello(["test.alpha"]);
    last().receive({ type: "snapshot", topic: "test.alpha", data: tabsView });
    await settle();
    expect(sentTabs()).toEqual([{ v: 1, type: "tab_selected", topic: "test.alpha", tab: "one" }]);
    host.querySelectorAll<HTMLButtonElement>(".tabs button")[1]?.click();
    await settle();
    expect(sentTabs().at(-1)).toEqual({
      v: 1,
      type: "tab_selected",
      topic: "test.alpha",
      tab: "two",
    });
    expect(channel.posted.map((message) => message.type)).not.toContain("tab_selected");
  });
});

describe("PoppedWindow plugin", () => {
  const plugin = {
    id: "c.web",
    name: "Web",
    short_name: "web",
    package: "plugins.core",
    version: "1.0",
    purpose: "Serves",
    can_reload: true,
    can_unload: false,
  };

  it("shows the plugin window filled and answers for its own key", async () => {
    render({ kind: "plugin", id: "c.web" });
    hello(["web.plugins.state"]);
    last().receive({
      type: "snapshot",
      topic: "web.plugins.state",
      data: { plugins: [plugin], settings: { "c.web": {} } },
    });
    await settle();
    const section = host.querySelector("section");
    expect(section?.classList.contains("filled")).toBe(true);
    expect(section?.getAttribute("data-window")).toBe("plugin:c.web");
    expect(host.querySelector("h1")?.textContent).toBe("Web");
    expect(channel.posted[0]).toEqual({ v: 1, type: "alive", kind: "plugin", id: "c.web" });
    channel.deliver({ v: 1, type: "close", kind: "plugin", id: "c.web" });
    expect(closeTab).toHaveBeenCalledTimes(1);
  });

  it("is refused by a view-only session through the shared plugin content", async () => {
    render({ kind: "plugin", id: "c.web" });
    hello(["web.plugins.state"], { view_only: true });
    last().receive({
      type: "snapshot",
      topic: "web.plugins.state",
      data: { plugins: [plugin], settings: { "c.web": {} } },
    });
    await settle();
    expect(host.querySelector("section")).not.toBeNull();
    expect(last().sent.filter((message) => message["type"] === "input")).toEqual([]);
  });
});

describe("PoppedWindow local map runs", () => {
  const LOCAL = "client.mapper.local";
  const RUN = "client.mapper.run";
  const mapData = {
    uid: "1",
    colors: {},
    rooms: [
      { uid: "1", name: "Square", terrain: "", pos: { x: 0, y: 0, z: 0 }, exits: [] },
      { uid: "2", name: "Lane", terrain: "", pos: { x: 1, y: 0, z: 0 }, exits: [] },
    ],
  };
  const runSubscribes = (): Record<string, unknown>[] =>
    last().sent.filter((message) => message["type"] === "subscribe" && message["topic"] === RUN);
  const centreButton = (): HTMLButtonElement | null =>
    [...host.querySelectorAll<HTMLButtonElement>("[data-map-controls] button")].find(
      (button) => button.textContent.trim() === "Center Map",
    ) ?? null;

  beforeEach(() => {
    // A glide is a jump, so a test sees where it ends.
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function moveMap(): Promise<void> {
    const surface = host.querySelector<HTMLElement>('[role="application"]');
    if (!surface) throw new Error("no surface");
    surface.focus();
    surface.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowLeft",
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await settle();
    expect(centreButton()).not.toBeNull();
  }

  it("follows the run topic once and brings the map back when a run starts", async () => {
    render({ kind: "topic", id: LOCAL });
    hello([LOCAL, RUN], { topic_hints: {} });
    last().receive({ type: "snapshot", topic: LOCAL, data: mapData });
    last().receive({ type: "snapshot", topic: RUN, data: null });
    await settle();
    expect(runSubscribes()).toEqual([{ v: 1, type: "subscribe", topic: RUN }]);
    await moveMap();
    last().receive({ type: "update", topic: RUN, data: { id: "a" } });
    await settle();
    expect(centreButton()).toBeNull();
  });

  it("follows nothing when the proxy does not list the run topic", async () => {
    render({ kind: "topic", id: LOCAL });
    hello([LOCAL], { topic_hints: {} });
    last().receive({ type: "snapshot", topic: LOCAL, data: mapData });
    await settle();
    expect(runSubscribes()).toEqual([]);
    await moveMap();
    expect(centreButton()).not.toBeNull();
  });
});
