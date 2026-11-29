import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App.svelte";
import { createConnection, type Connection } from "./lib/protocol";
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
    this.receive({ type: "hello", protocol: 1, proxy: "9.9", connection: "c", topics: [] });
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
    expect(target.textContent).toContain("#bp.core.web.login");
  });

  it("shows the login notice when the socket closes before any hello", () => {
    render(makeConnection());
    last().serverClose(1006);
    expect(target.textContent).toContain("#bp.core.web.login");
  });

  it("shows no login notice when reconnecting after a hello", () => {
    render(makeConnection());
    last().hello();
    last().serverClose(1006);
    expect(target.textContent).not.toContain("#bp.core.web.login");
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
    const found = target.querySelector<HTMLButtonElement>("header button[aria-haspopup]");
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
});
