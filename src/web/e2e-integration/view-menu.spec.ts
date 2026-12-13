import { expect, test } from "@playwright/test";

import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Integration menu";

test("a view's window menu items run the plugin's commands", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const region = page.getByRole("region", { name: "Integration menu" });
  await expect(region).toContainText("Use the window menu");
  await page.getByRole("button", { name: "M: Menu for Integration menu" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Plain greeting" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByRole("menuitem", { name: "Greet" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("Hello, Ann!");
  expect(problems).toEqual([]);
});

test("a view's badge and display-only menu item show, and the item does nothing", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const region = page.getByRole("region", { name: "Integration menu, NOEXP" });
  await expect(region).toContainText("Use the window menu");
  await expect(region.locator(".title .badge")).toContainText("NOEXP");
  await page.getByRole("button", { name: "M: Menu for Integration menu" }).click();
  const info = page.getByRole("menuitemcheckbox", { name: "Greeting is Hello" });
  await expect(info).toHaveAttribute("aria-disabled", "true");
  await expect(info).toHaveAttribute("aria-checked", "true");
  await info.click({ force: true });
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a view's link result clears on dismiss and on the next command", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const greet = async (): Promise<void> => {
    await page.getByRole("button", { name: "M: Menu for Integration menu" }).click();
    await page.getByRole("menuitem", { name: "Greet" }).click();
    await expect(page.getByRole("status", { name: "Link result" })).toContainText("Hello, Ann!");
  };
  await greet();
  await page.getByRole("button", { name: "Dismiss link result" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  await greet();
  await runCommand(page, "#bp.test.cookbook.links");
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a view's menu item with a command shows its command line, a display-only one none", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  await page.getByRole("button", { name: "M: Menu for Integration menu" }).click();
  const greet = page.getByRole("menuitem", { name: "Greet" });
  await expect(greet).toHaveAttribute("title", "#bp.test.cookbook.greet Ann");
  await expect(greet).toHaveAttribute("aria-description", "#bp.test.cookbook.greet Ann");
  const info = page.getByRole("menuitemcheckbox", { name: "Greeting is Hello" });
  await expect(info).not.toHaveAttribute("title");
  expect(problems).toEqual([]);
});

test("a view's submenu opens, shows a child's command line and a click on it changes the view", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, "Cookbook header");
  const region = page.getByRole("region", { name: "Cookbook header" });
  await expect(region).toContainText("The header text is short.");
  await page.getByRole("button", { name: "M: Menu for Cookbook header" }).click();
  await page.getByRole("menuitem", { name: "Header text ▸", exact: true }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "✓ Short" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  const long = page.getByRole("menuitemcheckbox", { name: "Long" });
  await expect(long).toHaveAttribute("title", "#bp.test.cookbook.header long");
  await long.click();
  await expect(region).toContainText("The header text is long.");
  await expect(region).toContainText("A very long room name");
  expect(problems).toEqual([]);
});

test("a popped-out view shows its submenu and a click on a child changes the view", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, "Cookbook header");
  await page.getByRole("button", { name: "M: Menu for Cookbook header" }).click();
  await page.getByRole("menuitem", { name: "Layer ▸", exact: true }).click();
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  const popupProblems = trackProblems(popup);
  const region = popup.getByRole("region", { name: "Cookbook header" });
  await expect(region).toContainText("The header text is");
  await popup.getByRole("button", { name: "M: Menu for Cookbook header" }).click();
  await popup.getByRole("menuitem", { name: "Header text ▸", exact: true }).click();
  const empty = popup.getByRole("menuitemcheckbox", { name: "Empty" });
  await expect(empty).toHaveAttribute("title", "#bp.test.cookbook.header empty");
  await empty.click();
  await expect(region).toContainText("The header text is empty.");
  expect(popupProblems).toEqual([]);
  expect(problems).toEqual([]);
});
