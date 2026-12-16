import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Integration dynamic tabs";
const CMD = "#bp.bpwce2e.followview";

const region = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: TITLE });

const lastOpened = (page: Page): ReturnType<Page["getByText"]> =>
  region(page).getByText(/^Last opened: /);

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

/** The checks both kinds of tab strip share, driven through the proxy's dynamic tabs view. */
async function removals(page: Page): Promise<void> {
  const tab = (name: string): ReturnType<ReturnType<typeof region>["getByRole"]> =>
    region(page).getByRole("tab", { name });
  const shown = async (name: string, opened: string): Promise<void> => {
    await expect(tab(name)).toHaveAttribute("aria-selected", "true");
    await expect(lastOpened(page)).toHaveText(`Last opened: ${opened}`);
  };

  // a. removing the shown middle tab shows the next one, and reports it
  await tab("Two").click();
  await shown("Two", "two");
  await runCommand(page, `${CMD}.hide two`);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Three", "Four"]);
  await shown("Three", "three");

  // b. removing the shown last tab shows the new last tab
  await tab("Four").click();
  await shown("Four", "four");
  await runCommand(page, `${CMD}.hide four`);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Three"]);
  await shown("Three", "three");

  // c. removing a tab that is not shown leaves the window on its tab
  await runCommand(page, `${CMD}.show two`);
  await runCommand(page, `${CMD}.show four`);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Two", "Three", "Four"]);
  await tab("Three").click();
  await runCommand(page, `${CMD}.hide one`);
  await expect(region(page).getByRole("tab")).toHaveText(["Two", "Three", "Four"]);
  await shown("Three", "three");

  // d. an update that also changes selected follows selected
  await runCommand(page, `${CMD}.show one`);
  await runCommand(page, `${CMD}.hide three one`);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Two", "Four"]);
  await shown("One", "one");

  // e. the neighbour is the value selected already holds: it is still shown
  await runCommand(page, `${CMD}.select four`);
  await shown("Four", "four");
  await tab("Two").click();
  await shown("Two", "two");
  await runCommand(page, `${CMD}.hide two`);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Four"]);
  await shown("Four", "four");
}

test("the neighbouring tab is shown when the shown tab is removed, in the window's tab bar", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, `${CMD}.dynreset`);
  await openWindow(page, TITLE);
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Two", "Three", "Four"]);
  await removals(page);
  await runCommand(page, `${CMD}.dynreset`);
  expect(problems).toEqual([]);
});

test("the neighbouring tab is shown when the shown tab is removed, in a strip inside the view", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, `${CMD}.dynreset`);
  await runCommand(page, `${CMD}.mode nested`);
  await openWindow(page, TITLE);
  await expect(region(page)).toContainText("Above the strip");
  await expect(region(page).getByRole("tab")).toHaveText(["One", "Two", "Three", "Four"]);
  await removals(page);
  await runCommand(page, `${CMD}.dynreset`);
  expect(problems).toEqual([]);
});

test("a popped-out window shows the neighbouring tab when the shown tab is removed", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, `${CMD}.dynreset`);
  await openWindow(page, TITLE);
  const popup = await popOut(page);
  const popupProblems = trackProblems(popup);
  const tab = (name: string): ReturnType<ReturnType<typeof region>["getByRole"]> =>
    region(popup).getByRole("tab", { name });
  await tab("Two").click();
  await expect(lastOpened(popup)).toHaveText("Last opened: two");
  await runCommand(page, `${CMD}.hide two`);
  await expect(tab("Three")).toHaveAttribute("aria-selected", "true");
  await expect(lastOpened(popup)).toHaveText("Last opened: three");
  await popup.close();
  await runCommand(page, `${CMD}.dynreset`);
  expect(problems).toEqual([]);
  expect(popupProblems).toEqual([]);
});
