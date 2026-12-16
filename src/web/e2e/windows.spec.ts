import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Locator, type Page, type WebSocketRoute } from "@playwright/test";

import { hello, output, snapshot, topicRemoved, update } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

interface Harness {
  received: Record<string, unknown>[];
  route: () => WebSocketRoute;
  problems: string[];
  /** What the next subscribe is answered with: the proxy's current snapshot. */
  setData: (value: unknown) => void;
}

const TOPICS = ["test.alpha", "test.beta"];
const QUEST = "test.quest";
const QUEST_HINTS = {
  [QUEST]: {
    title: "Test quest",
    fields: [
      { name: "target", label: "Target" },
      { name: "ends", label: "Time left" },
    ],
    countdown: ["ends"],
    open_on_change: true,
    empty: "No test quest",
  },
};

async function start(
  page: Page,
  options: {
    answer?: boolean;
    blockStorage?: boolean;
    hints?: Record<string, unknown>;
    data?: unknown;
    clockMs?: number;
  } = {},
): Promise<Harness> {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  if (options.clockMs !== undefined) await page.clock.install({ time: options.clockMs });
  if (options.blockStorage) {
    await page.addInitScript(`Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });`);
  }
  const received: Record<string, unknown>[] = [];
  let answer: unknown = "data" in options ? options.data : { hp: 10, items: ["a", "b"] };
  let current: WebSocketRoute | undefined;
  await page.routeWebSocket(/\/ws$/, (ws) => {
    current = ws;
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as Record<string, unknown>;
      received.push(message);
      if (message["type"] === "subscribe" && options.answer !== false) {
        ws.send(snapshot(String(message["topic"]), answer));
      }
    });
    ws.send(hello("9.9", options.hints === undefined ? TOPICS : [...TOPICS, QUEST], options.hints));
    ws.send(output("first line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(page.getByLabel("Command")).toBeFocused();
  return {
    received,
    problems,
    setData: (value: unknown) => {
      answer = value;
    },
    route: () => {
      if (current === undefined) throw new Error("no socket");
      return current;
    },
  };
}

const ofType = (harness: Harness, type: string): Record<string, unknown>[] =>
  harness.received.filter((message) => message["type"] === type);

const toggle = toggleWindow;

const win = (page: Page, topic: string) => page.getByRole("region", { name: topic });

test("opening a window subscribes, shows updates and keeps the input focused; closing unsubscribes", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("hp");
  await expect(win(page, "test.alpha")).toContainText("10");
  await expect(page.getByLabel("Command")).toBeFocused();
  const menuButton = page.getByRole("button", { name: "M: Menu for test.alpha" });
  await expect(menuButton).toHaveText("M ▾");
  await expect(menuButton).toHaveAttribute("title", "Menu");
  expect(ofType(harness, "subscribe")).toEqual([{ v: 1, type: "subscribe", topic: "test.alpha" }]);

  harness.route().send(update("test.alpha", { hp: 42 }));
  await expect(win(page, "test.alpha")).toContainText("42");

  await page.getByRole("button", { name: "Close test.alpha" }).click();
  await expect(win(page, "test.alpha")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(ofType(harness, "unsubscribe")).toEqual([
    { v: 1, type: "unsubscribe", topic: "test.alpha" },
  ]);
  expect(harness.problems).toEqual([]);
});

test("the Window menu works with the keyboard, and unchecking closes the window", async ({
  page,
}) => {
  const harness = await start(page);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Help" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "View" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Window" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Windows ▸", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitem", { name: "test.alpha ▸", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "test.beta ▸", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitemcheckbox", { name: "Enable" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(win(page, "test.beta")).toBeVisible();
  await expect(page.getByLabel("Command")).toBeFocused();

  await toggle(page, "test.beta");
  await expect(win(page, "test.beta")).toBeHidden();
  expect(ofType(harness, "unsubscribe")).toEqual([
    { v: 1, type: "unsubscribe", topic: "test.beta" },
  ]);
  expect(harness.problems).toEqual([]);
});

test("a window is dragged and resized with the mouse and stays inside the viewport", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  const before = await box.boundingBox();
  if (before === null) throw new Error("no box");

  const title = page.getByRole("group", { name: /test\.alpha window/ });
  await title.hover();
  const grip = await title.boundingBox();
  if (grip === null) throw new Error("no title");
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 - 100, grip.y + grip.height / 2 + 100, {
    steps: 5,
  });
  await page.mouse.up();
  const moved = await box.boundingBox();
  if (moved === null) throw new Error("no box");
  expect(Math.round(moved.x)).toBe(Math.round(before.x - 100));
  expect(Math.round(moved.y)).toBe(Math.round(before.y + 100));
  await expect(page.getByLabel("Command")).toBeFocused();

  // Dragging far beyond the viewport stops at its edges.
  await title.hover();
  await page.mouse.down();
  await page.mouse.move(5000, 5000, { steps: 5 });
  await page.mouse.up();
  const edge = await box.boundingBox();
  const viewport = page.viewportSize();
  if (edge === null || viewport === null) throw new Error("no box");
  expect(Math.round(edge.x + edge.width)).toBeLessThanOrEqual(viewport.width);
  expect(Math.round(edge.y + edge.height)).toBeLessThanOrEqual(viewport.height);

  const corner = box.locator(".corner");
  const cornerBox = await corner.boundingBox();
  if (cornerBox === null) throw new Error("no corner");
  await page.mouse.move(cornerBox.x + 5, cornerBox.y + 5);
  await page.mouse.down();
  await page.mouse.move(cornerBox.x - 60, cornerBox.y - 40, { steps: 5 });
  await page.mouse.up();
  const smaller = await box.boundingBox();
  if (smaller === null) throw new Error("no box");
  expect(smaller.width).toBeLessThan(edge.width);
  expect(smaller.height).toBeLessThan(edge.height);
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("a window with auto width grows when a longer row arrives, survives a reload and turns off on a manual resize", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  const openMenu = async (): Promise<void> => {
    await openWindowMenu(page, "test.alpha", "Auto");
  };
  await openMenu();
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  await expect(page.getByLabel("Command")).toBeFocused();
  const before = await box.boundingBox();
  if (before === null) throw new Error("no box");

  harness.route().send(update("test.alpha", { hp: 10, items: ["a", "x".repeat(80)] }));
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error("no viewport");
  await expect
    .poll(async () => (await box.boundingBox())?.width ?? 0)
    .toBeGreaterThan(before.width);
  const grown = await box.boundingBox();
  if (grown === null) throw new Error("no box");
  expect(grown.width).toBeLessThanOrEqual(viewport.width);
  // No wrapping: the long row is one line, and the body has no sideways scroll.
  const noScroll = await box
    .locator(".body")
    .evaluate((body) => body.scrollWidth <= body.clientWidth);
  expect(noScroll).toBe(true);

  await page.reload();
  await expect(win(page, "test.alpha")).toContainText("hp");
  await openMenu();
  await expect(
    page.getByRole("menuitemcheckbox", { name: "✓ Auto size", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // A manual resize turns it off, and the width then stays put. After the reload the window is
  // as narrow as the snapshot allows, so the resize widens it.
  const corner = win(page, "test.alpha").locator(".corner");
  const cornerBox = await corner.boundingBox();
  if (cornerBox === null) throw new Error("no corner");
  await page.mouse.move(cornerBox.x + 5, cornerBox.y + 5);
  await page.mouse.down();
  await page.mouse.move(cornerBox.x + 60, cornerBox.y, { steps: 5 });
  await page.mouse.up();
  await openMenu();
  await expect(
    page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  const resized = await win(page, "test.alpha").boundingBox();
  if (resized === null) throw new Error("no box");
  harness.route().send(update("test.alpha", { hp: 11, items: ["a", "x".repeat(120)] }));
  await expect(win(page, "test.alpha")).toContainText("11");
  const after = await win(page, "test.alpha").boundingBox();
  expect(Math.round(after?.width ?? 0)).toBe(Math.round(resized.width));
  expect(harness.problems).toEqual([]);
});

test("an auto-sized window grows when rows are added and shrinks when they go", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  await openWindowMenu(page, "test.alpha", "Auto");
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error("no viewport");
  const height = async (): Promise<number> => (await box.boundingBox())?.height ?? 0;
  const small = await height();

  const rows = (count: number): string[] => Array.from({ length: count }, (_, i) => `row ${i}`);
  harness.route().send(update("test.alpha", { hp: 10, items: rows(12) }));
  await expect.poll(height).toBeGreaterThan(small);
  const grown = await height();
  expect(grown).toBeLessThanOrEqual(viewport.height);

  harness.route().send(update("test.alpha", { hp: 10, items: rows(2) }));
  await expect.poll(height).toBeLessThan(grown);
  expect(await height()).toBeGreaterThanOrEqual(80);
  expect(harness.problems).toEqual([]);
});

test("an auto-sized window re-fits when details rows open and close", async ({ page }) => {
  const plain = { fg: null, bg: null, bold: false };
  const rows = Array.from({ length: 6 }, (_, i) => ({
    type: "details",
    summary: { spans: [{ text: `Row ${i}`, ...plain }] },
    body: [
      {
        type: "text",
        lines: [0, 1, 2].map((n) => ({ spans: [{ text: `row ${i} detail ${n}`, ...plain }] })),
      },
    ],
  }));
  const view = { v: 1, type: "view", title: "Fold", body: rows };
  const harness = await start(page, { data: view });
  await toggle(page, "test.alpha");
  const box = win(page, "Fold");
  await expect(box).toContainText("Row 0");
  await openWindowMenu(page, "Fold", "Auto");
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  const height = async (): Promise<number> => (await box.boundingBox())?.height ?? 0;
  const noOverflow = async (): Promise<boolean> =>
    box
      .locator(".body")
      .first()
      .evaluate(
        (body) => body.scrollHeight <= body.clientHeight && body.scrollWidth <= body.clientWidth,
      );
  await expect.poll(noOverflow).toBe(true);
  const collapsed = await height();

  const summaries = box.locator("details > summary");
  for (let i = 0; i < 6; i += 1) await summaries.nth(i).click();
  await expect(box.locator("details[open]")).toHaveCount(6);
  await expect.poll(height).toBeGreaterThan(collapsed);
  await expect.poll(noOverflow).toBe(true);

  for (let i = 0; i < 6; i += 1) await summaries.nth(i).click();
  await expect(box.locator("details[open]")).toHaveCount(0);
  await expect.poll(height).toBe(collapsed);
  await expect.poll(noOverflow).toBe(true);
  expect(harness.problems).toEqual([]);
});

test("an auto-sized window with a long title and short content keeps its whole title bar", async ({
  page,
}) => {
  const longTitle = "A deliberately long window title for the auto-size check";
  const harness = await start(page, {
    hints: { [QUEST]: { title: longTitle, fields: [{ name: "hp", label: "HP" }] } },
    data: { hp: 1 },
  });
  await toggle(page, longTitle);
  const box = win(page, longTitle);
  await expect(box).toContainText("HP");
  const bar = box.locator(".title");
  const barBefore = await bar.boundingBox();
  const boxBefore = await box.boundingBox();
  if (barBefore === null || boxBefore === null) throw new Error("no title bar");

  await openWindowMenu(page, longTitle, "Auto");
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  await expect(page.getByLabel("Command")).toBeFocused();

  // The title is not cut: the name shows in full.
  const name = box.locator(".name");
  await expect.poll(() => name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const barAfter = await bar.boundingBox();
  const boxAfter = await box.boundingBox();
  if (barAfter === null || boxAfter === null) throw new Error("no box");
  // The bar is one row: no taller than a button plus its padding (the default width wraps it), and
  // the window did not grow taller.
  const closeButton = await box.getByRole("button", { name: `Close ${longTitle}` }).boundingBox();
  if (closeButton === null) throw new Error("no close button");
  expect(barAfter.height).toBeLessThanOrEqual(closeButton.height + 12);
  expect(barAfter.height).toBeLessThanOrEqual(barBefore.height);
  expect(boxAfter.height).toBeLessThanOrEqual(boxBefore.height);
  // Menu, Shade and Close sit inside the title bar.
  for (const label of [`M: Menu for ${longTitle}`, `Shade ${longTitle}`, `Close ${longTitle}`]) {
    const button = await box.getByRole("button", { name: label }).boundingBox();
    if (button === null) throw new Error(`no ${label}`);
    expect(button.x).toBeGreaterThanOrEqual(barAfter.x);
    expect(button.x + button.width).toBeLessThanOrEqual(barAfter.x + barAfter.width + 1);
    expect(button.y).toBeGreaterThanOrEqual(barAfter.y);
    expect(button.y + button.height).toBeLessThanOrEqual(barAfter.y + barAfter.height + 1);
  }
  expect(harness.problems).toEqual([]);
});

test("a window moves and resizes with the keyboard, and Escape returns to the input", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  const before = await box.boundingBox();
  if (before === null) throw new Error("no box");

  const title = page.getByRole("group", { name: /test\.alpha window/ });
  await title.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const moved = await box.boundingBox();
  if (moved === null) throw new Error("no box");
  expect(Math.round(moved.x)).toBe(Math.round(before.x - 10));
  expect(Math.round(moved.y)).toBe(Math.round(before.y + 10));
  await page.keyboard.press("Shift+ArrowRight");
  const wider = await box.boundingBox();
  if (wider === null) throw new Error("no box");
  expect(Math.round(wider.width)).toBe(Math.round(before.width + 10));
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("an open window comes back after a reload with its position, and a closed one stays closed", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  await page.getByRole("group", { name: /test\.alpha window/ }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const moved = await box.boundingBox();
  if (moved === null) throw new Error("no box");
  await toggle(page, "test.beta");
  await page.getByRole("button", { name: "Close test.beta" }).click();

  await page.reload();
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(win(page, "test.alpha")).toContainText("hp");
  await expect(win(page, "test.beta")).toBeHidden();
  const restored = await win(page, "test.alpha").boundingBox();
  if (restored === null) throw new Error("no box");
  expect(Math.round(restored.x)).toBe(Math.round(moved.x));
  expect(Math.round(restored.y)).toBe(Math.round(moved.y));
  expect(harness.problems).toEqual([]);
});

test("windows still work when the browser blocks storage", async ({ page }) => {
  const harness = await start(page, { blockStorage: true });
  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("hp");
  expect(harness.problems).toEqual([]);
});

test("a removed topic closes its window", async ({ page }) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("hp");
  harness.route().send(topicRemoved("test.alpha"));
  await expect(win(page, "test.alpha")).toBeHidden();
  expect(harness.problems).toEqual([]);
});

test("a window waits for data and shows an unavailable snapshot", async ({ page }) => {
  const harness = await start(page, { answer: false });
  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("Waiting for data");
  harness.route().send(snapshot("test.alpha", null, "the source is offline"));
  await expect(win(page, "test.alpha")).toContainText("Unavailable: the source is offline");
  expect(harness.problems).toEqual([]);
});

test("a hinted window opens on an update, shows labelled fields and counts down", async ({
  page,
}) => {
  const start0 = Date.UTC(2030, 0, 1);
  const harness = await start(page, {
    hints: QUEST_HINTS,
    data: null,
    clockMs: start0,
  });
  await page.clock.pauseAt(new Date(start0 + 5000));
  await expect(win(page, "Test quest")).toBeHidden();
  expect(ofType(harness, "subscribe")).toEqual([{ v: 1, type: "subscribe", topic: QUEST }]);

  const ends = (start0 + 5000) / 1000 + 65;
  const current = { target: "a test target", ends, hidden: "nope" };
  harness.setData(current);
  harness.route().send(update(QUEST, current));
  const box = win(page, "Test quest");
  await expect(box).toBeVisible();
  await expect(box.getByText("Target", { exact: true })).toBeVisible();
  await expect(box).toContainText("a test target");
  await expect(box).not.toContainText("nope");
  await expect(box.getByText("1:05")).toBeVisible();
  await expect(page.getByLabel("Command")).toBeFocused();
  await page.clock.runFor(1000);
  await expect(box.getByText("1:04")).toBeVisible();
  expect(harness.problems).toEqual([]);
});

test("a hinted window shows its empty text for a null snapshot", async ({ page }) => {
  const harness = await start(page, { hints: QUEST_HINTS, data: null });
  await toggle(page, "Test quest");
  await expect(win(page, "Test quest")).toContainText("No test quest");
  expect(harness.problems).toEqual([]);
});

test("turning Auto off keeps a closed window closed on an update, also after a reload", async ({
  page,
}) => {
  const harness = await start(page, { hints: QUEST_HINTS, data: null });
  harness.setData({ target: "t", ends: 1 });
  harness.route().send(update(QUEST, { target: "t", ends: 1 }));
  await expect(win(page, "Test quest")).toBeVisible();
  const options = page.getByRole("button", { name: "M: Menu for Test quest" });
  const openAuto = async (): Promise<void> => {
    await options.click();
    await page.getByRole("menuitem", { name: "Auto ▸", exact: true }).click();
  };
  await openAuto();
  const auto = page.getByRole("menuitemcheckbox", { name: "Auto open/hide" });
  await expect(auto).toHaveAttribute("aria-checked", "true");
  await auto.click();
  await expect(auto).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
  await openAuto();
  await expect(auto).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(options).toBeFocused();
  await page.getByRole("button", { name: "Close Test quest" }).click();
  await expect(win(page, "Test quest")).toBeHidden();

  harness.route().send(update(QUEST, { target: "t2", ends: 1 }));
  await page.waitForTimeout(300);
  await expect(win(page, "Test quest")).toBeHidden();

  await page.reload();
  await expect(page.getByRole("log")).toContainText("first line of output");
  harness.route().send(update(QUEST, { target: "t3", ends: 1 }));
  await page.waitForTimeout(300);
  await expect(win(page, "Test quest")).toBeHidden();
  await toggle(page, "Test quest");
  await openWindowMenu(page, "Test quest", "Auto");
  await expect(page.getByRole("menuitemcheckbox", { name: "Auto open/hide" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  expect(harness.problems).toEqual([]);
});

test("a window hides when its data turns empty, reopens on new data and stays hidden after a reload", async ({
  page,
}) => {
  const harness = await start(page, { hints: QUEST_HINTS, data: null });
  harness.setData({ target: "t", ends: 1 });
  harness.route().send(update(QUEST, { target: "t", ends: 1 }));
  await expect(win(page, "Test quest")).toBeVisible();
  await expect(page.getByLabel("Command")).toBeFocused();

  harness.setData(null);
  harness.route().send(update(QUEST, null));
  await expect(win(page, "Test quest")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();

  harness.setData({ target: "t2", ends: 1 });
  harness.route().send(update(QUEST, { target: "t2", ends: 1 }));
  await expect(win(page, "Test quest")).toBeVisible();

  harness.setData(null);
  harness.route().send(update(QUEST, null));
  await expect(win(page, "Test quest")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("log")).toContainText("first line of output");
  await page.waitForTimeout(300);
  await expect(win(page, "Test quest")).toBeHidden();
  expect(harness.problems).toEqual([]);
});

test("hiding a window that held the focus returns it to the input", async ({ page }) => {
  const harness = await start(page, { hints: QUEST_HINTS, data: null });
  harness.setData({ target: "t", ends: 1 });
  harness.route().send(update(QUEST, { target: "t", ends: 1 }));
  await expect(win(page, "Test quest")).toBeVisible();
  await page.getByRole("button", { name: "Close Test quest" }).focus();
  harness.setData(null);
  harness.route().send(update(QUEST, null));
  await expect(win(page, "Test quest")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("a window shades to its titlebar, stays shaded after a reload and restores from the menu", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  const full = await box.boundingBox();
  if (full === null) throw new Error("no box");

  await page.getByRole("button", { name: "Shade test.alpha" }).click();
  await expect(page.getByRole("button", { name: "Restore test.alpha" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(page.getByLabel("Command")).toBeFocused();
  await expect(box.getByText("hp")).toBeHidden();
  const shaded = await box.boundingBox();
  if (shaded === null) throw new Error("no box");
  expect(shaded.height).toBeLessThan(full.height / 2);
  expect(Math.round(shaded.width)).toBe(Math.round(full.width));

  // The arrows still move a shaded window; Shift and Up or Down change nothing.
  await page.getByRole("group", { name: /test\.alpha window/ }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  const moved = await box.boundingBox();
  if (moved === null) throw new Error("no box");
  expect(Math.round(moved.x)).toBe(Math.round(shaded.x - 10));
  expect(Math.round(moved.height)).toBe(Math.round(shaded.height));

  await page.reload();
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(page.getByRole("button", { name: "Restore test.alpha" })).toBeVisible();
  await expect(box.getByText("hp")).toBeHidden();

  // The menu has no Shade or Restore item: the title-bar button restores the window.
  await page.getByRole("button", { name: "M: Menu for test.alpha" }).click();
  await expect(page.getByRole("menuitem", { name: /^(Shade|Restore)$/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Restore test.alpha" }).click();
  await expect(box.getByText("hp")).toBeVisible();
  await expect(page.getByLabel("Command")).toBeFocused();
  const restored = await box.boundingBox();
  if (restored === null) throw new Error("no box");
  expect(Math.round(restored.height)).toBe(Math.round(full.height));
  expect(harness.problems).toEqual([]);
});

test("a view renders with window tabs and a column width under the strict CSP", async ({
  page,
}) => {
  const full = JSON.parse(
    readFileSync(join(process.cwd(), "src", "lib", "protocol", "views", "full.json"), "utf8"),
  ) as unknown;
  const harness = await start(page, { data: full });
  await toggle(page, "test.alpha");
  const window = win(page, "Build service");
  await expect(window.getByRole("tab", { name: "Overview" })).toBeVisible();
  await expect(window.getByRole("tab", { name: "Actions" })).toBeVisible();
  await expect(window.getByRole("columnheader", { name: "Job" })).toBeVisible();
  const width = await window
    .locator("col")
    .first()
    .evaluate((element) => element.getBoundingClientRect().width);
  expect(width).toBeGreaterThan(0);
  await window.getByRole("tab", { name: "Actions" }).click();
  await expect(window.getByRole("button", { name: "show details" })).toBeVisible();
  await expect(page.getByLabel("Command")).toBeFocused();
  await page.keyboard.type("look");
  await expect(page.getByLabel("Command")).toHaveValue("look");
  expect(harness.problems).toEqual([]);
});

test("arrow keys on a focused window tab keep focus on the tabs", async ({ page }) => {
  const full = JSON.parse(
    readFileSync(join(process.cwd(), "src", "lib", "protocol", "views", "full.json"), "utf8"),
  ) as unknown;
  const harness = await start(page, { data: full });
  await toggle(page, "test.alpha");
  const window = win(page, "Build service");
  await window.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(window.getByRole("tab", { name: "Actions" })).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("a window's font is set from its menu, survives a reload and resets", async ({ page }) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  const body = box.locator(".body");
  const computed = async (): Promise<{ family: string; size: number }> =>
    body.evaluate((element) => {
      const style = element.ownerDocument.defaultView?.getComputedStyle(element);
      return { family: style?.fontFamily ?? "", size: parseFloat(style?.fontSize ?? "0") };
    });
  const before = await computed();

  await openWindowMenu(page, "test.alpha", "Appearance", "Font");
  await page.getByRole("menuitem", { name: "Type" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Sans-serif" }).click();
  await expect(page.getByLabel("Command")).toBeFocused();
  await openWindowMenu(page, "test.alpha", "Appearance", "Font");
  await page.getByRole("menuitem", { name: "Size" }).click();
  await page.getByRole("menuitem", { name: "Larger" }).click();
  const chosen = await computed();
  expect(chosen.family).not.toBe(before.family);
  expect(chosen.size).toBeGreaterThan(before.size);

  await page.reload();
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(box).toContainText("hp");
  expect(await computed()).toEqual(chosen);

  await openWindowMenu(page, "test.alpha", "Appearance", "Font");
  await page.getByRole("menuitem", { name: "Type" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Sans-serif" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByRole("menuitemcheckbox", { name: "Default" }).click();
  await openWindowMenu(page, "test.alpha", "Appearance", "Font");
  await page.getByRole("menuitem", { name: "Size" }).click();
  await page.getByRole("menuitem", { name: "Default" }).click();
  expect(await computed()).toEqual(before);
  expect(harness.problems).toEqual([]);
});

test.describe("a window's Font submenu", () => {
  test.use({ viewport: { width: 700, height: 420 } });

  test("opens inside the viewport when the window is in the bottom-right corner", async ({
    page,
  }) => {
    const harness = await start(page);
    await toggle(page, "test.alpha");
    const box = win(page, "test.alpha");
    await expect(box).toContainText("hp");
    const title = page.getByRole("group", { name: /test\.alpha window/ });
    await title.hover();
    await page.mouse.down();
    await page.mouse.move(5000, 5000, { steps: 5 });
    await page.mouse.up();

    await openWindowMenu(page, "test.alpha", "Appearance", "Font");
    await page.getByRole("menuitem", { name: "Type" }).click();
    const viewport = page.viewportSize();
    if (viewport === null) throw new Error("no viewport");
    const lists = page.getByRole("menu");
    await expect(lists).toHaveCount(4);
    for (const index of [0, 1, 2, 3]) {
      const rect = await lists.nth(index).boundingBox();
      if (rect === null) throw new Error("no list");
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height);
    }
    // The nested lists opened leftwards, since there is no room on the right.
    await expect(lists.nth(1)).toHaveClass(/flip-x/);
    await expect(page.getByRole("menuitemcheckbox", { name: "Sans-serif" })).toBeVisible();
    expect(harness.problems).toEqual([]);
  });
});

test("a window's Font submenu works with the keyboard, Enter and Space alike", async ({ page }) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("hp");
  const font = (): Locator => page.getByRole("menuitem", { name: "Font" });
  const appearance = page.getByRole("menuitem", { name: "Appearance ▸", exact: true });
  await page.getByRole("button", { name: "M: Menu for test.alpha" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Layer ▸", exact: true })).toBeFocused();
  for (
    let step = 0;
    step < 4 && !(await appearance.evaluate((e) => e === e.ownerDocument.activeElement));
    step += 1
  ) {
    await page.keyboard.press("ArrowDown");
  }
  await expect(appearance).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(font()).toBeFocused();

  for (const key of ["Enter", " ", "ArrowRight"]) {
    await page.keyboard.press(key);
    await expect(page.getByRole("menuitem", { name: "Type" })).toBeFocused();
    await expect(font()).toHaveAttribute("aria-expanded", "true");
    // Give a late keyup or click time to toggle the submenu shut again.
    await page.waitForTimeout(200);
    await expect(font()).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("menuitem", { name: "Type" })).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(font()).toBeFocused();
    await expect(font()).toHaveAttribute("aria-expanded", "false");
  }

  await page.keyboard.press(" ");
  await expect(page.getByRole("menuitem", { name: "Type" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Size" })).toBeFocused();
  await page.keyboard.press(" ");
  await expect(page.getByRole("menuitem", { name: "Larger" })).toBeFocused();
  await page.waitForTimeout(200);
  await expect(page.getByRole("menuitem", { name: "Larger" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByLabel("Command")).toBeFocused();
  const sent = harness.received.filter((message) => message["type"] === "subscribe");
  expect(sent).toHaveLength(1);
  expect(harness.problems).toEqual([]);
});

test("windows are raised on click, sent back from the menu, keep their order after a reload and stay under the menu bar", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await toggle(page, "test.beta");
  const alpha = win(page, "test.alpha");
  const beta = win(page, "test.beta");
  await expect(alpha).toContainText("hp");
  await expect(beta).toContainText("hp");

  // The topmost window's name at the middle of the area both windows cover.
  const topAtOverlap = async (): Promise<string> => {
    const a = await alpha.boundingBox();
    const b = await beta.boundingBox();
    if (a === null || b === null) throw new Error("no box");
    const left = Math.max(a.x, b.x);
    const top = Math.max(a.y, b.y);
    const right = Math.min(a.x + a.width, b.x + b.width);
    const bottom = Math.min(a.y + a.height, b.y + b.height);
    expect(right).toBeGreaterThan(left);
    expect(bottom).toBeGreaterThan(top);
    return page.locator("body").evaluate(
      (body, [x, y]) =>
        body.ownerDocument
          .elementFromPoint(x ?? 0, y ?? 0)
          ?.closest("[data-window]")
          ?.getAttribute("data-window") ?? "",
      [(left + right) / 2, (top + bottom) / 2],
    );
  };

  expect(await topAtOverlap()).toBe("test.beta");
  await alpha
    .getByRole("group", { name: /test\.alpha window/ })
    .click({ position: { x: 5, y: 5 } });
  expect(await topAtOverlap()).toBe("test.alpha");

  await openWindowMenu(page, "test.alpha", "Layer");
  await page.getByRole("menuitem", { name: "Send to back" }).click();
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(await topAtOverlap()).toBe("test.beta");

  await page.reload();
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(alpha).toContainText("hp");
  await expect(beta).toContainText("hp");
  expect(await topAtOverlap()).toBe("test.beta");

  await page.getByRole("button", { name: "Window" }).click();
  const popup = page.getByRole("menuitem", { name: "Windows ▸", exact: true });
  const box = await popup.boundingBox();
  if (box === null) throw new Error("no box");
  const hit = await page
    .locator("body")
    .evaluate(
      (body, [x, y]) =>
        body.ownerDocument.elementFromPoint(x ?? 0, y ?? 0)?.getAttribute("role") ?? "",
      [box.x + box.width / 2, box.y + box.height / 2],
    );
  expect(hit).toBe("menuitem");
  expect(harness.problems).toEqual([]);
});

const gridLine = (text: string): Record<string, unknown> => ({
  spans: [{ text, fg: null, bg: null, bold: false }],
});

const gridView = (rows: string[], center: boolean): unknown => ({
  v: 1,
  type: "view",
  title: "Grid",
  ...(center ? { center: true } : {}),
  body: [{ type: "text", lines: rows.map(gridLine) }],
});

test("a view with center is centred in its window and an unflagged one is not", async ({
  page,
}) => {
  const harness = await start(page, { data: gridView(["a#b", "ccc"], true) });
  await toggle(page, "test.alpha");
  const window = win(page, "Grid");
  await expect(window).toContainText("a#b");
  const block = window.locator(".body .block");
  const area = await window.locator(".body").boundingBox();
  const box = await block.boundingBox();
  if (area === null || box === null) throw new Error("no box");
  const left = box.x - area.x;
  const right = area.x + area.width - (box.x + box.width);
  const top = box.y - area.y;
  const bottom = area.y + area.height - (box.y + box.height);
  expect(Math.abs(left - right)).toBeLessThan(3);
  expect(Math.abs(top - bottom)).toBeLessThan(3);
  expect(left).toBeGreaterThan(20);
  expect(harness.problems).toEqual([]);
});

test("an unflagged view stays at the top left", async ({ page }) => {
  await start(page, { data: gridView(["a#b", "ccc"], false) });
  await toggle(page, "test.alpha");
  const window = win(page, "Grid");
  await expect(window).toContainText("a#b");
  await expect(window.locator(".body .block")).toHaveCount(0);
  const area = await window.locator(".body").boundingBox();
  const line = await window.getByText("a#b").boundingBox();
  if (area === null || line === null) throw new Error("no box");
  expect(line.x - area.x).toBeLessThan(20);
  expect(line.y - area.y).toBeLessThan(20);
});

test("a centred block larger than its window scrolls and starts at its middle", async ({
  page,
}) => {
  const rows = Array.from(
    { length: 80 },
    (_, row) => `${String(row).padStart(2, "0")}${"x".repeat(160)}`,
  );
  const harness = await start(page, { data: gridView(rows, true) });
  await toggle(page, "test.alpha");
  const window = win(page, "Grid");
  await expect(window).toContainText("00xxx");
  const scroll = await window.locator(".body").evaluate((element) => ({
    left: element.scrollLeft,
    top: element.scrollTop,
    maxLeft: element.scrollWidth - element.clientWidth,
    maxTop: element.scrollHeight - element.clientHeight,
  }));
  expect(scroll.maxLeft).toBeGreaterThan(0);
  expect(scroll.maxTop).toBeGreaterThan(0);
  expect(Math.abs(scroll.left - scroll.maxLeft / 2)).toBeLessThan(3);
  expect(Math.abs(scroll.top - scroll.maxTop / 2)).toBeLessThan(3);
  // The block's start edge is still reachable.
  await window.locator(".body").evaluate((element) => {
    element.scrollTo(0, 0);
  });
  await expect(window.getByText("00xxx")).toBeInViewport();
  expect(harness.problems).toEqual([]);
});

test("auto-size measures a centred block without clipping or scrolling it", async ({ page }) => {
  await start(page, { data: gridView(["a#b", "x".repeat(60)], true) });
  await toggle(page, "test.alpha");
  const window = win(page, "Grid");
  await expect(window).toContainText("a#b");
  await openWindowMenu(page, "Grid", "Auto");
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  await expect
    .poll(async () =>
      window.locator(".body").evaluate((body) => ({
        x: body.scrollWidth <= body.clientWidth,
        y: body.scrollHeight <= body.clientHeight,
      })),
    )
    .toEqual({ x: true, y: true });
  const body = await window.locator(".body").boundingBox();
  const block = await window.locator(".body .block").boundingBox();
  if (body === null || block === null) throw new Error("no box");
  expect(block.width).toBeGreaterThan(300);
  expect(body.width - block.width).toBeLessThan(40);
});

const menuView = (checked: boolean): unknown => ({
  v: 1,
  type: "view",
  title: "Menu view",
  body: [{ type: "text", lines: [gridLine("body text")] }],
  menu: [
    { label: "Auto mode", command: "demo:auto.toggle", checked },
    { label: "Reset", command: "demo:reset", args: ["now"] },
  ],
});

test("a view's menu items work from the keyboard, show the answer and follow the view", async ({
  page,
}) => {
  const harness = await start(page, { data: menuView(false) });
  await toggle(page, "test.alpha");
  const window = win(page, "Menu view");
  await expect(window).toContainText("body text");
  const menu = window.getByRole("button", { name: "M: Menu for Menu view" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const auto = page.getByRole("menuitemcheckbox", { name: "Auto mode" });
  await expect(auto).toBeFocused();
  await expect(auto).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("menuitem", { name: "Reset" })).toBeVisible();
  await page.keyboard.press("End");
  await expect(window.getByRole("menuitem", { name: "Copy text" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(auto).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Reset" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(auto).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  const sent = ofType(harness, "call")[0] ?? {};
  expect(sent["command"]).toBe("demo:auto.toggle");
  expect(sent["args"]).toBeUndefined();
  harness.route().send(
    JSON.stringify({
      v: 1,
      type: "result",
      id: sent["id"],
      ok: true,
      reply: {
        lines: [[{ text: "auto mode is on", fg: null, bg: null, bold: false }]],
        data: null,
      },
    }),
  );
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("auto mode is on");
  await expect(window.getByRole("status")).toHaveCount(0);
  await expect(page.getByLabel("Command")).toBeFocused();

  harness.route().send(update("test.alpha", menuView(true)));
  await menu.click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Auto mode" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByRole("menuitem", { name: "Reset" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(2);
  expect(ofType(harness, "call")[1]).toMatchObject({ command: "demo:reset", args: ["now"] });
  expect(harness.problems).toEqual([]);
});

const submenuView = (timeChecked: boolean): unknown => ({
  v: 1,
  type: "view",
  title: "Submenu view",
  body: [{ type: "text", lines: [gridLine("body text")] }],
  menu: [
    { label: "Reset", command: "demo:reset", args: ["now"] },
    {
      label: "Timestamps",
      items: [
        { label: "Time", command: "demo:stamp", args: ["time"], checked: timeChecked },
        {
          label: "Date and time",
          command: "demo:stamp",
          args: ["datetime"],
          checked: !timeChecked,
        },
        { label: "Stamps are on", checked: true },
      ],
    },
  ],
});

test("a view's submenu opens, marks the checked child, runs a child and follows the view", async ({
  page,
}) => {
  const harness = await start(page, { data: submenuView(true) });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Submenu view", "Timestamps");
  await expect(page.getByRole("menuitemcheckbox", { name: "✓ Time", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByRole("menuitemcheckbox", { name: "Date and time" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(page.getByRole("menuitemcheckbox", { name: "Stamps are on" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.getByRole("menuitemcheckbox", { name: "Date and time" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({ command: "demo:stamp", args: ["datetime"] });

  harness.route().send(update("test.alpha", submenuView(false)));
  await openWindowMenu(page, "Submenu view", "Timestamps");
  await expect(page.getByRole("menuitemcheckbox", { name: "Date and time" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  expect(harness.problems).toEqual([]);
});

const promptView = (): unknown => ({
  v: 1,
  type: "view",
  title: "Prompt view",
  body: [{ type: "text", lines: [gridLine("body text")] }],
  menu: [
    {
      label: "Rename",
      command: "demo:rename",
      args: ["item"],
      prompt: [
        { name: "old", label: "Old name", default: "start" },
        { name: "new", label: "New name", placeholder: "text", required: false },
      ],
    },
    {
      label: "Tools",
      items: [
        {
          label: "Find",
          command: "demo:find",
          args: ["-i"],
          prompt: [{ name: "pattern", label: "Pattern" }],
        },
      ],
    },
  ],
});

test("a view's menu item with a prompt asks first, then sends one call with the typed values", async ({
  page,
}) => {
  const harness = await start(page, { data: promptView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Prompt view");
  await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rename" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("demo:rename item");
  const old = dialog.getByLabel("Old name");
  await expect(old).toBeFocused();
  await expect(old).toHaveValue("start");
  await expect(dialog.getByLabel("New name (optional)")).toHaveAttribute("placeholder", "text");
  expect(ofType(harness, "call")).toHaveLength(0);

  await old.fill("");
  await expect(dialog.getByRole("button", { name: "OK" })).toBeDisabled();
  await old.fill("first");
  await dialog.getByLabel("New name (optional)").fill("second");
  await expect(dialog.getByRole("button", { name: "OK" })).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:rename",
    args: ["item", "first", "second"],
  });
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("a submenu child with a prompt asks first and sends its fixed args and the typed value", async ({
  page,
}) => {
  const harness = await start(page, { data: promptView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Prompt view", "Tools");
  await page.getByRole("menuitem", { name: "Find", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Find" });
  await expect(dialog.getByLabel("Pattern")).toBeFocused();
  await expect(dialog.getByRole("button", { name: "OK" })).toBeDisabled();
  await dialog.getByLabel("Pattern").fill("  needle ");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:find",
    args: ["-i", "needle"],
  });
  expect(harness.problems).toEqual([]);
});

test("cancelling a prompt, with Cancel or Escape, sends nothing and returns the focus", async ({
  page,
}) => {
  const harness = await start(page, { data: promptView() });
  await toggle(page, "test.alpha");
  const dialog = page.getByRole("dialog", { name: "Rename" });

  await openWindowMenu(page, "Prompt view");
  await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();

  await openWindowMenu(page, "Prompt view");
  await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();

  expect(ofType(harness, "call")).toHaveLength(0);
  expect(harness.problems).toEqual([]);
});

const badgeView = (badge: unknown[] | undefined, extra: Record<string, unknown> = {}): unknown => ({
  v: 1,
  type: "view",
  title: "Badge view",
  body: [{ type: "text", lines: [gridLine("body text")] }],
  ...(badge === undefined ? {} : { badge }),
  ...extra,
});

const noexp = [{ text: "NOEXP", fg: 9, bg: null, bold: true }];

test("a view's badge sits in the title bar, names the window and follows the view", async ({
  page,
}) => {
  const harness = await start(page, { data: badgeView(noexp) });
  await toggle(page, "test.alpha");
  const window = page.getByRole("region", { name: "Badge view, NOEXP", exact: true });
  await expect(window).toContainText("body text");
  const badge = window.locator(".title .badge");
  await expect(badge).toHaveText("NOEXP");
  const name = await window.locator(".title .name").boundingBox();
  const badgeBox = await badge.boundingBox();
  const menu = await window.getByRole("button", { name: "M: Menu for Badge view" }).boundingBox();
  if (name === null || badgeBox === null || menu === null) throw new Error("no box");
  expect(badgeBox.x).toBeGreaterThanOrEqual(name.x + name.width - 1);
  expect(badgeBox.x + badgeBox.width).toBeLessThanOrEqual(menu.x + 1);
  const bar = await window.locator(".title").boundingBox();
  const closeButton = await window.getByRole("button", { name: "Close Badge view" }).boundingBox();
  if (bar === null || closeButton === null) throw new Error("no bar");
  expect(bar.height).toBeLessThanOrEqual(closeButton.height + 12);

  // Auto-size keeps the badge and the title whole.
  await openWindowMenu(page, "Badge view", "Auto");
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  await expect
    .poll(() => window.locator(".name").evaluate((el) => el.scrollWidth <= el.clientWidth))
    .toBe(true);
  const barAfter = await window.locator(".title").boundingBox();
  const badgeAfter = await badge.boundingBox();
  if (barAfter === null || badgeAfter === null) throw new Error("no bar");
  expect(badgeAfter.x + badgeAfter.width).toBeLessThanOrEqual(barAfter.x + barAfter.width + 1);
  expect(barAfter.height).toBeLessThanOrEqual(closeButton.height + 12);

  harness.route().send(update("test.alpha", badgeView(undefined)));
  await expect(window.locator(".title .badge")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Badge view", exact: true })).toBeVisible();
  expect(harness.problems).toEqual([]);
});

test("a display-only menu item is announced, reachable and does nothing", async ({ page }) => {
  const harness = await start(page, {
    data: badgeView(undefined, {
      menu: [
        { label: "Greeting is Hello", checked: true },
        { label: "Reset", command: "demo:reset" },
      ],
    }),
  });
  await toggle(page, "test.alpha");
  const window = win(page, "Badge view");
  await expect(window).toContainText("body text");
  const menu = window.getByRole("button", { name: "M: Menu for Badge view" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const info = page.getByRole("menuitemcheckbox", { name: "Greeting is Hello" });
  await expect(info).toHaveAttribute("aria-disabled", "true");
  await expect(info).toHaveAttribute("aria-checked", "true");
  await expect(info).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Reset" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(info).toBeFocused();
  await page.keyboard.press("Enter");
  await info.click({ force: true });
  await expect(page.getByRole("menu")).toBeVisible();
  expect(ofType(harness, "call")).toHaveLength(0);
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

const css = (locator: Locator, property: string): Promise<string> =>
  locator.evaluate(
    (element, name) =>
      element.ownerDocument.defaultView?.getComputedStyle(element).getPropertyValue(name) ?? "",
    property,
  );

test("Options is disabled for a closed window and lists the window's own menu for an open one", async ({
  page,
}) => {
  const harness = await start(page);
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "test.alpha ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Options" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("hp");
  await openWindowMenu(page, "test.alpha");
  const own = await page
    .getByRole("menu", { name: "M: Menu for test.alpha" })
    .locator(":scope > li > button")
    .allTextContents();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "test.alpha ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Options ▸", exact: true }).click();
  const options = await page
    .getByRole("menu", { name: "Options ▸" })
    .locator(":scope > li > button")
    .allTextContents();
  expect(options).toEqual(own);
  expect(own.map((text) => text.trim())).toEqual(["Layer", "Auto", "Appearance", "Copy text"]);
  expect(harness.problems).toEqual([]);
});

test("an item run from Options acts on the window like its own menu", async ({ page }) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("hp");
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "test.alpha ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Options ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Auto ▸", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  await expect(page.getByLabel("Command")).toBeFocused();
  await openWindowMenu(page, "test.alpha", "Auto");
  await expect(
    page.getByRole("menuitemcheckbox", { name: "✓ Auto size", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  expect(harness.problems).toEqual([]);
});

test("a window's colours are chosen from the Color menu, survive a reload and clear with Default", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  const before = await css(box, "background-color");
  expect(before).toBe("rgb(26, 26, 26)");

  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await page
    .getByRole("menuitem", { name: "Background – Currently: Default ▸", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Choose..." }).click();
  await page.locator('input[type="color"]').fill("#336699");
  await expect.poll(() => css(box, "background-color")).toBe("rgb(51, 102, 153)");
  await expect(page.getByLabel("Command")).toBeFocused();

  await page.reload();
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(box).toContainText("hp");
  expect(await css(box, "background-color")).toBe("rgb(51, 102, 153)");

  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await page
    .getByRole("menuitem", { name: "Background – Currently: #336699 ▸", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Default", exact: true }).click();
  await expect.poll(() => css(box, "background-color")).toBe(before);
  expect(harness.problems).toEqual([]);
});

test("Make these the global defaults colours a second window and Reset all colours returns to the global colour", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await toggle(page, "test.beta");
  const alpha = win(page, "test.alpha");
  const beta = win(page, "test.beta");
  await expect(alpha).toContainText("hp");
  await expect(beta).toContainText("hp");

  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await page.getByRole("menuitem", { name: "Text – Currently: Default ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Choose..." }).click();
  await page.locator('section[data-window="test.alpha"] input[type="color"]').fill("#ffaa00");
  await expect.poll(() => css(alpha, "color")).toBe("rgb(255, 170, 0)");
  expect(await css(beta, "color")).toBe("rgb(229, 229, 229)");

  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await page.getByRole("menuitem", { name: "Make these the global defaults" }).click();
  await expect.poll(() => css(beta, "color")).toBe("rgb(255, 170, 0)");

  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await page.getByRole("menuitem", { name: "Text – Currently: Default ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Choose..." }).click();
  await page.locator('section[data-window="test.alpha"] input[type="color"]').fill("#00ff00");
  await expect.poll(() => css(alpha, "color")).toBe("rgb(0, 255, 0)");

  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await page.getByRole("menuitem", { name: "Reset all colours" }).click();
  await expect.poll(() => css(alpha, "color")).toBe("rgb(255, 170, 0)");
  expect(await css(beta, "color")).toBe("rgb(255, 170, 0)");
  expect(harness.problems).toEqual([]);
});

test("a 50% transparency fades the background and leaves the text colour alone", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const box = win(page, "test.alpha");
  await expect(box).toContainText("hp");
  const text = await css(box, "color");
  await openWindowMenu(page, "test.alpha", "Appearance", "Transparency");
  await page.getByRole("menuitemcheckbox", { name: "50%" }).click();
  await expect.poll(() => css(box, "background-color")).toBe("rgba(26, 26, 26, 0.5)");
  expect(await css(box, "color")).toBe(text);

  await page.reload();
  await expect(box).toContainText("hp");
  expect(await css(box, "background-color")).toBe("rgba(26, 26, 26, 0.5)");
  expect(harness.problems).toEqual([]);
});

test("the Table header and Cell borders colours show only for a window with a table", async ({
  page,
}) => {
  const full = JSON.parse(
    readFileSync(join(process.cwd(), "src", "lib", "protocol", "views", "full.json"), "utf8"),
  ) as unknown;
  const harness = await start(page, { data: full });
  await toggle(page, "test.alpha");
  const window = win(page, "Build service");
  await expect(window.getByRole("columnheader", { name: "Job" })).toBeVisible();
  await openWindowMenu(page, "Build service", "Appearance", "Color");
  await expect(page.getByRole("menuitem", { name: /^Table header/ })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /^Cell borders/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  harness.setData({ hp: 1 });
  await toggle(page, "test.beta");
  await expect(win(page, "test.beta")).toContainText("hp");
  await openWindowMenu(page, "test.beta", "Appearance", "Color");
  await expect(page.getByRole("menuitem", { name: /^Border/ })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /^Table header/ })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: /^Cell borders/ })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: /^Links/ })).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

async function openGlobalAppearance(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("menuitem", { name: "Appearance..." }).click();
  const dialog = page.getByRole("dialog", { name: "Appearance" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Scope")).toBeFocused();
  return dialog;
}

test("a global Text colour recolours open windows live, a later window and survives a reload", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await toggle(page, "test.beta");
  const alpha = win(page, "test.alpha");
  const beta = win(page, "test.beta");
  await expect(alpha).toContainText("hp");
  await expect(beta).toContainText("hp");

  const dialog = await openGlobalAppearance(page);
  await dialog.getByLabel("Text colour", { exact: true }).fill("#ffaa00");
  await expect.poll(() => css(alpha, "color")).toBe("rgb(255, 170, 0)");
  await expect.poll(() => css(beta, "color")).toBe("rgb(255, 170, 0)");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();

  await toggle(page, "test.beta");
  await expect(beta).toBeHidden();
  await toggle(page, "test.beta");
  await expect(beta).toContainText("hp");
  expect(await css(beta, "color")).toBe("rgb(255, 170, 0)");

  await page.reload();
  await expect(alpha).toContainText("hp");
  expect(await css(alpha, "color")).toBe("rgb(255, 170, 0)");
  expect(harness.problems).toEqual([]);
});

test("Cancel puts the global colour back", async ({ page }) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const alpha = win(page, "test.alpha");
  await expect(alpha).toContainText("hp");
  const dialog = await openGlobalAppearance(page);
  await dialog.getByLabel("Text colour", { exact: true }).fill("#ffaa00");
  await expect.poll(() => css(alpha, "color")).toBe("rgb(255, 170, 0)");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => css(alpha, "color")).toBe("rgb(229, 229, 229)");
  expect(
    await page.evaluate(() => localStorage.getItem("bastproxy-webclient.appearance")),
  ).toBeNull();
  expect(harness.problems).toEqual([]);
});

test("a window's own Background overrides the global one and Use global goes back", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const alpha = win(page, "test.alpha");
  await expect(alpha).toContainText("hp");
  const dialog = await openGlobalAppearance(page);
  await dialog.getByLabel("Background colour", { exact: true }).fill("#102030");
  await expect.poll(() => css(alpha, "background-color")).toBe("rgb(16, 32, 48)");
  await dialog.getByRole("button", { name: "OK" }).click();

  await openWindowMenu(page, "test.alpha", "Appearance");
  await page.getByRole("menuitem", { name: "Customize..." }).click();
  const own = page.getByRole("dialog", { name: "Appearance" });
  await expect(own.getByLabel("Scope")).toHaveValue("window:test.alpha");
  await own.getByLabel("Use global Background colour").uncheck();
  await own.getByLabel("Background colour", { exact: true }).fill("#336699");
  await expect.poll(() => css(alpha, "background-color")).toBe("rgb(51, 102, 153)");
  await own.getByLabel("Use global Background colour").check();
  await expect.poll(() => css(alpha, "background-color")).toBe("rgb(16, 32, 48)");
  await own.getByRole("button", { name: "OK" }).click();
  expect(harness.problems).toEqual([]);
});

test("Larger on a window that inherits a global 120% size gives 130%", async ({ page }) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("hp");
  const dialog = await openGlobalAppearance(page);
  await dialog.getByLabel("Font size").selectOption("120");
  await dialog.getByRole("button", { name: "OK" }).click();

  await openWindowMenu(page, "test.alpha", "Appearance", "Font", "Size");
  await page.getByRole("menuitem", { name: "Larger", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            JSON.parse(localStorage.getItem("bastproxy-webclient.window.test.alpha") ?? "{}") as {
              fontSize?: number;
            }
          ).fontSize,
      ),
    )
    .toBe(130);
  expect(harness.problems).toEqual([]);
});

test("Escape closes the Appearance dialog and returns the focus to the command line", async ({
  page,
}) => {
  const harness = await start(page);
  const dialog = await openGlobalAppearance(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("Clear all window overrides asks first, Escape dismisses only the confirmation, confirming clears and Cancel restores", async ({
  page,
}) => {
  const harness = await start(page);
  await toggle(page, "test.alpha");
  const alpha = win(page, "test.alpha");
  await expect(alpha).toContainText("hp");

  await openWindowMenu(page, "test.alpha", "Appearance");
  await page.getByRole("menuitem", { name: "Customize..." }).click();
  const own = page.getByRole("dialog", { name: "Appearance" });
  await expect(own.getByRole("button", { name: "Use global for this window" })).toBeVisible();
  await expect(own.getByRole("button", { name: "Clear all window overrides" })).toHaveCount(0);
  await own.getByLabel("Use global Text colour").uncheck();
  await own.getByLabel("Text colour", { exact: true }).fill("#00ff00");
  await expect.poll(() => css(alpha, "color")).toBe("rgb(0, 255, 0)");
  await own.getByRole("button", { name: "OK" }).click();
  await expect(own).toBeHidden();

  const dialog = await openGlobalAppearance(page);
  const clear = dialog.getByRole("button", { name: "Clear all window overrides" });
  await clear.click();
  const confirm = dialog.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  await expect(confirm.getByRole("button", { name: "Keep overrides" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(clear).toBeFocused();
  expect(await css(alpha, "color")).toBe("rgb(0, 255, 0)");

  await clear.click();
  await confirm.getByRole("button", { name: "Clear overrides" }).click();
  await expect(confirm).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect.poll(() => css(alpha, "color")).toBe("rgb(229, 229, 229)");

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => css(alpha, "color")).toBe("rgb(0, 255, 0)");
  expect(harness.problems).toEqual([]);
});

const choiceField = (): Record<string, unknown> => ({
  name: "tab",
  label: "Tab",
  choices: [
    { value: "overview", label: "Overview page" },
    { value: "actions", label: "Actions page" },
  ],
  default: "overview",
  default_selected_tab: true,
});

const choiceView = (): unknown => ({
  v: 1,
  type: "view",
  title: "Choice view",
  body: [
    {
      type: "tabs",
      tabs: [
        {
          type: "tab",
          id: "overview",
          label: "Overview",
          body: [
            {
              type: "text",
              lines: [
                {
                  spans: [
                    {
                      text: "pick here",
                      fg: null,
                      bg: null,
                      bold: false,
                      link: { command: "demo:pick", args: ["a"], prompt: [choiceField()] },
                    },
                  ],
                },
              ],
            },
          ],
        },
        { type: "tab", id: "actions", label: "Actions", body: [] },
      ],
    },
  ],
  menu: [
    { label: "Pick", command: "demo:pick", args: ["m"], prompt: [choiceField()] },
    {
      label: "Tools",
      items: [{ label: "Pick sub", command: "demo:pick", args: ["s"], prompt: [choiceField()] }],
    },
  ],
});

test("a menu item's dropdown starts on the shown tab and sends the chosen value", async ({
  page,
}) => {
  const harness = await start(page, { data: choiceView() });
  await toggle(page, "test.alpha");
  const window = win(page, "Choice view");
  await window.getByRole("tab", { name: "Actions" }).click();
  await openWindowMenu(page, "Choice view");
  await page.getByRole("menuitem", { name: "Pick", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick" });
  const select = dialog.getByLabel("Tab");
  await expect(select).toBeFocused();
  await expect(select).toHaveValue("actions");
  await expect(select.locator("option")).toHaveText(["Overview page", "Actions page"]);
  expect(ofType(harness, "call")).toHaveLength(0);
  await select.selectOption("overview");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:pick",
    args: ["m", "overview"],
  });
  expect(harness.problems).toEqual([]);
});

test("a submenu child's dropdown starts on the shown tab", async ({ page }) => {
  const harness = await start(page, { data: choiceView() });
  await toggle(page, "test.alpha");
  await win(page, "Choice view").getByRole("tab", { name: "Actions" }).click();
  await openWindowMenu(page, "Choice view", "Tools");
  await page.getByRole("menuitem", { name: "Pick sub", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick sub" });
  await expect(dialog.getByLabel("Tab")).toHaveValue("actions");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:pick",
    args: ["s", "actions"],
  });
  expect(harness.problems).toEqual([]);
});

test("a span link's dropdown starts on the tab it sits in", async ({ page }) => {
  const harness = await start(page, { data: choiceView() });
  await toggle(page, "test.alpha");
  const window = win(page, "Choice view");
  await window.getByRole("button", { name: "pick here" }).click();
  const dialog = page.getByRole("dialog", { name: "demo:pick" });
  await expect(dialog.getByLabel("Tab")).toHaveValue("overview");
  await dialog.getByLabel("Tab").selectOption("actions");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:pick",
    args: ["a", "actions"],
  });
  expect(harness.problems).toEqual([]);
});

const renameField = (): Record<string, unknown>[] => [
  {
    name: "tab",
    label: "Tab",
    choices: [
      { value: "overview", label: "Overview page", fill: "Front" },
      { value: "actions", label: "Actions page", fill: "" },
    ],
    default_selected_tab: true,
  },
  { name: "label", label: "New label", required: false, default_from: "tab" },
];

const renameView = (): unknown => ({
  v: 1,
  type: "view",
  title: "Rename view",
  body: [
    {
      type: "tabs",
      tabs: [
        { type: "tab", id: "overview", label: "Overview", body: [] },
        { type: "tab", id: "actions", label: "Actions", body: [] },
      ],
    },
  ],
  menu: [{ label: "Rename", command: "demo:rename", args: ["m"], prompt: renameField() }],
});

test("a menu item's text field starts on the shown tab's fill and follows the dropdown until typed in", async ({
  page,
}) => {
  const harness = await start(page, { data: renameView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Rename view");
  await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rename" });
  const tab = dialog.getByLabel("Tab");
  const label = dialog.getByLabel("New label (optional)");
  await expect(tab).toHaveValue("overview");
  await expect(label).toHaveValue("Front");
  await tab.selectOption("actions");
  await expect(label).toHaveValue("");
  await tab.selectOption("overview");
  await expect(label).toHaveValue("Front");
  await label.fill("mine");
  await tab.selectOption("actions");
  await expect(label).toHaveValue("mine");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:rename",
    args: ["m", "actions", "mine"],
  });
  expect(harness.problems).toEqual([]);
});

test("a menu item's text field starts on the fill of the tab that is shown", async ({ page }) => {
  const harness = await start(page, { data: renameView() });
  await toggle(page, "test.alpha");
  await win(page, "Rename view").getByRole("tab", { name: "Actions" }).click();
  await openWindowMenu(page, "Rename view");
  await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rename" });
  await expect(dialog.getByLabel("Tab")).toHaveValue("actions");
  await expect(dialog.getByLabel("New label (optional)")).toHaveValue("");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:rename",
    args: ["m", "actions"],
  });
  expect(harness.problems).toEqual([]);
});

const channelChoices = (count = 5): Record<string, unknown>[] =>
  Array.from({ length: count }, (_, index) => ({
    value: `ch${String(index)}`,
    label: `Channel ${String(index)}`,
  }));

const multiView = (count = 5): unknown => ({
  v: 1,
  type: "view",
  title: "Multi view",
  body: [
    {
      type: "text",
      lines: [
        {
          spans: [
            {
              text: "edit captures",
              fg: null,
              bg: null,
              bold: false,
              link: {
                command: "demo:captures",
                args: ["s"],
                prompt: [
                  {
                    name: "tab",
                    label: "Tab",
                    choices: [
                      {
                        value: "all",
                        label: "All tabs",
                        fill: channelChoices(count).map((c) => c["value"]),
                      },
                      { value: "none", label: "No tabs", fill: [] },
                      { value: "one", label: "One tab", fill: ["ch1"] },
                    ],
                  },
                  {
                    name: "channels",
                    label: "Channels",
                    required: false,
                    choices: channelChoices(count),
                    default_from: "tab",
                    multiple: true,
                  },
                ],
              },
            },
          ],
        },
      ],
    },
  ],
  menu: [
    {
      label: "Pick channels",
      command: "demo:channels",
      args: ["m"],
      prompt: [
        {
          name: "channels",
          label: "Channels",
          choices: channelChoices(count),
          default: ["ch0", "ch3"],
          multiple: true,
        },
      ],
    },
    {
      label: "Tools",
      items: [
        {
          label: "Pick sub",
          command: "demo:channels",
          args: ["s"],
          prompt: [
            {
              name: "channels",
              label: "Channels",
              required: false,
              choices: channelChoices(count),
              default: [],
              multiple: true,
            },
          ],
        },
      ],
    },
  ],
});

test("a menu item's checkbox list starts on its default, takes All and None, and sends the ticked values in choice order", async ({
  page,
}) => {
  const harness = await start(page, { data: multiView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Multi view");
  await page.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick channels" });
  const group = dialog.getByRole("group", { name: "Channels" });
  await expect(group.getByRole("checkbox")).toHaveCount(5);
  await expect(group.getByRole("checkbox", { name: "Channel 0" })).toBeFocused();
  await expect(group.getByRole("checkbox", { name: "Channel 0" })).toBeChecked();
  await expect(group.getByRole("checkbox", { name: "Channel 1" })).not.toBeChecked();
  await expect(group.getByRole("checkbox", { name: "Channel 3" })).toBeChecked();
  expect(ofType(harness, "call")).toHaveLength(0);

  await dialog.getByRole("button", { name: "None" }).click();
  await expect(group.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "OK" })).toBeDisabled();
  await dialog.getByRole("button", { name: "All" }).click();
  await expect(group.getByRole("checkbox", { checked: true })).toHaveCount(5);
  await group.getByRole("checkbox", { name: "Channel 2" }).uncheck();
  await group.getByRole("checkbox", { name: "Channel 0" }).uncheck();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:channels",
    args: ["m", "ch1", "ch3", "ch4"],
  });
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("a submenu child's optional checkbox list sends only its fixed args when nothing is ticked", async ({
  page,
}) => {
  const harness = await start(page, { data: multiView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Multi view", "Tools");
  await page.getByRole("menuitem", { name: "Pick sub", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick sub" });
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "OK" })).toBeEnabled();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({ command: "demo:channels", args: ["s"] });
  expect(harness.problems).toEqual([]);
});

test("a span link's checkbox list follows the source dropdown until a box is changed", async ({
  page,
}) => {
  const harness = await start(page, { data: multiView() });
  await toggle(page, "test.alpha");
  await win(page, "Multi view").getByRole("button", { name: "edit captures" }).click();
  const dialog = page.getByRole("dialog", { name: "demo:captures" });
  const ticked = dialog.getByRole("checkbox", { checked: true });
  await expect(ticked).toHaveCount(5);
  await dialog.getByLabel("Tab").selectOption("one");
  await expect(ticked).toHaveCount(1);
  await expect(dialog.getByRole("checkbox", { name: "Channel 1" })).toBeChecked();
  await dialog.getByRole("checkbox", { name: "Channel 4" }).check();
  await dialog.getByLabel("Tab").selectOption("none");
  await expect(ticked).toHaveCount(2);
  await dialog.getByLabel("Tab").selectOption("one");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:captures",
    args: ["s", "one", "ch1", "ch4"],
  });
  expect(harness.problems).toEqual([]);
});

test("cancelling a checkbox list, with Cancel or Escape, sends nothing", async ({ page }) => {
  const harness = await start(page, { data: multiView() });
  await toggle(page, "test.alpha");
  const dialog = page.getByRole("dialog", { name: "Pick channels" });
  await openWindowMenu(page, "Multi view");
  await page.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await openWindowMenu(page, "Multi view");
  await page.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(ofType(harness, "call")).toHaveLength(0);
  expect(harness.problems).toEqual([]);
});

test("a long checkbox list scrolls inside the dialog and its last box can be ticked", async ({
  page,
}) => {
  const harness = await start(page, { data: multiView(100) });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Multi view");
  await page.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick channels" });
  await expect(dialog.getByRole("checkbox")).toHaveCount(100);
  const viewport = page.viewportSize();
  const box = await dialog.boundingBox();
  if (viewport === null || box === null) throw new Error("no geometry");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  const last = dialog.getByRole("checkbox", { name: "Channel 99" });
  await last.scrollIntoViewIfNeeded();
  await last.check();
  const ok = dialog.getByRole("button", { name: "OK" });
  await expect(ok).toBeInViewport();
  await ok.click();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:channels",
    args: ["m", "ch0", "ch3", "ch99"],
  });
  expect(harness.problems).toEqual([]);
});

test("Enter on a checkbox submits the ticked values, Enter on All only ticks them", async ({
  page,
}) => {
  const harness = await start(page, { data: multiView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Multi view");
  await page.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick channels" });
  await dialog.getByRole("button", { name: "All" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(5);
  expect(ofType(harness, "call")).toHaveLength(0);
  await dialog.getByRole("checkbox", { name: "Channel 4" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    args: ["m", "ch0", "ch1", "ch2", "ch3", "ch4"],
  });
  expect(harness.problems).toEqual([]);
});

test("an open_on_first_view window opens once on the first data and stays closed after a close", async ({
  page,
}) => {
  const harness = await start(page, {
    hints: { [QUEST]: { title: "Test quest", open_on_first_view: true } },
    data: null,
  });
  await expect(win(page, "Test quest")).toBeHidden();
  harness.route().send(update(QUEST, null));
  await expect(win(page, "Test quest")).toBeHidden();

  harness.route().send(update(QUEST, { hp: 3 }));
  await expect(win(page, "Test quest")).toBeVisible();
  await expect(page.getByLabel("Command")).toBeFocused();

  await page.getByRole("button", { name: "Close Test quest" }).click();
  await expect(win(page, "Test quest")).toBeHidden();
  harness.route().send(update(QUEST, { hp: 4 }));
  await expect(win(page, "Test quest")).toBeHidden();
  expect(harness.problems).toEqual([]);
});

const colourView = (): unknown => ({
  v: 1,
  type: "view",
  title: "Colour view",
  body: [{ type: "text", lines: [gridLine("body text")] }],
  menu: [
    {
      label: "Pick a colour",
      command: "demo:colour",
      args: ["m"],
      prompt: [{ name: "colour", label: "Colour", kind: "colour", default: "@r" }],
    },
  ],
});

test("a menu item's colour picker starts on its default, moves 16 in the grid on ArrowDown, and sends the picked code", async ({
  page,
}) => {
  const harness = await start(page, { data: colourView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Colour view");
  await page.getByRole("menuitem", { name: "Pick a colour", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick a colour" });
  const group = dialog.getByRole("group", { name: "Colour" });
  await expect(group.getByRole("radio")).toHaveCount(16 + 256);
  const red = group.getByRole("radio", { name: "Red (@r)", exact: true });
  await expect(red).toBeChecked();
  await expect(red).toBeFocused();
  expect(ofType(harness, "call")).toHaveLength(0);

  const grid100 = group.getByRole("radio", { name: "Colour 100 (@x100)", exact: true });
  await grid100.click();
  await expect(grid100).toBeChecked();
  await page.keyboard.press("ArrowDown");
  const next = group.getByRole("radio", { name: "Colour 116 (@x116)", exact: true });
  await expect(next).toBeChecked();
  await expect(next).toBeFocused();
  await group.getByRole("radio", { name: "Colour 196 (@x196)", exact: true }).click();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => ofType(harness, "call").length).toBe(1);
  expect(ofType(harness, "call")[0]).toMatchObject({
    command: "demo:colour",
    args: ["m", "@x196"],
  });
  expect(harness.problems).toEqual([]);
});

test("Escape on a colour picker sends nothing", async ({ page }) => {
  const harness = await start(page, { data: colourView() });
  await toggle(page, "test.alpha");
  await openWindowMenu(page, "Colour view");
  await page.getByRole("menuitem", { name: "Pick a colour", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Pick a colour" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(ofType(harness, "call")).toHaveLength(0);
  expect(harness.problems).toEqual([]);
});
