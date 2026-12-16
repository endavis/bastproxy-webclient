import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Cookbook status";

const region = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: TITLE });

/** The visit count the cookbook's status view shows. */
async function visits(page: Page): Promise<number> {
  const text = (await region(page).textContent()) ?? "";
  const found = /(\d+) visits/.exec(text);
  if (found?.[1] === undefined) throw new Error(`no visit count in "${text}"`);
  return Number(found[1]);
}

/** The window's own menu > Layer > Pop out; returns the new tab. */
async function popOut(page: Page): Promise<Page> {
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Layer ▸", exact: true }).click();
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  return popup;
}

/** Window > Windows > "<title> (popped out)": the entry that brings the window back. */
async function bringBack(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: `${TITLE} (popped out)` }).click();
}

test("a window popped out shows alone in its tab, follows the proxy live and comes back", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  await expect(region(page)).toContainText("visits");
  const before = await visits(page);

  // a. pop it out: the new tab shows the window alone, the main page hides it and marks the menu
  const popup = await popOut(page);
  const popupProblems = trackProblems(popup);
  await expect(popup).toHaveURL(/\/webclient\/\?window=/);
  await expect(region(popup)).toContainText(`${before} visits`);
  await expect(popup.getByLabel("Command")).toHaveCount(0);
  await expect(popup.getByRole("button", { name: "Window", exact: true })).toHaveCount(0);
  await expect(region(page)).toBeHidden();
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: `${TITLE} (popped out)` })).toBeVisible();
  await page.keyboard.press("Escape");

  // b. a command in the main page changes the view, and the popup follows it live
  await runCommand(page, "#bp.test.cookbook.greet");
  await expect(region(popup)).toContainText(`${before + 1} visits`);

  // c. a reload of the main page keeps the window hidden while its tab answers
  await page.reload();
  await expect(page.getByLabel("Command")).toBeVisible();
  await page.waitForTimeout(7000);
  await expect(region(page)).toBeHidden();
  await expect(region(popup)).toBeVisible();

  // d. closing the tab brings the window back
  await popup.close();
  await expect(region(page)).toBeVisible({ timeout: 15_000 });
  await expect(region(page)).toContainText(`${before + 1} visits`);

  // e. pop it out again and bring it back from the menu, which closes the tab
  const again = await popOut(page);
  await expect(region(again)).toContainText("visits");
  await expect(region(page)).toBeHidden();
  await bringBack(page);
  await expect(region(page)).toBeVisible();
  await expect.poll(() => again.isClosed(), { timeout: 10_000 }).toBe(true);

  expect(problems).toEqual([]);
  expect(popupProblems).toEqual([]);
});
