import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Menu from "./Menu.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function render(align: "start" | "end"): void {
  app = mount(Menu, {
    target,
    props: {
      label: "M",
      align,
      items: [
        { label: "One", select: vi.fn() },
        { label: "Two", select: vi.fn() },
      ],
    },
  });
  flushSync();
}

function rect(left: number, right: number, top: number, bottom: number): DOMRect {
  return { left, right, top, bottom, width: right - left, height: bottom - top } as DOMRect;
}

/** Lay the button and the (default-placed) list out at the given rectangles, then open the menu. */
async function openWith(list: DOMRect, button: DOMRect): Promise<HTMLElement> {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.getAttribute("role") === "menu" ? list : button;
  });
  target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
  await tick();
  await tick();
  flushSync();
  const menu = target.querySelector<HTMLElement>('[role="menu"]');
  if (!menu) throw new Error("menu did not open");
  return menu;
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  vi.restoreAllMocks();
  if (app) void unmount(app);
  app = undefined;
  target.remove();
});

describe("Menu top-level placement", () => {
  it("opens an end-aligned list that runs off the left edge left-aligned to its button", async () => {
    render("end");
    const menu = await openWith(rect(-60, 40, 20, 80), rect(0, 40, 0, 20));
    expect(menu.classList.contains("top-flip-x")).toBe(true);
    expect(menu.style.left).toBe("");
  });

  it("opens a start-aligned list that runs off the right edge right-aligned to its button", async () => {
    render("start");
    const menu = await openWith(
      rect(window.innerWidth - 10, window.innerWidth + 90, 20, 80),
      rect(window.innerWidth - 10, window.innerWidth + 20, 0, 20),
    );
    expect(menu.classList.contains("top-flip-x")).toBe(true);
  });

  it("opens a top-level list that runs off the bottom upward", async () => {
    render("end");
    const menu = await openWith(
      rect(200, 300, window.innerHeight - 10, window.innerHeight + 90),
      rect(260, 300, window.innerHeight - 30, window.innerHeight - 10),
    );
    expect(menu.classList.contains("top-flip-y")).toBe(true);
    expect(menu.classList.contains("top-flip-x")).toBe(false);
  });

  it("pins a list wider than the viewport to the viewport's left edge", async () => {
    render("end");
    const menu = await openWith(rect(-500, window.innerWidth + 500, 20, 80), rect(100, 140, 0, 20));
    expect(menu.classList.contains("top-flip-x")).toBe(false);
    expect(menu.style.left).toBe("-100px");
    expect(menu.style.right).toBe("auto");
  });

  it("does not flip a list that fits", async () => {
    render("end");
    const menu = await openWith(rect(100, 200, 20, 80), rect(160, 200, 0, 20));
    expect(menu.classList.contains("top-flip-x")).toBe(false);
    expect(menu.classList.contains("top-flip-y")).toBe(false);
    expect(menu.hasAttribute("style")).toBe(false);
  });

  it("resets the placement when the menu closes and opens again", async () => {
    render("end");
    const menu = await openWith(rect(-60, 40, 20, 80), rect(0, 40, 0, 20));
    expect(menu.classList.contains("top-flip-x")).toBe(true);
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await tick();
    flushSync();
    expect(target.querySelector('[role="menu"]')).toBeNull();
    const again = await openWith(rect(100, 200, 20, 80), rect(160, 200, 0, 20));
    expect(again.classList.contains("top-flip-x")).toBe(false);
  });
});
