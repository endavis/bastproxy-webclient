import { expect, test } from "@playwright/test";

import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Cookbook tabs";

test("a view's tabs follow its selected id, keep a click until it changes, and show coloured labels", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  const tab = (name: string | RegExp): ReturnType<typeof box.getByRole> =>
    box.getByRole("tab", { name });

  // a. three tabs, the first one selected
  await expect(box.getByRole("tab")).toHaveText(["One", "Two", "Three"]);
  await expect(tab("One")).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the one tab.");

  // b. the view selects Two
  await runCommand(page, "#bp.test.cookbook.tabs two @GTwo");
  await expect(tab("Two")).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the two tab.");

  // c. coloured labels, and the next selection is followed
  await runCommand(page, "#bp.test.cookbook.tabs one @ROne");
  await expect(tab("One")).toHaveAttribute("aria-selected", "true");
  await runCommand(page, "#bp.test.cookbook.tabs three @YThree");
  await expect(tab("Three")).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the three tab.");
  for (const name of ["One", "Two", "Three"]) {
    await expect(tab(name).locator('span[class*="fg-"]')).toHaveCount(1);
  }

  // d. a label change on the selected tab keeps it selected
  await runCommand(page, "#bp.test.cookbook.tabs three @YThree:12m");
  await expect(tab("Three:12m")).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the three tab.");

  // e. a click on another tab is followed
  await tab("One").click();
  await expect(tab("One")).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the one tab.");

  // f. the same selected id with a new label leaves the click standing
  await runCommand(page, "#bp.test.cookbook.tabs three @YThree:11m");
  await expect(tab("Three:11m")).toBeVisible();
  await expect(tab("One")).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the one tab.");

  // g. a different selected id switches again
  await runCommand(page, "#bp.test.cookbook.tabs two");
  await expect(tab("Two")).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the two tab.");

  // h. put the provider back as it was
  await runCommand(page, "#bp.test.cookbook.tabs three Three");
  await runCommand(page, "#bp.test.cookbook.tabs two Two");
  await runCommand(page, "#bp.test.cookbook.tabs one One");
  await expect(tab("One")).toHaveAttribute("aria-selected", "true");
  expect(problems).toEqual([]);
});
