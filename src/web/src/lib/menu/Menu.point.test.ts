import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MenuItem } from "./items";
import Menu from "./Menu.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
const onclose = vi.fn();
const select = vi.fn();

const items: MenuItem[] = [
  { label: "One", select },
  { label: "Two", select: vi.fn() },
];

async function render(
  at: { x: number; y: number },
  list: readonly MenuItem[] = items,
): Promise<HTMLElement> {
  app = mount(Menu, { target, props: { label: "Room actions", items: list, at, onclose } });
  flushSync();
  await tick();
  await tick();
  flushSync();
  const menu = target.querySelector<HTMLElement>('[role="menu"]');
  if (!menu) throw new Error("menu did not open");
  return menu;
}

function rect(width: number, height: number): DOMRect {
  return { left: 0, top: 0, right: width, bottom: height, width, height } as DOMRect;
}

async function press(element: Element, key: string): Promise<void> {
  element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  await tick();
  flushSync();
}

beforeEach(() => {
  onclose.mockReset();
  select.mockReset();
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  vi.restoreAllMocks();
});

describe("Menu at a point", () => {
  it("has no button, opens on mount, names the list and focuses the first item", async () => {
    const menu = await render({ x: 30, y: 40 });
    expect(target.querySelector("button[aria-haspopup]")).toBeNull();
    expect(menu.getAttribute("aria-label")).toBe("Room actions");
    expect(menu.hasAttribute("aria-labelledby")).toBe(false);
    expect(document.activeElement?.textContent?.trim()).toBe("One");
  });

  it("opens at the point with style properties only", async () => {
    const menu = await render({ x: 30, y: 40 });
    expect(menu.style.left).toBe("30px");
    expect(menu.style.top).toBe("40px");
  });

  it("clamps a list that would run off the viewport", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(100, 60));
    const menu = await render({ x: window.innerWidth - 10, y: window.innerHeight - 10 });
    expect(menu.style.left).toBe(`${String(window.innerWidth - 100)}px`);
    expect(menu.style.top).toBe(`${String(window.innerHeight - 60)}px`);
  });

  it("prevents the browser's context menu on the list", async () => {
    const menu = await render({ x: 1, y: 1 });
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    menu.querySelector("button")?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("calls onclose once with escape", async () => {
    const menu = await render({ x: 1, y: 1 });
    await press(menu, "Escape");
    expect(onclose).toHaveBeenCalledExactlyOnceWith("escape");
    expect(target.querySelector('[role="menu"]')).toBeNull();
  });

  it("calls onclose with select when an item is chosen, then runs it", async () => {
    await render({ x: 1, y: 1 });
    target.querySelector<HTMLButtonElement>('[role="menuitem"]')?.click();
    flushSync();
    expect(onclose).toHaveBeenCalledExactlyOnceWith("select");
    expect(select).toHaveBeenCalledOnce();
  });

  it("calls onclose once with leave when the focus moves outside, even if focusout repeats", async () => {
    const menu = await render({ x: 1, y: 1 });
    const outside = document.createElement("button");
    document.body.append(outside);
    for (let count = 0; count < 2; count += 1) {
      menu.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: outside }));
    }
    flushSync();
    outside.remove();
    expect(onclose).toHaveBeenCalledExactlyOnceWith("leave");
  });

  it("closes with leave on Tab", async () => {
    const menu = await render({ x: 1, y: 1 });
    await press(menu, "Tab");
    expect(onclose).toHaveBeenCalledExactlyOnceWith("leave");
  });
});
