import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Menu from "./Menu.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
const first = vi.fn();
const second = vi.fn();

function render(): void {
  app = mount(Menu, {
    target,
    props: {
      label: "Help",
      items: [
        { label: "About", select: first },
        { label: "Other", select: second },
      ],
    },
  });
  flushSync();
}

function button(): HTMLButtonElement {
  const found = target.querySelector<HTMLButtonElement>("button[aria-haspopup]");
  if (!found) throw new Error("no menu button");
  return found;
}

function items(): HTMLButtonElement[] {
  return [...target.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
}

async function press(element: Element, key: string): Promise<KeyboardEvent> {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  element.dispatchEvent(event);
  await tick();
  flushSync();
  return event;
}

async function open(): Promise<void> {
  button().click();
  await tick();
  flushSync();
}

beforeEach(() => {
  first.mockReset();
  second.mockReset();
  target = document.createElement("div");
  document.body.append(target);
  render();
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
});

describe("Menu", () => {
  it("starts closed with the menu button's aria attributes", () => {
    expect(button().getAttribute("aria-haspopup")).toBe("menu");
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(target.querySelector('[role="menu"]')).toBeNull();
  });

  it("opens on click, links the menu and focuses the first item", async () => {
    await open();
    const menu = target.querySelector('[role="menu"]');
    expect(button().getAttribute("aria-expanded")).toBe("true");
    expect(button().getAttribute("aria-controls")).toBe(menu?.id);
    expect(menu?.getAttribute("aria-labelledby")).toBe(button().id);
    expect(items().map((item) => item.textContent.trim())).toEqual(["About", "Other"]);
    expect(document.activeElement).toBe(items()[0]);
  });

  it("closes on a second click", async () => {
    await open();
    button().click();
    flushSync();
    expect(target.querySelector('[role="menu"]')).toBeNull();
  });

  it("opens on the first item with ArrowDown and on the last with ArrowUp", async () => {
    const down = await press(button(), "ArrowDown");
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(items()[0]);
    await press(items()[0] as Element, "Escape");
    await press(button(), "ArrowUp");
    expect(document.activeElement).toBe(items()[1]);
  });

  it("moves with ArrowDown and ArrowUp, wrapping, and with Home and End", async () => {
    await open();
    await press(items()[0] as Element, "ArrowDown");
    expect(document.activeElement).toBe(items()[1]);
    await press(items()[1] as Element, "ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    await press(items()[0] as Element, "ArrowUp");
    expect(document.activeElement).toBe(items()[1]);
    await press(items()[1] as Element, "Home");
    expect(document.activeElement).toBe(items()[0]);
    await press(items()[0] as Element, "End");
    expect(document.activeElement).toBe(items()[1]);
  });

  it("ignores other keys", async () => {
    await open();
    const event = await press(items()[0] as Element, "x");
    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(items()[0]);
  });

  it("closes on Escape and returns the focus to the button", async () => {
    await open();
    const event = await press(items()[0] as Element, "Escape");
    expect(event.defaultPrevented).toBe(true);
    expect(target.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it("closes on Tab", async () => {
    await open();
    await press(items()[0] as Element, "Tab");
    expect(target.querySelector('[role="menu"]')).toBeNull();
  });

  it("closes and then runs the item on activation", async () => {
    await open();
    items()[1]?.click();
    flushSync();
    expect(target.querySelector('[role="menu"]')).toBeNull();
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  it("closes when the focus leaves for something outside, not for its own items", async () => {
    await open();
    const outside = document.createElement("button");
    document.body.append(outside);
    items()[0]?.dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: items()[1] ?? null }),
    );
    flushSync();
    expect(target.querySelector('[role="menu"]')).not.toBeNull();
    items()[0]?.dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: outside }),
    );
    flushSync();
    expect(target.querySelector('[role="menu"]')).toBeNull();
    outside.remove();
  });
});

describe("Menu checkable and disabled items", () => {
  const pick = vi.fn();
  const gone = vi.fn();

  function renderWith(
    list: { label: string; select: () => void; checked?: boolean; disabled?: boolean }[],
  ): void {
    if (app) void unmount(app);
    pick.mockReset();
    gone.mockReset();
    app = mount(Menu, { target, props: { label: "Window", items: list } });
    flushSync();
  }

  function boxes(): HTMLButtonElement[] {
    return [...target.querySelectorAll<HTMLButtonElement>('[role="menuitemcheckbox"]')];
  }

  it("uses menuitemcheckbox with aria-checked, and keyboard navigation reaches them", async () => {
    renderWith([
      { label: "test.alpha", select: pick, checked: true },
      { label: "test.beta", select: gone, checked: false },
    ]);
    await press(button(), "ArrowDown");
    expect(boxes().map((box) => box.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    expect(document.activeElement).toBe(boxes()[0]);
    const list = target.querySelector('[role="menu"]');
    if (!list) throw new Error("no menu");
    await press(list, "ArrowDown");
    expect(document.activeElement).toBe(boxes()[1]);
    boxes()[1]?.click();
    flushSync();
    expect(gone).toHaveBeenCalledOnce();
  });

  it("does not run a disabled item and keeps the menu usable when only disabled items exist", async () => {
    renderWith([{ label: "No topics", select: pick, disabled: true }]);
    await press(button(), "ArrowDown");
    const item = target.querySelector<HTMLButtonElement>('[role="menuitem"]');
    expect(item?.getAttribute("aria-disabled")).toBe("true");
    item?.click();
    flushSync();
    expect(pick).not.toHaveBeenCalled();
  });

  it("copes with an empty list on arrow keys, Tab and Escape", async () => {
    renderWith([]);
    await press(button(), "ArrowDown");
    const list = target.querySelector('[role="menu"]');
    if (!list) throw new Error("no menu");
    await press(list, "ArrowDown");
    await press(list, "Tab");
    expect(target.querySelector('[role="menu"]')).toBeNull();
    await press(button(), "ArrowDown");
    const again = target.querySelector('[role="menu"]');
    if (!again) throw new Error("no menu");
    await press(again, "Escape");
    expect(target.querySelector('[role="menu"]')).toBeNull();
  });
});

describe("Menu name and align", () => {
  it("names the button with name and lines the list up with the end edge", async () => {
    void unmount(app as ReturnType<typeof mount>);
    app = mount(Menu, {
      target,
      props: { label: "\u25be", name: "Options for X", align: "end", items: [] },
    });
    flushSync();
    expect(button().getAttribute("aria-label")).toBe("Options for X");
    expect(target.querySelector(".menu")?.classList.contains("end")).toBe(true);
  });

  it("has no aria-label and the start edge by default", () => {
    expect(button().hasAttribute("aria-label")).toBe(false);
    expect(target.querySelector(".menu")?.classList.contains("end")).toBe(false);
  });
});
