import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Cookbook tabs";
const ITEM = "Select and relabel a tab";

/** Put the cookbook's tabs view back as view-tabs.spec.ts expects to find it. */
async function restore(page: Page): Promise<void> {
  await runCommand(page, "#bp.test.cookbook.tabs three Three");
  await runCommand(page, "#bp.test.cookbook.tabs two Two");
  await runCommand(page, "#bp.test.cookbook.tabs one One");
  await expect(
    page.getByRole("region", { name: TITLE }).getByRole("tab", { name: "One" }),
  ).toHaveAttribute("aria-selected", "true");
}

async function openItem(page: Page): Promise<void> {
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: ITEM, exact: true }).click();
}

test("a view's menu item asks for input, then selects and relabels the tab", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  await expect(box.getByRole("tab")).toHaveText(["One", "Two", "Three"]);

  await openItem(page);
  const dialog = page.getByRole("dialog", { name: ITEM });
  await expect(dialog).toContainText("test.cookbook.tabs");
  const tab = dialog.getByLabel("Tab", { exact: true });
  await expect(tab).toBeFocused();
  await expect(tab).toHaveValue("one");
  await expect(tab.locator("option")).toHaveText(["One", "Two", "Three"]);
  await tab.selectOption("two");
  await dialog.getByLabel("New label (optional)").fill("Second");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "The selected tab is now two",
  );
  await expect(box.getByRole("tab", { name: "Second" })).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the two tab.");
  await expect(page.getByLabel("Command")).toBeFocused();

  await restore(page);
  expect(problems).toEqual([]);
});

test("the dropdown starts on the tab the window shows", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  const dialog = page.getByRole("dialog", { name: ITEM });

  await box.getByRole("tab", { name: "Three" }).click();
  await openItem(page);
  await expect(dialog.getByLabel("Tab", { exact: true })).toHaveValue("three");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  await box.getByRole("tab", { name: "Two" }).click();
  await openItem(page);
  await expect(dialog.getByLabel("Tab", { exact: true })).toHaveValue("two");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  // A click is kept until the proxy changes the selected id, so click the tab back too.
  await box.getByRole("tab", { name: "One" }).click();
  await restore(page);
  expect(problems).toEqual([]);
});

test("cancelling the prompt, with Cancel or Escape, runs nothing", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  const dialog = page.getByRole("dialog", { name: ITEM });
  const result = page.getByRole("status", { name: "Link result" });
  await expect(box.getByRole("tab", { name: "One" })).toHaveAttribute("aria-selected", "true");

  await openItem(page);
  await dialog.getByLabel("Tab", { exact: true }).selectOption("three");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();

  await openItem(page);
  await dialog.getByLabel("Tab", { exact: true }).selectOption("three");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();

  await expect(result).toHaveCount(0);
  await expect(box.getByRole("tab", { name: "One" })).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the one tab.");
  expect(problems).toEqual([]);
});

test("a popped-out view asks in its own tab and the result shows on the main page", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Layer ▸", exact: true }).click();
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  const popupProblems = trackProblems(popup);
  const box = popup.getByRole("region", { name: TITLE });
  await expect(box.getByRole("tab")).toHaveText(["One", "Two", "Three"]);

  await popup.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await popup.getByRole("menuitem", { name: ITEM, exact: true }).click();
  const dialog = popup.getByRole("dialog", { name: ITEM });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await dialog.getByLabel("Tab", { exact: true }).selectOption("three");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect(box.getByRole("tab", { name: "Three" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "The selected tab is now three",
  );

  await popup.getByRole("button", { name: `Return ${TITLE} to the main page` }).click();
  await expect(page.getByRole("region", { name: TITLE })).toBeVisible();
  await restore(page);
  expect(popupProblems).toEqual([]);
  expect(problems).toEqual([]);
});

test("a text field starts on the fill of the picked tab and follows it until typed in", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, "Integration menu");
  await page.getByRole("button", { name: "M: Menu for Integration menu" }).click();
  await page.getByRole("menuitem", { name: "Rename a cookbook tab", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rename a cookbook tab" });
  const tab = dialog.getByLabel("Tab", { exact: true });
  const label = dialog.getByLabel("New label (optional)");
  await expect(tab).toHaveValue("one");
  await expect(label).toHaveValue("First tab");
  await tab.selectOption("two");
  await expect(label).toHaveValue("");
  await tab.selectOption("three");
  await expect(label).toHaveValue("Three");
  await label.fill("Mine");
  await tab.selectOption("one");
  await expect(label).toHaveValue("Mine");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "The selected tab is now one",
  );
  await openWindow(page, TITLE);
  await expect(
    page.getByRole("region", { name: TITLE }).getByRole("tab", { name: "Mine" }),
  ).toHaveAttribute("aria-selected", "true");

  await restore(page);
  expect(problems).toEqual([]);
});

test("an empty fill leaves an optional text field blank and sends only the tab", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, "Integration menu");
  await page.getByRole("button", { name: "M: Menu for Integration menu" }).click();
  await page.getByRole("menuitem", { name: "Rename a cookbook tab", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rename a cookbook tab" });
  await dialog.getByLabel("Tab", { exact: true }).selectOption("two");
  await expect(dialog.getByLabel("New label (optional)")).toHaveValue("");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "The selected tab is now two",
  );
  await openWindow(page, TITLE);
  await expect(
    page.getByRole("region", { name: TITLE }).getByRole("tab", { name: "Two" }),
  ).toHaveAttribute("aria-selected", "true");

  await restore(page);
  expect(problems).toEqual([]);
});
