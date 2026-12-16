import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Integration dynamic tabs";
const CMD = "#bp.bpwce2e.followview";

const region = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: TITLE });

test("an auto-width window keeps refitting without errors once its tab bar is gone", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, `${CMD}.dynreset`);
  await openWindow(page, TITLE);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Two", "Three", "Four"]);

  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Auto ▸", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();

  // The view moves its tabs into a strip inside the body: the window's own tab bar unmounts.
  await runCommand(page, `${CMD}.mode nested`);
  await expect(region(page)).toContainText("Above the strip");
  await expect(region(page).getByRole("tablist")).toHaveCount(1);

  // Every change to the body refits the window, now without a tab bar to measure.
  await runCommand(page, `${CMD}.hide two`);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Three", "Four"]);
  await runCommand(page, `${CMD}.show two`);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Two", "Three", "Four"]);

  await runCommand(page, `${CMD}.dynreset`);
  expect(problems).toEqual([]);
});
