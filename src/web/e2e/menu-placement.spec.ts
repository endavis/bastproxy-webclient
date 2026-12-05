import { expect, test, type Locator, type Page } from "@playwright/test";

import { hello, output, snapshot } from "./socket";

async function start(page: Page): Promise<void> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), { hp: 10 }));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
    ws.send(output("first line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(page.getByLabel("Command")).toBeFocused();
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitemcheckbox", { name: "test.alpha" }).click();
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
}

async function dragWindowTo(page: Page, x: number, y: number): Promise<void> {
  const title = page.getByRole("group", { name: /test\.alpha window/ });
  const grip = await title.boundingBox();
  if (grip === null) throw new Error("no title");
  // The left end of the title bar: after a shrink its middle is covered by the buttons.
  await page.mouse.move(grip.x + 4, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 5 });
  await page.mouse.up();
}

/** Shrink the window with its bottom-right corner, as far as it goes. */
async function shrinkWindow(page: Page): Promise<void> {
  const corner = page.getByRole("region", { name: "test.alpha" }).locator(".corner");
  const box = await corner.boundingBox();
  if (box === null) throw new Error("no corner");
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x - 1000, box.y - 1000, { steps: 5 });
  await page.mouse.up();
}

async function expectInside(page: Page, menu: Locator): Promise<void> {
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  const viewport = page.viewportSize();
  if (box === null || viewport === null) throw new Error("no box");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

const windowMenu = (page: Page): Locator =>
  page.getByRole("button", { name: "M: Menu for test.alpha" });

test("a window menu at the left edge opens inside the viewport", async ({ page }) => {
  await start(page);
  await shrinkWindow(page);
  await dragWindowTo(page, -5000, 200);
  await windowMenu(page).click();
  await expectInside(page, page.getByRole("menu", { name: "M: Menu for test.alpha" }));
});

test("a window menu at the bottom edge opens inside the viewport", async ({ page }) => {
  await start(page);
  await shrinkWindow(page);
  await dragWindowTo(page, 400, 5000);
  await windowMenu(page).click();
  await expectInside(page, page.getByRole("menu", { name: "M: Menu for test.alpha" }));
});

test("a window menu in the bottom-left corner opens inside the viewport", async ({ page }) => {
  await start(page);
  await shrinkWindow(page);
  await dragWindowTo(page, -5000, 5000);
  await windowMenu(page).click();
  await expectInside(page, page.getByRole("menu", { name: "M: Menu for test.alpha" }));
});

test("a start-aligned menubar menu opens inside a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 220, height: 500 });
  await start(page);
  await page.getByRole("button", { name: "Help" }).click();
  await expectInside(page, page.getByRole("menu", { name: "Help" }));
});
