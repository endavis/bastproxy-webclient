import { flushSync, mount, tick, unmount, type ComponentProps } from "svelte";
import { writable, type Writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallError } from "../protocol/connection";
import type { TopicState } from "../protocol/stores";
import type { Reply } from "../protocol/types";
import InputLine from "../terminal/InputLine.svelte";
import { onLinkResult } from "../view/linkResult";
import {
  cancelPrompt,
  fillPrompt,
  mountPromptHost,
  openedPrompt,
  promptDialog,
  stubDialog,
  submitPrompt,
} from "../view/testing/promptHost";
import { proxy, rightClick, roomShape, settle } from "../map/testing/roomMap";
import DataWindow from "./DataWindow.svelte";
import { stubPointerCapture } from "./testing/pointerCapture";

// The reply a link or menu item got, as the main output would show it.
let published: string[] = [];
let stopResults: () => void = () => undefined;
const lastResult = (): string => published.at(-1) ?? "";
beforeEach(() => {
  published = [];
  stopResults = onLinkResult((lines) =>
    published.push(lines.map((line) => line.map((span) => span.text).join("")).join("\n")),
  );
});
afterEach(() => {
  stopResults();
});

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let store: Writable<TopicState>;
const subscribe = vi.fn();
const unsubscribe = vi.fn();
const onmove = vi.fn();
const onclose = vi.fn();
const onremoved = vi.fn();
const rect = { x: 100, y: 100, width: 300, height: 200 };

function render(extra: Record<string, unknown> = {}): void {
  app = mount(DataWindow, {
    target,
    props: {
      ...extra,
      topic: "test.alpha",
      source: { subscribe, unsubscribe },
      rect,
      onmove,
      onclose,
      onremoved,
    },
  });
  flushSync();
}

function section(): HTMLElement {
  const found = target.querySelector<HTMLElement>("section");
  if (!found) throw new Error("no window");
  return found;
}

function title(): HTMLElement {
  const found = target.querySelector<HTMLElement>(".title");
  if (!found) throw new Error("no title");
  return found;
}

function key(name: string, shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: name,
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  title().dispatchEvent(event);
  flushSync();
  return event;
}

function pointer(element: Element, type: string, x: number, y: number): void {
  const event = new MouseEvent(type, {
    clientX: x,
    clientY: y,
    button: 0,
    bubbles: true,
    cancelable: true,
  });
  element.dispatchEvent(event);
  flushSync();
}

let pointerCapture: ReturnType<typeof stubPointerCapture>;

beforeEach(() => {
  pointerCapture = stubPointerCapture();
  store = writable<TopicState>({ status: "pending" });
  subscribe.mockReset().mockImplementation(() => store);
  unsubscribe.mockReset();
  onmove.mockReset();
  onclose.mockReset();
  onremoved.mockReset();
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1000 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  pointerCapture.restore();
});

describe("DataWindow", () => {
  it("subscribes on mount, unsubscribes on unmount and writes its geometry", () => {
    render();
    expect(subscribe).toHaveBeenCalledWith("test.alpha");
    expect(section().style.left).toBe("100px");
    expect(section().style.width).toBe("300px");
    void unmount(app as object);
    app = undefined;
    expect(unsubscribe).toHaveBeenCalledWith("test.alpha");
  });

  it("shows the pending, ready, unavailable and error states", () => {
    render();
    expect(target.textContent).toContain("Waiting for data");
    store.set({ status: "ready", data: { hp: 5 }, unavailable: null });
    flushSync();
    expect(target.textContent).toContain("hp");
    store.set({ status: "ready", data: null, unavailable: "no source" });
    flushSync();
    expect(target.textContent).toContain("Unavailable: no source");
    store.set({ status: "error", code: "unknown_topic", message: "gone" });
    flushSync();
    expect(target.textContent).toContain("Error: gone");
  });

  it("reports a removed topic", () => {
    render();
    store.set({ status: "removed" });
    flushSync();
    expect(onremoved).toHaveBeenCalled();
  });

  it("closes with the close button", async () => {
    render();
    target.querySelector<HTMLButtonElement>('button[aria-label="Close test.alpha"]')?.click();
    await tick();
    expect(onclose).toHaveBeenCalled();
  });

  it("moves with the arrows, resizes with Shift and the arrows", () => {
    render();
    key("ArrowRight");
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, x: 110 });
    key("ArrowUp");
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, x: 110, y: 90 });
    key("ArrowRight", true);
    expect(onmove).toHaveBeenLastCalledWith({ x: 110, y: 90, width: 310, height: 200 });
    expect(section().style.width).toBe("310px");
  });

  it("ignores other keys and Escape does not move", () => {
    render();
    expect(key("a").defaultPrevented).toBe(false);
    expect(key("Escape").defaultPrevented).toBe(true);
    expect(onmove).not.toHaveBeenCalled();
  });

  it("drags by the title bar and saves on release", () => {
    render();
    pointer(title(), "pointerdown", 150, 110);
    pointer(title(), "pointermove", 170, 130);
    expect(section().style.left).toBe("120px");
    expect(section().style.top).toBe("120px");
    expect(onmove).not.toHaveBeenCalled();
    pointer(title(), "pointerup", 170, 130);
    expect(onmove).toHaveBeenCalledWith({ ...rect, x: 120, y: 120 });
  });

  it("keeps a drag inside the viewport", () => {
    render();
    pointer(title(), "pointerdown", 150, 110);
    pointer(title(), "pointermove", 5000, 5000);
    pointer(title(), "pointerup", 5000, 5000);
    expect(onmove).toHaveBeenCalledWith({ x: 700, y: 600, width: 300, height: 200 });
  });

  it("resizes by the corner", () => {
    render();
    const corner = target.querySelector<HTMLElement>(".corner");
    if (!corner) throw new Error("no corner");
    pointer(corner, "pointerdown", 400, 300);
    pointer(corner, "pointermove", 450, 330);
    pointer(corner, "pointerup", 450, 330);
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 350, height: 230 });
  });

  it("ignores pointer moves without a press", () => {
    render();
    pointer(title(), "pointermove", 400, 400);
    expect(section().style.left).toBe("100px");
  });

  it("re-clamps when the browser window shrinks", () => {
    render();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 350 });
    window.dispatchEvent(new Event("resize"));
    flushSync();
    expect(onmove).toHaveBeenCalledWith({ ...rect, x: 50 });
    onmove.mockClear();
    window.dispatchEvent(new Event("resize"));
    expect(onmove).not.toHaveBeenCalled();
  });
});

describe("DataWindow with hints", () => {
  const hints = {
    title: "Test alpha",
    fields: [{ name: "hp", label: "Hit points" }],
    open_on_change: true,
  };

  function menuButton(): HTMLButtonElement | null {
    return target.querySelector<HTMLButtonElement>("button[aria-haspopup]");
  }

  async function findAutoItem(): Promise<HTMLButtonElement | null> {
    menuButton()?.click();
    await tick();
    flushSync();
    const group = [...target.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
      (node) => node.textContent.trim() === "Auto",
    );
    group?.click();
    await tick();
    flushSync();
    return (
      [...target.querySelectorAll<HTMLButtonElement>('[role="menuitemcheckbox"]')].find(
        (node) => node.textContent.trim() === "Auto open/hide",
      ) ?? null
    );
  }

  async function openMenu(): Promise<HTMLButtonElement> {
    const item = await findAutoItem();
    if (!item) throw new Error("no Auto item");
    return item;
  }

  it("uses the hinted title for the region, the bar, the group and the close button", () => {
    render({ hints });
    expect(section().getAttribute("aria-label")).toBe("Test alpha");
    expect(title().querySelector(".name")?.textContent).toBe("Test alpha");
    expect(title().getAttribute("aria-label")).toContain("Test alpha window");
    expect(target.querySelector('button[aria-label="Close Test alpha"]')).not.toBeNull();
  });

  it("subscribes by the topic, not the title", () => {
    render({ hints });
    expect(subscribe).toHaveBeenCalledWith("test.alpha");
  });

  it("shows the data by the hints", () => {
    render({ hints });
    store.set({ status: "ready", data: { hp: 5, mp: 3 }, unavailable: null });
    flushSync();
    expect(target.querySelector(".body")?.textContent).toContain("Hit points");
    expect(target.querySelector(".body")?.textContent).not.toContain("mp");
  });

  it("shows the generic view when the hints only have a title", () => {
    render({ hints: { title: "Only title" } });
    store.set({ status: "ready", data: { hp: 5 }, unavailable: null });
    flushSync();
    expect(target.querySelector("dt")?.textContent).toBe("hp");
  });

  it("has a window menu labelled by the title, and no pressed Auto button", () => {
    render({ hints });
    expect(menuButton()?.getAttribute("aria-label")).toBe("M: Menu for Test alpha");
    expect(menuButton()?.textContent.trim()).toBe("M \u25be");
    expect(target.querySelector("button[aria-pressed]")).toBeNull();
    expect(section().getAttribute("data-window")).toBe("test.alpha");
  });

  it("omits the Auto item without open_on_change or without hints", async () => {
    render({ hints: { title: "T" } });
    expect(await findAutoItem()).toBeNull();
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render();
    expect(await findAutoItem()).toBeNull();
    expect(section().getAttribute("aria-label")).toBe("test.alpha");
  });

  it("keeps the Auto item with open_on_change", async () => {
    render({ hints });
    const item = await openMenu();
    expect(item.getAttribute("aria-disabled")).not.toBe("true");
  });

  it("checks the Auto item by autoOpen", async () => {
    render({ hints, autoOpen: true });
    expect((await openMenu()).getAttribute("aria-checked")).toBe("true");
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render({ hints, autoOpen: false });
    expect((await openMenu()).getAttribute("aria-checked")).toBe("false");
  });

  it("calls ontoggleauto, refocuses the input and does not start a drag", async () => {
    const lineHost = document.createElement("div");
    document.body.append(lineHost);
    const line = mount(InputLine, {
      target: lineHost,
      props: { send: () => true, viewOnly: false },
    });
    flushSync();
    const input = lineHost.querySelector("input");
    const ontoggleauto = vi.fn();
    render({ hints, ontoggleauto });
    const button = menuButton();
    button?.focus();
    pointer(button as Element, "pointerdown", 150, 110);
    pointer(button as Element, "pointermove", 250, 210);
    pointer(button as Element, "pointerup", 250, 210);
    expect(onmove).not.toHaveBeenCalled();
    const item = await openMenu();
    pointer(item, "pointerdown", 150, 110);
    pointer(item, "pointermove", 250, 210);
    pointer(item, "pointerup", 250, 210);
    expect(onmove).not.toHaveBeenCalled();
    item.click();
    await tick();
    await tick();
    flushSync();
    expect(ontoggleauto).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(input);
    void unmount(line);
    lineHost.remove();
  });
});

describe("DataWindow shading", () => {
  it("is not shaded by default and passes shaded to the shell", () => {
    render();
    expect(section().classList.contains("shaded")).toBe(false);
    expect(section().style.height).toBe("200px");
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render({ shaded: true });
    expect(section().classList.contains("shaded")).toBe(true);
    expect(section().style.height).toBe("");
    expect(target.querySelector('button[aria-label="Restore test.alpha"]')).not.toBeNull();
  });

  it("keeps the subscription and the data while shaded", () => {
    render({ shaded: true });
    store.set({ status: "ready", data: { hp: 5 }, unavailable: null });
    flushSync();
    expect(target.querySelector(".body")?.textContent).toContain("hp");
    expect(unsubscribe).not.toHaveBeenCalled();
  });

  it("reports the shade button through onshade", () => {
    const onshade = vi.fn();
    render({ onshade });
    target.querySelector<HTMLButtonElement>('button[aria-label="Shade test.alpha"]')?.click();
    expect(onshade).toHaveBeenCalledWith(true);
  });

  it("passes the font through to the body and reports a choice", async () => {
    const onfont = vi.fn();
    render({ fontFamily: "courier", fontSize: 90, onfont });
    const body = target.querySelector<HTMLElement>(".body");
    expect(body?.style.getPropertyValue("font-family")).toMatch(
      /^"?Courier New"?, Courier, monospace$/,
    );
    expect(body?.style.getPropertyValue("font-size")).toBe("90%");
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    const find = (name: string): HTMLButtonElement | undefined =>
      [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
        (node) => node.textContent.trim() === name,
      );
    const open = async (name: string): Promise<void> => {
      find(name)?.click();
      await tick();
      flushSync();
    };
    await open("Appearance");
    await open("Font");
    await open("Size");
    find("Default")?.click();
    expect(onfont).toHaveBeenLastCalledWith({ fontSize: undefined });
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    await open("Appearance");
    await open("Font");
    await open("Type");
    find("Default")?.click();
    expect(onfont).toHaveBeenLastCalledWith({ fontFamily: undefined });
  });

  it("puts Auto open/hide in the Auto group", async () => {
    render({ hints: { title: "T", open_on_change: true } });
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    const labels = (): string[] =>
      [...target.querySelectorAll('[role^="menuitem"]')].map((node) => node.textContent.trim());
    expect(labels()).toEqual(["Auto", "Copy text"]);
    target.querySelector<HTMLButtonElement>('[role="menuitem"]')?.click();
    await tick();
    flushSync();
    expect(labels()).toEqual(["Auto", "Auto open/hide", "Copy text"]);
  });
});

describe("DataWindow with a view", () => {
  const span = (text: string): Record<string, unknown> => ({
    text,
    fg: null,
    bg: null,
    bold: false,
  });
  const tab = (label: string): Record<string, unknown> => ({
    type: "tab",
    id: label.toLowerCase(),
    label,
    body: [{ type: "text", lines: [{ spans: [span(`in ${label}`)] }] }],
  });
  const textView = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    v: 1,
    type: "view",
    body: [{ type: "text", lines: [{ spans: [span("view text")] }] }],
    ...extra,
  });

  function ready(data: unknown): void {
    store.set({ status: "ready", data, unavailable: null });
    flushSync();
  }

  it("renders the view, not the generic data view", () => {
    render();
    ready(textView());
    expect(target.textContent).toContain("view text");
    expect(target.querySelector("dl")).toBeNull();
  });

  it("titles the window with the view's title, unless the hints have one", () => {
    render();
    ready(textView({ title: "From view" }));
    expect(title().textContent).toContain("From view");
    void unmount(app as object);
    target.replaceChildren();
    render({ hints: { title: "From hints" } });
    ready(textView({ title: "From view" }));
    expect(title().textContent).toContain("From hints");
  });

  it("titles the window with the topic when the view has no title", () => {
    render();
    ready(textView());
    expect(title().textContent).toContain("test.alpha");
  });

  it("gives a view that is one tabs node the window's tab bar", () => {
    render();
    ready({ v: 1, type: "view", body: [{ type: "tabs", tabs: [tab("A"), tab("B")] }] });
    const buttons = [...target.querySelectorAll<HTMLButtonElement>(".tabs button")];
    expect(buttons.map((b) => b.textContent.trim())).toEqual(["A", "B"]);
    expect(target.textContent).toContain("in A");
    buttons[1]?.click();
    flushSync();
    expect(target.textContent).toContain("in B");
  });

  it("drops the tab bar when the topic stops sending a view", () => {
    render();
    ready({ v: 1, type: "view", body: [{ type: "tabs", tabs: [tab("A"), tab("B")] }] });
    expect(target.querySelector(".tabs")).not.toBeNull();
    ready({ hp: 5 });
    expect(target.querySelector(".tabs")).toBeNull();
    expect(target.textContent).toContain("hp");
  });

  it("falls back to the generic view for another view version", () => {
    render();
    ready({ v: 2, type: "view", body: [] });
    expect(target.querySelector("dl")).not.toBeNull();
  });

  it("runs a link through the source's call", async () => {
    const call = vi.fn().mockResolvedValue({ lines: [], data: null });
    app = mount(DataWindow, {
      target,
      props: {
        topic: "test.alpha",
        source: { subscribe, unsubscribe, call },
        rect,
        onmove,
        onclose,
        onremoved,
      },
    });
    flushSync();
    ready({
      v: 1,
      type: "view",
      body: [
        {
          type: "text",
          lines: [{ spans: [{ ...span("act"), link: { command: "ping", args: "now" } }] }],
        },
      ],
    });
    target.querySelector<HTMLButtonElement>("button.link")?.click();
    await tick();
    expect(call).toHaveBeenCalledWith("ping", "now");
  });

  it("passes the layer and the raise and lower handlers through", async () => {
    const onraise = vi.fn();
    const onlower = vi.fn();
    render({ layer: 4, onraise, onlower });
    expect(section().style.zIndex).toBe("4");
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    const group = (): HTMLButtonElement[] => [
      ...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]'),
    ];
    group()
      .find((node) => node.textContent.trim() === "Layer")
      ?.click();
    await tick();
    flushSync();
    group()
      .find((node) => node.textContent.trim() === "Send to back")
      ?.click();
    expect(onlower).toHaveBeenCalledTimes(1);
  });

  it("passes auto width and its handler through", async () => {
    const onautowidth = vi.fn();
    render({ autoWidth: true, onautowidth });
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    const entries = (): HTMLButtonElement[] => [
      ...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]'),
    ];
    entries()
      .find((node) => node.textContent.trim() === "Auto")
      ?.click();
    await tick();
    flushSync();
    const item = entries().find((node) => node.textContent.trim() === "Auto size");
    expect(item?.getAttribute("aria-checked")).toBe("true");
    item?.click();
    expect(onautowidth).toHaveBeenCalledWith(false);
  });
});

describe("DataWindow colours", () => {
  it("passes the colours, the transparency and their handlers through to the shell", async () => {
    const oncolors = vi.fn();
    const ontransparency = vi.fn();
    const onmenu = vi.fn();
    render({ colors: { text: "#abcdef" }, transparency: 25, oncolors, ontransparency, onmenu });
    expect(section().style.getPropertyValue("--window-text")).toBe("#abcdef");
    expect(section().style.getPropertyValue("--window-bg")).toBe("rgba(26, 26, 26, 0.75)");
    await tick();
    const labels = (onmenu.mock.calls.at(-1)?.[0] as { label: string }[]).map((item) => item.label);
    expect(labels).toEqual(["Appearance", "Copy text"]);
  });
});

describe("DataWindow global appearance", () => {
  it("passes the defaults and oncustomize through to the shell", async () => {
    const oncustomize = vi.fn();
    const onmenu = vi.fn();
    render({ defaults: { colors: { text: "#112233" } }, oncustomize, onmenu });
    expect(section().style.getPropertyValue("--window-text")).toBe("#112233");
    await tick();
    const items = onmenu.mock.calls.at(-1)?.[0] as { label: string; items?: { label: string }[] }[];
    const appearance = items.find((item) => item.label === "Appearance");
    expect(appearance?.items?.map((item) => item.label)).toEqual(["Customize..."]);
  });
});

type Call = (command: string, args?: string | string[] | null) => Promise<Reply>;

describe("DataWindow view menu items", () => {
  const plain = (text: string): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [{ text, fg: null, bg: null, bold: false }] }],
  });
  const viewWith = (menu: unknown[] | undefined): Record<string, unknown> => ({
    v: 1,
    type: "view",
    body: [plain("hello")],
    ...(menu === undefined ? {} : { menu }),
  });

  function mountWindow(call?: Call, extra: Record<string, unknown> = {}): void {
    app = mount(DataWindow, {
      target,
      props: {
        ...extra,
        topic: "test.alpha",
        source: call === undefined ? { subscribe, unsubscribe } : { subscribe, unsubscribe, call },
        rect,
        onmove,
        onclose,
        onremoved,
      },
    });
    flushSync();
  }

  function ready(data: unknown): void {
    store.set({ status: "ready", data, unavailable: null });
    flushSync();
  }

  async function items(): Promise<HTMLButtonElement[]> {
    const button = target.querySelector<HTMLButtonElement>("button[aria-haspopup]");
    if (button !== null && button.getAttribute("aria-expanded") !== "true") button.click();
    await tick();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
  }

  const names = (list: HTMLButtonElement[]): string[] =>
    list.map((node) => node.textContent.trim());

  it("lists the items before the built-in groups", async () => {
    mountWindow(undefined, { hints: { title: "T", open_on_change: true }, onfont: vi.fn() });
    ready(viewWith([{ label: "Mine", command: "demo:run" }]));
    expect(names(await items())).toEqual(["Mine", "Auto", "Appearance", "Copy text"]);
  });

  it("calls the command with its args when an item is chosen", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWindow(call);
    ready(viewWith([{ label: "Mine", command: "demo:run", args: ["a", "b"] }]));
    (await items()).find((node) => node.textContent.trim() === "Mine")?.click();
    await tick();
    expect(call).toHaveBeenCalledWith("demo:run", ["a", "b"]);
  });

  it("calls the command with no args for an item without them", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWindow(call);
    ready(viewWith([{ label: "Mine", command: "demo:run" }]));
    (await items()).find((node) => node.textContent.trim() === "Mine")?.click();
    await tick();
    expect(call).toHaveBeenCalledWith("demo:run", undefined);
  });

  it("shows a checked item as a checkbox with the view's state", async () => {
    mountWindow();
    ready(
      viewWith([
        { label: "On", command: "demo:on", checked: true },
        { label: "Off", command: "demo:off", checked: false },
        { label: "Plain", command: "demo:plain" },
      ]),
    );
    const list = await items();
    const find = (label: string): HTMLButtonElement | undefined =>
      list.find((node) => node.textContent.trim() === label);
    expect(find("On")?.getAttribute("role")).toBe("menuitemcheckbox");
    expect(find("On")?.getAttribute("aria-checked")).toBe("true");
    expect(find("Off")?.getAttribute("aria-checked")).toBe("false");
    expect(find("Plain")?.getAttribute("role")).toBe("menuitem");
  });

  it("shows a submenu as a group whose children keep their checked state and run their command", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWindow(call);
    ready(
      viewWith([
        {
          label: "Stamps",
          items: [
            { label: "Time", command: "demo:stamp", args: ["time"], checked: true },
            { label: "Date", command: "demo:stamp", args: ["date"], checked: false },
            { label: "Info", checked: true },
          ],
        },
      ]),
    );
    const top = await items();
    expect(names(top)).toEqual(["Stamps", "Copy text"]);
    top[0]?.click();
    await tick();
    flushSync();
    const list = [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
    const find = (label: string): HTMLButtonElement | undefined =>
      list.find((node) => node.textContent.trim() === label);
    expect(find("Time")?.getAttribute("aria-checked")).toBe("true");
    expect(find("Date")?.getAttribute("aria-checked")).toBe("false");
    expect(find("Info")?.getAttribute("aria-disabled")).toBe("true");
    find("Date")?.click();
    await tick();
    expect(call).toHaveBeenCalledWith("demo:stamp", ["date"]);
  });

  it("drops a view submenu whose label is a built-in group", async () => {
    mountWindow(undefined, { hints: { title: "T", open_on_change: true }, onfont: vi.fn() });
    ready(viewWith([{ label: "Auto", items: [{ label: "Mine", command: "demo:run" }] }]));
    expect(names(await items())).toEqual(["Auto", "Appearance", "Copy text"]);
  });

  it("replaces the items when a new view arrives", async () => {
    mountWindow();
    ready(viewWith([{ label: "First", command: "demo:a", checked: false }]));
    expect(names(await items())).toEqual(["First", "Copy text"]);
    ready(
      viewWith([
        { label: "First", command: "demo:a", checked: true },
        { label: "Second", command: "demo:b" },
      ]),
    );
    await tick();
    flushSync();
    const list = [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
    expect(names(list)).toEqual(["First", "Second", "Copy text"]);
    expect(list[0]?.getAttribute("aria-checked")).toBe("true");
    ready(viewWith([]));
    await tick();
    flushSync();
    expect(names([...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')])).toEqual([
      "Copy text",
    ]);
  });

  it("leaves the menu as it is for a view without a menu", async () => {
    mountWindow();
    ready(viewWith(undefined));
    expect(names(await items())).toEqual(["Copy text"]);
  });

  it("publishes a view-only refusal as the link result", async () => {
    const call = vi.fn<Call>().mockRejectedValue(new CallError("view_only", "this is view only"));
    mountWindow(call);
    ready(viewWith([{ label: "Mine", command: "demo:run" }]));
    (await items()).find((node) => node.textContent.trim() === "Mine")?.click();
    await vi.waitFor(() => {
      expect(lastResult()).toBe("this is view only");
    });
  });

  it("says a connection is needed when the source cannot call", async () => {
    mountWindow();
    ready(viewWith([{ label: "Mine", command: "demo:run" }]));
    (await items()).find((node) => node.textContent.trim() === "Mine")?.click();
    await vi.waitFor(() => {
      expect(lastResult()).toBe("Links need a connection.");
    });
  });

  it("returns focus to the input after an item runs", async () => {
    const lineHost = document.createElement("div");
    document.body.append(lineHost);
    const line = mount(InputLine, {
      target: lineHost,
      props: { send: () => true, viewOnly: false },
    });
    flushSync();
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWindow(call);
    ready(viewWith([{ label: "Mine", command: "demo:run" }]));
    (await items()).find((node) => node.textContent.trim() === "Mine")?.click();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(lineHost.querySelector("input"));
    });
    void unmount(line);
    lineHost.remove();
  });
});

describe("DataWindow view badge and display-only items", () => {
  const plain = (text: string): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [{ text, fg: null, bg: null, bold: false }] }],
  });
  const viewWith = (extra: Record<string, unknown>): Record<string, unknown> => ({
    v: 1,
    type: "view",
    body: [plain("hello")],
    ...extra,
  });
  const noexp = [{ text: "NOEXP", fg: 9, bg: null, bold: true }];

  function mountWindow(call?: Call): void {
    app = mount(DataWindow, {
      target,
      props: {
        topic: "test.alpha",
        hints: { title: "Badge view", open_on_change: true },
        source: call === undefined ? { subscribe, unsubscribe } : { subscribe, unsubscribe, call },
        rect,
        onmove,
        onclose,
        onremoved,
      },
    });
    flushSync();
  }

  function ready(data: unknown): void {
    store.set({ status: "ready", data, unavailable: null });
    flushSync();
  }

  async function items(): Promise<HTMLButtonElement[]> {
    const button = target.querySelector<HTMLButtonElement>("button[aria-haspopup]");
    if (button !== null && button.getAttribute("aria-expanded") !== "true") button.click();
    await tick();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
  }

  it("shows the badge in the title bar and names the region with it", () => {
    mountWindow();
    ready(viewWith({ badge: noexp }));
    expect(title().querySelector(".badge")?.textContent).toBe("NOEXP");
    expect(section().getAttribute("aria-label")).toBe("Badge view, NOEXP");
  });

  it("removes the badge when a later snapshot has none", () => {
    mountWindow();
    ready(viewWith({ badge: noexp }));
    ready(viewWith({}));
    expect(target.querySelector(".badge")).toBeNull();
    expect(section().getAttribute("aria-label")).toBe("Badge view");
  });

  it("shows a checked display-only item as a disabled checkbox", async () => {
    mountWindow();
    ready(viewWith({ menu: [{ label: "Greeting is Hello", checked: true }] }));
    const item = (await items()).find((node) => node.textContent.trim() === "Greeting is Hello");
    expect(item?.getAttribute("role")).toBe("menuitemcheckbox");
    expect(item?.getAttribute("aria-checked")).toBe("true");
    expect(item?.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows a plain display-only item as a disabled menu item", async () => {
    mountWindow();
    ready(viewWith({ menu: [{ label: "Info" }] }));
    const item = (await items()).find((node) => node.textContent.trim() === "Info");
    expect(item?.getAttribute("role")).toBe("menuitem");
    expect(item?.getAttribute("aria-disabled")).toBe("true");
  });

  it("makes no call and publishes no result when a display-only item is clicked", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWindow(call);
    ready(viewWith({ menu: [{ label: "Info", checked: false }] }));
    (await items()).find((node) => node.textContent.trim() === "Info")?.click();
    await tick();
    flushSync();
    expect(call).not.toHaveBeenCalled();
    expect(published).toEqual([]);
  });
});

describe("DataWindow view menu item tooltips", () => {
  const viewWith = (menu: unknown[]): Record<string, unknown> => ({
    v: 1,
    type: "view",
    body: [{ type: "text", lines: [{ spans: [{ text: "hi", fg: null, bg: null, bold: false }] }] }],
    menu,
  });

  async function itemFor(menu: unknown[], label: string): Promise<HTMLButtonElement | undefined> {
    app = mount(DataWindow, {
      target,
      props: {
        topic: "test.alpha",
        source: { subscribe, unsubscribe },
        rect,
        onmove,
        onclose,
        onremoved,
      },
    });
    flushSync();
    store.set({ status: "ready", data: viewWith(menu), unavailable: null });
    flushSync();
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
      (node) => node.textContent.trim() === label,
    );
  }

  it("shows the hint as the title and description, keeping the label as the name", async () => {
    const item = await itemFor(
      [{ label: "Greet", command: "demo:greet", args: ["Ann"], hint: "#bp.demo.greet Ann" }],
      "Greet",
    );
    expect(item?.getAttribute("title")).toBe("#bp.demo.greet Ann");
    expect(item?.getAttribute("aria-description")).toBe("#bp.demo.greet Ann");
    expect(item?.hasAttribute("aria-label")).toBe(false);
    expect(item?.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("falls back to the command and args without a hint", async () => {
    const item = await itemFor(
      [{ label: "Greet", command: "demo:greet", args: ["Ann", "Bob"] }],
      "Greet",
    );
    expect(item?.getAttribute("title")).toBe("demo:greet Ann Bob");
  });

  it("gives a display-only item no tooltip", async () => {
    const item = await itemFor([{ label: "Info" }], "Info");
    expect(item?.hasAttribute("title")).toBe(false);
    expect(item?.hasAttribute("aria-description")).toBe(false);
  });
});

describe("pop out", () => {
  async function menuTexts(): Promise<string[]> {
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    [...target.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
      .find((node) => node.textContent.trim() === "Layer")
      ?.click();
    await tick();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].map((node) =>
      node.textContent.trim(),
    );
  }

  it("passes onpopout to the Layer group and calls it", async () => {
    const onpopout = vi.fn();
    render({ onpopout });
    expect(await menuTexts()).toEqual(["Layer", "Pop out", "Copy text"]);
    [...target.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
      .find((node) => node.textContent.trim() === "Pop out")
      ?.click();
    await tick();
    expect(onpopout).toHaveBeenCalledTimes(1);
  });

  it("fills the page when filled and returns from the close button", async () => {
    render({ filled: true });
    expect(section().classList.contains("filled")).toBe(true);
    target
      .querySelector<HTMLButtonElement>('button[aria-label="Return test.alpha to the main page"]')
      ?.click();
    await tick();
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("reports its title, and a view's title once the data arrives", () => {
    const ontitle = vi.fn();
    render({ ontitle });
    expect(ontitle).toHaveBeenLastCalledWith("test.alpha");
    store.set({
      status: "ready",
      data: { v: 1, type: "view", title: "From view", body: [] },
      unavailable: null,
    });
    flushSync();
    expect(ontitle).toHaveBeenLastCalledWith("From view");
  });
});

describe("DataWindow local map", () => {
  const mapData = {
    uid: "1",
    colors: { road: "#336699" },
    rooms: [
      { uid: "1", name: "Square", terrain: "road", pos: { x: 0, y: 0, z: 0 }, exits: [] },
      { uid: "2", name: "Lane", terrain: "road", pos: { x: 1, y: 0, z: 0 }, exits: [] },
    ],
  };

  function renderTopic(topic: string): void {
    app = mount(DataWindow, {
      target,
      props: { topic, source: { subscribe, unsubscribe }, rect, onmove, onclose, onremoved },
    });
    flushSync();
  }

  it("draws the core local map topic as a map", () => {
    renderTopic("client.mapper.local");
    store.set({ status: "ready", data: mapData, unavailable: null });
    flushSync();
    expect(target.querySelectorAll("svg g.room")).toHaveLength(2);
    expect(target.querySelector("dl, table, ul")).toBeNull();
  });

  it("falls back to the data view when the data is not a local map", () => {
    renderTopic("client.mapper.local");
    store.set({ status: "ready", data: { hp: 5 }, unavailable: null });
    flushSync();
    expect(target.querySelector("svg")).toBeNull();
    expect(target.textContent).toContain("hp");
  });

  it("shows the unavailable note for the local map topic", () => {
    renderTopic("client.mapper.local");
    store.set({ status: "ready", data: null, unavailable: "no room" });
    flushSync();
    expect(target.textContent).toContain("Unavailable: no room");
    expect(target.querySelector("svg")).toBeNull();
  });

  it("does not draw another topic as a map", () => {
    renderTopic("test.alpha");
    store.set({ status: "ready", data: mapData, unavailable: null });
    flushSync();
    expect(target.querySelector("svg g.room")).toBeNull();
  });

  it("lets a session that can send requests act on the map", async () => {
    const request = vi.fn().mockResolvedValue({ uid: "2", message: "going to 2" });
    app = mount(DataWindow, {
      target,
      props: {
        topic: "client.mapper.local",
        source: { subscribe, unsubscribe, request, state: writable({ viewOnly: false }) },
        rect,
        onmove,
        onclose,
        onremoved,
      },
    });
    store.set({ status: "ready", data: mapData, unavailable: null });
    flushSync();
    expect(target.querySelector('[role="application"]')).not.toBeNull();
    const room = target.querySelector('g.room[data-uid="2"] rect');
    if (!room) throw new Error("no room");
    room.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1 }));
    room.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1 }));
    room.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await tick();
    expect(request).toHaveBeenCalledWith("client.mapper.goto", { uid: "2" });
  });

  it("draws the bare map for a source that cannot send requests or tell if it is view-only", () => {
    const request = vi.fn();
    for (const source of [
      { subscribe, unsubscribe },
      { subscribe, unsubscribe, request },
    ]) {
      app = mount(DataWindow, {
        target,
        props: { topic: "client.mapper.local", source, rect, onmove, onclose, onremoved },
      });
      store.set({ status: "ready", data: mapData, unavailable: null });
      flushSync();
      expect(target.querySelectorAll("svg g.room")).toHaveLength(2);
      expect(target.querySelector('[role="application"]')).toBeNull();
      void unmount(app);
      app = undefined;
      target.replaceChildren();
    }
  });
});

describe("DataWindow menu items with a prompt", () => {
  let unstub: () => void;
  let unmountHost: () => void;
  const prompt = [{ name: "name", label: "Name" }];
  const viewWith = (
    menu: unknown[],
    body: unknown[] = [{ type: "text", lines: [{ spans: [{ text: "hello" }] }] }],
  ): Record<string, unknown> => ({
    v: 1,
    type: "view",
    body,
    menu,
  });

  beforeEach(() => {
    unstub = stubDialog();
    unmountHost = mountPromptHost();
  });

  afterEach(() => {
    unmountHost();
    unstub();
  });

  function mountWith(call: Call, menu: unknown[], body?: unknown[]): void {
    store = writable<TopicState>({
      status: "ready",
      data: viewWith(menu, body),
      unavailable: null,
    });
    subscribe.mockReturnValue(store);
    app = mount(DataWindow, {
      target,
      props: {
        topic: "test.alpha",
        source: { subscribe, unsubscribe, call },
        rect,
        onmove,
        onclose,
        onremoved,
      },
    });
    flushSync();
  }

  async function choose(...labels: string[]): Promise<void> {
    for (const label of labels) {
      const button = target.querySelector<HTMLButtonElement>("button[aria-haspopup]");
      if (button !== null && button.getAttribute("aria-expanded") !== "true") button.click();
      await tick();
      flushSync();
      [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')]
        .find((node) => node.textContent.trim() === label)
        ?.click();
      await tick();
      flushSync();
    }
  }

  it("asks, then calls with the fixed args and the typed value after OK", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWith(call, [{ label: "Rename", command: "demo:rename", args: ["x"], prompt }]);
    await choose("Rename");
    expect(call).not.toHaveBeenCalled();
    const dialog = await openedPrompt();
    expect(dialog.querySelector("h2")?.textContent).toBe("Rename");
    await fillPrompt(["new"]);
    await submitPrompt();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo:rename", ["x", "new"]);
    });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("asks for a submenu child's prompt and ignores one on the submenu", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWith(call, [
      {
        label: "Tools",
        prompt,
        items: [{ label: "Find", command: "demo:find", args: ["-i"], prompt }],
      },
    ]);
    await choose("Tools", "Find");
    const dialog = await openedPrompt();
    expect(dialog.querySelector("h2")?.textContent).toBe("Find");
    await fillPrompt(["text"]);
    await submitPrompt();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo:find", ["-i", "text"]);
    });
  });

  it("calls nothing after Cancel", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWith(call, [{ label: "Rename", command: "demo:rename", prompt }]);
    await choose("Rename");
    await openedPrompt();
    await cancelPrompt();
    await tick();
    expect(promptDialog()).toBeNull();
    expect(call).not.toHaveBeenCalled();
    expect(published).toEqual([]);
  });

  describe("with a dropdown that starts on the shown tab", () => {
    const select = [
      {
        name: "tab",
        label: "Tab",
        choices: [
          { value: "one", label: "One" },
          { value: "two", label: "Two" },
        ],
        default: "one",
        default_selected_tab: true,
      },
    ];
    const tabsBody = (): unknown[] => [
      {
        type: "tabs",
        tabs: [
          { type: "tab", id: "one", label: "One", body: [] },
          { type: "tab", id: "two", label: "Two", body: [] },
        ],
      },
    ];
    const selected = async (): Promise<string> => {
      const dialog = await openedPrompt();
      return dialog.querySelector("select")?.value ?? "none";
    };

    it("preselects the shown tab for a menu item", async () => {
      const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
      mountWith(call, [{ label: "Pick", command: "demo:pick", prompt: select }], tabsBody());
      [...target.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
        .find((node) => node.textContent.trim() === "Two")
        ?.click();
      await tick();
      flushSync();
      await choose("Pick");
      expect(await selected()).toBe("two");
      await submitPrompt();
      await vi.waitFor(() => {
        expect(call).toHaveBeenCalledWith("demo:pick", ["two"]);
      });
    });

    it("preselects the shown tab for a submenu child", async () => {
      const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
      mountWith(
        call,
        [{ label: "Tools", items: [{ label: "Pick", command: "demo:pick", prompt: select }] }],
        tabsBody(),
      );
      [...target.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
        .find((node) => node.textContent.trim() === "Two")
        ?.click();
      await tick();
      flushSync();
      await choose("Tools", "Pick");
      expect(await selected()).toBe("two");
    });

    it("starts on the default when the view has no window tabs", async () => {
      const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
      mountWith(call, [{ label: "Pick", command: "demo:pick", prompt: select }]);
      await choose("Pick");
      expect(await selected()).toBe("one");
    });
  });

  it("starts a default_from field on the shown tab's fill", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    const renaming = [
      {
        name: "tab",
        label: "Tab",
        choices: [
          { value: "one", label: "One", fill: "First" },
          { value: "two", label: "Two", fill: "Second" },
        ],
        default_selected_tab: true,
      },
      { name: "label", label: "Label", default_from: "tab" },
    ];
    mountWith(
      call,
      [{ label: "Rename", command: "demo:rename", prompt: renaming }],
      [
        {
          type: "tabs",
          tabs: [
            { type: "tab", id: "one", label: "One", body: [] },
            { type: "tab", id: "two", label: "Two", body: [] },
          ],
        },
      ],
    );
    [...target.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
      .find((node) => node.textContent.trim() === "Two")
      ?.click();
    await tick();
    flushSync();
    await choose("Rename");
    const dialog = await openedPrompt();
    expect(dialog.querySelector("select")?.value).toBe("two");
    expect(dialog.querySelector("input")?.value).toBe("Second");
    await submitPrompt();
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo:rename", ["two", "Second"]);
    });
  });

  it("calls an item without a prompt at once, with no dialog", async () => {
    const call = vi.fn<Call>().mockResolvedValue({ lines: [], data: null });
    mountWith(call, [{ label: "Plain", command: "demo:plain", args: ["a"] }]);
    await choose("Plain");
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("demo:plain", ["a"]);
    });
    expect(promptDialog()).toBeNull();
  });
});

describe("DataWindow tab reports", () => {
  const reportTab = vi.fn<(topic: string, tab: string) => boolean>();
  const forgetTab = vi.fn<(topic: string, tab: string) => void>();
  const label = (id: string): Record<string, unknown> => ({
    type: "tab",
    id,
    label: id,
    body: [{ type: "text", lines: [{ spans: [{ text: `body ${id}` }] }] }],
  });
  const tabsView = {
    v: 1,
    type: "view",
    body: [{ type: "tabs", tabs: [label("one"), label("two")] }],
  };

  function mountWith(data: unknown, source: ComponentProps<typeof DataWindow>["source"]): void {
    store = writable<TopicState>({ status: "ready", data, unavailable: null });
    subscribe.mockReturnValue(store);
    app = mount(DataWindow, {
      target,
      props: { topic: "test.alpha", source, rect, onmove, onclose, onremoved },
    });
    flushSync();
  }

  beforeEach(() => {
    reportTab.mockReset().mockReturnValue(true);
    forgetTab.mockReset();
  });

  it("reports the shown tab of a tabs view for its topic", () => {
    mountWith(tabsView, { subscribe, unsubscribe, reportTab, forgetTab });
    expect(reportTab).toHaveBeenCalledWith("test.alpha", "one");
    reportTab.mockClear();
    target.querySelectorAll<HTMLButtonElement>(".tabs button")[1]?.click();
    flushSync();
    expect(forgetTab).toHaveBeenCalledWith("test.alpha", "one");
    expect(reportTab).toHaveBeenCalledWith("test.alpha", "two");
  });

  it("reports the neighbour when the shown tab is removed", () => {
    const three = {
      v: 1,
      type: "view",
      body: [{ type: "tabs", tabs: [label("one"), label("two"), label("three")] }],
    };
    mountWith(three, { subscribe, unsubscribe, reportTab, forgetTab });
    target.querySelectorAll<HTMLButtonElement>(".tabs button")[1]?.click();
    flushSync();
    reportTab.mockClear();
    forgetTab.mockClear();
    store.set({
      status: "ready",
      data: { v: 1, type: "view", body: [{ type: "tabs", tabs: [label("one"), label("three")] }] },
      unavailable: null,
    });
    flushSync();
    expect(forgetTab).toHaveBeenCalledWith("test.alpha", "two");
    expect(reportTab).toHaveBeenCalledWith("test.alpha", "three");
  });

  it("reports nothing for data that is not a view", () => {
    mountWith({ hp: 5 }, { subscribe, unsubscribe, reportTab, forgetTab });
    expect(reportTab).not.toHaveBeenCalled();
  });

  it("reports nothing for a view with no tabs", () => {
    mountWith(
      { v: 1, type: "view", body: [{ type: "text", lines: [{ spans: [{ text: "x" }] }] }] },
      { subscribe, unsubscribe, reportTab, forgetTab },
    );
    expect(reportTab).not.toHaveBeenCalled();
  });

  it("shows the view without a source that cannot report", () => {
    mountWith(tabsView, { subscribe, unsubscribe });
    expect(target.textContent).toContain("body one");
    expect(reportTab).not.toHaveBeenCalled();
  });
});

describe("DataWindow window actions", () => {
  const plain = (text: string): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [{ text, fg: null, bg: null, bold: false }] }],
  });
  const line = (text: string): Record<string, unknown> => ({
    spans: [{ text, fg: null, bg: null, bold: false }],
  });
  const viewWith = (extra: Record<string, unknown>): Record<string, unknown> => ({
    v: 1,
    type: "view",
    body: [plain("body text")],
    ...extra,
  });

  function mountWindow(extra: Record<string, unknown>, call?: Call): void {
    app = mount(DataWindow, {
      target,
      props: {
        ...extra,
        topic: "test.alpha",
        source: call === undefined ? { subscribe, unsubscribe } : { subscribe, unsubscribe, call },
        rect,
        onmove,
        onclose,
        onremoved,
      },
    });
    flushSync();
  }

  function ready(data: unknown): void {
    store.set({ status: "ready", data, unavailable: null });
    flushSync();
  }

  async function items(): Promise<HTMLButtonElement[]> {
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
  }

  const menu = [{ label: "Hide", window_action: "hide" }];

  it("runs a window-action item through onaction, never as a command", async () => {
    const call = vi.fn<Call>();
    const onaction = vi.fn();
    mountWindow({ onaction }, call);
    ready(viewWith({ menu }));
    const item = (await items()).find((node) => node.textContent.trim() === "Hide");
    expect(item?.getAttribute("aria-disabled")).not.toBe("true");
    item?.click();
    await tick();
    expect(onaction).toHaveBeenCalledWith({ action: "hide" });
    expect(call).not.toHaveBeenCalled();
  });

  it("passes a value to onaction", async () => {
    const onaction = vi.fn();
    mountWindow({ onaction });
    ready(viewWith({ menu: [{ label: "Keep 2", window_action: "max_lines", window_value: 2 }] }));
    (await items()).find((node) => node.textContent.trim() === "Keep 2")?.click();
    await tick();
    expect(onaction).toHaveBeenCalledWith({ action: "max_lines", value: 2 });
  });

  it("disables a window-action item without onaction", async () => {
    mountWindow({});
    ready(viewWith({ menu }));
    const item = (await items()).find((node) => node.textContent.trim() === "Hide");
    expect(item?.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows only the header of a shaded window with header shade on", () => {
    mountWindow({ shaded: true, headerShade: true });
    ready(viewWith({ header: [line("header text")] }));
    expect(section().textContent).toContain("header text");
    expect(section().textContent).not.toContain("body text");
  });

  it("shows the body without header shade, or when not shaded", () => {
    mountWindow({ shaded: true });
    ready(viewWith({ header: [line("header text")] }));
    expect(section().textContent).toContain("body text");
  });

  it("limits the lines of a view with maxLines", () => {
    mountWindow({ maxLines: 1 });
    ready({
      v: 1,
      type: "view",
      body: [
        {
          type: "text",
          lines: [
            { spans: [{ text: "first", fg: null, bg: null, bold: false }] },
            { spans: [{ text: "second", fg: null, bg: null, bold: false }] },
          ],
        },
      ],
    });
    expect(section().textContent).toContain("second");
    expect(section().textContent).not.toContain("first");
  });
});

describe("DataWindow local map with no room known", () => {
  const topic = "client.mapper.local";
  const rect = { x: 0, y: 0, width: 300, height: 200 };
  let target: HTMLDivElement;
  let app: ReturnType<typeof mount> | undefined;
  let store: Writable<TopicState>;
  let unstub: () => void;
  const errors: unknown[] = [];
  const onError = (event: ErrorEvent): void => {
    errors.push(event.error);
  };

  beforeEach(() => {
    unstub = stubDialog();
    errors.length = 0;
    window.addEventListener("error", onError);
    target = document.createElement("div");
    document.body.append(target);
    store = writable<TopicState>({ status: "pending" } as TopicState);
  });

  afterEach(() => {
    window.removeEventListener("error", onError);
    if (app) void unmount(app);
    app = undefined;
    target.remove();
    unstub();
  });

  function renderMap(
    extra: Record<string, unknown> = {},
    source: Record<string, unknown> = {},
    mapTopic = topic,
  ): void {
    app = mount(DataWindow, {
      target,
      props: {
        topic: mapTopic,
        source: { subscribe: () => store, unsubscribe: vi.fn(), ...source },
        rect,
        onmove: vi.fn(),
        onclose: vi.fn(),
        onremoved: vi.fn(),
        ...extra,
      },
    });
    flushSync();
  }

  const ready = (data: unknown): TopicState => ({ status: "ready", data, unavailable: null });
  const map = (): Record<string, unknown> => ({
    uid: "1",
    colors: {},
    rooms: [
      { uid: "1", name: "Square", pos: { x: 0, y: 0, z: 0 }, exits: [{ dir: "e", touid: "2" }] },
      { uid: "2", name: "Lane", pos: { x: 1, y: 0, z: 0 }, exits: [] },
    ],
  });

  it("says it is waiting instead of showing null", () => {
    renderMap();
    store.set(ready(null));
    flushSync();
    expect(target.textContent).toContain("Waiting for data…");
    expect(target.textContent).not.toContain("null");
    expect(target.querySelector("svg")).toBeNull();
  });

  it("uses the hinted empty text", () => {
    renderMap({ hints: { empty: "No room yet" } });
    store.set(ready(null));
    flushSync();
    expect(target.textContent).toContain("No room yet");
    expect(target.textContent).not.toContain("Waiting for data");
  });

  it("draws the map again when one arrives after null", () => {
    renderMap();
    store.set(ready(null));
    flushSync();
    store.set(ready(map()));
    flushSync();
    expect(target.querySelectorAll("svg g.room").length).toBeGreaterThan(0);
    expect(target.textContent).not.toContain("Waiting for data");
  });

  it("keeps the data view for other data of the map topic and null of other topics", () => {
    renderMap();
    store.set(ready({ hp: 5 }));
    flushSync();
    expect(target.textContent).toContain("hp");
    expect(target.textContent).not.toContain("Waiting for data");
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    target.replaceChildren();
    renderMap({}, {}, "test.alpha");
    store.set(ready(null));
    flushSync();
    expect(target.textContent).not.toContain("Waiting for data");
  });

  it("drops an open room menu and dialog cleanly when the room goes unknown", async () => {
    const request = proxy({ room: { uid: "2", name: "Lane", exits: [] } });
    const state = writable({ viewOnly: false });
    renderMap({}, { request, state });
    store.set(ready(map()));
    flushSync();
    await rightClick(roomShape(target, "2"));
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    store.set(ready(null));
    await settle();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(target.textContent).toContain("Waiting for data…");

    store.set(ready(map()));
    await settle();
    await rightClick(roomShape(target, "2"));
    const details = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
      (node) => node.textContent.trim() === "Room details...",
    );
    details?.click();
    await settle();
    expect(document.querySelector("dialog[open]")).not.toBeNull();
    store.set(ready(null));
    await settle();
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    store.set(ready(map()));
    await settle();
    expect(target.querySelectorAll("svg g.room").length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});
