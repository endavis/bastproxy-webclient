import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./frames";
import {
  PASSWORD,
  VIEW_PASSWORD,
  login,
  openWindow,
  requireEnv,
  runCommand,
  trackProblems,
} from "./proxy";

const TITLE = "Integration window";
const OTHER = "Integration menu";
const COMMAND = "#bp.bpwce2e.menuview.window";

const win = (page: Page, title = TITLE): Locator => page.getByRole("region", { name: title });

/** Send a window action the way a user would run it: through the plugin's own command. */
async function send(page: Page, action: string, value?: string): Promise<void> {
  await runCommand(
    page,
    value === undefined ? `${COMMAND} ${action}` : `${COMMAND} ${action} ${value}`,
  );
}

/** Open the window's menu, then each group in `path`. */
async function openMenu(page: Page, ...path: string[]): Promise<void> {
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  for (const label of path) {
    await page.getByRole("menuitem", { name: `${label} ▸`, exact: true }).click();
  }
}

async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error("no box");
  return rect;
}

async function layer(locator: Locator): Promise<number> {
  const raw = await locator.evaluate(
    (element) => (element as unknown as { style: { zIndex: string } }).style.zIndex,
  );
  return raw === "" ? 0 : Number(raw);
}

/** Drag the window by its title bar and return how far it moved horizontally. */
async function dragTitle(page: Page): Promise<number> {
  const before = await box(win(page));
  const title = await box(win(page).locator(".title"));
  await page.mouse.move(title.x + 20, title.y + 5);
  await page.mouse.down();
  await page.mouse.move(title.x + 160, title.y + 120, { steps: 5 });
  await page.mouse.up();
  return (await box(win(page))).x - before.x;
}

test("show, hide and toggle open, close and reopen the plugin's window", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await expect(win(page)).toHaveCount(0);
  await send(page, "show");
  await expect(win(page)).toContainText("Window header");
  await send(page, "hide");
  await expect(win(page)).toBeHidden();
  await send(page, "toggle");
  await expect(win(page)).toBeVisible();
  await send(page, "toggle");
  await expect(win(page)).toBeHidden();
  await send(page, "show");
  await expect(win(page)).toBeVisible();
  expect(problems).toEqual([]);
});

test("front and back change the window's layer against another window", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, OTHER);
  await openWindow(page, TITLE);
  const layers = async (): Promise<number[]> => [
    await layer(win(page)),
    await layer(win(page, OTHER)),
  ];
  await send(page, "back");
  await expect.poll(async () => (([a, b]) => (a ?? 0) < (b ?? 0))(await layers())).toBe(true);
  await send(page, "front");
  await expect.poll(async () => (([a, b]) => (a ?? 0) > (b ?? 0))(await layers())).toBe(true);
  expect(problems).toEqual([]);
});

test("shade folds the window and header_shade keeps its header showing", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await send(page, "show");
  await expect(win(page)).toContainText("row 1");
  await send(page, "shade");
  await expect(win(page).locator(".body")).toBeHidden();
  await send(page, "header_shade", "true");
  await expect(win(page).locator(".body")).toBeVisible();
  await expect(win(page)).toContainText("Window header");
  await expect(win(page)).not.toContainText("row 1");
  await send(page, "shade", "false");
  await expect(win(page)).toContainText("row 1");
  await send(page, "header_shade", "false");
  await send(page, "shade", "true");
  await expect(win(page).locator(".body")).toBeHidden();
  await send(page, "shade");
  await expect(win(page).locator(".body")).toBeVisible();
  expect(problems).toEqual([]);
});

test("lock stops a drag by the title bar until it is turned off", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await send(page, "show");
  await expect(win(page)).toContainText("row 1");
  await send(page, "position", "center");
  await expect
    .poll(async () => {
      const rect = await box(win(page));
      return Math.abs(rect.x + rect.width / 2 - (page.viewportSize()?.width ?? 0) / 2) < 2;
    })
    .toBe(true);
  await send(page, "lock", "true");
  await expect(win(page).locator(".title.locked")).toHaveCount(1);
  expect(await dragTitle(page)).toBe(0);
  await send(page, "lock", "false");
  await expect(win(page).locator(".title.locked")).toHaveCount(0);
  expect(await dragTitle(page)).toBeGreaterThan(50);
  expect(problems).toEqual([]);
});

test("titlebar hides the title bar and its menu stays under Windows > topic > Options", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await send(page, "show");
  await expect(win(page).locator(".title")).toHaveCount(1);
  await send(page, "titlebar", "false");
  await expect(win(page).locator(".title")).toHaveCount(0);
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: `${TITLE} ▸`, exact: true }).click();
  await page.getByRole("menuitem", { name: "Options ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Keep 2 lines" })).toBeVisible();
  await page.keyboard.press("Escape");
  await send(page, "titlebar", "true");
  await expect(win(page).locator(".title")).toHaveCount(1);
  expect(problems).toEqual([]);
});

test("tabline hides the tab bar and resize removes the resize corner", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await send(page, "show");
  await expect(win(page).getByRole("tab")).toHaveCount(3);
  await expect(win(page).locator(".corner")).toHaveCount(1);
  await send(page, "tabline", "false");
  await expect(win(page).getByRole("tab")).toHaveCount(0);
  await expect(win(page)).toContainText("row 1");
  await send(page, "tabline", "true");
  await expect(win(page).getByRole("tab")).toHaveCount(3);
  await send(page, "resize", "false");
  await expect(win(page).locator(".corner")).toHaveCount(0);
  await send(page, "resize");
  await expect(win(page).locator(".corner")).toHaveCount(1);
  expect(problems).toEqual([]);
});

test("max_lines shows only the newest lines and max_tabs only the first tabs", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await send(page, "show");
  await expect(win(page)).toContainText("row 1");
  await send(page, "max_lines", "2");
  await expect(win(page)).not.toContainText("row 3");
  await expect(win(page)).toContainText("row 4");
  await expect(win(page)).toContainText("row 5");
  await send(page, "max_lines", "0");
  await expect(win(page)).toContainText("row 1");
  await send(page, "max_tabs", "1");
  await expect(win(page).getByRole("tab")).toHaveCount(1);
  await send(page, "max_tabs", "0");
  await expect(win(page).getByRole("tab")).toHaveCount(3);
  expect(problems).toEqual([]);
});

test("position puts the window at an anchor of the page", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await send(page, "show");
  await expect(win(page)).toContainText("row 1");
  await send(page, "position", "top_left");
  await expect.poll(async () => (await box(win(page))).x).toBe(0);
  await expect.poll(async () => (await box(win(page))).y).toBe(0);
  await send(page, "position", "bottom_right");
  const size = page.viewportSize();
  if (size === null) throw new Error("no viewport");
  await expect
    .poll(async () => {
      const rect = await box(win(page));
      return [Math.round(rect.x + rect.width), Math.round(rect.y + rect.height)];
    })
    .toEqual([size.width, size.height]);
  expect(problems).toEqual([]);
});

test("the window's menu items act on the window and send no command", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  await expect(win(page)).toContainText("row 1");

  await openMenu(page, "Place");
  await page.getByRole("menuitem", { name: "Bottom right" }).click();
  await expect.poll(async () => (await box(win(page))).x).toBeGreaterThan(0);
  await openMenu(page, "Place");
  await page.getByRole("menuitem", { name: "Top left" }).click();
  await expect.poll(async () => (await box(win(page))).x).toBe(0);

  await openMenu(page);
  await page.getByRole("menuitem", { name: "Keep 2 lines" }).click();
  await expect(win(page)).not.toContainText("row 3");
  await expect(win(page)).toContainText("row 5");

  await openMenu(page);
  await page.getByRole("menuitem", { name: "Max 1 tab" }).click();
  await expect(win(page).getByRole("tab")).toHaveCount(1);

  await openMenu(page);
  await page.getByRole("menuitem", { name: "Lock on" }).click();
  await expect(win(page).locator(".title.locked")).toHaveCount(1);

  await openMenu(page);
  await page.getByRole("menuitem", { name: "Shade" }).click();
  await expect(win(page).locator(".body")).toBeHidden();
  await openMenu(page);
  await page.getByRole("menuitem", { name: "Shade" }).click();
  await expect(win(page).locator(".body")).toBeVisible();

  await openMenu(page);
  await page.getByRole("menuitem", { name: "Hide" }).click();
  await expect(win(page)).toBeHidden();
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  await send(page, "show");
  await expect(win(page)).toBeVisible();
  expect(problems).toEqual([]);
});

test("a view-only session runs the menu items and follows the owner's actions", async ({
  browser,
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, VIEW_PASSWORD);
  await expect(page.getByLabel("Command")).toBeDisabled();
  await openWindow(page, TITLE);
  await expect(win(page)).toContainText("row 1");

  await openMenu(page);
  await page.getByRole("menuitem", { name: "Keep 2 lines" }).click();
  await expect(win(page)).not.toContainText("row 3");
  await expect(win(page)).toContainText("row 5");
  await openMenu(page, "Place");
  await page.getByRole("menuitem", { name: "Top left" }).click();
  await expect.poll(async () => (await box(win(page))).x).toBe(0);
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);

  const owner = await browser.newContext({ baseURL: requireEnv("BPWC_INTEGRATION_URL") });
  try {
    const ownerPage = await owner.newPage();
    await login(ownerPage, PASSWORD);
    await send(ownerPage, "max_lines", "0");
    await expect(win(page)).toContainText("row 1");
    await send(ownerPage, "hide");
    await expect(win(page)).toBeHidden();
    await send(ownerPage, "show");
    await expect(win(page)).toBeVisible();
  } finally {
    await owner.close();
  }
  expect(problems).toEqual([]);
});

test("the cookbook's window command shows, shades and places its status window", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.window");
  const status = page.getByRole("region", { name: /Cookbook status/ });
  await expect(status).toBeVisible();
  await expect(status.locator(".body")).toBeHidden();
  const size = page.viewportSize();
  if (size === null) throw new Error("no viewport");
  await expect
    .poll(async () => Math.round((await box(status)).x + (await box(status)).width))
    .toBe(size.width);
  await expect.poll(async () => (await box(status)).y).toBe(0);
  expect(problems).toEqual([]);
});
