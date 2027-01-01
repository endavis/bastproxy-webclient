import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App.svelte";
import { createConnection, type Connection } from "./lib/protocol";
import type { PopoutChannel, PopoutMessage } from "./lib/popout/channel";
import type { SocketLike } from "./lib/protocol/connection";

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

  hello(): void {
    this.receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics: [],
      view_only: false,
    });
  }

  serverClose(code: number): void {
    this.onclose?.(new CloseEvent("close", { code }));
    flushSync();
  }

  cols(): Record<string, unknown>[] {
    return this.sent.filter((message) => message["type"] === "cols");
  }
}

function last(): FakeSocket {
  const socket = FakeSocket.all[FakeSocket.all.length - 1];
  if (socket === undefined) throw new Error("no socket");
  return socket;
}

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let width = 800;

function makeConnection(): Connection {
  return createConnection({ url: "ws://proxy/ws", createSocket: () => new FakeSocket() });
}

function render(connection: Connection, props: Record<string, unknown> = {}): void {
  app = mount(App, { target, props: { connection, ...props } });
  flushSync();
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  width = 800;
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => width,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 400,
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 80,
    height: 20,
  } as DOMRect);
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
  Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("App", () => {
  it("renders the default title", () => {
    render(makeConnection());
    expect(target.querySelector("h1")?.textContent).toBe("bastproxy web client");
  });

  it("renders a given title", () => {
    render(makeConnection(), { title: "Custom" });
    expect(target.querySelector("h1")?.textContent).toBe("Custom");
  });

  it("connects on mount and closes on unmount", () => {
    render(makeConnection());
    expect(FakeSocket.all).toHaveLength(1);
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    expect(last().closed).toBe(true);
  });

  it("shows output from the proxy", () => {
    render(makeConnection());
    last().hello();
    last().receive({
      type: "output",
      spans: [{ text: "Welcome", fg: 2, bg: null, bold: false }],
      prompt: false,
      record: "r1",
    });
    vi.advanceTimersByTime(20);
    flushSync();
    expect(target.querySelector(".line span")?.textContent).toBe("Welcome");
    expect(target.textContent).toContain("Connected to proxy 9.9");
  });

  it("sends what is typed as input", () => {
    render(makeConnection());
    last().hello();
    const input = target.querySelector("input");
    if (!input) throw new Error("no input");
    input.value = "look";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
    );
    flushSync();
    expect(last().sent).toContainEqual({ v: 1, type: "input", text: "look" });
  });

  it("disables the input after a view_only error", () => {
    render(makeConnection());
    last().hello();
    last().receive({ type: "error", code: "view_only", message: "no" });
    expect(target.querySelector("input")?.disabled).toBe(true);
  });

  it("sends the window size once after hello and again only when it changes", () => {
    render(makeConnection());
    expect(last().cols()).toEqual([]);
    last().hello();
    expect(last().cols()).toEqual([{ v: 1, type: "cols", cols: 100, rows: 20 }]);
    window.dispatchEvent(new Event("resize"));
    flushSync();
    expect(last().cols()).toHaveLength(1);
    width = 400;
    window.dispatchEvent(new Event("resize"));
    flushSync();
    expect(last().cols()).toHaveLength(2);
    expect(last().cols()[1]).toEqual({ v: 1, type: "cols", cols: 50, rows: 20 });
  });

  it("sends the size again after a reconnect", () => {
    render(makeConnection());
    const first = last();
    first.hello();
    first.serverClose(1006);
    vi.advanceTimersByTime(60000);
    flushSync();
    const second = last();
    expect(second).not.toBe(first);
    second.hello();
    expect(second.cols()).toEqual([{ v: 1, type: "cols", cols: 100, rows: 20 }]);
  });

  it("shows the login notice when the session ends", () => {
    render(makeConnection());
    last().hello();
    last().serverClose(4001);
    expect(target.textContent).toContain("Not logged in?");
    expect(target.querySelector(".status .login a")?.getAttribute("href")).toBe("/login?next=/");
  });

  it("shows the login notice when the socket closes before any hello", () => {
    render(makeConnection());
    last().serverClose(1006);
    expect(target.textContent).toContain("Not logged in?");
    expect(target.querySelector(".status .login a")?.getAttribute("href")).toBe("/login?next=/");
  });

  it("shows no login notice when reconnecting after a hello", () => {
    render(makeConnection());
    last().hello();
    last().serverClose(1006);
    expect(target.textContent).not.toContain("Not logged in?");
  });

  it("returns focus to the input when the connection opens again", () => {
    render(makeConnection());
    last().hello();
    const input = target.querySelector("input");
    if (!input) throw new Error("no input");
    const output = target.querySelector<HTMLElement>('[role="log"]');
    if (!output) throw new Error("no output");
    output.focus();
    expect(document.activeElement).toBe(output);
    last().serverClose(1006);
    vi.advanceTimersByTime(60_000);
    last().hello();
    expect(document.activeElement).toBe(input);
  });
});

describe("App menu bar and About dialog", () => {
  beforeEach(() => {
    // jsdom has no showModal or close on a dialog.
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  function help(): HTMLButtonElement {
    const found = [
      ...target.querySelectorAll<HTMLButtonElement>("header button[aria-haspopup]"),
    ].find((node) => node.textContent.trim() === "Help");
    if (!found) throw new Error("no Help button");
    return found;
  }

  async function openAbout(): Promise<void> {
    help().click();
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
    target.querySelector<HTMLButtonElement>('[role="menuitem"]')?.click();
    flushSync();
  }

  it("has a Help menu in a menu bar and the status line after the input", () => {
    render(makeConnection());
    last().hello();
    expect(target.querySelector('nav[aria-label="Menu bar"]')).not.toBeNull();
    expect(help().textContent.trim()).toBe("Help");
    const input = target.querySelector(".input-line");
    const status = target.querySelector(".status");
    expect(input?.nextElementSibling).toBe(status);
  });

  it("opens About with the proxy version from the hello", async () => {
    render(makeConnection());
    last().hello();
    await openAbout();
    const dialog = target.querySelector("dialog");
    expect(dialog?.hasAttribute("open")).toBe(true);
    expect(dialog?.textContent).toContain("9.9");
  });

  it("says not connected before any hello", async () => {
    render(makeConnection());
    await openAbout();
    expect(target.querySelector("dialog")?.textContent).toContain("not connected");
  });

  it("returns the focus to the input when About closes", async () => {
    render(makeConnection());
    last().hello();
    await openAbout();
    target.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    flushSync();
    expect(target.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(target.querySelector("input"));
  });

  it("returns the focus to Help when About closes in a view-only session", async () => {
    render(makeConnection());
    last().hello();
    last().receive({ type: "error", code: "view_only", message: "no" });
    await openAbout();
    target.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    flushSync();
    expect(document.activeElement).toBe(help());
  });

  async function helpItemLabels(): Promise<string[]> {
    help().click();
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
    return [...target.querySelectorAll('[role="menuitem"]')].map((n) => n.textContent.trim());
  }

  async function pickHelpItem(label: string): Promise<void> {
    help().click();
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
    [...target.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .find((n) => n.textContent.trim() === label)
      ?.click();
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
  }

  it("lists About, Proxy pages and Data index in the Help menu", async () => {
    render(makeConnection());
    last().hello();
    expect(await helpItemLabels()).toEqual(["About", "Proxy pages", "Data index"]);
  });

  it.each([
    ["Proxy pages", "/"],
    ["Data index", "/data/"],
  ])("%s opens %s in a new tab and returns the focus to the input", async (label, path) => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(makeConnection());
    last().hello();
    await pickHelpItem(label);
    expect(open).toHaveBeenCalledWith(`${window.location.origin}${path}`, "_blank", "noopener");
    expect(document.activeElement).toBe(target.querySelector("input"));
    open.mockRestore();
  });
});

describe("App data windows", () => {
  const topics = ["test.alpha", "test.beta"];
  const key = (topic: string): string => `bastproxy-webclient.window.${topic}`;

  function helloWith(socket: FakeSocket, list: string[], hints?: Record<string, unknown>): void {
    socket.receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics: list,
      view_only: false,
      ...(hints === undefined ? {} : { topic_hints: hints }),
    });
  }

  function windowButton(): HTMLButtonElement {
    const found = [...target.querySelectorAll<HTMLButtonElement>("button[aria-haspopup]")].find(
      (node) => node.textContent.trim() === "Window",
    );
    if (!found) throw new Error("no Window menu");
    return found;
  }

  function entries(): HTMLButtonElement[] {
    return [
      ...target.querySelectorAll<HTMLButtonElement>('[role="menuitemcheckbox"], [role="menuitem"]'),
    ];
  }

  function entry(label: string): HTMLButtonElement {
    const found = entries().find((node) => node.textContent.trim() === label);
    if (!found) throw new Error(`no menu entry ${label}`);
    return found;
  }

  async function press(label: string): Promise<void> {
    entry(label).click();
    await tick();
    flushSync();
  }

  /** The top level of the Window menu, opened. */
  async function items(): Promise<HTMLButtonElement[]> {
    windowButton().click();
    await tick();
    flushSync();
    return entries();
  }

  /** The topic entries of Window > Windows, opened. */
  async function topicEntries(): Promise<HTMLButtonElement[]> {
    await items();
    await press("Windows");
    const list = target.querySelector('[role="menu"] [role="menu"]');
    return [...(list?.querySelectorAll<HTMLButtonElement>(":scope > li > button") ?? [])];
  }

  /** Window > Windows > topic > Enable. */
  async function toggle(index: number): Promise<void> {
    const list = await topicEntries();
    list[index]?.click();
    await tick();
    flushSync();
    await press("Enable");
  }

  function sentOf(type: string): Record<string, unknown>[] {
    return last().sent.filter((message) => message["type"] === type);
  }

  beforeEach(() => {
    localStorage.clear();
  });

  it("titles the core local map topic Local Map, and lets the proxy's title win", async () => {
    render(makeConnection());
    helloWith(last(), ["client.mapper.local"]);
    await tick();
    flushSync();
    expect((await topicEntries()).map((node) => node.textContent.trim())).toEqual(["Local Map"]);
  });

  it("keeps the proxy's own title for the local map topic", async () => {
    render(makeConnection());
    helloWith(last(), ["client.mapper.local"], { "client.mapper.local": { title: "Rooms" } });
    await tick();
    flushSync();
    expect((await topicEntries()).map((node) => node.textContent.trim())).toEqual(["Rooms"]);
  });

  it("puts the Window and View menus before Help and says so when there are no topics", async () => {
    render(makeConnection());
    last().hello();
    const labels = [...target.querySelectorAll("nav button[aria-haspopup]")].map((node) =>
      node.textContent.trim(),
    );
    expect(labels).toEqual(["Window", "View", "Help"]);
    const list = await items();
    expect(list.map((node) => node.textContent.trim())).toEqual(["Windows"]);
    await press("Windows");
    expect(entries().map((node) => node.textContent.trim())).toEqual(["Windows", "No topics"]);
    expect(entry("No topics").getAttribute("aria-disabled")).toBe("true");
  });

  it("lists the announced topics, opens a window with a subscribe and closes it with an unsubscribe", async () => {
    render(makeConnection());
    helloWith(last(), topics);
    const list = await topicEntries();
    expect(list.map((node) => node.textContent.trim())).toEqual(topics);
    list[0]?.click();
    await tick();
    flushSync();
    expect(entries().map((node) => node.textContent.trim())).toEqual([
      "Windows",
      "test.alpha",
      "Enable",
      "Options",
      "test.beta",
    ]);
    expect(entry("Options").getAttribute("aria-disabled")).toBe("true");
    await press("Enable");
    expect(sentOf("subscribe")).toEqual([{ v: 1, type: "subscribe", topic: "test.alpha" }]);
    expect(target.querySelector("section")?.getAttribute("aria-label")).toBe("test.alpha");
    last().receive({ type: "snapshot", topic: "test.alpha", data: { hp: 5 } });
    expect(target.querySelector("section")?.textContent).toContain("hp");
    const reopened = await topicEntries();
    reopened[0]?.click();
    await tick();
    flushSync();
    expect(entry("Enable").getAttribute("aria-checked")).toBe("true");
    expect(entry("Options").getAttribute("aria-disabled")).toBeNull();
    await press("Enable");
    expect(sentOf("unsubscribe")).toEqual([{ v: 1, type: "unsubscribe", topic: "test.alpha" }]);
    expect(target.querySelector("section")).toBeNull();
  });

  it("closes with the close button", async () => {
    render(makeConnection());
    helloWith(last(), topics);
    await toggle(1);
    target.querySelector<HTMLButtonElement>('section button[aria-label^="Close "]')?.click();
    await tick();
    flushSync();
    expect(target.querySelector("section")).toBeNull();
    expect(sentOf("unsubscribe")).toEqual([{ v: 1, type: "unsubscribe", topic: "test.beta" }]);
    expect(JSON.parse(localStorage.getItem(key("test.beta")) ?? "{}")).toMatchObject({
      open: false,
    });
  });

  it("closes the window when the proxy removes the topic", async () => {
    render(makeConnection());
    helloWith(last(), topics);
    await toggle(0);
    last().receive({ type: "error", code: "topic_removed", message: "gone", topic: "test.alpha" });
    await tick();
    flushSync();
    expect(target.querySelector("section")).toBeNull();
  });

  describe("topic list changes", () => {
    const saved = { open: true, x: 20, y: 30, width: 250, height: 150 };

    function topicsMessage(list: string[]): void {
      last().receive({ type: "topics", topics: list });
    }

    async function settle(): Promise<void> {
      await tick();
      flushSync();
    }

    async function labels(): Promise<string[]> {
      const list = await topicEntries();
      return list.map((node) => node.textContent.trim());
    }

    it("adds the new topics to the Window menu", async () => {
      render(makeConnection());
      helloWith(last(), ["test.alpha"]);
      expect(await labels()).toEqual(["test.alpha"]);
      topicsMessage(topics);
      await settle();
      const open = [
        ...(target
          .querySelectorAll('[role="menu"] [role="menu"]')[0]
          ?.querySelectorAll(":scope > li > button") ?? []),
      ];
      expect(open.map((node) => node.textContent.trim())).toEqual(["test.alpha", "test.beta"]);
    });

    it("closes a removed topic's window but keeps its saved layout, and reopens it when listed again", async () => {
      localStorage.setItem(key("test.alpha"), JSON.stringify(saved));
      render(makeConnection());
      helloWith(last(), topics);
      expect(target.querySelectorAll("section")).toHaveLength(1);
      topicsMessage(["test.beta"]);
      await settle();
      expect(target.querySelector("section")).toBeNull();
      const kept = JSON.parse(localStorage.getItem(key("test.alpha")) ?? "{}") as typeof saved;
      expect(kept.open).toBe(true);
      expect(kept.x).toBe(20);
      topicsMessage(topics);
      await settle();
      const windows = target.querySelectorAll("section");
      expect(windows).toHaveLength(1);
      expect(windows[0]?.style.left).toBe("20px");
      expect(sentOf("subscribe").filter((m) => m["topic"] === "test.alpha")).toHaveLength(2);
    });

    it("treats topic_removed the same way", async () => {
      localStorage.setItem(key("test.alpha"), JSON.stringify(saved));
      render(makeConnection());
      helloWith(last(), topics);
      last().receive({
        type: "error",
        code: "topic_removed",
        message: "gone",
        topic: "test.alpha",
      });
      await settle();
      expect(target.querySelector("section")).toBeNull();
      expect(
        (JSON.parse(localStorage.getItem(key("test.alpha")) ?? "{}") as typeof saved).open,
      ).toBe(true);
      topicsMessage(topics);
      await settle();
      const windows = target.querySelectorAll("section");
      expect(windows).toHaveLength(1);
      expect(windows[0]?.style.left).toBe("20px");
      expect(sentOf("subscribe").filter((m) => m["topic"] === "test.alpha")).toHaveLength(2);
    });

    it("opens a topic first announced by a topics message at its saved rect", async () => {
      localStorage.setItem(key("test.beta"), JSON.stringify(saved));
      render(makeConnection());
      helloWith(last(), ["test.alpha"]);
      expect(target.querySelector("section")).toBeNull();
      topicsMessage(topics);
      await settle();
      const windows = target.querySelectorAll("section");
      expect(windows).toHaveLength(1);
      expect(windows[0]?.style.left).toBe("20px");
    });
  });

  it("restores a window saved as open, only for announced topics", () => {
    const saved = { open: true, x: 20, y: 30, width: 250, height: 150 };
    localStorage.setItem(key("test.alpha"), JSON.stringify(saved));
    localStorage.setItem(key("test.other"), JSON.stringify(saved));
    render(makeConnection());
    helloWith(last(), topics);
    const windows = target.querySelectorAll("section");
    expect(windows).toHaveLength(1);
    expect(windows[0]?.style.left).toBe("20px");
    expect(sentOf("subscribe")).toEqual([{ v: 1, type: "subscribe", topic: "test.alpha" }]);
  });

  it("saves the geometry after a keyboard move", async () => {
    render(makeConnection());
    helloWith(last(), topics);
    await toggle(0);
    const bar = target.querySelector<HTMLElement>("section .title");
    const before = JSON.parse(localStorage.getItem(key("test.alpha")) ?? "{}") as { x: number };
    bar?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }),
    );
    flushSync();
    const after = JSON.parse(localStorage.getItem(key("test.alpha")) ?? "{}") as { x: number };
    expect(after.x).toBe(before.x - 10);
  });

  it("still works when the storage throws", async () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    render(makeConnection(), { storage: broken });
    helloWith(last(), topics);
    await toggle(0);
    expect(target.querySelector("section")).not.toBeNull();
  });

  it("works without any storage", async () => {
    render(makeConnection(), { storage: null });
    helloWith(last(), topics);
    await toggle(0);
    expect(target.querySelector("section")).not.toBeNull();
  });

  describe("provider hints", () => {
    const quest = {
      "test.quest": {
        title: "Test quest",
        fields: [{ name: "hp", label: "Hit points" }],
        open_on_change: true,
        empty: "No quest",
      },
    };
    const list = ["test.quest", "test.plain"];

    function section(): HTMLElement | null {
      return target.querySelector("section");
    }

    function subscribesOf(topic: string): unknown[] {
      return sentOf("subscribe").filter((message) => message["topic"] === topic);
    }

    function input(): HTMLInputElement {
      const node = target.querySelector<HTMLInputElement>("#mud-input");
      if (!node) throw new Error("no input line");
      return node;
    }

    it("labels the Window menu item with the hinted title", async () => {
      render(makeConnection());
      helloWith(last(), list, quest);
      expect((await topicEntries()).map((node) => node.textContent.trim())).toEqual([
        "Test quest",
        "test.plain",
      ]);
    });

    it("subscribes a closed window, and a snapshot does not open it", () => {
      render(makeConnection());
      helloWith(last(), list, quest);
      expect(subscribesOf("test.quest")).toHaveLength(1);
      last().receive({ type: "snapshot", topic: "test.quest", data: null });
      expect(section()).toBeNull();
    });

    it("does not subscribe a closed topic without hints", () => {
      render(makeConnection());
      helloWith(last(), list, quest);
      expect(subscribesOf("test.plain")).toEqual([]);
    });

    it("opens the window on an update and leaves the focus in the input", () => {
      render(makeConnection());
      helloWith(last(), list, quest);
      const field = input();
      field.focus();
      last().receive({ type: "update", topic: "test.quest", data: { hp: 4, mp: 1 } });
      expect(section()?.getAttribute("aria-label")).toBe("Test quest");
      expect(section()?.textContent).toContain("Hit points");
      expect(document.activeElement).toBe(field);
      expect(JSON.parse(localStorage.getItem(key("test.quest")) ?? "{}")).toMatchObject({
        open: true,
      });
    });

    it("shows the empty text for a null snapshot of an opened window", async () => {
      render(makeConnection());
      helloWith(last(), list, quest);
      last().receive({ type: "snapshot", topic: "test.quest", data: null });
      await toggle(0);
      expect(section()?.textContent).toContain("No quest");
    });

    it("does not open on an update of a topic without open_on_change", () => {
      render(makeConnection());
      helloWith(last(), list, { "test.quest": { title: "Q", open_on_change: false } });
      last().receive({ type: "update", topic: "test.quest", data: { hp: 1 } });
      expect(section()).toBeNull();
    });

    describe("open_on_first_view", () => {
      const first = { "test.quest": { title: "Test quest", open_on_first_view: true } };

      it("opens on the first non-empty snapshot and saves the state", () => {
        render(makeConnection());
        helloWith(last(), list, first);
        expect(subscribesOf("test.quest")).toHaveLength(1);
        last().receive({ type: "snapshot", topic: "test.quest", data: { hp: 4 } });
        expect(section()?.getAttribute("aria-label")).toBe("Test quest");
        expect(JSON.parse(localStorage.getItem(key("test.quest")) ?? "{}")).toMatchObject({
          open: true,
        });
      });

      it("opens on the first non-empty update", () => {
        render(makeConnection());
        helloWith(last(), list, first);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        expect(section()?.getAttribute("aria-label")).toBe("Test quest");
      });

      it("does not open or save state on empty data", () => {
        render(makeConnection());
        helloWith(last(), list, first);
        last().receive({ type: "snapshot", topic: "test.quest", data: null });
        last().receive({ type: "update", topic: "test.quest", data: null });
        expect(section()).toBeNull();
        expect(localStorage.getItem(key("test.quest"))).toBeNull();
      });

      it("does not reopen after the user closes the window", async () => {
        render(makeConnection());
        helloWith(last(), list, first);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        target.querySelector<HTMLButtonElement>('button[aria-label="Close Test quest"]')?.click();
        await tick();
        flushSync();
        expect(section()).toBeNull();
        last().receive({ type: "update", topic: "test.quest", data: { hp: 5 } });
        expect(section()).toBeNull();
      });

      it("does not open when a closed window has stored state", () => {
        localStorage.setItem(
          key("test.quest"),
          JSON.stringify({ open: false, x: 5, y: 6, width: 250, height: 150 }),
        );
        render(makeConnection());
        helloWith(last(), list, first);
        expect(subscribesOf("test.quest")).toEqual([]);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        expect(section()).toBeNull();
      });

      it("does not open when the stored state turned auto-open off", () => {
        localStorage.setItem(
          key("test.quest"),
          JSON.stringify({ open: false, x: 5, y: 6, width: 250, height: 150, autoOpen: false }),
        );
        render(makeConnection());
        helloWith(last(), list, first);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        expect(section()).toBeNull();
      });

      it("opens nothing without the hint", () => {
        render(makeConnection());
        helloWith(last(), list, { "test.quest": { title: "Test quest" } });
        expect(subscribesOf("test.quest")).toEqual([]);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        expect(section()).toBeNull();
      });
    });

    async function autoItem(): Promise<HTMLButtonElement> {
      target.querySelector<HTMLButtonElement>("section button[aria-haspopup]")?.click();
      await tick();
      flushSync();
      const group = [
        ...target.querySelectorAll<HTMLButtonElement>("section [role='menuitem']"),
      ].find((node) => node.textContent.trim() === "Auto");
      group?.click();
      await tick();
      flushSync();
      const item = [
        ...target.querySelectorAll<HTMLButtonElement>("section [role='menuitemcheckbox']"),
      ].find((node) => node.textContent.trim() === "Auto open/hide");
      if (!item) throw new Error("no Auto item");
      return item;
    }

    it("turning Auto off in the window menu, then closing, keeps the window closed on an update, and remembers it", async () => {
      render(makeConnection());
      helloWith(last(), list, quest);
      last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
      const auto = await autoItem();
      expect(auto.getAttribute("aria-checked")).toBe("true");
      auto.click();
      await tick();
      flushSync();
      expect((await autoItem()).getAttribute("aria-checked")).toBe("false");
      target.querySelector<HTMLButtonElement>("section button[aria-haspopup]")?.click();
      flushSync();
      target.querySelector<HTMLButtonElement>('button[aria-label="Close Test quest"]')?.click();
      await tick();
      flushSync();
      expect(section()).toBeNull();
      expect(JSON.parse(localStorage.getItem(key("test.quest")) ?? "{}")).toMatchObject({
        open: false,
        autoOpen: false,
      });
      expect(sentOf("unsubscribe").filter((m) => m["topic"] === "test.quest")).toHaveLength(1);
      last().receive({ type: "update", topic: "test.quest", data: { hp: 3 } });
      expect(section()).toBeNull();
    });

    it("opening from the menu keeps the Auto choice", async () => {
      localStorage.setItem(
        key("test.quest"),
        JSON.stringify({ open: false, x: 5, y: 6, width: 250, height: 150, autoOpen: false }),
      );
      render(makeConnection());
      helloWith(last(), list, quest);
      await toggle(0);
      expect(section()).not.toBeNull();
      expect(JSON.parse(localStorage.getItem(key("test.quest")) ?? "{}")).toMatchObject({
        open: true,
        autoOpen: false,
      });
      expect((await autoItem()).getAttribute("aria-checked")).toBe("false");
    });

    it("a saved autoOpen of false suppresses opening in a fresh render", () => {
      localStorage.setItem(
        key("test.quest"),
        JSON.stringify({ open: false, x: 5, y: 6, width: 250, height: 150, autoOpen: false }),
      );
      render(makeConnection());
      helloWith(last(), list, quest);
      expect(subscribesOf("test.quest")).toEqual([]);
      last().receive({ type: "update", topic: "test.quest", data: { hp: 3 } });
      expect(section()).toBeNull();
    });

    it("opens at the saved position when auto-opening", () => {
      localStorage.setItem(
        key("test.quest"),
        JSON.stringify({ open: false, x: 20, y: 30, width: 250, height: 150 }),
      );
      render(makeConnection());
      helloWith(last(), list, quest);
      last().receive({ type: "update", topic: "test.quest", data: { hp: 3 } });
      expect(section()?.style.left).toBe("20px");
    });

    describe("shading", () => {
      const saved = (): unknown => JSON.parse(localStorage.getItem(key("test.quest")) ?? "{}");

      async function shade(): Promise<void> {
        target.querySelector<HTMLButtonElement>('button[aria-label^="Shade "]')?.click();
        await tick();
        flushSync();
      }

      it("shades a window, saves it and restores it shaded", async () => {
        render(makeConnection());
        helloWith(last(), list, quest);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        await shade();
        expect(section()?.classList.contains("shaded")).toBe(true);
        expect(section()?.style.height).toBe("");
        expect(saved()).toMatchObject({ open: true, shaded: true });
        void unmount(app as ReturnType<typeof mount>);
        app = undefined;
        FakeSocket.all = [];
        render(makeConnection());
        helloWith(last(), list, quest);
        expect(section()?.classList.contains("shaded")).toBe(true);
        target.querySelector<HTMLButtonElement>('button[aria-label^="Restore "]')?.click();
        await tick();
        flushSync();
        expect(section()?.classList.contains("shaded")).toBe(false);
        expect(saved()).toMatchObject({ shaded: false });
      });

      it("keeps shaded across close and reopen", async () => {
        render(makeConnection());
        helloWith(last(), list, quest);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        await shade();
        target.querySelector<HTMLButtonElement>('button[aria-label="Close Test quest"]')?.click();
        await tick();
        flushSync();
        expect(section()).toBeNull();
        expect(saved()).toMatchObject({ open: false, shaded: true });
        await toggle(0);
        expect(section()?.classList.contains("shaded")).toBe(true);
      });

      it("keeps shaded when Auto is toggled", async () => {
        render(makeConnection());
        helloWith(last(), list, quest);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        await shade();
        (await autoItem()).click();
        await tick();
        flushSync();
        expect(saved()).toMatchObject({ autoOpen: false, shaded: true });
        expect(section()?.classList.contains("shaded")).toBe(true);
      });

      it("keeps shaded when empty data hides the window and new data reopens it", async () => {
        render(makeConnection());
        helloWith(last(), list, quest);
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
        await shade();
        last().receive({ type: "update", topic: "test.quest", data: null });
        await tick();
        flushSync();
        expect(section()).toBeNull();
        last().receive({ type: "update", topic: "test.quest", data: { hp: 5 } });
        expect(section()?.classList.contains("shaded")).toBe(true);
      });

      it("keeps an activeTab saved for a window through other saves", async () => {
        localStorage.setItem(
          key("test.quest"),
          JSON.stringify({ open: true, x: 5, y: 6, width: 250, height: 150, activeTab: "Two" }),
        );
        render(makeConnection());
        helloWith(last(), list, quest);
        await shade();
        expect(saved()).toMatchObject({ shaded: true, activeTab: "Two" });
      });
    });

    describe("hiding on empty data", () => {
      const open = (): void => {
        last().receive({ type: "update", topic: "test.quest", data: { hp: 4 } });
      };
      const saved = (): unknown => JSON.parse(localStorage.getItem(key("test.quest")) ?? "{}");

      it.each([[null], [[]], [{}]])(
        "an update of %j hides the window and the next data reopens it",
        async (data) => {
          render(makeConnection());
          helloWith(last(), list, quest);
          open();
          expect(section()).not.toBeNull();
          last().receive({ type: "update", topic: "test.quest", data });
          await tick();
          flushSync();
          expect(section()).toBeNull();
          expect(saved()).toMatchObject({ open: false });
          expect(sentOf("unsubscribe").filter((m) => m["topic"] === "test.quest")).toEqual([]);
          open();
          expect(section()).not.toBeNull();
          expect(saved()).toMatchObject({ open: true });
        },
      );

      it("a null update hides an auto local map window and a map reopens it as it was", async () => {
        const mapHints = { "client.mapper.local": { open_on_change: true } };
        const mapData = {
          uid: "1",
          colors: {},
          rooms: [{ uid: "1", name: "Square", pos: { x: 0, y: 0, z: 0 }, exits: [] }],
        };
        render(makeConnection());
        helloWith(last(), ["client.mapper.local"], mapHints);
        last().receive({ type: "update", topic: "client.mapper.local", data: mapData });
        expect(section()).not.toBeNull();
        target.querySelector<HTMLButtonElement>('button[aria-label^="Shade "]')?.click();
        await tick();
        flushSync();
        const rectBefore = section()?.getAttribute("style");
        last().receive({ type: "update", topic: "client.mapper.local", data: null });
        await tick();
        flushSync();
        expect(section()).toBeNull();
        last().receive({ type: "update", topic: "client.mapper.local", data: mapData });
        expect(section()).not.toBeNull();
        expect(section()?.classList.contains("shaded")).toBe(true);
        expect(section()?.getAttribute("style")).toBe(rectBefore);
      });

      it("an empty snapshot hides a window restored as open", async () => {
        localStorage.setItem(
          key("test.quest"),
          JSON.stringify({ open: true, x: 5, y: 6, width: 250, height: 150 }),
        );
        render(makeConnection());
        helloWith(last(), list, quest);
        expect(section()).not.toBeNull();
        last().receive({ type: "snapshot", topic: "test.quest", data: null });
        await tick();
        flushSync();
        expect(section()).toBeNull();
        expect(saved()).toMatchObject({ open: false });
      });

      it("a non-empty snapshot keeps a restored window open", async () => {
        localStorage.setItem(
          key("test.quest"),
          JSON.stringify({ open: true, x: 5, y: 6, width: 250, height: 150 }),
        );
        render(makeConnection());
        helloWith(last(), list, quest);
        last().receive({ type: "snapshot", topic: "test.quest", data: { hp: 1 } });
        await tick();
        flushSync();
        expect(section()).not.toBeNull();
      });

      it("a hand-opened empty window stays until the next change, then hides on empty data", async () => {
        render(makeConnection());
        helloWith(last(), list, quest);
        last().receive({ type: "snapshot", topic: "test.quest", data: null });
        await toggle(0);
        last().receive({ type: "snapshot", topic: "test.quest", data: null });
        await tick();
        flushSync();
        expect(section()).not.toBeNull();
        last().receive({ type: "update", topic: "test.quest", data: null });
        await tick();
        flushSync();
        expect(section()).toBeNull();
      });

      it("closing a hand-opened window releases the hold", async () => {
        localStorage.setItem(
          key("test.quest"),
          JSON.stringify({ open: false, x: 5, y: 6, width: 250, height: 150 }),
        );
        render(makeConnection());
        helloWith(last(), list, quest);
        await toggle(0);
        await toggle(0);
        expect(section()).toBeNull();
        await toggle(0);
        expect(section()).not.toBeNull();
      });

      it("with Auto off, an empty update does not hide an open window", async () => {
        localStorage.setItem(
          key("test.quest"),
          JSON.stringify({ open: true, x: 5, y: 6, width: 250, height: 150, autoOpen: false }),
        );
        render(makeConnection());
        helloWith(last(), list, quest);
        last().receive({ type: "update", topic: "test.quest", data: null });
        last().receive({ type: "snapshot", topic: "test.quest", data: null });
        await tick();
        flushSync();
        expect(section()).not.toBeNull();
      });

      it("without open_on_change an empty update does not hide an open window", async () => {
        render(makeConnection());
        helloWith(last(), list, { "test.quest": { title: "Q", open_on_change: false } });
        await toggle(0);
        last().receive({ type: "update", topic: "test.quest", data: null });
        await tick();
        flushSync();
        expect(section()).not.toBeNull();
      });

      it("returns the focus to the input when the hidden window held it", async () => {
        render(makeConnection());
        helloWith(last(), list, quest);
        open();
        target.querySelector<HTMLElement>("section .title")?.focus();
        expect(section()?.contains(document.activeElement)).toBe(true);
        last().receive({ type: "update", topic: "test.quest", data: null });
        await tick();
        await tick();
        flushSync();
        expect(section()).toBeNull();
        expect(document.activeElement).toBe(input());
      });

      it("leaves the focus alone when the hidden window did not hold it", async () => {
        render(makeConnection());
        helloWith(last(), list, quest);
        open();
        const other = target.querySelector<HTMLButtonElement>("nav button[aria-haspopup]");
        other?.focus();
        last().receive({ type: "update", topic: "test.quest", data: null });
        await tick();
        flushSync();
        expect(section()).toBeNull();
        expect(document.activeElement).toBe(other);
      });
    });

    it("stops watching on unmount", () => {
      render(makeConnection());
      helloWith(last(), list, quest);
      void unmount(app as ReturnType<typeof mount>);
      app = undefined;
      flushSync();
      expect(sentOf("unsubscribe").filter((m) => m["topic"] === "test.quest")).toHaveLength(1);
    });
  });

  describe("layering", () => {
    const zOf = (topic: string): string =>
      target.querySelector<HTMLElement>(`section[data-window="${topic}"]`)?.style.zIndex ?? "";

    it("puts the windows in one stacking wrapper", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      expect(target.querySelector(".windows > section")).not.toBeNull();
    });

    it("puts a hand-opened window above the one opened before it", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await toggle(1);
      expect(Number(zOf("test.beta"))).toBeGreaterThan(Number(zOf("test.alpha")));
    });

    it("raises a window on click", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await toggle(1);
      target
        .querySelector<HTMLElement>('section[data-window="test.alpha"]')
        ?.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      flushSync();
      expect(Number(zOf("test.alpha"))).toBeGreaterThan(Number(zOf("test.beta")));
    });

    it("sends a window to layer 1 from its menu", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await toggle(1);
      target
        .querySelector<HTMLButtonElement>('section[data-window="test.beta"] button[aria-haspopup]')
        ?.click();
      await tick();
      await tick();
      flushSync();
      const labelled = (label: string): HTMLButtonElement | undefined =>
        [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
          (node) => node.textContent.trim() === label,
        );
      labelled("Layer")?.click();
      await tick();
      await tick();
      flushSync();
      const item = labelled("Send to back");
      item?.click();
      await tick();
      flushSync();
      expect(zOf("test.beta")).toBe("1");
      expect(JSON.parse(localStorage.getItem(key("test.beta")) ?? "{}")).toMatchObject({
        layer: 1,
      });
    });

    it("saves auto width when it is turned on from the menu", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      target
        .querySelector<HTMLButtonElement>('section[data-window="test.alpha"] button[aria-haspopup]')
        ?.click();
      await tick();
      await tick();
      flushSync();
      const labelled = (label: string): HTMLButtonElement | undefined =>
        [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
          (node) => node.textContent.trim() === label,
        );
      labelled("Auto")?.click();
      await tick();
      flushSync();
      const item = labelled("Auto size");
      item?.click();
      await tick();
      flushSync();
      expect(JSON.parse(localStorage.getItem(key("test.alpha")) ?? "{}")).toMatchObject({
        autoWidth: true,
      });
    });
  });

  describe("window menu and appearance", () => {
    const zOf = (topic: string): string =>
      target.querySelector<HTMLElement>(`section[data-window="${topic}"]`)?.style.zIndex ?? "";

    function deepestLabels(): string[] {
      const lists = target.querySelectorAll('[role="menu"]');
      const last = lists[lists.length - 1];
      return [...(last?.querySelectorAll(":scope > li > button") ?? [])].map((node) =>
        node.textContent.trim(),
      );
    }

    async function settleTwice(): Promise<void> {
      await tick();
      await tick();
      flushSync();
    }

    /** Open a window's own menu and then each group in `path`. */
    async function sectionMenu(topic: string, ...path: string[]): Promise<void> {
      const root = `section[data-window="${topic}"]`;
      target.querySelector<HTMLButtonElement>(`${root} button[aria-haspopup]`)?.click();
      await settleTwice();
      for (const label of path) {
        const node = [
          ...target.querySelectorAll<HTMLButtonElement>(`${root} [role^="menuitem"]`),
        ].find((item) => item.textContent.trim() === label);
        if (!node) throw new Error(`no menu entry ${label}`);
        node.click();
        await settleTwice();
      }
    }

    async function pickItem(topic: string, label: string): Promise<void> {
      const node = [
        ...target.querySelectorAll<HTMLButtonElement>(
          `section[data-window="${topic}"] [role^="menuitem"]`,
        ),
      ].find((item) => item.textContent.trim() === label);
      if (!node) throw new Error(`no menu entry ${label}`);
      node.click();
      await settleTwice();
    }

    function stored(topic: string): Record<string, unknown> {
      return JSON.parse(localStorage.getItem(key(topic)) ?? "{}") as Record<string, unknown>;
    }

    const showPicker = vi.fn();

    beforeEach(() => {
      showPicker.mockReset();
      Object.defineProperty(HTMLInputElement.prototype, "showPicker", {
        configurable: true,
        value: showPicker,
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(HTMLInputElement.prototype, "showPicker");
    });

    async function pickColour(topic: string, part: string, value: string): Promise<void> {
      await sectionMenu(topic, "Appearance", "Color", part);
      await pickItem(topic, "Choose...");
      const input = target.querySelector<HTMLInputElement>(
        `section[data-window="${topic}"] input[type="color"]`,
      );
      if (!input) throw new Error("no colour input");
      input.value = value;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await settleTwice();
    }

    it("disables Options for a closed window and lists the window's own menu for an open one", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      const closed = await topicEntries();
      closed[0]?.click();
      await tick();
      flushSync();
      expect(entry("Options").getAttribute("aria-disabled")).toBe("true");
      await press("Enable");
      const own = ["Layer", "Auto", "Appearance", "Copy text"];
      const topEntries = await topicEntries();
      topEntries[0]?.click();
      await tick();
      flushSync();
      expect(entry("Options").getAttribute("aria-disabled")).toBeNull();
      await press("Options");
      await tick();
      flushSync();
      expect(deepestLabels()).toEqual(own);
      windowButton().click();
      await sectionMenu("test.alpha");
      expect(deepestLabels()).toEqual(own);
    });

    it("runs a window's own item from Options: Layer, Send to back", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await toggle(1);
      const list = await topicEntries();
      list[1]?.click();
      await settleTwice();
      await press("Options");
      await settleTwice();
      await press("Layer");
      await settleTwice();
      await press("Send to back");
      await settleTwice();
      expect(zOf("test.beta")).toBe("1");
      expect(stored("test.beta")).toMatchObject({ layer: 1 });
    });

    it("saves a chosen colour for the window and paints it", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await pickColour("test.alpha", "Background – Currently: Default", "#336699");
      expect(stored("test.alpha")).toMatchObject({ colors: { background: "#336699" } });
      expect(
        target
          .querySelector<HTMLElement>('section[data-window="test.alpha"]')
          ?.style.getPropertyValue("--window-bg"),
      ).toBe("#336699");
    });

    it("clears a part with Default and every part with Reset all colours", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await pickColour("test.alpha", "Background – Currently: Default", "#336699");
      await pickColour("test.alpha", "Text – Currently: Default", "#ffeeaa");
      expect(stored("test.alpha")["colors"]).toEqual({ background: "#336699", text: "#ffeeaa" });
      await sectionMenu("test.alpha", "Appearance", "Color", "Background – Currently: #336699");
      await pickItem("test.alpha", "Default");
      expect(stored("test.alpha")["colors"]).toEqual({ text: "#ffeeaa" });
      await sectionMenu("test.alpha", "Appearance", "Color");
      await pickItem("test.alpha", "Reset all colours");
      expect(stored("test.alpha")["colors"]).toBeUndefined();
    });

    it("makes the colours the global defaults with Make these the global defaults", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await toggle(1);
      await pickColour("test.alpha", "Border – Currently: Default", "#123456");
      target
        .querySelector<HTMLButtonElement>(
          'section[data-window="test.beta"] button[aria-label^="Close"]',
        )
        ?.click();
      await settleTwice();
      await sectionMenu("test.alpha", "Appearance", "Color");
      await pickItem("test.alpha", "Make these the global defaults");
      expect(JSON.parse(localStorage.getItem("bastproxy-webclient.appearance") ?? "{}")).toEqual({
        colors: { border: "#123456" },
      });
      expect(stored("test.beta")).toMatchObject({ open: false });
      expect(stored("test.beta")["colors"]).toBeUndefined();
      expect(stored("test.alpha")["colors"]).toBeUndefined();
      expect(
        target
          .querySelector<HTMLElement>('section[data-window="test.alpha"]')
          ?.style.getPropertyValue("--window-border"),
      ).toBe("#123456");
    });

    it("saves the transparency", async () => {
      render(makeConnection());
      helloWith(last(), topics);
      await toggle(0);
      await sectionMenu("test.alpha", "Appearance", "Transparency");
      await pickItem("test.alpha", "50%");
      expect(stored("test.alpha")).toMatchObject({ transparency: 50 });
      await sectionMenu("test.alpha", "Appearance", "Transparency");
      await pickItem("test.alpha", "Default");
      expect(stored("test.alpha")["transparency"]).toBeUndefined();
    });
  });

  describe("the run topic", () => {
    const RUN = "client.mapper.run";
    const LOCAL = "client.mapper.local";
    const runMessages = (type: string): Record<string, unknown>[] =>
      sentOf(type).filter((message) => message["topic"] === RUN);

    it("is not offered in the Windows menu", async () => {
      render(makeConnection());
      helloWith(last(), [LOCAL, RUN, "test.alpha"]);
      await tick();
      flushSync();
      expect((await topicEntries()).map((node) => node.textContent.trim())).toEqual([
        "Local Map",
        "test.alpha",
      ]);
    });

    it("is not followed while the Local Map is closed, and is followed while it is open", async () => {
      render(makeConnection());
      helloWith(last(), [LOCAL, RUN]);
      await tick();
      flushSync();
      expect(runMessages("subscribe")).toHaveLength(0);
      await toggle(0);
      expect(runMessages("subscribe")).toEqual([{ v: 1, type: "subscribe", topic: RUN }]);
      target.querySelector<HTMLButtonElement>('section button[aria-label^="Close "]')?.click();
      await tick();
      flushSync();
      expect(target.querySelector("section")).toBeNull();
      expect(runMessages("unsubscribe")).toHaveLength(1);
    });

    it("is not followed when the proxy does not list it", async () => {
      render(makeConnection());
      helloWith(last(), [LOCAL]);
      await tick();
      flushSync();
      await toggle(0);
      expect(runMessages("subscribe")).toHaveLength(0);
    });
  });
});

describe("App appearance dialog", () => {
  const topics = ["test.alpha", "test.beta"];
  const APPEARANCE = "bastproxy-webclient.appearance";
  const OUTPUT_FONT = "bastproxy-webclient.output-font";
  const key = (topic: string): string => `bastproxy-webclient.window.${topic}`;

  beforeEach(() => {
    localStorage.clear();
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  async function settle(): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
      await tick();
      flushSync();
    }
  }

  function hello(): void {
    last().receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics,
      view_only: false,
    });
  }

  function menuButton(label: string): HTMLButtonElement {
    const found = [...target.querySelectorAll<HTMLButtonElement>("nav button[aria-haspopup]")].find(
      (node) => node.textContent.trim() === label,
    );
    if (!found) throw new Error(`no ${label} menu`);
    return found;
  }

  function item(label: string, root: ParentNode = target): HTMLButtonElement {
    const found = [...root.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
      (node) => node.textContent.trim() === label,
    );
    if (!found) throw new Error(`no menu item ${label}`);
    return found;
  }

  async function press(label: string, root: ParentNode = target): Promise<void> {
    item(label, root).click();
    await settle();
  }

  /** Window > Windows > topic > Enable. */
  async function open(index: number): Promise<void> {
    menuButton("Window").click();
    await settle();
    await press("Windows");
    const list = target.querySelector('[role="menu"] [role="menu"]');
    list?.querySelectorAll<HTMLButtonElement>(":scope > li > button")[index]?.click();
    await settle();
    await press("Enable");
  }

  async function viewAppearance(): Promise<void> {
    menuButton("View").click();
    await settle();
    await press("Appearance...");
  }

  function section(topic: string): HTMLElement {
    const found = target.querySelector<HTMLElement>(`section[data-window="${topic}"]`);
    if (!found) throw new Error(`no window ${topic}`);
    return found;
  }

  async function customize(topic: string): Promise<void> {
    const root = section(topic);
    root.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await settle();
    await press("Appearance", root);
    await press("Customize...", root);
  }

  function dialog(): HTMLDialogElement {
    const found = target.querySelector("dialog");
    if (!found) throw new Error("no dialog");
    return found;
  }

  function select(label: string): HTMLSelectElement {
    const found = [...dialog().querySelectorAll<HTMLSelectElement>("select")].find(
      (node) => node.labels?.[0]?.textContent.trim() === label,
    );
    if (!found) throw new Error(`no select ${label}`);
    return found;
  }

  async function choose(label: string, value: string): Promise<void> {
    const node = select(label);
    node.value = value;
    node.dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
  }

  async function pickColour(part: string, value: string): Promise<void> {
    const input = dialog().querySelector<HTMLInputElement>(`input[aria-label="${part} colour"]`);
    if (!input) throw new Error(`no colour input ${part}`);
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  }

  async function dialogButton(text: string): Promise<void> {
    const found = [...dialog().querySelectorAll<HTMLButtonElement>("button")].find(
      (node) => node.textContent.trim() === text,
    );
    if (!found) throw new Error(`no button ${text}`);
    found.click();
    await settle();
  }

  const stored = (topic: string): Record<string, unknown> =>
    JSON.parse(localStorage.getItem(key(topic)) ?? "{}") as Record<string, unknown>;
  const savedGlobal = (): unknown => JSON.parse(localStorage.getItem(APPEARANCE) ?? "null");
  const prop = (topic: string, name: string): string => section(topic).style.getPropertyValue(name);

  it("opens on Global from View > Appearance...", async () => {
    render(makeConnection());
    hello();
    await viewAppearance();
    expect(select("Scope").value).toBe("global");
    expect([...select("Scope").options].map((node) => node.textContent.trim())).toEqual([
      "Global",
      "Main output",
    ]);
  });

  it("paints open and later-opened windows with a global colour and keeps it", async () => {
    render(makeConnection());
    hello();
    await open(0);
    await viewAppearance();
    await pickColour("Text", "#ffaa00");
    expect(prop("test.alpha", "--window-text")).toBe("#ffaa00");
    await dialogButton("OK");
    expect(target.querySelector("dialog")).toBeNull();
    expect(savedGlobal()).toEqual({ colors: { text: "#ffaa00" } });
    await open(1);
    expect(prop("test.beta", "--window-text")).toBe("#ffaa00");
    expect(stored("test.beta")["colors"]).toBeUndefined();
  });

  it("restores the global defaults on mount", async () => {
    localStorage.setItem(APPEARANCE, JSON.stringify({ colors: { border: "#123456" } }));
    render(makeConnection());
    hello();
    await open(0);
    expect(prop("test.alpha", "--window-border")).toBe("#123456");
  });

  it("opens on a window from its menu, listing the open windows in order", async () => {
    render(makeConnection());
    hello();
    await open(0);
    await open(1);
    await customize("test.beta");
    expect(select("Scope").value).toBe("window:test.beta");
    expect([...select("Scope").options].map((node) => node.textContent.trim())).toEqual([
      "Global",
      "Main output",
      "test.alpha",
      "test.beta",
    ]);
  });

  it("stores only the one part a window scope sets", async () => {
    render(makeConnection());
    hello();
    await open(0);
    await customize("test.alpha");
    const box = dialog().querySelector<HTMLInputElement>(
      'input[aria-label="Use global Text colour"]',
    );
    if (!box) throw new Error("no Use global");
    box.checked = false;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
    expect(stored("test.alpha")["colors"]).toEqual({ text: "#e5e5e5" });
    await pickColour("Text", "#00ff00");
    expect(stored("test.alpha")["colors"]).toEqual({ text: "#00ff00" });
  });

  it("Cancel puts back the global defaults, the window and the output font", async () => {
    localStorage.setItem(OUTPUT_FONT, JSON.stringify({ fontSize: 120 }));
    localStorage.setItem(APPEARANCE, JSON.stringify({ colors: { text: "#111111" } }));
    render(makeConnection());
    hello();
    await open(0);
    await viewAppearance();
    await pickColour("Text", "#ffaa00");
    await choose("Font size", "150");
    await choose("Scope", "output");
    await choose("Font size", "70");
    await choose("Scope", "window:test.alpha");
    await choose("Font type", "courier");
    expect(stored("test.alpha")["fontFamily"]).toBe("courier");
    await dialogButton("Cancel");
    expect(target.querySelector("dialog")).toBeNull();
    expect(savedGlobal()).toEqual({ colors: { text: "#111111" } });
    expect(JSON.parse(localStorage.getItem(OUTPUT_FONT) ?? "null")).toEqual({ fontSize: 120 });
    expect(stored("test.alpha")["fontFamily"]).toBeUndefined();
    expect(prop("test.alpha", "--window-text")).toBe("#111111");
    expect(target.querySelector<HTMLElement>('[role="log"]')?.style.fontSize).toBe("120%");
  });

  /** Two windows with their own looks, the second one closed again, and a global look. */
  async function ownLooks(): Promise<void> {
    localStorage.setItem(OUTPUT_FONT, JSON.stringify({ fontSize: 120 }));
    localStorage.setItem(APPEARANCE, JSON.stringify({ colors: { text: "#111111" } }));
    render(makeConnection());
    hello();
    await open(0);
    await open(1);
    for (const topic of ["test.alpha", "test.beta"]) {
      await customize(topic);
      await choose("Font type", "sans");
      await choose("Font size", "90");
      await choose("Transparency", "25");
      await pickColour("Text", "#00ff00");
      await dialogButton("OK");
    }
    section("test.beta").querySelector<HTMLButtonElement>('button[aria-label^="Close"]')?.click();
    await settle();
    expect(stored("test.beta")["open"]).toBe(false);
  }

  async function clearAllOverrides(): Promise<void> {
    await viewAppearance();
    await dialogButton("Clear all window overrides");
    await dialogButton("Clear overrides");
  }

  const looks = ["fontFamily", "fontSize", "colors", "transparency"];

  it("Clear all window overrides wipes open and closed windows and the output font", async () => {
    await ownLooks();
    await clearAllOverrides();
    for (const topic of ["test.alpha", "test.beta"])
      for (const name of looks) expect(stored(topic)[name]).toBeUndefined();
    expect(stored("test.beta")["open"]).toBe(false);
    expect(localStorage.getItem(OUTPUT_FONT)).toBeNull();
    expect(savedGlobal()).toEqual({ colors: { text: "#111111" } });
    expect(prop("test.alpha", "--window-text")).toBe("#111111");
    expect(dialog().open).toBe(true);
  });

  it("Cancel after clearing restores every window, the output font and the globals", async () => {
    await ownLooks();
    const before = { alpha: stored("test.alpha"), beta: stored("test.beta") };
    await clearAllOverrides();
    await dialogButton("Cancel");
    expect(stored("test.alpha")).toEqual(before.alpha);
    expect(stored("test.beta")).toEqual(before.beta);
    expect(JSON.parse(localStorage.getItem(OUTPUT_FONT) ?? "null")).toEqual({ fontSize: 120 });
    expect(savedGlobal()).toEqual({ colors: { text: "#111111" } });
  });

  it("OK after clearing keeps the cleared windows", async () => {
    await ownLooks();
    await clearAllOverrides();
    await dialogButton("OK");
    for (const topic of ["test.alpha", "test.beta"])
      for (const name of looks) expect(stored(topic)[name]).toBeUndefined();
    expect(localStorage.getItem(OUTPUT_FONT)).toBeNull();
  });

  it("Keep overrides in the confirmation changes nothing", async () => {
    await ownLooks();
    const before = stored("test.alpha");
    await viewAppearance();
    await dialogButton("Clear all window overrides");
    await dialogButton("Keep overrides");
    expect(stored("test.alpha")).toEqual(before);
    expect(JSON.parse(localStorage.getItem(OUTPUT_FONT) ?? "null")).toEqual({ fontSize: 120 });
  });

  it("Escape-style native close cancels too", async () => {
    render(makeConnection());
    hello();
    await viewAppearance();
    await pickColour("Text", "#ffaa00");
    dialog().dispatchEvent(new Event("close"));
    await settle();
    expect(target.querySelector("dialog")).toBeNull();
    expect(savedGlobal()).toBeNull();
  });

  it("OK keeps every change", async () => {
    render(makeConnection());
    hello();
    await open(0);
    await viewAppearance();
    await choose("Font size", "130");
    await choose("Scope", "window:test.alpha");
    await choose("Transparency", "50");
    await dialogButton("OK");
    expect(savedGlobal()).toEqual({ fontSize: 130 });
    expect(stored("test.alpha")["transparency"]).toBe(50);
  });

  it("Use global for this window clears the four fields of the scope", async () => {
    render(makeConnection());
    hello();
    await open(0);
    await customize("test.alpha");
    await choose("Font type", "sans");
    await choose("Font size", "90");
    await choose("Transparency", "25");
    await pickColour("Text", "#00ff00");
    expect(stored("test.alpha")).toMatchObject({ fontFamily: "sans", fontSize: 90 });
    await dialogButton("Use global for this window");
    const after = stored("test.alpha");
    for (const name of ["fontFamily", "fontSize", "colors", "transparency"])
      expect(after[name]).toBeUndefined();
    expect(after["open"]).toBe(true);
  });

  it("Main output scope changes the output font and View > Font shows it", async () => {
    render(makeConnection());
    hello();
    await viewAppearance();
    await choose("Scope", "output");
    expect(dialog().querySelector("fieldset")).toBeNull();
    await choose("Font type", "courier");
    expect(target.querySelector<HTMLElement>('[role="log"]')?.style.fontFamily).toContain(
      "Courier New",
    );
    expect(JSON.parse(localStorage.getItem(OUTPUT_FONT) ?? "null")).toEqual({
      fontFamily: "courier",
    });
    await dialogButton("OK");
    menuButton("View").click();
    await settle();
    await press("Font");
    await press("Type");
    expect(item("Courier New").getAttribute("aria-checked")).toBe("true");
  });

  it("returns the focus to the input when it closes", async () => {
    render(makeConnection());
    hello();
    await viewAppearance();
    await dialogButton("OK");
    expect(document.activeElement).toBe(document.getElementById("mud-input"));
  });

  it("a window's Larger steps from the global size", async () => {
    localStorage.setItem(APPEARANCE, JSON.stringify({ fontSize: 120 }));
    render(makeConnection());
    hello();
    await open(0);
    const root = section("test.alpha");
    root.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await settle();
    await press("Appearance", root);
    await press("Font", root);
    await press("Size", root);
    await press("Larger", root);
    expect(stored("test.alpha")["fontSize"]).toBe(130);
  });
});

describe("App layouts", () => {
  const topics = ["test.alpha", "test.beta"];
  const key = (topic: string): string => `bastproxy-webclient.window.${topic}`;
  const rect = { x: 5, y: 6, width: 300, height: 200 };
  const layoutOf = (windows: Record<string, unknown>): unknown => ({ version: 1, windows });

  beforeEach(() => {
    localStorage.clear();
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  const answered = new Set<unknown>();

  function requests(name: string): Record<string, unknown>[] {
    return last().sent.filter((m) => m["type"] === "request" && m["name"] === name);
  }

  function pending(name: string): Record<string, unknown> {
    const found = requests(name).find((m) => !answered.has(m["id"]));
    if (found === undefined) throw new Error(`no pending ${name}`);
    return found;
  }

  async function settle(): Promise<void> {
    for (let round = 0; round < 6; round += 1) {
      await tick();
      flushSync();
    }
  }

  async function ok(name: string, data: unknown): Promise<void> {
    const request = pending(name);
    answered.add(request["id"]);
    last().receive({ type: "response", id: request["id"], name, ok: true, data });
    await settle();
  }

  async function fail(name: string, code: string): Promise<void> {
    const request = pending(name);
    answered.add(request["id"]);
    last().receive({ type: "response", id: request["id"], name, ok: false, code, message: "m" });
    await settle();
  }

  async function refuse(name: string, code: string): Promise<void> {
    const request = pending(name);
    answered.add(request["id"]);
    last().receive({ type: "error", code, message: "m", for: "request", id: request["id"] });
    await settle();
  }

  function helloWith(viewOnly = false): void {
    answered.clear();
    last().receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics,
      view_only: viewOnly,
    });
  }

  const list = (names: string[], current: string | null = null): unknown => ({
    layouts: names.map((name) => ({ name, updated: 1, default: name === current })),
    default: current,
  });

  /** A full-access proxy with the given layouts, after hello, probe and the startup list. */
  async function fullAccess(names: string[], current: string | null = null): Promise<void> {
    helloWith();
    await ok("web.layouts.list", list(names, current));
    if (requests("web.layouts.load").length > 0) {
      await ok("web.layouts.load", { name: null, layout: null, updated: null });
    }
    await ok("web.layouts.list", list(names, current));
  }

  function windowButton(): HTMLButtonElement {
    const found = [...target.querySelectorAll<HTMLButtonElement>("button[aria-haspopup]")].find(
      (node) => node.textContent.trim() === "Window",
    );
    if (!found) throw new Error("no Window menu");
    return found;
  }

  async function openMenu(): Promise<void> {
    windowButton().click();
    await settle();
  }

  function menuItem(label: string): HTMLButtonElement {
    const found = [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
      (node) => node.textContent.trim() === label,
    );
    if (!found) throw new Error(`no menu item ${label}`);
    return found;
  }

  async function choose(...path: string[]): Promise<void> {
    for (const label of path) {
      menuItem(label).click();
      await settle();
    }
  }

  function labelsOfMenu(): string[] {
    return [...target.querySelectorAll('[role^="menuitem"]')].map((n) => n.textContent.trim());
  }

  function dialog(): HTMLDialogElement {
    const found = target.querySelector("dialog");
    if (!found) throw new Error("no dialog");
    return found;
  }

  async function typeName(text: string): Promise<void> {
    const input = dialog().querySelector("input");
    if (!input) throw new Error("no input");
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  }

  async function submitDialog(): Promise<void> {
    dialog()
      .querySelector("form")
      ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await settle();
  }

  function savedKeys(): string[] {
    return Object.keys(localStorage).filter((k) => k.startsWith("bastproxy-webclient.window."));
  }

  describe("access", () => {
    it("hides Layouts until the probe answers", async () => {
      render(makeConnection());
      helloWith();
      expect(requests("web.layouts.list")).toHaveLength(1);
      expect(requests("web.layouts.save")).toHaveLength(0);
      await openMenu();
      expect(labelsOfMenu()).toEqual(["Windows"]);
    });

    it("shows every entry for full access", async () => {
      render(makeConnection());
      await fullAccess(["Combat"]);
      await openMenu();
      await ok("web.layouts.list", list(["Combat"]));
      expect(labelsOfMenu()).toEqual(["Windows", "Layouts"]);
      await choose("Layouts");
      expect(labelsOfMenu().slice(1)).toEqual([
        "Layouts",
        "Load",
        "Save as...",
        "Rename",
        "Delete",
        "Set as default",
      ]);
    });

    it("shows Load only for a view-only session", async () => {
      render(makeConnection());
      helloWith(true);
      await ok("web.layouts.list", list(["Combat"]));
      await ok("web.layouts.load", { name: null, layout: null, updated: null });
      await ok("web.layouts.list", list(["Combat"]));
      expect(requests("web.layouts.save")).toHaveLength(0);
      await openMenu();
      await choose("Layouts");
      expect(labelsOfMenu().slice(2)).toEqual(["Load"]);
    });

    it("keeps Layouts hidden when the plugin is missing", async () => {
      render(makeConnection());
      helloWith();
      await refuse("web.layouts.list", "unknown_request");
      await openMenu();
      expect(labelsOfMenu()).toEqual(["Windows"]);
      expect(requests("web.layouts.list")).toHaveLength(1);
      expect(requests("web.layouts.save")).toHaveLength(0);
      expect(requests("web.layouts.load")).toHaveLength(0);
    });

    it("keeps Layouts hidden when the probe times out", async () => {
      render(makeConnection());
      helloWith();
      vi.advanceTimersByTime(31000);
      await settle();
      await openMenu();
      expect(labelsOfMenu()).toEqual(["Windows"]);
    });

    it("hides Layouts again when the connection drops and asks again after the hello", async () => {
      render(makeConnection());
      await fullAccess(["Combat"]);
      last().serverClose(1006);
      await settle();
      await openMenu();
      expect(labelsOfMenu()).toEqual(["Windows"]);
      windowButton().click();
      await settle();
      vi.advanceTimersByTime(60000);
      await settle();
      helloWith();
      expect(pending("web.layouts.list")).toBeDefined();
    });
  });

  describe("saving", () => {
    it("includes a window's colours and transparency in the saved layout", async () => {
      const extras = { colors: { background: "#336699" }, transparency: 25 };
      localStorage.setItem(key("test.alpha"), JSON.stringify({ open: true, ...rect, ...extras }));
      render(makeConnection());
      await fullAccess([]);
      await openMenu();
      await ok("web.layouts.list", list([]));
      await choose("Layouts", "Save as...");
      await typeName("Pretty");
      await submitDialog();
      expect(pending("web.layouts.save")["data"]).toEqual({
        name: "Pretty",
        layout: layoutOf({ "test.alpha": { open: true, ...rect, ...extras } }),
      });
    });

    it("includes the global appearance in the saved layout", async () => {
      localStorage.setItem(
        "bastproxy-webclient.appearance",
        JSON.stringify({ colors: { text: "#ffaa00" }, fontSize: 120 }),
      );
      localStorage.setItem(key("test.alpha"), JSON.stringify({ open: true, ...rect }));
      render(makeConnection());
      await fullAccess([]);
      await openMenu();
      await ok("web.layouts.list", list([]));
      await choose("Layouts", "Save as...");
      await typeName("Pretty");
      await submitDialog();
      expect(pending("web.layouts.save")["data"]).toEqual({
        name: "Pretty",
        layout: {
          ...(layoutOf({ "test.alpha": { open: true, ...rect } }) as object),
          appearance: { fontSize: 120, colors: { text: "#ffaa00" } },
        },
      });
    });

    it("saves the windows under a typed name and closes the dialog", async () => {
      localStorage.setItem(key("test.alpha"), JSON.stringify({ open: true, ...rect }));
      render(makeConnection());
      await fullAccess([]);
      await openMenu();
      await ok("web.layouts.list", list([]));
      await choose("Layouts", "Save as...");
      expect(dialog().getAttribute("open")).not.toBeNull();
      await typeName(" Combat ");
      await submitDialog();
      expect(pending("web.layouts.save")["data"]).toEqual({
        name: "Combat",
        layout: layoutOf({ "test.alpha": { open: true, ...rect } }),
      });
      await ok("web.layouts.save", { name: "Combat", updated: 2 });
      await ok("web.layouts.list", list(["Combat"]));
      expect(target.querySelector("dialog")).toBeNull();
      expect(target.querySelector(".notice")?.textContent).toContain("Combat");
    });

    it("keeps the dialog open and shows the error when the save fails", async () => {
      render(makeConnection());
      await fullAccess([]);
      await openMenu();
      await ok("web.layouts.list", list([]));
      await choose("Layouts", "Save as...");
      await typeName("x");
      await submitDialog();
      await fail("web.layouts.save", "too_many_layouts");
      expect(target.querySelector("dialog")).not.toBeNull();
      expect(dialog().querySelector('[role="alert"]')?.textContent).toContain("50 layouts");
      expect(dialog().querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(
        false,
      );
    });

    it("turns a view_only refusal into view-only access", async () => {
      render(makeConnection());
      await fullAccess([]);
      await openMenu();
      await ok("web.layouts.list", list([]));
      await choose("Layouts", "Save as...");
      await typeName("x");
      await submitDialog();
      await refuse("web.layouts.save", "view_only");
      expect(dialog().querySelector('[role="alert"]')?.textContent).toContain("view only");
    });

    it("closing the dialog sends nothing", async () => {
      render(makeConnection());
      await fullAccess([]);
      await openMenu();
      await ok("web.layouts.list", list([]));
      const before = requests("web.layouts.save").length;
      await choose("Layouts", "Save as...");
      dialog().querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
      await settle();
      expect(target.querySelector("dialog")).toBeNull();
      expect(requests("web.layouts.save")).toHaveLength(before);
    });
  });

  describe("loading", () => {
    it("opens the layout's windows and closes the others, saving them", async () => {
      localStorage.setItem(key("test.alpha"), JSON.stringify({ open: true, ...rect }));
      render(makeConnection());
      await fullAccess(["Combat"]);
      await openMenu();
      await ok("web.layouts.list", list(["Combat"]));
      await choose("Layouts", "Load", "Combat");
      expect(pending("web.layouts.load")["data"]).toEqual({ name: "Combat" });
      await ok("web.layouts.load", {
        name: "Combat",
        layout: layoutOf({ "test.beta": { open: true, ...rect, layer: 1 } }),
        updated: 1,
      });
      expect(target.querySelector('section[data-window="test.beta"]')).not.toBeNull();
      expect(target.querySelector('section[data-window="test.alpha"]')).toBeNull();
      expect(JSON.parse(localStorage.getItem(key("test.beta")) ?? "{}")).toMatchObject({
        open: true,
        layer: 1,
      });
      expect(JSON.parse(localStorage.getItem(key("test.alpha")) ?? "{}")).toMatchObject({
        open: false,
        ...rect,
      });
      expect(target.querySelector(".notice")?.textContent).toContain("Combat");
    });

    it("replaces the global appearance with the layout's, and clears it when absent", async () => {
      localStorage.setItem("bastproxy-webclient.appearance", JSON.stringify({ fontSize: 80 }));
      render(makeConnection());
      await fullAccess(["Warm", "Plain"]);
      await openMenu();
      await ok("web.layouts.list", list(["Warm", "Plain"]));
      await choose("Layouts", "Load", "Warm");
      await ok("web.layouts.load", {
        name: "Warm",
        layout: {
          ...(layoutOf({ "test.alpha": { open: true, ...rect } }) as object),
          appearance: { colors: { text: "#ffaa00" } },
        },
        updated: 1,
      });
      expect(
        target
          .querySelector<HTMLElement>('section[data-window="test.alpha"]')
          ?.style.getPropertyValue("--window-text"),
      ).toBe("#ffaa00");
      expect(JSON.parse(localStorage.getItem("bastproxy-webclient.appearance") ?? "null")).toEqual({
        colors: { text: "#ffaa00" },
      });
      await openMenu();
      await ok("web.layouts.list", list(["Warm", "Plain"]));
      await choose("Layouts", "Load", "Plain");
      await ok("web.layouts.load", {
        name: "Plain",
        layout: layoutOf({ "test.alpha": { open: true, ...rect } }),
        updated: 1,
      });
      expect(localStorage.getItem("bastproxy-webclient.appearance")).toBeNull();
      expect(
        target
          .querySelector<HTMLElement>('section[data-window="test.alpha"]')
          ?.style.getPropertyValue("--window-text"),
      ).toBe("");
    });

    it("leaves the global appearance alone when the layout cannot be read", async () => {
      localStorage.setItem("bastproxy-webclient.appearance", JSON.stringify({ fontSize: 80 }));
      render(makeConnection());
      await fullAccess(["Odd"]);
      await openMenu();
      await ok("web.layouts.list", list(["Odd"]));
      await choose("Layouts", "Load", "Odd");
      await ok("web.layouts.load", { name: "Odd", layout: { version: 9 }, updated: 1 });
      expect(JSON.parse(localStorage.getItem("bastproxy-webclient.appearance") ?? "null")).toEqual({
        fontSize: 80,
      });
    });

    it("says so when the layout cannot be read, and changes nothing", async () => {
      render(makeConnection());
      await fullAccess(["Odd"]);
      await openMenu();
      await ok("web.layouts.list", list(["Odd"]));
      await choose("Layouts", "Load", "Odd");
      await ok("web.layouts.load", { name: "Odd", layout: { version: 9 }, updated: 1 });
      expect(target.querySelector('[role="alert"]')?.textContent).toContain("could not be read");
      expect(savedKeys()).toEqual([]);
    });

    it("shows the error when the load is refused", async () => {
      render(makeConnection());
      await fullAccess(["Gone"]);
      await openMenu();
      await ok("web.layouts.list", list(["Gone"]));
      await choose("Layouts", "Load", "Gone");
      await fail("web.layouts.load", "unknown_layout");
      expect(target.querySelector('[role="alert"]')?.textContent).toContain("no layout");
    });
  });

  describe("renaming, deleting and the default", () => {
    async function ready(): Promise<void> {
      render(makeConnection());
      await fullAccess(["Combat", "Town"], "Combat");
      await openMenu();
      await ok("web.layouts.list", list(["Combat", "Town"], "Combat"));
    }

    it("renames after the dialog, then lists again", async () => {
      await ready();
      await choose("Layouts", "Rename", "Town");
      expect((dialog().querySelector("input") as HTMLInputElement).value).toBe("Town");
      await typeName("Village");
      await submitDialog();
      expect(pending("web.layouts.rename")["data"]).toEqual({ name: "Town", new_name: "Village" });
      await ok("web.layouts.rename", { name: "Village" });
      await ok("web.layouts.list", list(["Combat", "Village"], "Combat"));
      expect(target.querySelector("dialog")).toBeNull();
    });

    it("shows name_taken in the rename dialog", async () => {
      await ready();
      await choose("Layouts", "Rename", "Town");
      await typeName("Combat");
      await submitDialog();
      await fail("web.layouts.rename", "name_taken");
      expect(dialog().querySelector('[role="alert"]')?.textContent).toContain("already exists");
    });

    it("deletes only after the confirmation", async () => {
      await ready();
      await choose("Layouts", "Delete", "Town");
      expect(requests("web.layouts.delete")).toHaveLength(0);
      expect(dialog().textContent).toContain('"Town"');
      await submitDialog();
      expect(pending("web.layouts.delete")["data"]).toEqual({ name: "Town" });
      await ok("web.layouts.delete", { name: "Town" });
      await ok("web.layouts.list", list(["Combat"], "Combat"));
      expect(target.querySelector("dialog")).toBeNull();
    });

    it("sets and clears the default", async () => {
      await ready();
      await choose("Layouts", "Set as default", "Town");
      expect(pending("web.layouts.default")["data"]).toEqual({ name: "Town" });
      await ok("web.layouts.default", { default: "Town" });
      await ok("web.layouts.list", list(["Combat", "Town"], "Town"));
      await openMenu();
      await ok("web.layouts.list", list(["Combat", "Town"], "Town"));
      await choose("Layouts", "Clear default");
      expect(pending("web.layouts.default")["data"]).toEqual({ name: null });
      await ok("web.layouts.default", { default: null });
      await ok("web.layouts.list", list(["Combat", "Town"]));
      expect(target.querySelector(".notice")?.textContent).toContain("Cleared");
    });

    it("styles a notice as an error only when it is one", async () => {
      await ready();
      await choose("Layouts", "Set as default", "Town");
      await fail("web.layouts.default", "unknown_layout");
      expect(target.querySelector(".notice")?.classList.contains("error")).toBe(true);
      await ok("web.layouts.list", list(["Combat", "Town"]));
      await openMenu();
      await ok("web.layouts.list", list(["Combat", "Town"]));
      await choose("Layouts", "Set as default", "Town");
      await ok("web.layouts.default", { default: "Town" });
      await ok("web.layouts.list", list(["Combat", "Town"], "Town"));
      expect(target.querySelector(".notice")?.classList.contains("error")).toBe(false);
    });

    it("shows an error when the default cannot be set", async () => {
      await ready();
      await choose("Layouts", "Set as default", "Town");
      await fail("web.layouts.default", "unknown_layout");
      await ok("web.layouts.list", list(["Combat"], "Combat"));
      expect(target.querySelector('[role="alert"]')?.textContent).toContain("no layout");
    });
  });

  describe("the startup default", () => {
    const stored = {
      name: "Combat",
      layout: layoutOf({ "test.alpha": { open: true, ...rect } }),
      updated: 1,
    };

    it("loads the default once when the browser has no saved windows", async () => {
      render(makeConnection());
      helloWith();
      await ok("web.layouts.list", list([]));
      expect(pending("web.layouts.load")["data"]).toBeUndefined();
      await ok("web.layouts.load", stored);
      expect(target.querySelector('section[data-window="test.alpha"]')).not.toBeNull();
      expect(savedKeys()).toEqual([key("test.alpha")]);
    });

    it("applies the appearance the default layout carries", async () => {
      render(makeConnection());
      helloWith();
      await ok("web.layouts.list", list([]));
      await ok("web.layouts.load", {
        ...stored,
        layout: {
          ...(stored.layout as object),
          appearance: { colors: { border: "#123456" } },
        },
      });
      expect(JSON.parse(localStorage.getItem("bastproxy-webclient.appearance") ?? "null")).toEqual({
        colors: { border: "#123456" },
      });
      expect(
        target
          .querySelector<HTMLElement>('section[data-window="test.alpha"]')
          ?.style.getPropertyValue("--window-border"),
      ).toBe("#123456");
    });

    it("keeps the browser's own windows when it has saved ones", async () => {
      localStorage.setItem(key("test.beta"), JSON.stringify({ open: false, ...rect }));
      render(makeConnection());
      helloWith();
      await ok("web.layouts.list", list([]));
      expect(requests("web.layouts.load")).toHaveLength(0);
    });

    it("changes nothing when no default is set", async () => {
      render(makeConnection());
      helloWith();
      await ok("web.layouts.list", list([]));
      await ok("web.layouts.load", { name: null, layout: null, updated: null });
      expect(savedKeys()).toEqual([]);
    });

    it("is also tried for a view-only session", async () => {
      render(makeConnection());
      helloWith(true);
      await ok("web.layouts.list", list([]));
      await ok("web.layouts.load", stored);
      expect(target.querySelector('section[data-window="test.alpha"]')).not.toBeNull();
    });

    it("is not tried again after a reconnect", async () => {
      render(makeConnection());
      helloWith();
      await ok("web.layouts.list", list([]));
      await ok("web.layouts.load", stored);
      await ok("web.layouts.list", list([]));
      const first = last();
      first.serverClose(1006);
      vi.advanceTimersByTime(60000);
      await settle();
      expect(last()).not.toBe(first);
      helloWith();
      await ok("web.layouts.list", list([]));
      expect(requests("web.layouts.load")).toHaveLength(0);
    });

    it("is tried when the storage refuses access", async () => {
      const broken = {
        length: 0,
        key: () => {
          throw new Error("blocked");
        },
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
      } as unknown as Storage;
      render(makeConnection(), { storage: broken });
      helloWith();
      await ok("web.layouts.list", list([]));
      expect(requests("web.layouts.load")).toHaveLength(1);
    });
  });
});

describe("login expired", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  function expiring(answer: "expired" | "valid"): Connection {
    return createConnection({
      url: "ws://proxy/ws",
      createSocket: () => new FakeSocket(),
      checkSession: () => Promise.resolve(answer),
    });
  }

  async function settle(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
  }

  it("opens the dialog with a link to the login page and marks the status bar", async () => {
    render(expiring("expired"));
    last().serverClose(1006);
    await settle();
    const dialog = target.querySelector("dialog");
    expect(dialog?.hasAttribute("open")).toBe(true);
    expect(dialog?.querySelector("a")?.getAttribute("href")).toBe("/login?next=/");
    expect(target.querySelector(".status")?.textContent).toContain("Login expired");
  });

  it("closes the dialog without reconnecting and keeps the status bar link", async () => {
    render(expiring("expired"));
    last().serverClose(1006);
    await settle();
    target.querySelector<HTMLButtonElement>('dialog button[aria-label="Close"]')?.click();
    flushSync();
    expect(target.querySelector("dialog")).toBeNull();
    vi.advanceTimersByTime(120000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(target.querySelector(".status a")?.getAttribute("href")).toBe("/login?next=/");
  });

  it("opens no dialog while the session is valid", async () => {
    render(expiring("valid"));
    last().serverClose(1006);
    await settle();
    expect(target.querySelector("dialog")).toBeNull();
  });
});

describe("output links", () => {
  it("sends a call for a clicked link in the output", async () => {
    const connection = makeConnection();
    render(connection);
    last().hello();
    last().receive({
      type: "output",
      spans: [
        { text: "go", fg: null, bg: null, bold: false, link: { command: "demo.go", args: "x" } },
      ],
      prompt: false,
      record: "r1",
    });
    vi.advanceTimersByTime(20);
    flushSync();
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await tick();
    expect(last().sent.find((m) => m["type"] === "call")).toMatchObject({
      command: "demo.go",
      args: "x",
    });
  });
});

describe("output font", () => {
  const KEY = "bastproxy-webclient.output-font";

  beforeEach(() => {
    localStorage.clear();
  });

  function viewButton(): HTMLButtonElement {
    const found = [...target.querySelectorAll<HTMLButtonElement>("nav button[aria-haspopup]")].find(
      (node) => node.textContent.trim() === "View",
    );
    if (!found) throw new Error("no View menu");
    return found;
  }

  function find(name: string): HTMLButtonElement | undefined {
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
      (node) => node.textContent.trim() === name,
    );
  }

  async function click(name: string): Promise<void> {
    find(name)?.click();
    await tick();
    flushSync();
  }

  async function choose(group: "Type" | "Size", name: string): Promise<void> {
    viewButton().click();
    await tick();
    flushSync();
    await click("Font");
    await click(group);
    await click(name);
    await tick();
  }

  const log = (): HTMLElement => {
    const node = target.querySelector<HTMLElement>('[role="log"]');
    if (!node) throw new Error("no log");
    return node;
  };
  const input = (): HTMLInputElement => {
    const node = target.querySelector("input");
    if (!node) throw new Error("no input");
    return node;
  };

  it("holds the Font group with Type and Size and Appearance...", async () => {
    render(makeConnection());
    last().hello();
    viewButton().click();
    await tick();
    flushSync();
    const top = [...target.querySelectorAll('[role^="menuitem"]')].map((node) =>
      node.textContent.trim(),
    );
    expect(top).toEqual(["Font", "Appearance..."]);
    await click("Font");
    expect(find("Type")).toBeDefined();
    expect(find("Size")).toBeDefined();
    await click("Type");
    expect(find("Courier New")).toBeDefined();
    expect(find("Default")?.getAttribute("aria-checked")).toBe("true");
  });

  it("applies a type to the output and the input and saves it", async () => {
    render(makeConnection());
    last().hello();
    await choose("Type", "Courier New");
    expect(log().style.getPropertyValue("font-family")).toContain("Courier New");
    expect(input().style.getPropertyValue("font-family")).toContain("Courier New");
    expect(JSON.parse(localStorage.getItem(KEY) ?? "")).toEqual({ fontFamily: "courier" });
  });

  it("applies a size and keeps the family when the size changes", async () => {
    render(makeConnection());
    last().hello();
    await choose("Type", "Consolas");
    await choose("Size", "Larger");
    expect(log().style.getPropertyValue("font-size")).toBe("110%");
    expect(input().style.getPropertyValue("font-size")).toBe("110%");
    expect(JSON.parse(localStorage.getItem(KEY) ?? "")).toEqual({
      fontFamily: "consolas",
      fontSize: 110,
    });
  });

  it("restores a saved font on mount", () => {
    localStorage.setItem(KEY, JSON.stringify({ fontFamily: "sans", fontSize: 90 }));
    render(makeConnection());
    expect(log().style.getPropertyValue("font-size")).toBe("90%");
    expect(input().style.getPropertyValue("font-size")).toBe("90%");
    expect(log().style.getPropertyValue("font-family")).toContain("--font-interface");
  });

  it("ignores an invalid stored value, per half", () => {
    localStorage.setItem(KEY, JSON.stringify({ fontFamily: "comic", fontSize: 120 }));
    render(makeConnection());
    expect(log().style.getPropertyValue("font-family")).toBe("");
    expect(log().style.getPropertyValue("font-size")).toBe("120%");
  });

  it("clears only its own half with each Default", async () => {
    localStorage.setItem(KEY, JSON.stringify({ fontFamily: "courier", fontSize: 120 }));
    render(makeConnection());
    last().hello();
    await choose("Size", "Default");
    expect(log().style.getPropertyValue("font-size")).toBe("");
    expect(log().style.getPropertyValue("font-family")).toContain("Courier New");
    expect(JSON.parse(localStorage.getItem(KEY) ?? "")).toEqual({ fontFamily: "courier" });
    await choose("Type", "Default");
    expect(log().style.getPropertyValue("font-family")).toBe("");
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("leaves data windows and the window records alone, and returns the focus to the input", async () => {
    render(makeConnection());
    last().receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics: ["test.alpha"],
      view_only: false,
    });
    await choose("Type", "Courier New");
    expect(document.activeElement).toBe(input());
    expect(localStorage.getItem("bastproxy-webclient.window.test.alpha")).toBeNull();
    expect(target.querySelector("section")).toBeNull();
  });
});

describe("App plugins", () => {
  const TOPIC = "web.plugins.state";
  const answered = new Set<unknown>();

  const plugin = (id: string, name: string, pkg: string, version = "1.0"): unknown => ({
    id,
    name,
    short_name: name,
    package: pkg,
    version,
    purpose: `${name} purpose`,
    can_reload: true,
    can_unload: true,
  });

  const state = (values: Record<string, unknown> = { port: 80 }, loaded = true): unknown => ({
    plugins: loaded
      ? [plugin("c.web", "Web", "plugins.core"), plugin("t.one", "One", "plugins.test")]
      : [plugin("t.one", "One", "plugins.test")],
    settings: { "c.web": values },
  });

  const detail = (port = 80): unknown => ({
    plugin: "c.web",
    help: "Web help",
    settings: [
      {
        name: "port",
        type: "int",
        value: port,
        default: 8080,
        help: "The port",
        readonly: false,
        secret: false,
      },
    ],
    commands: [],
  });

  function requests(name: string): Record<string, unknown>[] {
    return last().sent.filter((m) => m["type"] === "request" && m["name"] === name);
  }

  function pending(name: string): Record<string, unknown> {
    const found = requests(name).find((m) => !answered.has(m["id"]));
    if (found === undefined) throw new Error(`no pending ${name}`);
    return found;
  }

  async function settle(): Promise<void> {
    for (let round = 0; round < 6; round += 1) {
      await tick();
      flushSync();
    }
  }

  async function ok(name: string, data: unknown): Promise<void> {
    const request = pending(name);
    answered.add(request["id"]);
    last().receive({ type: "response", id: request["id"], name, ok: true, data });
    await settle();
  }

  async function fail(name: string, code: string, message: string): Promise<void> {
    const request = pending(name);
    answered.add(request["id"]);
    last().receive({ type: "response", id: request["id"], name, ok: false, code, message });
    await settle();
  }

  async function snapshot(data: unknown): Promise<void> {
    last().receive({ type: "snapshot", topic: TOPIC, data });
    await settle();
  }

  async function update(data: unknown): Promise<void> {
    last().receive({ type: "update", topic: TOPIC, data });
    await settle();
  }

  function hello(topics: string[], viewOnly = false): void {
    answered.clear();
    last().receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics,
      view_only: viewOnly,
    });
  }

  function barLabels(): string[] {
    return [...target.querySelectorAll("nav button[aria-haspopup]")].map((node) =>
      node.textContent.trim(),
    );
  }

  function menuItem(label: string): HTMLButtonElement {
    const found = [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
      (node) => node.textContent.trim() === label,
    );
    if (!found) throw new Error(`no menu item ${label}`);
    return found;
  }

  function menuLabels(): string[] {
    return [...target.querySelectorAll('[role^="menuitem"]')].map((n) => n.textContent.trim());
  }

  async function openPlugins(): Promise<void> {
    const button = [
      ...target.querySelectorAll<HTMLButtonElement>("nav button[aria-haspopup]"),
    ].find((node) => node.textContent.trim() === "Plugins");
    if (!button) throw new Error("no Plugins menu");
    button.click();
    await settle();
  }

  async function choosePlugin(pkg: string, name: string): Promise<void> {
    await openPlugins();
    menuItem(pkg).click();
    await settle();
    menuItem(name).click();
    await settle();
  }

  /** The proxy lists the topic and sends its snapshot; the Web plugin's window is open and loaded. */
  async function openWeb(viewOnly = false): Promise<void> {
    render(makeConnection());
    hello([TOPIC], viewOnly);
    await snapshot(state());
    await choosePlugin("plugins.core", "Web");
    await ok("web.plugins.get", detail());
  }

  function window_(): HTMLElement {
    const found = target.querySelector<HTMLElement>('[data-window="plugin:c.web"]');
    if (!found) throw new Error("no plugin window");
    return found;
  }

  function port(): HTMLInputElement {
    const found = window_().querySelector<HTMLInputElement>('input[type="number"]');
    if (!found) throw new Error("no port field");
    return found;
  }

  async function setPort(text: string): Promise<void> {
    const input = port();
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();
  }

  beforeEach(() => {
    localStorage.clear();
  });

  describe("Run", () => {
    const status = {
      name: "status",
      command: "#bp.c.web.status",
      group: "c.web",
      short_help: "",
      description: "show status",
      arguments: [],
    };

    async function openWithCommand(viewOnly: boolean): Promise<void> {
      render(makeConnection());
      hello([TOPIC], viewOnly);
      await snapshot(state());
      await choosePlugin("plugins.core", "Web");
      await ok("web.plugins.get", { ...(detail() as object), commands: [status] });
      const tab = [...window_().querySelectorAll<HTMLElement>('[role="tab"]')].find(
        (node) => node.textContent.trim() === "Commands",
      );
      tab?.click();
      await settle();
    }

    it("sends the command as typed input, with no call and no result in the window", async () => {
      await openWithCommand(false);
      window_().querySelector<HTMLButtonElement>('[aria-label="Run #bp.c.web.status"]')?.click();
      await settle();
      expect(last().sent).toContainEqual({ v: 1, type: "input", text: "#bp.c.web.status" });
      expect(last().sent.some((m) => m["type"] === "call")).toBe(false);
      expect(window_().querySelector('[role="status"]')).toBeNull();
    });

    it("puts a command in the input bar with Insert and sends nothing", async () => {
      await openWithCommand(false);
      window_().querySelector<HTMLButtonElement>('[aria-label="Insert #bp.c.web.status"]')?.click();
      await settle();
      expect(target.querySelector<HTMLInputElement>("#mud-input")?.value).toBe("#bp.c.web.status");
      expect(last().sent.some((m) => m["type"] === "input")).toBe(false);
    });

    it("reloads the plugin by sending the reload command as typed input", async () => {
      await openWithCommand(false);
      const reload = [...window_().querySelectorAll<HTMLButtonElement>("button")].find(
        (node) => node.textContent.trim() === "Reload",
      );
      reload?.click();
      await settle();
      expect(last().sent).toContainEqual({
        v: 1,
        type: "input",
        text: "#bp.core.pluginm.reload c.web",
      });
    });

    it("is disabled in a view-only session and sends nothing", async () => {
      await openWithCommand(true);
      const run = window_().querySelector<HTMLButtonElement>('[aria-label="Run #bp.c.web.status"]');
      expect(run?.disabled).toBe(true);
      run?.click();
      await settle();
      expect(last().sent.some((m) => m["type"] === "input")).toBe(false);
    });
  });

  it("has no Plugins menu while the proxy does not list the topic", () => {
    render(makeConnection());
    hello(["test.alpha"]);
    expect(barLabels()).toEqual(["Window", "View", "Help"]);
    expect(last().sent.some((m) => m["type"] === "subscribe" && m["topic"] === TOPIC)).toBe(false);
  });

  it("watches the topic and shows a waiting item until the snapshot", async () => {
    render(makeConnection());
    hello([TOPIC]);
    expect(barLabels()).toEqual(["Window", "Plugins", "View", "Help"]);
    expect(last().sent.some((m) => m["type"] === "subscribe" && m["topic"] === TOPIC)).toBe(true);
    await openPlugins();
    expect(menuLabels()).toEqual(["Waiting for plugins..."]);
  });

  it("lists the plugins grouped by package once the snapshot arrives", async () => {
    render(makeConnection());
    hello([TOPIC]);
    await snapshot(state());
    await openPlugins();
    expect(menuLabels()).toEqual(["plugins.core", "plugins.test"]);
    menuItem("plugins.core").click();
    await settle();
    expect(menuLabels()).toContain("Web");
  });

  it("does not offer the plugins topic as a data window", async () => {
    render(makeConnection());
    hello([TOPIC, "test.alpha"]);
    const window = [...target.querySelectorAll<HTMLButtonElement>("button[aria-haspopup]")].find(
      (node) => node.textContent.trim() === "Window",
    );
    window?.click();
    await settle();
    menuItem("Windows").click();
    await settle();
    expect(menuLabels()).toContain("test.alpha");
    expect(menuLabels()).not.toContain(TOPIC);
  });

  it("opens a window for the chosen plugin and fetches its detail", async () => {
    await openWeb();
    expect(requests("web.plugins.get")[0]?.["data"]).toEqual({ plugin: "c.web" });
    expect(window_().getAttribute("aria-label")).toBe("Web plugin");
    expect(port().value).toBe("80");
  });

  it("opens one window per plugin", async () => {
    await openWeb();
    await choosePlugin("plugins.core", "Web");
    expect(target.querySelectorAll('[data-window="plugin:c.web"]')).toHaveLength(1);
    expect(requests("web.plugins.get")).toHaveLength(1);
  });

  it("sends a change and shows the new value, then the topic's update", async () => {
    await openWeb();
    await setPort("81");
    expect(pending("web.plugins.set")["data"]).toEqual({
      plugin: "c.web",
      setting: "port",
      value: "81",
    });
    await ok("web.plugins.set", { plugin: "c.web", setting: "port", value: 81, message: "ok" });
    expect(port().value).toBe("81");
    await update(state({ port: 81 }));
    expect(port().value).toBe("81");
    await update(state({ port: 90 }));
    expect(port().value).toBe("90");
  });

  it("shows a refused value's message in the row", async () => {
    await openWeb();
    await setPort("99999");
    await fail("web.plugins.set", "invalid", "port must be 1 to 65535");
    expect(window_().querySelector('[role="alert"]')?.textContent).toBe("port must be 1 to 65535");
    expect(port().value).toBe("99999");
  });

  it("disables the controls for a view-only session", async () => {
    await openWeb(true);
    expect(port().disabled).toBe(true);
  });

  it("says the plugin is not loaded after an unload, and fetches again after a reload", async () => {
    await openWeb();
    await update(state({}, false));
    expect(window_().textContent).toContain("This plugin is not loaded.");
    await update(state());
    await ok("web.plugins.get", detail(5000));
    expect(requests("web.plugins.get")).toHaveLength(2);
    expect(window_().textContent).not.toContain("not loaded");
  });

  it("closes the window with its close button", async () => {
    await openWeb();
    window_().querySelector<HTMLButtonElement>('button[aria-label="Close Web plugin"]')?.click();
    await settle();
    expect(target.querySelector('[data-window="plugin:c.web"]')).toBeNull();
  });
});

describe("App pop out", () => {
  const TOPIC = "web.plugins.state";
  const key = (topic: string): string => `bastproxy-webclient.window.${topic}`;
  const rect = { x: 5, y: 6, width: 300, height: 200 };
  const alpha = { kind: "topic", id: "test.alpha" } as const;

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

    count(type: string, id = "test.alpha"): number {
      return this.posted.filter(
        (message) => message.type === type && "id" in message && message.id === id,
      ).length;
    }
  }

  let channel: FakeChannel;
  let open: ReturnType<typeof vi.spyOn>;

  async function settle(): Promise<void> {
    for (let round = 0; round < 6; round += 1) {
      await tick();
      flushSync();
    }
  }

  function renderPopout(prop = true): void {
    render(makeConnection(), prop ? { popout: channel } : {});
  }

  function hello(
    topics: string[] = ["test.alpha", "test.beta"],
    hints: Record<string, unknown> = {},
  ): void {
    last().receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics,
      view_only: false,
      topic_hints: hints,
    });
  }

  function seed(topic: string, extra: Record<string, unknown> = {}): void {
    localStorage.setItem(key(topic), JSON.stringify({ open: true, ...rect, ...extra }));
  }

  const section = (topic: string): HTMLElement | null =>
    target.querySelector<HTMLElement>(`section[data-window="${topic}"]`);

  function stored(topic: string): Record<string, unknown> {
    return JSON.parse(localStorage.getItem(key(topic)) ?? "{}") as Record<string, unknown>;
  }

  function entries(within: ParentNode = target): HTMLButtonElement[] {
    return [...within.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
  }

  function entryIn(within: ParentNode, label: string): HTMLButtonElement {
    const found = entries(within).find((node) => node.textContent.trim() === label);
    if (!found) throw new Error(`no menu entry ${label}`);
    return found;
  }

  /** Open the shell's own menu of a window and click each label of `path` in turn. */
  async function windowMenu(id: string, ...path: string[]): Promise<void> {
    const root = `section[data-window="${id}"]`;
    target.querySelector<HTMLButtonElement>(`${root} button[aria-haspopup]`)?.click();
    await settle();
    for (const label of path) {
      entryIn(target.querySelector(root) as ParentNode, label).click();
      await settle();
    }
  }

  async function popOut(topic = "test.alpha"): Promise<void> {
    await windowMenu(topic, "Layer", "Pop out");
  }

  /** Open a menu bar menu, click each label of `path`, and list the deepest open list. */
  async function barMenu(name: string, ...path: string[]): Promise<string[]> {
    const button = [
      ...target.querySelectorAll<HTMLButtonElement>("nav button[aria-haspopup]"),
    ].find((node) => node.textContent.trim() === name);
    if (!button) throw new Error(`no ${name} menu`);
    button.click();
    await settle();
    for (const label of path) {
      entryIn(target.querySelector("nav") as ParentNode, label).click();
      await settle();
    }
    const lists = target.querySelectorAll('nav [role="menu"]');
    const deepest = lists[lists.length - 1];
    return [...(deepest?.querySelectorAll(":scope > li > button") ?? [])].map((node) =>
      node.textContent.trim(),
    );
  }

  /** Time passes the way a living popped page keeps it: every ping is answered. */
  function livePopup(ms: number, who: PopoutTargetLike = alpha): void {
    for (let spent = 0; spent < ms; spent += 2000) {
      vi.advanceTimersByTime(2000);
      channel.deliver({ v: 1, type: "alive", ...who });
    }
    flushSync();
  }

  type PopoutTargetLike = { kind: "topic" | "plugin"; id: string };

  beforeEach(() => {
    localStorage.clear();
    channel = new FakeChannel();
    open = vi.spyOn(window, "open").mockReturnValue({} as Window);
  });

  it("offers no Pop out without the channel", async () => {
    seed("test.alpha");
    renderPopout(false);
    hello();
    await settle();
    await windowMenu("test.alpha", "Layer");
    const labels = entries(section("test.alpha") as ParentNode).map((node) =>
      node.textContent.trim(),
    );
    expect(labels).toContain("Send to back");
    expect(labels).not.toContain("Pop out");
  });

  it("does not hide a window flagged as popped when there is no channel", async () => {
    seed("test.alpha", { poppedOut: true });
    renderPopout(false);
    hello();
    await settle();
    expect(section("test.alpha")).not.toBeNull();
  });

  it("opens the window's page, hides it, marks the menu and saves the flag", async () => {
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    await popOut();
    expect(open).toHaveBeenCalledWith(`${window.location.pathname}?window=test.alpha`, "_blank");
    expect(section("test.alpha")).toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBe(true);
    expect(stored("test.alpha")["open"]).toBe(true);
    expect(await barMenu("Window", "Windows")).toEqual(["test.alpha (popped out)", "test.beta"]);
  });

  it("shows an alert and keeps the window when the browser blocks the tab", async () => {
    open.mockReturnValue(null);
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    await popOut();
    expect(target.querySelector('[role="alert"]')?.textContent).toContain("blocked");
    expect(section("test.alpha")).not.toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBeUndefined();
  });

  it("keeps the window hidden while the popped page answers every ping", async () => {
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    await popOut();
    channel.deliver({ v: 1, type: "alive", ...alpha });
    livePopup(60_000);
    await settle();
    expect(section("test.alpha")).toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBe(true);
    expect(channel.posted.filter((message) => message.type === "ping").length).toBeGreaterThan(10);
  });

  it("brings the window back and tells the page to close when no one answers", async () => {
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    await popOut();
    vi.advanceTimersByTime(18_000);
    await settle();
    expect(section("test.alpha")).toBeNull();
    vi.advanceTimersByTime(6_000);
    await settle();
    expect(section("test.alpha")).not.toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBeUndefined();
    expect(channel.count("close")).toBe(1);
  });

  it("brings the window back when a page that answered stops answering", async () => {
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    await popOut();
    livePopup(10_000);
    vi.advanceTimersByTime(10_000);
    await settle();
    expect(section("test.alpha")).not.toBeNull();
    expect(channel.count("close")).toBe(1);
  });

  it("brings the window back after bye without alive, and keeps it after bye then alive", async () => {
    seed("test.alpha");
    seed("test.beta");
    renderPopout();
    hello();
    await settle();
    await popOut("test.alpha");
    await popOut("test.beta");
    channel.deliver({ v: 1, type: "alive", ...alpha });
    channel.deliver({ v: 1, type: "alive", kind: "topic", id: "test.beta" });
    channel.deliver({ v: 1, type: "bye", ...alpha });
    channel.deliver({ v: 1, type: "bye", kind: "topic", id: "test.beta" });
    channel.deliver({ v: 1, type: "alive", kind: "topic", id: "test.beta" });
    vi.advanceTimersByTime(2000);
    await settle();
    expect(section("test.alpha")).not.toBeNull();
    expect(section("test.beta")).toBeNull();
  });

  it("brings the window back from the Windows menu and tells the page to close", async () => {
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    await popOut();
    channel.deliver({ v: 1, type: "alive", ...alpha });
    await barMenu("Window", "Windows", "test.alpha (popped out)");
    expect(section("test.alpha")).not.toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBeUndefined();
    expect(channel.count("close")).toBe(1);
  });

  it("brings the window back when the page asks to return", async () => {
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    await popOut();
    channel.deliver({ v: 1, type: "alive", ...alpha });
    channel.deliver({ v: 1, type: "return", ...alpha });
    await settle();
    expect(section("test.alpha")).not.toBeNull();
    expect(channel.count("close")).toBe(1);
  });

  it("does not show a flagged window twice after a reload while the page answers", async () => {
    seed("test.alpha", { poppedOut: true });
    renderPopout();
    hello();
    await settle();
    expect(section("test.alpha")).toBeNull();
    channel.deliver({ v: 1, type: "alive", ...alpha });
    livePopup(20_000);
    await settle();
    expect(section("test.alpha")).toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBe(true);
  });

  it("keeps a flagged window hidden when the page answers before the hello", async () => {
    seed("test.alpha", { poppedOut: true });
    renderPopout();
    channel.deliver({ v: 1, type: "alive", ...alpha });
    hello();
    await settle();
    expect(channel.count("close")).toBe(0);
    expect(section("test.alpha")).toBeNull();
    livePopup(20_000);
    await settle();
    expect(section("test.alpha")).toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBe(true);
  });

  it("shows a flagged window after the timeout when the page does not answer", async () => {
    seed("test.alpha", { poppedOut: true });
    renderPopout();
    hello();
    await settle();
    expect(section("test.alpha")).toBeNull();
    vi.advanceTimersByTime(8000);
    await settle();
    expect(section("test.alpha")).not.toBeNull();
    expect(stored("test.alpha")["poppedOut"]).toBeUndefined();
  });

  it("pings at mount", () => {
    renderPopout();
    expect(channel.posted[0]).toEqual({ v: 1, type: "ping" });
  });

  it("does not watch a popped topic for auto open, and watches it again once back", async () => {
    seed("test.alpha", { poppedOut: true });
    renderPopout();
    hello(["test.alpha"], { "test.alpha": { title: "Alpha", open_on_change: true } });
    await settle();
    const subscribes = (): number =>
      last().sent.filter(
        (message) => message["type"] === "subscribe" && message["topic"] === "test.alpha",
      ).length;
    expect(subscribes()).toBe(0);
    channel.deliver({ v: 1, type: "alive", ...alpha });
    channel.deliver({ v: 1, type: "return", ...alpha });
    await settle();
    expect(subscribes()).toBeGreaterThan(0);
  });

  describe("link results", () => {
    const lines = [[{ text: "from the popup", fg: null, bg: null, bold: false }]];
    const shown = (): string =>
      target.querySelector('[aria-label="Link result"] > div')?.textContent.trim() ?? "";

    it("shows a reply from a popped window in the main output", async () => {
      seed("test.alpha");
      renderPopout();
      hello();
      await settle();
      await popOut();
      channel.deliver({ v: 1, type: "alive", ...alpha });
      channel.deliver({ v: 1, type: "result", ...alpha, lines });
      await settle();
      expect(shown()).toBe("from the popup");
    });

    it("ignores a reply from a window that is not popped out", async () => {
      seed("test.alpha");
      renderPopout();
      hello();
      await settle();
      channel.deliver({ v: 1, type: "result", ...alpha, lines });
      await settle();
      expect(shown()).toBe("");
    });
  });

  describe("patches", () => {
    async function popped(): Promise<void> {
      seed("test.alpha");
      renderPopout();
      hello();
      await settle();
      await popOut();
      channel.deliver({ v: 1, type: "alive", ...alpha });
    }

    it("applies a valid look change and the active tab, and saves them", async () => {
      await popped();
      channel.deliver({
        v: 1,
        type: "patch",
        ...alpha,
        patch: { fontSize: 120, activeTab: "Two", transparency: 50, colors: { text: "#112233" } },
      });
      expect(stored("test.alpha")).toMatchObject({
        open: true,
        poppedOut: true,
        fontSize: 120,
        activeTab: "Two",
        transparency: 50,
        colors: { text: "#112233" },
      });
    });

    it("clears a value a patch sets to undefined", async () => {
      await popped();
      channel.deliver({ v: 1, type: "patch", ...alpha, patch: { fontSize: 120 } });
      channel.deliver({ v: 1, type: "patch", ...alpha, patch: { fontSize: undefined } });
      expect(stored("test.alpha")["fontSize"]).toBeUndefined();
    });

    it("ignores invalid values, other keys and a page that is not popped", async () => {
      await popped();
      channel.deliver({
        v: 1,
        type: "patch",
        ...alpha,
        patch: { fontSize: 9999, transparency: 7 },
      });
      channel.deliver({
        v: 1,
        type: "patch",
        ...alpha,
        patch: { open: false, x: 900, poppedOut: false } as never,
      });
      channel.deliver({
        v: 1,
        type: "patch",
        kind: "topic",
        id: "test.beta",
        patch: { fontSize: 120 },
      });
      expect(stored("test.alpha")).toMatchObject({ open: true, ...rect, poppedOut: true });
      expect(stored("test.alpha")["fontSize"]).toBeUndefined();
      expect(stored("test.alpha")["transparency"]).toBeUndefined();
      expect(stored("test.beta")).toEqual({});
    });
  });

  it("tells a popped page to close when the main page already shows that window", async () => {
    seed("test.alpha");
    renderPopout();
    hello();
    await settle();
    channel.deliver({ v: 1, type: "alive", ...alpha });
    expect(channel.count("close")).toBe(1);
    expect(section("test.alpha")).not.toBeNull();
  });

  it("adopts a popped topic it does not show", async () => {
    renderPopout();
    hello();
    await settle();
    channel.deliver({ v: 1, type: "alive", kind: "topic", id: "test.beta" });
    await settle();
    expect(section("test.beta")).toBeNull();
    expect(stored("test.beta")).toMatchObject({ open: true, poppedOut: true });
    expect(await barMenu("Window", "Windows")).toEqual(["test.alpha", "test.beta (popped out)"]);
    livePopup(10_000, { kind: "topic", id: "test.beta" });
    expect(stored("test.beta")["poppedOut"]).toBe(true);
  });

  describe("layouts", () => {
    const answered = new Set<unknown>();
    const list = { layouts: [{ name: "Combat", updated: 1, default: false }], default: null };

    function pending(name: string): Record<string, unknown> {
      const found = last().sent.find(
        (m) => m["type"] === "request" && m["name"] === name && !answered.has(m["id"]),
      );
      if (found === undefined) throw new Error(`no pending ${name}`);
      return found;
    }

    async function ok(name: string, data: unknown): Promise<void> {
      const request = pending(name);
      answered.add(request["id"]);
      last().receive({ type: "response", id: request["id"], name, ok: true, data });
      await settle();
    }

    async function startLayouts(): Promise<void> {
      answered.clear();
      await ok("web.layouts.list", list);
      if (last().sent.some((m) => m["name"] === "web.layouts.load")) {
        await ok("web.layouts.load", { name: null, layout: null, updated: null });
      }
      await ok("web.layouts.list", list);
    }

    it("tells a popped page to close when a layout clears its flag", async () => {
      HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
        this.setAttribute("open", "");
      };
      seed("test.alpha", { poppedOut: true });
      renderPopout();
      hello();
      await settle();
      channel.deliver({ v: 1, type: "alive", ...alpha });
      await startLayouts();
      expect(section("test.alpha")).toBeNull();
      await barMenu("Window", "Layouts", "Load", "Combat");
      await ok("web.layouts.load", {
        name: "Combat",
        layout: { version: 1, windows: { "test.beta": { open: true, ...rect } } },
        updated: 1,
      });
      expect(channel.count("close")).toBe(1);
      expect(stored("test.alpha")["poppedOut"]).toBeUndefined();
      expect(section("test.beta")).not.toBeNull();
      Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    });

    it("keeps a window the layout marks popped out hidden until the timeout, with no tab opened", async () => {
      renderPopout();
      hello();
      await settle();
      await startLayouts();
      await barMenu("Window", "Layouts", "Load", "Combat");
      await ok("web.layouts.load", {
        name: "Combat",
        layout: { version: 1, windows: { "test.alpha": { open: true, ...rect, poppedOut: true } } },
        updated: 1,
      });
      expect(open).not.toHaveBeenCalled();
      expect(section("test.alpha")).toBeNull();
      vi.advanceTimersByTime(8000);
      await settle();
      expect(section("test.alpha")).not.toBeNull();
    });
  });

  describe("plugin windows", () => {
    const web = {
      id: "c.web",
      name: "Web",
      short_name: "web",
      package: "plugins.core",
      version: "1.0",
      purpose: "p",
      can_reload: true,
      can_unload: true,
    };
    const webTarget = { kind: "plugin", id: "c.web" } as const;

    async function withPlugins(): Promise<void> {
      renderPopout();
      hello([TOPIC]);
      last().receive({ type: "snapshot", topic: TOPIC, data: { plugins: [web], settings: {} } });
      await settle();
    }

    async function openWeb(): Promise<void> {
      await barMenu("Plugins", "plugins.core", "Web");
    }

    it("pops out a plugin window, removes it and marks the Plugins menu", async () => {
      await withPlugins();
      await openWeb();
      expect(section("plugin:c.web")).not.toBeNull();
      await windowMenu("plugin:c.web", "Layer", "Pop out");
      expect(open).toHaveBeenCalledWith(`${window.location.pathname}?plugin=c.web`, "_blank");
      expect(section("plugin:c.web")).toBeNull();
      expect(await barMenu("Plugins", "plugins.core")).toEqual(["Web (popped out)"]);
    });

    it("opens the window again and tells the page to close when its menu entry is chosen", async () => {
      await withPlugins();
      await openWeb();
      await windowMenu("plugin:c.web", "Layer", "Pop out");
      channel.deliver({ v: 1, type: "alive", ...webTarget });
      await barMenu("Plugins", "plugins.core", "Web (popped out)");
      expect(section("plugin:c.web")).not.toBeNull();
      expect(channel.count("close", "c.web")).toBe(1);
    });

    it("adopts a popped plugin it does not show, so it survives a reload", async () => {
      await withPlugins();
      channel.deliver({ v: 1, type: "alive", ...webTarget });
      await settle();
      livePopup(10_000, webTarget);
      expect(await barMenu("Plugins", "plugins.core")).toEqual(["Web (popped out)"]);
    });

    it("tells a popped plugin page to close when the window is shown here", async () => {
      await withPlugins();
      await openWeb();
      channel.deliver({ v: 1, type: "alive", ...webTarget });
      expect(channel.count("close", "c.web")).toBe(1);
      expect(section("plugin:c.web")).not.toBeNull();
    });

    it("brings a lost plugin back", async () => {
      await withPlugins();
      await openWeb();
      await windowMenu("plugin:c.web", "Layer", "Pop out");
      vi.advanceTimersByTime(24_000);
      await settle();
      expect(section("plugin:c.web")).not.toBeNull();
      expect(channel.count("close", "c.web")).toBe(1);
    });
  });
});

describe("App window actions", () => {
  const key = (topic: string): string => `bastproxy-webclient.window.${topic}`;
  const rect = { x: 5, y: 6, width: 300, height: 200 };
  const alpha = "test.alpha";
  const beta = "test.beta";

  async function settle(): Promise<void> {
    for (let round = 0; round < 6; round += 1) {
      await tick();
      flushSync();
    }
  }

  function seed(topic: string, extra: Record<string, unknown> = {}): void {
    localStorage.setItem(key(topic), JSON.stringify({ open: true, ...rect, ...extra }));
  }

  function stored(topic: string): Record<string, unknown> {
    return JSON.parse(localStorage.getItem(key(topic)) ?? "{}") as Record<string, unknown>;
  }

  function hello(viewOnly = false, topics: string[] = [alpha, beta]): void {
    last().receive({
      type: "hello",
      protocol: 1,
      proxy: "9.9",
      connection: "c",
      topics,
      view_only: viewOnly,
    });
  }

  function act(topic: string, action: string, value?: unknown): void {
    last().receive({
      type: "window_action",
      topic,
      action,
      ...(value === undefined ? {} : { value }),
    });
  }

  const section = (topic: string): HTMLElement | null =>
    target.querySelector<HTMLElement>(`section[data-window="${topic}"]`);

  const line = (text: string): Record<string, unknown> => ({
    spans: [{ text, fg: null, bg: null, bold: false }],
  });

  async function menuPath(topic: string, ...path: string[]): Promise<void> {
    const root = `section[data-window="${topic}"]`;
    target.querySelector<HTMLButtonElement>(`${root} button[aria-haspopup]`)?.click();
    await settle();
    for (const label of path) {
      const found = [
        ...(target.querySelector(root)?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ??
          []),
      ].find((node) => node.textContent.trim() === label);
      if (!found) throw new Error(`no menu entry ${label}`);
      found.click();
      await settle();
    }
  }

  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1000 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  });

  it("show opens a closed window and raises it, leaving the input focused", async () => {
    seed(beta, { layer: 1 });
    seed(alpha, { open: false, layer: 2 });
    render(makeConnection());
    hello();
    await settle();
    const input = target.querySelector("input");
    input?.focus();
    expect(section(alpha)).toBeNull();
    act(alpha, "show");
    await settle();
    expect(section(alpha)).not.toBeNull();
    expect(document.activeElement).toBe(input);
    expect(stored(alpha)["open"]).toBe(true);
    expect(stored(alpha)["layer"]).toBe(2);
    expect(stored(beta)["layer"]).toBe(1);
  });

  it("show opens a window that was never opened, at a default place", async () => {
    render(makeConnection());
    hello();
    await settle();
    act(alpha, "show");
    await settle();
    expect(section(alpha)).not.toBeNull();
    expect(stored(alpha)["open"]).toBe(true);
  });

  it("hide closes an open window", async () => {
    seed(alpha);
    render(makeConnection());
    hello();
    await settle();
    expect(section(alpha)).not.toBeNull();
    act(alpha, "hide");
    await settle();
    expect(section(alpha)).toBeNull();
    expect(stored(alpha)["open"]).toBe(false);
  });

  it("toggle closes an open window and opens a closed one", async () => {
    seed(alpha);
    render(makeConnection());
    hello();
    await settle();
    act(alpha, "toggle");
    await settle();
    expect(section(alpha)).toBeNull();
    act(alpha, "toggle");
    await settle();
    expect(section(alpha)).not.toBeNull();
  });

  it("front and back change the layer of an open window", async () => {
    seed(alpha, { layer: 1 });
    seed(beta, { layer: 2 });
    render(makeConnection());
    hello();
    await settle();
    act(alpha, "front");
    await settle();
    expect(stored(alpha)["layer"]).toBe(2);
    expect(stored(beta)["layer"]).toBe(1);
    act(alpha, "back");
    await settle();
    expect(stored(alpha)["layer"]).toBe(1);
    expect(stored(beta)["layer"]).toBe(2);
  });

  it("front and back do nothing to a closed window", async () => {
    seed(alpha, { open: false, layer: 1 });
    seed(beta, { layer: 2 });
    render(makeConnection());
    hello();
    await settle();
    act(alpha, "front");
    await settle();
    expect(stored(alpha)["layer"]).toBe(1);
    expect(stored(beta)["layer"]).toBe(2);
  });

  describe("options", () => {
    it("shade shades, unshades and flips", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      act(alpha, "shade");
      await settle();
      expect(section(alpha)?.classList.contains("shaded")).toBe(true);
      expect(stored(alpha)["shaded"]).toBe(true);
      act(alpha, "shade", false);
      await settle();
      expect(section(alpha)?.classList.contains("shaded")).toBe(false);
    });

    it("lock removes the resize corner and is saved", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      expect(section(alpha)?.querySelector(".corner")).not.toBeNull();
      act(alpha, "lock", true);
      await settle();
      expect(section(alpha)?.querySelector(".corner")).toBeNull();
      expect(stored(alpha)["locked"]).toBe(true);
      act(alpha, "lock", false);
      await settle();
      expect(section(alpha)?.querySelector(".corner")).not.toBeNull();
      expect(stored(alpha)).not.toHaveProperty("locked");
    });

    it("titlebar hides and restores the title bar", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      act(alpha, "titlebar", false);
      await settle();
      expect(section(alpha)?.querySelector(".title")).toBeNull();
      expect(stored(alpha)["titlebar"]).toBe(false);
      act(alpha, "titlebar");
      await settle();
      expect(section(alpha)?.querySelector(".title")).not.toBeNull();
      expect(stored(alpha)).not.toHaveProperty("titlebar");
    });

    it("resize removes the corner", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      act(alpha, "resize", false);
      await settle();
      expect(section(alpha)?.querySelector(".corner")).toBeNull();
      expect(stored(alpha)["resizable"]).toBe(false);
    });

    it("tabline hides the tab bar", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      const tab = (id: string): Record<string, unknown> => ({
        type: "tab",
        id,
        label: id,
        body: [{ type: "text", lines: [line(`in ${id}`)] }],
      });
      last().receive({
        type: "snapshot",
        topic: alpha,
        data: { v: 1, type: "view", body: [{ type: "tabs", tabs: [tab("one"), tab("two")] }] },
      });
      await settle();
      expect(section(alpha)?.querySelector('[role="tablist"]')).not.toBeNull();
      act(alpha, "tabline", false);
      await settle();
      expect(section(alpha)?.querySelector('[role="tablist"]')).toBeNull();
      expect(stored(alpha)["tabline"]).toBe(false);
    });

    it("max_tabs limits the tab bar and 0 removes the limit", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      const tab = (id: string): Record<string, unknown> => ({
        type: "tab",
        id,
        label: id,
        body: [{ type: "text", lines: [line(`in ${id}`)] }],
      });
      last().receive({
        type: "snapshot",
        topic: alpha,
        data: {
          v: 1,
          type: "view",
          body: [{ type: "tabs", tabs: [tab("one"), tab("two"), tab("three")] }],
        },
      });
      await settle();
      act(alpha, "max_tabs", 2);
      await settle();
      expect(section(alpha)?.querySelectorAll('[role="tab"]')).toHaveLength(2);
      expect(stored(alpha)["maxTabs"]).toBe(2);
      act(alpha, "max_tabs", 0);
      await settle();
      expect(section(alpha)?.querySelectorAll('[role="tab"]')).toHaveLength(3);
      expect(stored(alpha)).not.toHaveProperty("maxTabs");
    });

    it("max_lines keeps the newest lines and 0 removes the limit", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      last().receive({
        type: "snapshot",
        topic: alpha,
        data: {
          v: 1,
          type: "view",
          body: [{ type: "text", lines: [line("first"), line("second"), line("third")] }],
        },
      });
      await settle();
      act(alpha, "max_lines", 2);
      await settle();
      expect(section(alpha)?.textContent).not.toContain("first");
      expect(section(alpha)?.textContent).toContain("third");
      expect(stored(alpha)["maxLines"]).toBe(2);
      act(alpha, "max_lines", 0);
      await settle();
      expect(section(alpha)?.textContent).toContain("first");
      expect(stored(alpha)).not.toHaveProperty("maxLines");
    });

    it("header_shade shows only the header of a shaded window", async () => {
      seed(alpha, { shaded: true });
      render(makeConnection());
      hello();
      await settle();
      last().receive({
        type: "snapshot",
        topic: alpha,
        data: {
          v: 1,
          type: "view",
          header: [line("the header")],
          body: [{ type: "text", lines: [line("the body")] }],
        },
      });
      await settle();
      expect(section(alpha)?.textContent).toContain("the body");
      act(alpha, "header_shade", true);
      await settle();
      expect(section(alpha)?.textContent).toContain("the header");
      expect(section(alpha)?.textContent).not.toContain("the body");
      expect(stored(alpha)["headerShade"]).toBe(true);
    });

    it("an option on a topic with no stored window changes nothing", async () => {
      render(makeConnection());
      hello();
      await settle();
      act(alpha, "lock", true);
      await settle();
      expect(localStorage.getItem(key(alpha))).toBeNull();
    });
  });

  describe("position", () => {
    it("moves the window to the anchor and saves it", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      act(alpha, "position", "bottom_right");
      await settle();
      expect(section(alpha)?.style.left).toBe("700px");
      expect(section(alpha)?.style.top).toBe("600px");
      expect(stored(alpha)["x"]).toBe(700);
      expect(stored(alpha)["y"]).toBe(600);
      act(alpha, "position", "center");
      await settle();
      expect(stored(alpha)["x"]).toBe(350);
      expect(stored(alpha)["y"]).toBe(300);
    });

    it("applies to a locked window", async () => {
      seed(alpha, { locked: true });
      render(makeConnection());
      hello();
      await settle();
      act(alpha, "position", "top_left");
      await settle();
      expect(stored(alpha)["x"]).toBe(0);
      expect(stored(alpha)["y"]).toBe(0);
    });
  });

  it("ignores an unknown topic and the plugins topic", async () => {
    seed(alpha);
    render(makeConnection());
    hello();
    await settle();
    act("nope.topic", "show");
    act("web.plugins.state", "show");
    await settle();
    expect(localStorage.getItem(key("nope.topic"))).toBeNull();
    expect(section("nope.topic")).toBeNull();
    expect(section(alpha)).not.toBeNull();
  });

  describe("popped out", () => {
    class Channel implements PopoutChannel {
      handlers: ((message: PopoutMessage) => void)[] = [];
      post(): void {}
      listen(handler: (message: PopoutMessage) => void): () => void {
        this.handlers.push(handler);
        return () => undefined;
      }
      close(): void {}
    }

    it("ignores show, hide and position but stores an option", async () => {
      seed(alpha, { poppedOut: true });
      render(makeConnection(), { popout: new Channel() });
      hello();
      await settle();
      expect(section(alpha)).toBeNull();
      act(alpha, "hide");
      act(alpha, "position", "bottom_right");
      act(alpha, "lock", true);
      await settle();
      expect(stored(alpha)["open"]).toBe(true);
      expect(stored(alpha)["x"]).toBe(5);
      expect(stored(alpha)["locked"]).toBe(true);
    });

    it("ignores toggle", async () => {
      seed(alpha, { poppedOut: true });
      render(makeConnection(), { popout: new Channel() });
      hello();
      await settle();
      act(alpha, "toggle");
      await settle();
      expect(stored(alpha)["open"]).toBe(true);
    });
  });

  describe("a view's window-action menu item", () => {
    const menuView = (menu: unknown[]): Record<string, unknown> => ({
      v: 1,
      type: "view",
      body: [{ type: "text", lines: [line("body text")] }],
      menu,
    });

    it("Hide closes the window, even in a view-only session, and sends no command", async () => {
      seed(alpha);
      render(makeConnection());
      hello(true);
      await settle();
      last().receive({
        type: "snapshot",
        topic: alpha,
        data: menuView([{ label: "Hide", window_action: "hide" }]),
      });
      await settle();
      await menuPath(alpha, "Hide");
      expect(section(alpha)).toBeNull();
      expect(stored(alpha)["open"]).toBe(false);
      expect(last().sent.filter((message) => message["type"] === "call")).toEqual([]);
    });

    it("a value item stores its option", async () => {
      seed(alpha);
      render(makeConnection());
      hello();
      await settle();
      last().receive({
        type: "snapshot",
        topic: alpha,
        data: menuView([{ label: "Keep 1", window_action: "max_lines", window_value: 1 }]),
      });
      await settle();
      await menuPath(alpha, "Keep 1");
      expect(stored(alpha)["maxLines"]).toBe(1);
    });
  });
});
