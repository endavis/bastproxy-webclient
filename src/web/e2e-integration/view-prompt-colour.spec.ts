import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, trackProblems } from "./proxy";

const TITLE = "Integration menu";

async function openItem(page: Page, item: string): Promise<void> {
  await openWindow(page, TITLE);
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

test("a colour picker starts on its default, takes a grid pick and sends the code", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openItem(page, "Pick a colour");
  const dialog = page.getByRole("dialog", { name: "Pick a colour" });
  const group = dialog.getByRole("group", { name: "Colour" });
  await expect(group.getByRole("radio")).toHaveCount(16 + 256);
  const red = group.getByRole("radio", { name: "Bright red (@R)", exact: true });
  await expect(red).toBeChecked();
  await expect(red).toBeFocused();

  await group.getByRole("radio", { name: "Colour 196 (@x196)", exact: true }).click();
  await expect(red).not.toBeChecked();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 2: colour, @x196",
  );
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(problems).toEqual([]);
});

test("a colour picker left on its default sends the default", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openItem(page, "Pick a colour");
  const dialog = page.getByRole("dialog", { name: "Pick a colour" });
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 2: colour, @R",
  );
  expect(problems).toEqual([]);
});

test("a colour picker with default_from follows the dropdown's fill until a colour is picked", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openItem(page, "Colour by tab");
  const dialog = page.getByRole("dialog", { name: "Colour by tab" });
  const tab = dialog.getByLabel("Tab", { exact: true });
  const checked = dialog.getByRole("radio", { checked: true });
  await expect(checked).toHaveAccessibleName("Green (@g)");
  await tab.selectOption("say");
  await expect(checked).toHaveAccessibleName("Colour 214 (@x214)");
  await dialog.getByRole("radio", { name: "Bright red (@R)", exact: true }).click();
  await tab.selectOption("chat");
  await expect(checked).toHaveAccessibleName("Bright red (@R)");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 3: bytabcolour, chat, @R",
  );
  expect(problems).toEqual([]);
});

test("cancelling a colour picker, with Cancel or Escape, runs nothing", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  const dialog = page.getByRole("dialog", { name: "Pick a colour" });
  await openItem(page, "Pick a colour");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Pick a colour", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  expect(problems).toEqual([]);
});
