import { expect, test } from "@playwright/test";

import { PASSWORD, login, openWindow, trackProblems } from "./proxy";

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
  await expect(region.getByRole("status")).toContainText("Hello, Ann!");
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
  await expect(region.getByRole("status")).toHaveText("");
  expect(problems).toEqual([]);
});
