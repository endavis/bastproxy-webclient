import { expect, test, type Page } from "@playwright/test";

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
  await expect(tab).toHaveAttribute("placeholder", "one, two or three");
  await tab.fill("");
  await expect(dialog.getByRole("button", { name: "OK" })).toBeDisabled();
  await tab.fill("two");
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

test("cancelling the prompt, with Cancel or Escape, runs nothing", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  const dialog = page.getByRole("dialog", { name: ITEM });
  const result = page.getByRole("status", { name: "Link result" });
  await expect(box.getByRole("tab", { name: "One" })).toHaveAttribute("aria-selected", "true");

  await openItem(page);
  await dialog.getByLabel("Tab", { exact: true }).fill("three");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();

  await openItem(page);
  await dialog.getByLabel("Tab", { exact: true }).fill("three");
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
  await dialog.getByLabel("Tab", { exact: true }).fill("three");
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
