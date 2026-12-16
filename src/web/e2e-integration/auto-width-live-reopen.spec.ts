import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLES = [
  "Integration load 1",
  "Integration load 2",
  "Integration load 3",
  "Integration load 4",
] as const;
const CMD = "#bp.bpwce2e.followview";

const region = (page: Page, title: string): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: title });

async function autoSize(page: Page, title: string): Promise<void> {
  // The windows grow as their content ticks in and can cover one another. Focusing the menu button
  // raises its window, as a user raises one by working in it, so the click below always lands on it.
  const menu = page.getByRole("button", { name: `M: Menu for ${title}` });
  await menu.focus();
  await menu.click();
  await page.getByRole("menuitem", { name: "Auto ▸", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  await page.keyboard.press("Escape");
}

async function expectAllDrawn(page: Page): Promise<void> {
  for (const title of TITLES) {
    await expect(region(page, title)).toBeVisible();
    await expect(region(page, title)).toContainText("tick");
  }
}

async function layouts(page: Page, ...path: string[]): Promise<void> {
  await page.getByRole("button", { name: "Window", exact: true }).click();
  await page.getByRole("menuitem", { name: "Layouts" }).click();
  for (const label of path) await page.getByRole("menuitem", { name: label, exact: true }).click();
}

test("auto-size windows are drawn again when closed and reopened under live updates", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, `${CMD}.load 30`);
  for (const title of TITLES) await openWindow(page, title);
  await page.keyboard.press("Escape");
  await expectAllDrawn(page);
  for (const title of TITLES) await autoSize(page, title);
  await expectAllDrawn(page);

  // Closing a window and opening it again must draw it again, however busy the proxy is.
  for (const title of [TITLES[1], TITLES[3]] as const) {
    await openWindow(page, title); // toggles Enable off
    await expect(region(page, title)).toHaveCount(0);
    await openWindow(page, title); // and on again
    await expect(region(page, title)).toBeVisible();
    await expect(region(page, title)).toContainText("tick");
    await expectAllDrawn(page);
  }

  // Saving a layout and loading it again redraws every window the layout holds.
  await layouts(page, "Save as...");
  const dialog = page.getByRole("dialog", { name: "Save layout" });
  await dialog.getByLabel("Layout name").fill("live reopen");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await layouts(page, "Load ▸", "live reopen");
  await expectAllDrawn(page);

  await runCommand(page, `${CMD}.load 0`);
  expect(problems).toEqual([]);
});
