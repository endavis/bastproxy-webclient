import { expect, test } from "@playwright/test";

import { PASSWORD, login, runCommand, trackProblems } from "./proxy";

test("a link in a command's output runs its command", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.links");
  await expect(page.getByRole("log")).toContainText("Click to greet Ann");
  await page.getByRole("log").getByRole("button", { name: "Ann" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("Hello, Ann!");
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(problems).toEqual([]);
});
