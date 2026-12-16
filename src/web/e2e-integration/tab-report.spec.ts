import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Cookbook tabs";

const region = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: TITLE });

/** The tab the cookbook says a client last opened, from the footer of its tabs view. */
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

test("the shown tab is reported to the proxy: first render, a server selection, a click, a new page and a popped-out window", async ({
  page,
  browser,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.tabs one");
  await openWindow(page, TITLE);
  const tab = (name: string): ReturnType<ReturnType<typeof region>["getByRole"]> =>
    region(page).getByRole("tab", { name });

  // a. the first render reports the tab the view selects
  await expect(tab("One")).toHaveAttribute("aria-selected", "true");
  await expect(lastOpened(page)).toHaveText("Last opened: one");

  // b. a tab the view selects is reported
  await runCommand(page, "#bp.test.cookbook.tabs two");
  await expect(tab("Two")).toHaveAttribute("aria-selected", "true");
  await expect(lastOpened(page)).toHaveText("Last opened: two");

  // c. a click is reported, and so is a click back to a tab reported before
  await tab("Three").click();
  await expect(lastOpened(page)).toHaveText("Last opened: three");
  await tab("Two").click();
  await expect(lastOpened(page)).toHaveText("Last opened: two");
  await tab("Three").click();
  await expect(lastOpened(page)).toHaveText("Last opened: three");

  // d. a page with no saved choice reports the tab the view selects on its first render
  const base = test.info().project.use.baseURL;
  const second = await browser.newContext(base === undefined ? {} : { baseURL: base });
  const other = await second.newPage();
  const otherProblems = trackProblems(other);
  await login(other, PASSWORD);
  await openWindow(other, TITLE);
  await expect(region(other).getByRole("tab", { name: "Two" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(lastOpened(other)).toHaveText("Last opened: two");
  await second.close();

  // e. a click in a popped-out window is reported over its own socket
  const popup = await popOut(page);
  const popupProblems = trackProblems(popup);
  await expect(region(popup).getByRole("tab", { name: "Three" })).toBeVisible();
  await region(popup).getByRole("tab", { name: "One" }).click();
  await expect(lastOpened(popup)).toHaveText("Last opened: one");

  // f. put the provider back as it was
  await popup.close();
  await runCommand(page, "#bp.test.cookbook.tabs one");
  expect(problems).toEqual([]);
  expect(otherProblems).toEqual([]);
  expect(popupProblems).toEqual([]);
});
