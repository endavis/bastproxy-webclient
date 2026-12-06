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
  it("renders the title as a tooltip only when given", () => {
    expect(button().hasAttribute("title")).toBe(false);
    if (app) void unmount(app);
    target.replaceChildren();
    app = mount(Menu, { target, props: { label: "M ▾", title: "Menu", items: [] } });
    flushSync();
    expect(button().getAttribute("title")).toBe("Menu");
  });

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

  it("keeps a disabled checked item reachable, announced and inert", async () => {
    renderWith([
      { label: "Info", select: pick, checked: true, disabled: true },
      { label: "Act", select: gone, checked: false },
    ]);
    await press(button(), "ArrowDown");
    expect(boxes()[0]?.getAttribute("aria-checked")).toBe("true");
    expect(boxes()[0]?.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(boxes()[0]);
    const list = target.querySelector('[role="menu"]');
    if (!list) throw new Error("no menu");
    await press(list, "ArrowDown");
    expect(document.activeElement).toBe(boxes()[1]);
    await press(list, "ArrowUp");
    expect(document.activeElement).toBe(boxes()[0]);
    await press(boxes()[0] as Element, "Enter");
    boxes()[0]?.click();
    flushSync();
    expect(pick).not.toHaveBeenCalled();
    expect(target.querySelector('[role="menu"]')).not.toBeNull();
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

describe("Menu submenus", () => {
  const pick = vi.fn();
  const other = vi.fn();
  const deep = vi.fn();
  let mounted: ReturnType<typeof mount> | undefined;
  let host: HTMLDivElement;

  function mountMenu(): void {
    mounted = mount(Menu, {
      target: host,
      props: {
        label: "Window",
        items: [
          { label: "Shade", select: other },
          {
            label: "Font",
            items: [
              {
                label: "Type",
                items: [
                  { label: "Default", select: pick },
                  { label: "Mono", select: deep, checked: true },
                  { label: "Serif", select: deep, checked: false },
                ],
              },
              { label: "Size", items: [{ label: "Larger", select: pick }] },
              { label: "Reset", select: pick },
            ],
          },
          { label: "Other", items: [{ label: "Inner", select: pick }] },
        ],
      },
    });
    flushSync();
  }

  function top(): HTMLButtonElement {
    const found = host.querySelector<HTMLButtonElement>("button[aria-haspopup]");
    if (!found) throw new Error("no menu button");
    return found;
  }

  function named(label: string): HTMLButtonElement {
    const found = [...host.querySelectorAll<HTMLButtonElement>("li > button")].find(
      (entry) => entry.textContent.trim() === label,
    );
    if (!found) throw new Error(`no entry ${label}`);
    return found;
  }

  async function settle(): Promise<void> {
    await tick();
    flushSync();
  }

  async function click(element: HTMLElement): Promise<void> {
    element.click();
    await settle();
  }

  async function key(element: Element, name: string): Promise<KeyboardEvent> {
    const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    await settle();
    return event;
  }

  async function openAll(): Promise<void> {
    await click(top());
    await click(named("Font"));
  }

  beforeEach(() => {
    pick.mockReset();
    other.mockReset();
    deep.mockReset();
    host = document.createElement("div");
    document.body.append(host);
    mountMenu();
  });

  afterEach(() => {
    if (mounted) void unmount(mounted);
    mounted = undefined;
    host.remove();
    vi.restoreAllMocks();
  });

  it("renders a group as a closed menuitem with the popup attributes", async () => {
    await click(top());
    const group = named("Font");
    expect(group.getAttribute("role")).toBe("menuitem");
    expect(group.getAttribute("aria-haspopup")).toBe("menu");
    expect(group.getAttribute("aria-expanded")).toBe("false");
    expect(group.getAttribute("aria-controls")).toBeTruthy();
    expect(host.querySelectorAll('[role="menu"]')).toHaveLength(1);
    expect(named("Shade").hasAttribute("aria-haspopup")).toBe(false);
  });

  it("opens the nested menu on click, focuses its first item and closes on a second click", async () => {
    await openAll();
    const group = named("Font");
    expect(group.getAttribute("aria-expanded")).toBe("true");
    const nested = host.querySelector(`[id="${group.getAttribute("aria-controls") ?? ""}"]`);
    expect(nested?.getAttribute("role")).toBe("menu");
    expect(nested?.getAttribute("aria-labelledby")).toBe(group.id);
    expect(nested?.parentElement?.tagName).toBe("LI");
    expect(document.activeElement).toBe(named("Type"));
    await click(group);
    expect(group.getAttribute("aria-expanded")).toBe("false");
    expect(host.querySelectorAll('[role="menu"]')).toHaveLength(1);
  });

  it("opens with ArrowRight, Enter and Space, preventing the default", async () => {
    for (const name of ["ArrowRight", "Enter", " "]) {
      await click(top());
      named("Font").focus();
      const event = await key(named("Font"), name);
      expect(event.defaultPrevented).toBe(true);
      expect(named("Font").getAttribute("aria-expanded")).toBe("true");
      expect(document.activeElement).toBe(named("Type"));
      await key(named("Type"), "Escape");
      await key(named("Font"), "Escape");
    }
  });

  it("moves inside the submenu with Up, Down, Home and End", async () => {
    await openAll();
    expect(document.activeElement).toBe(named("Type"));
    await key(named("Type"), "ArrowDown");
    expect(document.activeElement).toBe(named("Size"));
    await key(named("Size"), "End");
    expect(document.activeElement).toBe(named("Reset"));
    await key(named("Reset"), "ArrowDown");
    expect(document.activeElement).toBe(named("Type"));
    await key(named("Type"), "ArrowUp");
    expect(document.activeElement).toBe(named("Reset"));
    await key(named("Reset"), "Home");
    expect(document.activeElement).toBe(named("Type"));
  });

  it("closes with ArrowLeft and with Escape, refocusing the parent, and Escape at the top closes the menu", async () => {
    await openAll();
    await key(named("Type"), "ArrowLeft");
    expect(named("Font").getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(named("Font"));
    await key(named("Font"), "ArrowRight");
    const event = await key(named("Type"), "Escape");
    expect(event.defaultPrevented).toBe(true);
    expect(named("Font").getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(named("Font"));
    expect(host.querySelector('[role="menu"]')).not.toBeNull();
    await key(named("Font"), "Escape");
    expect(host.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(top());
  });

  it("ignores ArrowLeft in the top list", async () => {
    await click(top());
    named("Shade").focus();
    const event = await key(named("Shade"), "ArrowLeft");
    expect(event.defaultPrevented).toBe(false);
    expect(host.querySelector('[role="menu"]')).not.toBeNull();
  });

  it("nests two levels deep and closes one level at a time", async () => {
    await openAll();
    await click(named("Type"));
    expect(host.querySelectorAll('[role="menu"]')).toHaveLength(3);
    expect(document.activeElement).toBe(named("Default"));
    await key(named("Default"), "Escape");
    expect(host.querySelectorAll('[role="menu"]')).toHaveLength(2);
    expect(document.activeElement).toBe(named("Type"));
    expect(named("Font").getAttribute("aria-expanded")).toBe("true");
  });

  it("closes a sibling's submenu when another group opens or the focus moves off", async () => {
    await openAll();
    await click(named("Type"));
    await click(named("Size"));
    expect(named("Type").getAttribute("aria-expanded")).toBe("false");
    expect(named("Size").getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelectorAll('[role="menu"]')).toHaveLength(3);
    await key(named("Larger"), "Escape");
    await key(named("Size"), "ArrowDown");
    expect(document.activeElement).toBe(named("Reset"));
    expect(named("Size").getAttribute("aria-expanded")).toBe("false");
    await click(named("Other"));
    expect(named("Font").getAttribute("aria-expanded")).toBe("false");
    expect(named("Other").getAttribute("aria-expanded")).toBe("true");
  });

  it("runs a nested leaf once and closes the whole menu", async () => {
    await openAll();
    await click(named("Type"));
    await click(named("Default"));
    expect(pick).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="menu"]')).toBeNull();
    // Reopening starts from a clean path.
    await click(top());
    expect(host.querySelectorAll('[role="menu"]')).toHaveLength(1);
    expect(named("Font").getAttribute("aria-expanded")).toBe("false");
  });

  it("does not run anything when a group is activated", async () => {
    await openAll();
    expect(pick).not.toHaveBeenCalled();
    expect(host.querySelector('[role="menu"]')).not.toBeNull();
  });

  it("closes everything on Tab from a nested list", async () => {
    await openAll();
    await key(named("Type"), "Tab");
    expect(host.querySelector('[role="menu"]')).toBeNull();
  });

  it("keeps the menu open when the focus moves between its own lists but not outside", async () => {
    await openAll();
    named("Type").focus();
    named("Font").dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: named("Type") }),
    );
    await settle();
    expect(host.querySelectorAll('[role="menu"]')).toHaveLength(2);
    const outside = document.createElement("button");
    document.body.append(outside);
    named("Type").dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: outside }),
    );
    await settle();
    outside.remove();
    expect(host.querySelector('[role="menu"]')).toBeNull();
  });

  it("keeps aria-checked on checkable leaves inside a submenu", async () => {
    await openAll();
    await click(named("Type"));
    const boxes = [...host.querySelectorAll('[role="menuitemcheckbox"]')];
    expect(boxes.map((box) => box.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    await click(named("Serif") as HTMLElement);
    expect(deep).toHaveBeenCalledTimes(1);
  });

  it("flips a submenu that would run off the viewport, with classes only", async () => {
    await click(top());
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      right: window.innerWidth + 10,
      bottom: window.innerHeight + 10,
    } as DOMRect);
    await click(named("Font"));
    const nested = host.querySelector(
      `[id="${named("Font").getAttribute("aria-controls") ?? ""}"]`,
    );
    expect(nested?.classList.contains("flip-x")).toBe(true);
    expect(nested?.classList.contains("flip-y")).toBe(true);
    expect(host.querySelectorAll("[style]")).toHaveLength(0);
  });

  it("opens a list inside a flipped one on the same side, so it does not cover the parent", async () => {
    await click(top());
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 10,
      right: window.innerWidth + 10,
      bottom: 10,
    } as DOMRect);
    await click(named("Font"));
    await click(named("Type"));
    const inner = host.querySelector(`[id="${named("Type").getAttribute("aria-controls") ?? ""}"]`);
    expect(inner?.classList.contains("flip-x")).toBe(true);
  });

  it("opens a list inside a flipped one to the right when there is no room on the left", async () => {
    await click(top());
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
    rect.mockReturnValue({ left: 10, right: window.innerWidth + 10, bottom: 10 } as DOMRect);
    await click(named("Font"));
    rect.mockReturnValue({ left: -20, right: 100, bottom: 10 } as DOMRect);
    await click(named("Type"));
    const inner = host.querySelector(`[id="${named("Type").getAttribute("aria-controls") ?? ""}"]`);
    expect(inner?.classList.contains("flip-x")).toBe(false);
  });

  it("does not flip a submenu that fits", async () => {
    await openAll();
    const nested = host.querySelector(
      `[id="${named("Font").getAttribute("aria-controls") ?? ""}"]`,
    );
    expect(nested?.classList.contains("flip-x")).toBe(false);
    expect(nested?.classList.contains("flip-y")).toBe(false);
    expect(host.querySelectorAll("[style]")).toHaveLength(0);
  });
});

describe("Menu onopen", () => {
  let place: HTMLDivElement;
  let mounted: ReturnType<typeof mount> | undefined;

  beforeEach(() => {
    place = document.createElement("div");
    document.body.append(place);
  });

  afterEach(() => {
    if (mounted) void unmount(mounted);
    mounted = undefined;
    place.remove();
  });

  it("is called each time the menu opens, not when it closes", async () => {
    const onopen = vi.fn();
    mounted = mount(Menu, { target: place, props: { label: "Help", items: [], onopen } });
    flushSync();
    const toggle = place.querySelector<HTMLButtonElement>("button[aria-haspopup]");
    for (const expected of [1, 1, 2]) {
      toggle?.click();
      await tick();
      flushSync();
      expect(onopen).toHaveBeenCalledTimes(expected);
    }
  });
});

describe("Menu separators", () => {
  it("renders a separator before an entry that asks for one, skipped by the keyboard", async () => {
    const run = vi.fn();
    if (app) void unmount(app);
    app = mount(Menu, {
      target,
      props: {
        label: "Window",
        items: [
          { label: "One", select: first },
          { label: "Two", select: run, separatorBefore: true },
        ],
      },
    });
    flushSync();
    await press(button(), "ArrowDown");
    const separators = target.querySelectorAll('li[role="separator"]');
    expect(separators).toHaveLength(1);
    expect(separators[0]?.nextElementSibling?.textContent.trim()).toBe("Two");
    expect(separators[0]?.querySelector("button")).toBeNull();
    const list = target.querySelector('[role="menu"]');
    if (!list) throw new Error("no menu");
    await press(list, "ArrowDown");
    expect(document.activeElement?.textContent.trim()).toBe("Two");
    await press(list, "ArrowUp");
    expect(document.activeElement?.textContent.trim()).toBe("One");
    (separators[0] as HTMLElement).click();
    flushSync();
    expect(run).not.toHaveBeenCalled();
  });
});
