import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Cookbook tabs";

test("a window's Copy text item copies the shown tab as plain text", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  await runCommand(page, "#bp.test.cookbook.tabs two");
  await expect(box.getByRole("tab", { name: "Two" })).toHaveAttribute("aria-selected", "true");
  await expect(box).toContainText("This is the two tab.");

  await box.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Copy text", exact: true }).click();

  await expect(box.getByText("Copied", { exact: true })).toBeVisible();
  const copied = await page.evaluate<string>("navigator.clipboard.readText()");
  expect(copied).toContain("This is the two tab.");
  expect(copied).not.toContain("This is the one tab.");
  expect(problems).toEqual([]);
});
