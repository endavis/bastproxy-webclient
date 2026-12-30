import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import InputLine from "../terminal/InputLine.svelte";
import { measureHeight, measureTabsWidth, measureTitleWidth, measureWidth } from "./autosize";
import BadgeShell from "./testing/BadgeShell.svelte";
import { stubPointerCapture } from "./testing/pointerCapture";
import RenamableShell from "./testing/RenamableShell.svelte";
import ShrinkingShell from "./testing/ShrinkingShell.svelte";
import TabbedShell from "./testing/TabbedShell.svelte";

vi.mock("./autosize", () => ({
  measureWidth: vi.fn(),
  measureHeight: vi.fn(),
  measureTitleWidth: vi.fn(),
  measureTabsWidth: vi.fn(),
}));

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
const onmove = vi.fn();
const onshade = vi.fn();
const ontab = vi.fn();
const onclose = vi.fn();
const rect = { x: 100, y: 100, width: 300, height: 200 };

function render(extra: Record<string, unknown> = {}, names: string[] = []): void {
  app = mount(TabbedShell, {
    target,
    props: {
      title: "Test",
      name: "test.topic",
      rect,
      names,
      onmove,
      onshade,
      ontab,
      onclose,
      ...extra,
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

function tabs(): HTMLButtonElement[] {
  return [...target.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
}

function shadeButton(): HTMLButtonElement {
  const found = target.querySelector<HTMLButtonElement>(
    "button[aria-expanded]:not([aria-haspopup])",
  );
  if (!found) throw new Error("no shade button");
  return found;
}

/** The menu entries in the open lists, in document order. */
function menuEntries(): HTMLButtonElement[] {
  return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
}

function menuTexts(): string[] {
  return menuEntries().map((node) => node.textContent.trim());
}

/** Open the window menu and then each group in `path`, one level at a time. */
async function openPath(...path: string[]): Promise<void> {
  target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
  await tick();
  flushSync();
  for (const label of path) {
    entry(label).click();
    await tick();
    flushSync();
  }
}

function entry(label: string): HTMLButtonElement {
  const found = menuEntries().find((node) => node.textContent.trim() === label);
  if (!found) throw new Error(`no menu entry ${label}`);
  return found;
}

let pointerCapture: ReturnType<typeof stubPointerCapture>;

beforeEach(() => {
  pointerCapture = stubPointerCapture();
  for (const fn of [onmove, onshade, ontab, onclose]) fn.mockReset();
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

describe("WindowShell pointer capture", () => {
  function pointerdown(element: Element, pointerId: number, button = 0): void {
    const event = new MouseEvent("pointerdown", { button, bubbles: true, cancelable: true });
    element.dispatchEvent(Object.assign(event, { pointerId }));
    flushSync();
  }

  function corner(): HTMLElement {
    const found = target.querySelector<HTMLElement>(".corner");
    if (!found) throw new Error("no corner");
    return found;
  }

  it("captures the pointer that starts a move, on the title bar", () => {
    render();
    pointerdown(title(), 7);
    expect(pointerCapture.capture.mock.calls).toEqual([[7]]);
    expect(pointerCapture.capture.mock.contexts[0]).toBe(title());
  });

  it("captures the pointer that starts a resize, on the corner", () => {
    render();
    pointerdown(corner(), 8);
    expect(pointerCapture.capture.mock.calls).toEqual([[8]]);
    expect(pointerCapture.capture.mock.contexts[0]).toBe(corner());
  });

  it("captures nothing when no drag starts", () => {
    render({ locked: true });
    pointerdown(title(), 7);
    expect(pointerCapture.capture).not.toHaveBeenCalled();
  });

  it("captures nothing for another button", () => {
    render();
    pointerdown(title(), 7, 2);
    pointerdown(corner(), 8, 2);
    expect(pointerCapture.capture).not.toHaveBeenCalled();
  });
});

describe("WindowShell shading", () => {
  it("has a Shade button that uses aria-expanded, not aria-pressed, between Menu and Close", () => {
    render();
    const buttons = [...title().querySelectorAll("button")];
    expect(buttons.map((node) => node.getAttribute("aria-label"))).toEqual([
      "M: Menu for Test",
      "Shade Test",
      "Close Test",
    ]);
    expect(shadeButton().getAttribute("aria-expanded")).toBe("true");
    expect(target.querySelector("button[aria-pressed]")).toBeNull();
    expect(section().classList.contains("shaded")).toBe(false);
    expect(section().style.height).toBe("200px");
  });

  it("labels the title-bar menu button M with a Menu tooltip and keeps its accessible name", () => {
    render();
    const menu = target.querySelector<HTMLButtonElement>("button[aria-haspopup]");
    expect(menu?.textContent.trim()).toBe("M ▾");
    expect(menu?.getAttribute("title")).toBe("Menu");
    expect(menu?.getAttribute("aria-label")).toBe("M: Menu for Test");
  });

  it("calls onshade from the button and refocuses the input", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
    flushSync();
    render();
    shadeButton().click();
    await tick();
    await tick();
    expect(onshade).toHaveBeenCalledWith(true);
    expect(document.activeElement).toBe(host.querySelector("input"));
    void unmount(line);
    host.remove();
  });

  it("is shaded: no height of its own, restore label, aria-expanded false", () => {
    render({ shaded: true });
    expect(section().classList.contains("shaded")).toBe(true);
    expect(section().style.height).toBe("");
    expect(section().style.width).toBe("300px");
    expect(shadeButton().getAttribute("aria-label")).toBe("Restore Test");
    expect(shadeButton().getAttribute("aria-expanded")).toBe("false");
    shadeButton().click();
    expect(onshade).toHaveBeenCalledWith(false);
  });

  it("has no Shade menu item; the title-bar button still shades", async () => {
    render({ onfont: vi.fn() });
    await openPath();
    expect(menuTexts()).toEqual(["Appearance", "Copy text"]);
    shadeButton().click();
    expect(onshade).toHaveBeenCalledWith(true);
  });

  it("applies the font to the body only, through the CSSOM", () => {
    render({ fontFamily: "sans", fontSize: 120 });
    const body = target.querySelector<HTMLElement>(".body");
    expect(body?.style.getPropertyValue("font-family")).toBe("var(--font-interface)");
    expect(body?.style.getPropertyValue("font-size")).toBe("120%");
    expect(section().style.getPropertyValue("font-family")).toBe("");
    expect(section().style.getPropertyValue("font-size")).toBe("");
  });

  it("leaves the body's font alone without a choice", () => {
    render();
    const body = target.querySelector<HTMLElement>(".body");
    expect(body?.style.getPropertyValue("font-family")).toBe("");
    expect(body?.style.getPropertyValue("font-size")).toBe("");
  });

  it("adds the font items to Appearance only when onfont is given", async () => {
    const onfont = vi.fn();
    render({ onfont });
    await openPath();
    expect(menuTexts()).toEqual(["Appearance", "Copy text"]);
    entry("Appearance").click();
    await tick();
    flushSync();
    expect(menuTexts()).toEqual(["Appearance", "Font", "Copy text"]);
    expect(entry("Font").getAttribute("aria-haspopup")).toBe("menu");
    entry("Font").click();
    await tick();
    flushSync();
    expect(menuTexts()).toEqual(["Appearance", "Font", "Type", "Size", "Copy text"]);
  });

  it("has no Font group without onfont", async () => {
    render({ oncolors: vi.fn() });
    await openPath("Appearance");
    expect(menuTexts()).toEqual(["Appearance", "Color", "Copy text"]);
  });

  it("has an empty menu without any handler", async () => {
    render();
    await openPath();
    expect(menuTexts()).toEqual(["Copy text"]);
  });

  it("reports a font choice through onfont and refocuses the input", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
    flushSync();
    const onfont = vi.fn();
    render({ onfont });
    await openPath("Appearance", "Font", "Size");
    entry("Larger").click();
    await tick();
    await tick();
    expect(onfont).toHaveBeenCalledWith({ fontSize: 110 });
    expect(document.activeElement).toBe(host.querySelector("input"));
    void unmount(line);
    host.remove();
  });

  it("ignores Shift+Up and Shift+Down but resizes the width with Shift+Left and Right", () => {
    render({ shaded: true });
    key("ArrowDown", true);
    key("ArrowUp", true);
    expect(onmove).not.toHaveBeenCalled();
    key("ArrowRight", true);
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, width: 310 });
  });

  it("moves with the arrows while shaded and keeps the full height in the rect", () => {
    render({ shaded: true });
    key("ArrowLeft");
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, x: 90 });
    expect(section().style.height).toBe("");
  });

  it("still resizes the height with Shift+Down when not shaded", () => {
    render();
    key("ArrowDown", true);
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, height: 210 });
  });

  it("closes while shaded", async () => {
    render({ shaded: true });
    target.querySelector<HTMLButtonElement>('button[aria-label="Close Test"]')?.click();
    await tick();
    expect(onclose).toHaveBeenCalled();
  });
});

describe("WindowShell tabs", () => {
  it("shows no tab bar and no tabpanel role without tabs or with one", () => {
    render();
    expect(target.querySelector('[role="tablist"]')).toBeNull();
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render({}, ["Only"]);
    expect(target.querySelector('[role="tablist"]')).toBeNull();
    expect(target.querySelector('[role="tabpanel"]')).toBeNull();
    expect(target.querySelector(".body")?.textContent).toContain("Section Only");
  });

  it("shows a tab bar for several tabs, the first selected, with a labelled tabpanel", () => {
    render({}, ["One", "Two", "Three"]);
    expect(tabs().map((node) => node.textContent.trim())).toEqual(["One", "Two", "Three"]);
    expect(tabs().map((node) => node.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    expect(tabs().map((node) => node.tabIndex)).toEqual([0, -1, -1]);
    const panel = target.querySelector('[role="tabpanel"]');
    expect(panel?.getAttribute("aria-labelledby")).toBe(tabs()[0]?.id);
    expect(panel?.textContent).toContain("Section One");
    expect(panel?.textContent).not.toContain("Section Two");
  });

  it("shows the saved tab, and the first when the saved one is gone", () => {
    render({ activeTab: "Two" }, ["One", "Two"]);
    expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section Two");
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render({ activeTab: "Gone" }, ["One", "Two"]);
    expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section One");
  });

  it("selects a tab by click and reports it", () => {
    render({}, ["One", "Two"]);
    tabs()[1]?.click();
    flushSync();
    expect(ontab).toHaveBeenCalledWith("Two");
    expect(tabs()[1]?.getAttribute("aria-selected")).toBe("true");
    expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section Two");
  });

  it("returns focus to the input after a pointer click on a tab", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
    flushSync();
    render({}, ["One", "Two"]);
    tabs()[1]?.focus();
    expect(document.activeElement).toBe(tabs()[1]);
    tabs()[1]?.dispatchEvent(new MouseEvent("click", { detail: 1, bubbles: true }));
    await tick();
    await tick();
    expect(ontab).toHaveBeenCalledWith("Two");
    expect(document.activeElement).toBe(host.querySelector("input"));
    void unmount(line);
    host.remove();
  });

  it("keeps focus on the tab after a keyboard click and on arrow navigation", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
    flushSync();
    render({}, ["One", "Two", "Three"]);
    const second = tabs()[1];
    second?.focus();
    second?.dispatchEvent(new MouseEvent("click", { detail: 0, bubbles: true }));
    await tick();
    await tick();
    expect(ontab).toHaveBeenLastCalledWith("Two");
    expect(document.activeElement).toBe(tabs()[1]);
    tabs()[1]?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
    );
    await tick();
    await tick();
    expect(document.activeElement).toBe(tabs()[2]);
    void unmount(line);
    host.remove();
  });

  it("moves between tabs with Left, Right, Home and End, wrapping", async () => {
    render({}, ["One", "Two", "Three"]);
    const press = async (name: string): Promise<void> => {
      const focused = tabs().find((node) => node === document.activeElement) ?? tabs()[0];
      focused?.dispatchEvent(
        new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }),
      );
      await tick();
      flushSync();
    };
    tabs()[0]?.focus();
    await press("ArrowRight");
    expect(ontab).toHaveBeenLastCalledWith("Two");
    expect(document.activeElement).toBe(tabs()[1]);
    await press("End");
    expect(ontab).toHaveBeenLastCalledWith("Three");
    await press("ArrowRight");
    expect(ontab).toHaveBeenLastCalledWith("One");
    await press("ArrowLeft");
    expect(ontab).toHaveBeenLastCalledWith("Three");
    await press("Home");
    expect(ontab).toHaveBeenLastCalledWith("One");
    ontab.mockClear();
    await press("a");
    expect(ontab).not.toHaveBeenCalled();
  });

  it("does not start a drag from the tab bar", () => {
    render({}, ["One", "Two"]);
    const tab = tabs()[0] as HTMLElement;
    tab.dispatchEvent(
      new MouseEvent("pointerdown", { clientX: 150, clientY: 110, button: 0, bubbles: true }),
    );
    tab.dispatchEvent(new MouseEvent("pointermove", { clientX: 250, clientY: 210, bubbles: true }));
    tab.dispatchEvent(new MouseEvent("pointerup", { clientX: 250, clientY: 210, bubbles: true }));
    flushSync();
    expect(onmove).not.toHaveBeenCalled();
  });

  it("drops a tab when the content declares fewer", async () => {
    const props = { title: "Test", name: "t", rect, names: ["One", "Two"], onmove, onclose };
    app = mount(TabbedShell, { target, props });
    flushSync();
    expect(tabs()).toHaveLength(2);
    void unmount(app);
    app = mount(TabbedShell, { target, props: { ...props, names: ["One"] } });
    await tick();
    flushSync();
    expect(tabs()).toHaveLength(0);
  });

  describe("following a tab", () => {
    it("switches to the followed tab and reports its id", () => {
      render({ follow: { id: "Two", first: false } }, ["One", "Two"]);
      expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section Two");
      expect(tabs()[1]?.getAttribute("aria-selected")).toBe("true");
      expect(ontab).toHaveBeenCalledWith("Two");
    });

    it("ignores an id no declared tab has", () => {
      render({ follow: { id: "Gone", first: false } }, ["One", "Two"]);
      expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section One");
      expect(ontab).not.toHaveBeenCalled();
    });

    it("on first sight yields to a saved choice that names a declared tab", () => {
      render({ activeTab: "One", follow: { id: "Two", first: true } }, ["One", "Two"]);
      expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section One");
      expect(ontab).not.toHaveBeenCalled();
    });

    it("on first sight applies when the saved choice names no declared tab", () => {
      render({ activeTab: "Gone", follow: { id: "Two", first: true } }, ["One", "Two"]);
      expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section Two");
      expect(ontab).toHaveBeenCalledWith("Two");
    });

    it("on a later sight overrides a saved choice", () => {
      render({ activeTab: "One", follow: { id: "Two", first: false } }, ["One", "Two"]);
      expect(target.querySelector('[role="tabpanel"]')?.textContent).toContain("Section Two");
    });
  });

  describe("layering", () => {
    async function menuLabels(): Promise<HTMLButtonElement[]> {
      target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
      await tick();
      flushSync();
      return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
    }

    it("sets the inline z-index from the layer and leaves it unset without one", () => {
      render({ layer: 7 });
      expect(section().style.zIndex).toBe("7");
      void unmount(app as object);
      app = undefined;
      target.replaceChildren();
      render();
      expect(section().style.zIndex).toBe("");
    });

    it("asks to be raised on pointerdown and on focus", () => {
      const onraise = vi.fn();
      render({ onraise });
      section().dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      expect(onraise).toHaveBeenCalledTimes(1);
      title().dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      expect(onraise).toHaveBeenCalledTimes(2);
    });

    it("has the two menu items only with handlers, and they call them and refocus", async () => {
      const host = document.createElement("div");
      document.body.append(host);
      const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
      flushSync();
      const onraise = vi.fn();
      const onlower = vi.fn();
      render({ onraise, onlower });
      await menuLabels();
      expect(menuTexts()).toEqual(["Layer", "Copy text"]);
      entry("Layer").click();
      await tick();
      flushSync();
      expect(menuTexts()).toEqual(["Layer", "Send to front", "Send to back", "Copy text"]);
      entry("Send to back").click();
      await tick();
      await tick();
      expect(onlower).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(host.querySelector("input"));
      await openPath("Layer");
      entry("Send to front").click();
      await tick();
      expect(onraise).toHaveBeenCalled();
      void unmount(line);
      host.remove();
    });

    it("has neither item without handlers", async () => {
      render();
      const items = await menuLabels();
      expect(items.map((node) => node.textContent.trim())).toEqual(["Copy text"]);
    });
  });
});

describe("auto width", () => {
  const measure = vi.mocked(measureWidth);
  const measureTall = vi.mocked(measureHeight);
  const measureBar = vi.mocked(measureTitleWidth);
  const measureTabs = vi.mocked(measureTabsWidth);

  async function menuItems(): Promise<HTMLButtonElement[]> {
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
  }

  async function settle(): Promise<void> {
    await tick();
    await Promise.resolve();
    await tick();
    flushSync();
  }

  beforeEach(() => {
    measure.mockReset();
    measure.mockReturnValue(rect.width);
    measureTall.mockReset();
    measureTall.mockReturnValue(rect.height);
    measureBar.mockReset();
    measureBar.mockReturnValue(0);
    measureTabs.mockReset();
    measureTabs.mockReturnValue(0);
  });

  it("has no menu item without onautowidth", async () => {
    render();
    const labels = (await menuItems()).map((node) => node.textContent.trim());
    expect(labels).toEqual(["Copy text"]);
  });

  it("puts the item in the Auto group before Appearance, as a checkbox", async () => {
    render({
      onautowidth: vi.fn(),
      onautoopen: vi.fn(),
      autoOpen: true,
      onfont: vi.fn(),
      autoWidth: true,
    });
    await menuItems();
    expect(menuTexts()).toEqual(["Auto", "Appearance", "Copy text"]);
    entry("Auto").click();
    await tick();
    flushSync();
    expect(menuTexts().slice(0, 4)).toEqual(["Auto", "Auto open/hide", "Auto size", "Appearance"]);
    expect(entry("Auto size").getAttribute("role")).toBe("menuitemcheckbox");
    expect(entry("Auto size").getAttribute("aria-checked")).toBe("true");
  });

  it("calls onautoopen from Auto open/hide and refocuses the input", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
    flushSync();
    const onautoopen = vi.fn();
    render({ onautoopen, autoOpen: false });
    await menuItems();
    entry("Auto").click();
    await tick();
    flushSync();
    expect(entry("Auto open/hide").getAttribute("aria-checked")).toBe("false");
    entry("Auto open/hide").click();
    await tick();
    await tick();
    expect(onautoopen).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(host.querySelector("input"));
    void unmount(line);
    host.remove();
  });

  it("is unchecked when off", async () => {
    render({ onautowidth: vi.fn() });
    await menuItems();
    entry("Auto").click();
    await tick();
    flushSync();
    expect(entry("Auto size").getAttribute("aria-checked")).toBe("false");
  });

  it("turns on through onautowidth and refocuses the input", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
    flushSync();
    const onautowidth = vi.fn();
    render({ onautowidth });
    await menuItems();
    entry("Auto").click();
    await tick();
    flushSync();
    entry("Auto size").click();
    await tick();
    await tick();
    expect(onautowidth).toHaveBeenCalledWith(true);
    expect(document.activeElement).toBe(host.querySelector("input"));
    void unmount(line);
    host.remove();
  });

  it("sizes the section to the measured width on mount and reports it", async () => {
    measure.mockReturnValue(400);
    render({ autoWidth: true });
    expect(section().style.width).toBe("400px");
    await tick();
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 400 });
  });

  it("does not report when the width already fits", () => {
    render({ autoWidth: true });
    expect(onmove).not.toHaveBeenCalled();
  });

  it("clamps to the viewport and to the minimum width", async () => {
    measure.mockReturnValue(1500);
    render({ autoWidth: true });
    await tick();
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, x: 0, width: 1000 });
    void unmount(app as object);
    app = undefined;
    target.replaceChildren();
    measure.mockReturnValue(20);
    render({ autoWidth: true });
    await tick();
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, width: 160 });
  });

  it("measures again when the body's content changes", async () => {
    render({ autoWidth: true }, ["one", "two"]);
    measure.mockReturnValue(450);
    onmove.mockReset();
    target.querySelector(".body")?.append(document.createElement("p"));
    await settle();
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 450 });
  });

  it("takes the tab bar's width when it is the widest", async () => {
    measure.mockReturnValue(300);
    measureBar.mockReturnValue(320);
    measureTabs.mockReturnValue(480);
    render({ autoWidth: true }, ["one", "two"]);
    expect(section().style.width).toBe("480px");
    await tick();
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 480 });
  });

  it("does not measure a tab bar a window without tabs does not have", () => {
    render({ autoWidth: true }, ["one"]);
    expect(measureTabs).not.toHaveBeenCalled();
  });

  it("refits without error after the tab bar unmounts", async () => {
    const shell = mount(ShrinkingShell, {
      target,
      props: {
        title: "Test",
        name: "test.topic",
        rect,
        names: ["one", "two"],
        autoWidth: true,
        onmove,
        onclose,
      },
    });
    flushSync();
    expect(target.querySelector('[role="tablist"]')).not.toBeNull();
    const errors: unknown[] = [];
    const record = (event: ErrorEvent): void => {
      errors.push(event.error);
    };
    window.addEventListener("error", record);
    try {
      shell.setNames(["one"]);
      await settle();
      expect(target.querySelector('[role="tablist"]')).toBeNull();
      measureTabs.mockClear();
      target.querySelector(".body")?.append(document.createElement("p"));
      await settle();
    } finally {
      window.removeEventListener("error", record);
      void unmount(shell);
    }
    expect(errors).toEqual([]);
    expect(measureTabs).not.toHaveBeenCalled();
  });

  it("measures again when a tab label grows", async () => {
    render({ autoWidth: true }, ["one", "two"]);
    measureTabs.mockReturnValue(450);
    onmove.mockReset();
    const label = target.querySelector('[role="tab"] span');
    if (!label) throw new Error("no label");
    label.append(" (12)");
    await settle();
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 450 });
  });

  it("turns off on Shift with any arrow", () => {
    const onautowidth = vi.fn();
    render({ autoWidth: true, onautowidth });
    for (const arrow of ["ArrowDown", "ArrowRight", "ArrowLeft"]) {
      onautowidth.mockReset();
      key(arrow, true);
      expect(onautowidth).toHaveBeenCalledWith(false);
    }
  });

  it("does not turn off on Shift+Up or Shift+Down while shaded", () => {
    const onautowidth = vi.fn();
    render({ autoWidth: true, shaded: true, onautowidth });
    key("ArrowUp", true);
    key("ArrowDown", true);
    expect(onautowidth).not.toHaveBeenCalled();
  });

  it("turns off when the corner changes the width, after saving it", () => {
    const calls: string[] = [];
    const onautowidth = vi.fn(() => calls.push("off"));
    onmove.mockImplementation(() => calls.push("move"));
    render({ autoWidth: true, onautowidth });
    calls.length = 0;
    const corner = target.querySelector<HTMLElement>(".corner");
    corner?.dispatchEvent(
      new MouseEvent("pointerdown", { clientX: 400, clientY: 300, button: 0, bubbles: true }),
    );
    corner?.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 350, clientY: 300, bubbles: true }),
    );
    corner?.dispatchEvent(
      new MouseEvent("pointerup", { clientX: 350, clientY: 300, bubbles: true }),
    );
    expect(calls).toEqual(["move", "off"]);
  });

  it("turns off when a corner drag changes only the height, after saving it", () => {
    const calls: string[] = [];
    const onautowidth = vi.fn(() => calls.push("off"));
    onmove.mockImplementation(() => calls.push("move"));
    render({ autoWidth: true, onautowidth });
    calls.length = 0;
    const corner = target.querySelector<HTMLElement>(".corner");
    corner?.dispatchEvent(
      new MouseEvent("pointerdown", { clientX: 400, clientY: 300, button: 0, bubbles: true }),
    );
    corner?.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 400, clientY: 340, bubbles: true }),
    );
    corner?.dispatchEvent(
      new MouseEvent("pointerup", { clientX: 400, clientY: 340, bubbles: true }),
    );
    expect(calls).toEqual(["move", "off"]);
  });

  it("sizes the height to the measured height on mount and reports it", async () => {
    measureTall.mockReturnValue(350);
    render({ autoWidth: true });
    expect(section().style.height).toBe("350px");
    await tick();
    expect(onmove).toHaveBeenCalledWith({ ...rect, height: 350 });
  });

  it("shrinks when the content shrinks", async () => {
    measureTall.mockReturnValue(350);
    render({ autoWidth: true }, ["one", "two"]);
    measureTall.mockReturnValue(120);
    onmove.mockReset();
    target.querySelector(".body")?.append(document.createElement("p"));
    await settle();
    expect(onmove).toHaveBeenCalledWith({ ...rect, height: 120 });
  });

  it("re-fits when a details element in the body opens and closes", async () => {
    measureTall.mockReturnValue(350);
    render({ autoWidth: true });
    const details = document.createElement("details");
    target.querySelector(".body")?.append(details);
    await settle();
    measureTall.mockReturnValue(500);
    onmove.mockReset();
    details.open = true;
    await settle();
    expect(onmove).toHaveBeenCalledWith({ ...rect, height: 500 });
    measureTall.mockReturnValue(350);
    onmove.mockReset();
    details.open = false;
    await settle();
    expect(onmove).toHaveBeenCalledWith({ ...rect, height: 350 });
  });

  it("clamps the height to the viewport and the minimum, moving y up near the bottom", async () => {
    measureTall.mockReturnValue(1500);
    render({ autoWidth: true });
    await tick();
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, y: 0, height: 800 });
    void unmount(app as object);
    app = undefined;
    target.replaceChildren();
    measureTall.mockReturnValue(20);
    render({ autoWidth: true });
    await tick();
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, height: 80 });
    if (app) void unmount(app);
    app = undefined;
    target.replaceChildren();
    measureTall.mockReturnValue(750);
    render({ autoWidth: true });
    await tick();
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, y: 50, height: 750 });
  });

  it("applies the width before measuring the height", () => {
    measure.mockReturnValue(400);
    let seen = "";
    measureTall.mockImplementation(() => {
      seen = section().style.width;
      return rect.height;
    });
    render({ autoWidth: true });
    expect(seen).toBe("400px");
  });

  it("does not measure while shaded or when off", () => {
    render({ autoWidth: true, shaded: true });
    expect(measure).not.toHaveBeenCalled();
    expect(measureTall).not.toHaveBeenCalled();
    void unmount(app as object);
    app = undefined;
    target.replaceChildren();
    render({ autoWidth: false });
    expect(measure).not.toHaveBeenCalled();
    expect(measureTall).not.toHaveBeenCalled();
  });

  it("sizes to the title bar when it is wider than the content", async () => {
    measure.mockReturnValue(200);
    measureBar.mockReturnValue(420);
    render({ autoWidth: true });
    expect(section().style.width).toBe("420px");
    await tick();
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 420 });
  });

  it("sizes to the content when it is wider than the title bar", () => {
    measure.mockReturnValue(450);
    measureBar.mockReturnValue(220);
    render({ autoWidth: true });
    expect(section().style.width).toBe("450px");
  });

  it("measures the title bar of the section", () => {
    render({ autoWidth: true });
    expect(measureBar).toHaveBeenCalledWith(section(), title());
  });

  it("clamps a wide title bar to the viewport", async () => {
    measureBar.mockReturnValue(1500);
    render({ autoWidth: true });
    await tick();
    expect(onmove).toHaveBeenLastCalledWith({ ...rect, x: 0, width: 1000 });
  });

  it("applies the title bar width before measuring the height", () => {
    measureBar.mockReturnValue(420);
    let seen = "";
    measureTall.mockImplementation(() => {
      seen = section().style.width;
      return rect.height;
    });
    render({ autoWidth: true });
    expect(seen).toBe("420px");
  });

  it("measures again when the title changes", async () => {
    app = mount(RenamableShell, {
      target,
      props: {
        title: "Short",
        name: "test.topic",
        rect,
        names: [],
        autoWidth: true,
        onmove,
        onclose,
      },
    });
    flushSync();
    measureBar.mockReturnValue(480);
    onmove.mockReset();
    (app as unknown as { rename: (next: string) => void }).rename("A much longer title");
    await settle();
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 480 });
  });

  it("does not measure the title bar while shaded or when off", () => {
    render({ autoWidth: true, shaded: true });
    expect(measureBar).not.toHaveBeenCalled();
    void unmount(app as object);
    app = undefined;
    target.replaceChildren();
    render({ autoWidth: false });
    expect(measureBar).not.toHaveBeenCalled();
  });
});

describe("auto width, effect-driven refit", () => {
  // The effect path defers its write to the window store by a microtask (#204): a state write inside
  // an effect flush trips a Svelte bug that leaves reopened windows undrawn under live updates.
  const measure = vi.mocked(measureWidth);
  const measureTall = vi.mocked(measureHeight);
  const measureBar = vi.mocked(measureTitleWidth);
  const measureTabs = vi.mocked(measureTabsWidth);

  function rename(next: string): void {
    (app as unknown as { rename: (next: string) => void }).rename(next);
  }

  async function mountRenamable(): Promise<void> {
    measure.mockReset();
    measure.mockReturnValue(rect.width);
    measureTall.mockReset();
    measureTall.mockReturnValue(rect.height);
    measureBar.mockReset();
    measureBar.mockReturnValue(0);
    measureTabs.mockReset();
    measureTabs.mockReturnValue(0);
    app = mount(RenamableShell, {
      target,
      props: {
        title: "Short",
        name: "test.topic",
        rect,
        names: [],
        autoWidth: true,
        onmove,
        onclose,
      },
    });
    flushSync();
    await tick();
    onmove.mockReset();
  }

  it("does not call onmove synchronously, and calls it after a microtask with the rect", async () => {
    await mountRenamable();
    measureBar.mockReturnValue(480);
    rename("A much longer title");
    flushSync();
    expect(onmove).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(onmove).toHaveBeenCalledTimes(1);
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 480 });
  });

  it("does not call onmove when the window is closed before the microtask runs", async () => {
    await mountRenamable();
    measureBar.mockReturnValue(480);
    rename("A much longer title");
    flushSync();
    void unmount(app as object);
    app = undefined;
    await Promise.resolve();
    await tick();
    expect(onmove).not.toHaveBeenCalled();
  });

  it("skips a rect a newer fit replaced before the microtask ran", async () => {
    await mountRenamable();
    measureBar.mockReturnValue(480);
    rename("A much longer title");
    flushSync();
    measureBar.mockReturnValue(520);
    rename("An even longer title than the last");
    flushSync();
    expect(onmove).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(onmove).toHaveBeenCalledTimes(1);
    expect(onmove).toHaveBeenCalledWith({ ...rect, width: 520 });
  });
});

describe("WindowShell badge", () => {
  const noexp = [{ text: "NOEXP", fg: 9, bg: null, bold: true }];
  const measureBar = vi.mocked(measureTitleWidth);

  function mountBadge(extra: Record<string, unknown> = {}): void {
    app = mount(BadgeShell, {
      target,
      props: {
        title: "Test",
        name: "test.topic",
        rect,
        names: [],
        onmove,
        onclose,
        badge: noexp,
        ...extra,
      },
    });
    flushSync();
  }

  it("shows the badge between the title and the buttons, with its colour and bold", () => {
    mountBadge();
    const bar = title();
    const badge = bar.querySelector<HTMLElement>(".badge");
    expect(badge?.textContent).toBe("NOEXP");
    expect(badge?.previousElementSibling?.classList.contains("name")).toBe(true);
    expect(badge?.nextElementSibling?.classList.contains("buttons")).toBe(true);
    const chip = badge?.querySelector<HTMLElement>("span");
    expect(chip?.classList.contains("chip")).toBe(true);
    expect(chip?.classList.contains("bold")).toBe(true);
    expect(chip?.style.background).toBe("rgb(255, 0, 0)");
    expect(chip?.style.color).toBe("rgb(0, 0, 0)");
  });

  it("leaves a span with no colour as plain bold text", () => {
    mountBadge({ badge: [{ text: "PLAIN", fg: null, bg: null, bold: true }] });
    const span = title().querySelector<HTMLElement>(".badge span");
    expect(span?.classList.contains("chip")).toBe(false);
    expect(span?.classList.contains("bold")).toBe(true);
    expect(span?.style.background).toBe("");
    expect(span?.style.color).toBe("");
  });

  it("adds the badge text to the section's accessible name only", () => {
    mountBadge();
    expect(section().getAttribute("aria-label")).toBe("Test, NOEXP");
    expect(title().getAttribute("aria-label")).toBe(
      "Test window: arrows move, Shift and arrows resize, Escape returns to the input",
    );
    expect(shadeButton().getAttribute("aria-label")).toBe("Shade Test");
    expect(target.querySelector("button[aria-haspopup]")?.getAttribute("aria-label")).toBe(
      "M: Menu for Test",
    );
    expect(target.querySelector('[aria-label="Close Test"]')).not.toBeNull();
  });

  it("has no badge element and a plain name without a badge", () => {
    render();
    expect(target.querySelector(".badge")).toBeNull();
    expect(section().getAttribute("aria-label")).toBe("Test");
  });

  it("removes the badge when it becomes empty", async () => {
    mountBadge();
    (app as unknown as { rebadge: (next: unknown[]) => void }).rebadge([]);
    await tick();
    flushSync();
    expect(target.querySelector(".badge")).toBeNull();
    expect(section().getAttribute("aria-label")).toBe("Test");
  });

  it("measures again when the badge changes", async () => {
    vi.mocked(measureWidth).mockReset();
    vi.mocked(measureWidth).mockReturnValue(rect.width);
    vi.mocked(measureHeight).mockReset();
    vi.mocked(measureHeight).mockReturnValue(rect.height);
    measureBar.mockReset();
    measureBar.mockReturnValue(0);
    mountBadge({ autoWidth: true });
    const before = measureBar.mock.calls.length;
    (app as unknown as { rebadge: (next: unknown[]) => void }).rebadge([
      { text: "A MUCH LONGER BADGE", fg: null, bg: null, bold: false },
    ]);
    await tick();
    flushSync();
    expect(measureBar.mock.calls.length).toBeGreaterThan(before);
  });
});

describe("WindowShell trailing menu items", () => {
  async function labels(): Promise<string[]> {
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await tick();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].map((node) =>
      node.textContent.trim(),
    );
  }

  it("puts them before the built-in groups", async () => {
    render({
      onfont: vi.fn(),
      onautowidth: vi.fn(),
      trailing: [{ label: "Mine", select: vi.fn() }],
    });
    expect(await labels()).toEqual(["Mine", "Auto", "Appearance", "Copy text"]);
  });

  it("drops a trailing item whose label a built-in group uses", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render({
      onraise: vi.fn(),
      trailing: [
        { label: "Layer", select: vi.fn() },
        { label: "Mine", select: vi.fn() },
      ],
    });
    expect(await labels()).toEqual(["Mine", "Layer", "Copy text"]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("runs a trailing item's select and shows its checked state", async () => {
    const select = vi.fn();
    render({ trailing: [{ label: "Mine", checked: true, select }] });
    await labels();
    const item = target.querySelector<HTMLButtonElement>('[role="menuitemcheckbox"]');
    expect(item?.getAttribute("aria-checked")).toBe("true");
    item?.click();
    expect(select).toHaveBeenCalledTimes(1);
  });
});

describe("WindowShell colours and transparency", () => {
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

  function picker(): HTMLInputElement {
    const found = target.querySelector<HTMLInputElement>('input[type="color"]');
    if (!found) throw new Error("no colour input");
    return found;
  }

  async function click(label: string): Promise<void> {
    entry(label).click();
    await tick();
    flushSync();
  }

  function colorLabels(): string[] {
    return menuTexts().filter((text) => text.includes("Currently"));
  }

  it("has no Color or Transparency entry without their handlers", async () => {
    render({ onfont: vi.fn() });
    await openPath("Appearance");
    expect(menuTexts()).toEqual(["Appearance", "Font", "Copy text"]);
  });

  it("lists Color and Transparency in Appearance after Font", async () => {
    render({ onfont: vi.fn(), oncolors: vi.fn(), ontransparency: vi.fn() });
    await openPath("Appearance");
    expect(menuTexts()).toEqual(["Appearance", "Font", "Color", "Transparency", "Copy text"]);
  });

  it("renders the colour input, visually hidden but not display:none", () => {
    render({ oncolors: vi.fn() });
    expect(picker().getAttribute("aria-label")).toBe("Colour for Test");
    expect(picker().closest(".buttons")).not.toBeNull();
  });

  it("opens the picker from Choose... in the same turn as the click", async () => {
    render({ oncolors: vi.fn() });
    await openPath("Appearance", "Color");
    expect(colorLabels()[0]).toBe("Background – Currently: Default");
    await click("Background – Currently: Default");
    entry("Choose...").click();
    expect(showPicker).toHaveBeenCalledTimes(1);
    expect(picker().value).toBe("#1a1a1a");
  });

  it("starts the picker on the part's current colour", async () => {
    render({ oncolors: vi.fn(), colors: { text: "#aabbcc" } });
    await openPath("Appearance", "Color");
    await click("Text – Currently: #aabbcc");
    entry("Choose...").click();
    expect(picker().value).toBe("#aabbcc");
  });

  it("falls back to a click when the browser has no showPicker", async () => {
    Reflect.deleteProperty(HTMLInputElement.prototype, "showPicker");
    render({ oncolors: vi.fn() });
    const clicked = vi.spyOn(picker(), "click");
    await openPath("Appearance", "Color");
    await click("Background – Currently: Default");
    entry("Choose...").click();
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it("reports the chosen colour for its part and returns the focus", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const line = mount(InputLine, { target: host, props: { send: () => true, viewOnly: false } });
    flushSync();
    const oncolors = vi.fn();
    render({ oncolors });
    await openPath("Appearance", "Color");
    await click("Title bar – Currently: Default");
    entry("Choose...").click();
    picker().value = "#336699";
    picker().dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    await tick();
    expect(oncolors).toHaveBeenCalledWith({ title: "#336699" });
    expect(document.activeElement).toBe(host.querySelector("input"));
    void unmount(line);
    host.remove();
  });

  it("calls oncolors for Default, onglobalcolors and Reset", async () => {
    const oncolors = vi.fn();
    const onglobalcolors = vi.fn();
    render({ oncolors, onglobalcolors, colors: { background: "#336699" } });
    await openPath("Appearance", "Color");
    await click("Background – Currently: #336699");
    entry("Default").click();
    await tick();
    expect(oncolors).toHaveBeenLastCalledWith({ background: undefined });
    await openPath("Appearance", "Color");
    entry("Make these the global defaults").click();
    await tick();
    expect(onglobalcolors).toHaveBeenCalledTimes(1);
    await openPath("Appearance", "Color");
    entry("Reset all colours").click();
    await tick();
    expect(oncolors).toHaveBeenLastCalledWith(null);
  });

  it("leaves Make these the global defaults out without onglobalcolors", async () => {
    render({ oncolors: vi.fn() });
    await openPath("Appearance", "Color");
    expect(menuTexts()).not.toContain("Make these the global defaults");
    expect(menuTexts()).toContain("Reset all colours");
  });

  it("writes the colours to the section as custom properties", () => {
    render({ colors: { background: "#336699", title: "#ffffff", links: "#112233" } });
    const style = section().style;
    expect(style.getPropertyValue("--window-bg")).toBe("#336699");
    expect(style.getPropertyValue("--window-title-bg")).toBe("#ffffff");
    expect(style.getPropertyValue("--window-title-text")).toBe("#000000");
    expect(style.getPropertyValue("--window-link")).toBe("#112233");
    expect(style.getPropertyValue("--window-text")).toBe("");
  });

  it("fades only the background for a transparency", () => {
    render({ transparency: 50 });
    const style = section().style;
    expect(style.getPropertyValue("--window-bg")).toBe("rgba(26, 26, 26, 0.5)");
    expect(style.getPropertyValue("--window-text")).toBe("");
    expect(style.getPropertyValue("--window-title-bg")).toBe("");
  });

  it("offers Tabs for a tabbed window and not Links or Table parts without them", async () => {
    render({ oncolors: vi.fn() }, ["One", "Two"]);
    await openPath("Appearance", "Color");
    expect(colorLabels().map((text) => text.split(" – ")[0])).toEqual([
      "Background",
      "Text",
      "Border",
      "Title bar",
      "Title buttons",
      "Tabs",
    ]);
  });

  it("adds Links, Table header and Cell borders when the body gains them", async () => {
    render({ oncolors: vi.fn() });
    const body = target.querySelector<HTMLElement>(".body");
    const link = document.createElement("button");
    link.className = "link";
    body?.append(link, document.createElement("table"));
    await Promise.resolve();
    await tick();
    flushSync();
    await openPath("Appearance", "Color");
    expect(colorLabels().map((text) => text.split(" – ")[0])).toEqual([
      "Background",
      "Text",
      "Border",
      "Title bar",
      "Title buttons",
      "Links",
      "Table header",
      "Cell borders",
    ]);
  });

  it("checks the current transparency and reports a choice", async () => {
    const ontransparency = vi.fn();
    render({ ontransparency, transparency: 25 });
    await openPath("Appearance", "Transparency");
    expect(menuTexts().slice(-7)).toEqual([
      "Default",
      "Opaque",
      "10%",
      "25%",
      "50%",
      "75%",
      "Copy text",
    ]);
    expect(entry("25%").getAttribute("aria-checked")).toBe("true");
    expect(entry("Default").getAttribute("aria-checked")).toBe("false");
    entry("75%").click();
    await tick();
    expect(ontransparency).toHaveBeenCalledWith(75);
  });

  it("reports its menu through onmenu and null when it goes", async () => {
    const onmenu = vi.fn();
    render({ onmenu, onraise: vi.fn() });
    await tick();
    const first = onmenu.mock.calls.at(-1)?.[0] as { label: string }[] | null;
    expect(first?.map((item) => item.label)).toEqual(["Layer", "Copy text"]);
    void unmount(app as object);
    app = undefined;
    expect(onmenu).toHaveBeenLastCalledWith(null);
  });
});

describe("WindowShell global appearance", () => {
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

  function body(): HTMLElement {
    const found = target.querySelector<HTMLElement>(".body");
    if (!found) throw new Error("no body");
    return found;
  }

  it("paints the section with the defaults where the window has no value", () => {
    render({ defaults: { colors: { text: "#112233", border: "#445566" } } });
    expect(section().style.getPropertyValue("--window-text")).toBe("#112233");
    expect(section().style.getPropertyValue("--window-border")).toBe("#445566");
  });

  it("lets the window's own colour win over the default", () => {
    render({
      defaults: { colors: { text: "#112233", border: "#445566" } },
      colors: { text: "#aabbcc" },
    });
    expect(section().style.getPropertyValue("--window-text")).toBe("#aabbcc");
    expect(section().style.getPropertyValue("--window-border")).toBe("#445566");
  });

  it("applies the global font to the body and prefers the window's own size", () => {
    render({ defaults: { fontFamily: "courier", fontSize: 120 } });
    expect(body().style.getPropertyValue("font-family")).toContain("Courier New");
    expect(body().style.getPropertyValue("font-size")).toBe("120%");
    if (app) void unmount(app);
    app = undefined;
    render({ defaults: { fontFamily: "courier", fontSize: 120 }, fontSize: 80 });
    expect(body().style.getPropertyValue("font-size")).toBe("80%");
  });

  it("fades with the global transparency, and an own 0 is solid", () => {
    render({ defaults: { transparency: 50 } });
    expect(section().style.getPropertyValue("--window-bg")).toBe("rgba(26, 26, 26, 0.5)");
    if (app) void unmount(app);
    app = undefined;
    render({ defaults: { transparency: 50 }, transparency: 0 });
    expect(section().style.getPropertyValue("--window-bg")).toBe("");
    expect(section().style.getPropertyValue("--window-tabbar-fade")).toBe("");
  });

  it("steps Larger from the global size in the menu", async () => {
    const onfont = vi.fn();
    render({ defaults: { fontSize: 120 }, onfont });
    await openPath("Appearance", "Font", "Size");
    entry("Larger").click();
    await tick();
    expect(onfont).toHaveBeenCalledWith({ fontSize: 130 });
  });

  it("starts the colour picker on the global colour", async () => {
    render({ oncolors: vi.fn(), defaults: { colors: { text: "#aabbcc" } } });
    await openPath("Appearance", "Color");
    entry("Text – Currently: Default").click();
    await tick();
    flushSync();
    entry("Choose...").click();
    expect(target.querySelector<HTMLInputElement>('input[type="color"]')?.value).toBe("#aabbcc");
  });

  it("adds Customize... last in Appearance and calls oncustomize", async () => {
    const oncustomize = vi.fn();
    render({ onfont: vi.fn(), oncustomize });
    await openPath("Appearance");
    expect(menuTexts()).toEqual(["Appearance", "Font", "Customize...", "Copy text"]);
    entry("Customize...").click();
    await tick();
    expect(oncustomize).toHaveBeenCalledTimes(1);
  });
});

describe("pop out and filled", () => {
  it("has Pop out last in the Layer group and calls onpopout", async () => {
    const onpopout = vi.fn();
    render({ onraise: vi.fn(), onlower: vi.fn(), onpopout });
    await openPath("Layer");
    expect(menuTexts()).toEqual(["Layer", "Send to front", "Send to back", "Pop out", "Copy text"]);
    entry("Pop out").click();
    await tick();
    expect(onpopout).toHaveBeenCalledTimes(1);
  });

  it("has no Pop out without a handler", async () => {
    render({ onraise: vi.fn() });
    await openPath("Layer");
    expect(menuTexts()).toEqual(["Layer", "Send to front", "Copy text"]);
  });

  describe("filled", () => {
    it("has no inline place, shade button or corner", () => {
      render({ filled: true });
      expect(section().style.left).toBe("");
      expect(section().style.width).toBe("");
      expect(section().classList.contains("filled")).toBe(true);
      expect(target.querySelector("button[aria-expanded]:not([aria-haspopup])")).toBeNull();
      expect(target.querySelector(".corner")).toBeNull();
    });

    it("does not move or resize by keyboard or pointer", () => {
      render({ filled: true });
      key("ArrowRight");
      key("ArrowDown", true);
      for (const [type, x] of [
        ["pointerdown", 10],
        ["pointermove", 50],
        ["pointerup", 50],
      ] as const) {
        title().dispatchEvent(
          new MouseEvent(type, { clientX: x, clientY: x, button: 0, bubbles: true }),
        );
      }
      flushSync();
      expect(onmove).not.toHaveBeenCalled();
    });

    it("returns the window from the close button and from the menu", async () => {
      render({ filled: true, onpopout: vi.fn() });
      const button = target.querySelector<HTMLButtonElement>(
        'button[aria-label="Return Test to the main page"]',
      );
      expect(button).not.toBeNull();
      button?.click();
      await tick();
      expect(onclose).toHaveBeenCalledTimes(1);
      await openPath("Layer");
      expect(menuTexts()).toEqual(["Layer", "Return to main page", "Copy text"]);
      entry("Return to main page").click();
      await tick();
      expect(onclose).toHaveBeenCalledTimes(2);
    });
  });
});

describe("WindowShell copy text", () => {
  const writeText = vi.fn<(text: string) => Promise<void>>();

  beforeEach(() => {
    vi.useFakeTimers();
    writeText.mockReset();
    writeText.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "clipboard");
  });

  async function copy(): Promise<void> {
    await openPath();
    entry("Copy text").click();
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
  }

  function copied(): string {
    return target.querySelector(".window-copied")?.textContent.trim() ?? "";
  }

  it("has a menu that is exactly Copy text without any handler", async () => {
    render({}, ["One", "Two"]);
    await openPath();
    expect(menuTexts()).toEqual(["Copy text"]);
  });

  it("copies only the chosen tab's text and shows Copied for 1500 ms", async () => {
    render({ activeTab: "Two" }, ["One", "Two"]);
    await copy();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("Section Two");
    expect(copied()).toBe("Copied");
    await vi.advanceTimersByTimeAsync(1499);
    expect(copied()).toBe("Copied");
    await vi.advanceTimersByTimeAsync(1);
    flushSync();
    expect(copied()).toBe("");
  });

  it("shows the text selected in a box outside the body when the clipboard refuses", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render({}, ["One", "Two"]);
    await copy();
    const area = target.querySelector<HTMLTextAreaElement>("textarea.copy-text");
    if (!area) throw new Error("no fallback box");
    expect(area.getAttribute("aria-label")).toBe("Text to copy");
    expect(area.readOnly).toBe(true);
    expect(area.value).toBe("Section One");
    expect(area.closest(".body")).toBeNull();
    expect(document.activeElement).toBe(area);
    expect(area.value.slice(area.selectionStart, area.selectionEnd)).toBe("Section One");
    expect(copied()).toBe("");
  });

  it("removes the box on Escape", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render({}, ["One"]);
    await copy();
    const area = target.querySelector<HTMLTextAreaElement>("textarea.copy-text");
    area?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    flushSync();
    expect(target.querySelector("textarea.copy-text")).toBeNull();
  });

  it("removes the box on blur", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render({}, ["One"]);
    await copy();
    target.querySelector<HTMLTextAreaElement>("textarea.copy-text")?.blur();
    flushSync();
    expect(target.querySelector("textarea.copy-text")).toBeNull();
  });

  it("still copies from a shaded window", async () => {
    render({ shaded: true }, ["One"]);
    await copy();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("Section One");
    expect(copied()).toBe("Copied");
  });
});

describe("WindowShell window options", () => {
  function press(element: Element, type: string, x: number, y: number): void {
    element.dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }),
    );
    flushSync();
  }

  function drag(element: Element): void {
    press(element, "pointerdown", 10, 10);
    press(element, "pointermove", 60, 60);
    press(element, "pointerup", 60, 60);
  }

  describe("locked", () => {
    it("does not move by pointer or arrows, and has no corner or move cursor", () => {
      render({ locked: true });
      drag(title());
      key("ArrowRight");
      key("ArrowDown", true);
      expect(onmove).not.toHaveBeenCalled();
      expect(target.querySelector(".corner")).toBeNull();
      expect(title().classList.contains("locked")).toBe(true);
    });

    it("still moves when not locked", () => {
      render();
      key("ArrowRight");
      expect(onmove).toHaveBeenCalledTimes(1);
      expect(target.querySelector(".corner")).not.toBeNull();
    });

    it("keeps Escape working", () => {
      render({ locked: true });
      expect(key("Escape").defaultPrevented).toBe(true);
    });

    it("still fits to its content", async () => {
      vi.mocked(measureWidth).mockReturnValue(400);
      vi.mocked(measureHeight).mockReturnValue(rect.height);
      vi.mocked(measureTitleWidth).mockReturnValue(0);
      vi.mocked(measureTabsWidth).mockReturnValue(0);
      render({ locked: true, autoWidth: true });
      await tick();
      expect(onmove).toHaveBeenCalledWith({ ...rect, width: 400 });
    });
  });

  describe("resizable false", () => {
    it("ignores Shift and arrows and the corner, but plain arrows still move", () => {
      render({ resizable: false });
      expect(target.querySelector(".corner")).toBeNull();
      key("ArrowRight", true);
      expect(onmove).not.toHaveBeenCalled();
      key("ArrowRight");
      expect(onmove).toHaveBeenCalledTimes(1);
    });

    it("still drags by the title bar", () => {
      render({ resizable: false });
      drag(title());
      expect(onmove).toHaveBeenCalledTimes(1);
    });
  });

  describe("titlebar false", () => {
    it("draws no title bar but keeps the window's name and the colour picker", () => {
      render({ titlebar: false, oncolors: vi.fn() });
      expect(target.querySelector(".title")).toBeNull();
      expect(section().getAttribute("aria-label")).toBe("Test");
      const picker = target.querySelector(".picker");
      expect(picker).not.toBeNull();
      expect(picker?.parentElement).toBe(section());
    });

    it("still reports the menu items", () => {
      const reported: (readonly { label: string }[] | null)[] = [];
      render({
        titlebar: false,
        onmenu: (items: readonly { label: string }[] | null) => reported.push(items),
        trailing: [{ label: "Mine", select: vi.fn() }],
      });
      const items = reported.filter((list) => list !== null).at(-1);
      expect(items?.map((item) => item.label)).toContain("Mine");
    });

    it("shows the title bar while shaded", () => {
      render({ titlebar: false, shaded: true });
      expect(target.querySelector(".title")).not.toBeNull();
    });

    it("still fits to its content without a bar to measure", async () => {
      vi.mocked(measureWidth).mockReturnValue(400);
      vi.mocked(measureHeight).mockReturnValue(rect.height);
      vi.mocked(measureTabsWidth).mockReturnValue(0);
      vi.mocked(measureTitleWidth).mockClear();
      render({ titlebar: false, autoWidth: true });
      await tick();
      expect(onmove).toHaveBeenCalledWith({ ...rect, width: 400 });
      expect(measureTitleWidth).not.toHaveBeenCalled();
    });
  });

  describe("tabline false", () => {
    it("draws no tab bar and no tabpanel role, but still shows the active tab", () => {
      render({ tabline: false }, ["One", "Two"]);
      expect(target.querySelector('[role="tablist"]')).toBeNull();
      expect(target.querySelector('[role="tabpanel"]')).toBeNull();
      expect(target.querySelector(".body")?.getAttribute("aria-labelledby")).toBeNull();
      expect(target.querySelector(".body")?.textContent).toContain("Section One");
    });
  });

  describe("maxTabs", () => {
    it("draws the first tabs and the active one beyond them", () => {
      render({ maxTabs: 2 }, ["One", "Two", "Three", "Four"]);
      expect(tabs().map((node) => node.textContent.trim())).toEqual(["One", "Two"]);
      void unmount(app as ReturnType<typeof mount>);
      app = undefined;
      render({ maxTabs: 2, activeTab: "Four" }, ["One", "Two", "Three", "Four"]);
      expect(tabs().map((node) => node.textContent.trim())).toEqual(["One", "Two", "Four"]);
    });

    it("walks only the drawn tabs with the arrow keys", async () => {
      render({ maxTabs: 2, activeTab: "Two" }, ["One", "Two", "Three"]);
      tabs()[1]?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
      );
      await tick();
      expect(ontab).toHaveBeenLastCalledWith("One");
    });
  });

  describe("peek", () => {
    it("marks a window so a shaded one shows its body", () => {
      render({ shaded: true, peek: true });
      expect(section().classList.contains("peek")).toBe(true);
      expect(section().classList.contains("shaded")).toBe(true);
      void unmount(app as ReturnType<typeof mount>);
      app = undefined;
      render({ shaded: true });
      expect(section().classList.contains("peek")).toBe(false);
    });
  });
});
