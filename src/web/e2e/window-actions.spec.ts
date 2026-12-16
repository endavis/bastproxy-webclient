import { expect, test, type Page, type WebSocketRoute } from "@playwright/test";

import { hello, output, snapshot, windowAction } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

const TOPICS = ["test.alpha", "test.beta"];
const line = (text: string): Record<string, unknown> => ({
  spans: [{ text, fg: null, bg: null, bold: false }],
});

const VIEW = {
  v: 1,
  type: "view",
  header: [line("HEADER")],
  body: [{ type: "text", lines: [1, 2, 3, 4, 5].map((n) => line(`row ${n}`)) }],
  menu: [
    { label: "Keep 2 lines", window_action: "max_lines", window_value: 2 },
    {
      label: "Place",
      items: [{ label: "Center", window_action: "position", window_value: "center" }],
    },
  ],
};

interface Harness {
  received: Record<string, unknown>[];
  route: () => WebSocketRoute;
  problems: string[];
}

async function start(page: Page, viewOnly = false): Promise<Harness> {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  const received: Record<string, unknown>[] = [];
  let current: WebSocketRoute | undefined;
  await page.routeWebSocket(/\/ws$/, (ws) => {
    current = ws;
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as Record<string, unknown>;
      received.push(message);
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), VIEW));
      }
    });
    ws.send(hello("9.9", TOPICS, undefined, viewOnly));
    ws.send(output("first line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("first line of output");
  if (!viewOnly) await expect(page.getByLabel("Command")).toBeFocused();
  return {
    received,
    problems,
    route: () => {
      if (current === undefined) throw new Error("no socket");
      return current;
    },
  };
}

const win = (page: Page, topic: string) => page.getByRole("region", { name: topic });

test("a window_action frame hides and shows a window, leaving the input focused", async ({
  page,
}) => {
  const harness = await start(page);
  await toggleWindow(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("row 5");
  harness.route().send(windowAction("test.alpha", "hide"));
  await expect(win(page, "test.alpha")).toBeHidden();
  harness.route().send(windowAction("test.alpha", "show"));
  await expect(win(page, "test.alpha")).toBeVisible();
  await expect(page.getByLabel("Command")).toBeFocused();
  harness.route().send(windowAction("test.alpha", "toggle"));
  await expect(win(page, "test.alpha")).toBeHidden();
  expect(harness.problems).toEqual([]);
});

test("shade and header_shade leave the header of a shaded window", async ({ page }) => {
  const harness = await start(page);
  await toggleWindow(page, "test.alpha");
  harness.route().send(windowAction("test.alpha", "shade", true));
  await expect(win(page, "test.alpha")).toContainText("row 1");
  await expect(win(page, "test.alpha").locator(".body")).toBeHidden();
  harness.route().send(windowAction("test.alpha", "header_shade", true));
  await expect(win(page, "test.alpha").locator(".body")).toBeVisible();
  await expect(win(page, "test.alpha")).toContainText("HEADER");
  await expect(win(page, "test.alpha")).not.toContainText("row 1");
  harness.route().send(windowAction("test.alpha", "shade", false));
  await expect(win(page, "test.alpha")).toContainText("row 1");
  expect(harness.problems).toEqual([]);
});

test("position moves a window to the anchor, and a locked window cannot be dragged", async ({
  page,
}) => {
  const harness = await start(page);
  await toggleWindow(page, "test.alpha");
  harness.route().send(windowAction("test.alpha", "position", "top_left"));
  await expect.poll(async () => (await win(page, "test.alpha").boundingBox())?.x).toBe(0);
  await expect.poll(async () => (await win(page, "test.alpha").boundingBox())?.y).toBe(0);
  harness.route().send(windowAction("test.alpha", "lock", true));
  await expect(win(page, "test.alpha").locator(".corner")).toHaveCount(0);
  const title = win(page, "test.alpha").locator(".title");
  const box = await title.boundingBox();
  if (box === null) throw new Error("no title bar");
  await page.mouse.move(box.x + 20, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 150);
  await page.mouse.up();
  expect((await win(page, "test.alpha").boundingBox())?.x).toBe(0);
  harness.route().send(windowAction("test.alpha", "position", "bottom_right"));
  await expect
    .poll(async () => (await win(page, "test.alpha").boundingBox())?.x)
    .toBeGreaterThan(0);
  expect(harness.problems).toEqual([]);
});

test("hiding the title bar keeps the window's Options in the Windows menu", async ({ page }) => {
  const harness = await start(page);
  await toggleWindow(page, "test.alpha");
  harness.route().send(windowAction("test.alpha", "titlebar", false));
  await expect(win(page, "test.alpha").locator(".title")).toHaveCount(0);
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "test.alpha ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Options ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Keep 2 lines" })).toBeVisible();
  await page.keyboard.press("Escape");
  harness.route().send(windowAction("test.alpha", "titlebar", true));
  await expect(win(page, "test.alpha").locator(".title")).toHaveCount(1);
  expect(harness.problems).toEqual([]);
});

test("a view's menu items run Keep 2 lines and Place > Center", async ({ page }) => {
  const harness = await start(page);
  await toggleWindow(page, "test.alpha");
  await expect(win(page, "test.alpha")).toContainText("row 1");
  await openWindowMenu(page, "test.alpha");
  await page.getByRole("menuitem", { name: "Keep 2 lines" }).click();
  await expect(win(page, "test.alpha")).not.toContainText("row 3");
  await expect(win(page, "test.alpha")).toContainText("row 4");
  await expect(win(page, "test.alpha")).toContainText("row 5");
  await expect(page.getByLabel("Command")).toBeFocused();
  await openWindowMenu(page, "test.alpha", "Place");
  await page.getByRole("menuitem", { name: "Center" }).click();
  await expect
    .poll(async () => {
      const box = await win(page, "test.alpha").boundingBox();
      const size = page.viewportSize();
      if (box === null || size === null) return Number.NaN;
      return Math.abs(box.x + box.width / 2 - size.width / 2);
    })
    .toBeLessThan(2);
  expect(harness.received.filter((message) => message["type"] === "call")).toEqual([]);
  expect(harness.problems).toEqual([]);
});

test("a view-only session still applies actions and runs the menu items", async ({ page }) => {
  const harness = await start(page, true);
  await toggleWindow(page, "test.alpha");
  harness.route().send(windowAction("test.alpha", "max_lines", 1));
  await expect(win(page, "test.alpha")).not.toContainText("row 4");
  await expect(win(page, "test.alpha")).toContainText("row 5");
  await openWindowMenu(page, "test.alpha");
  await page.getByRole("menuitem", { name: "Keep 2 lines" }).click();
  await expect(win(page, "test.alpha")).toContainText("row 4");
  expect(harness.received.filter((message) => message["type"] === "call")).toEqual([]);
  expect(harness.problems).toEqual([]);
});
