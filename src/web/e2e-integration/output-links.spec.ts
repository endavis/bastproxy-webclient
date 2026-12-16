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

test("a link's result clears on the next command, on new output and on dismiss", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  const result = page.getByRole("status", { name: "Link result" });
  await runCommand(page, "#bp.test.cookbook.links");
  await page.getByRole("log").getByRole("button", { name: "Ann" }).click();
  await expect(result).toContainText("Hello, Ann!");
  await runCommand(page, "#bp.test.cookbook.links");
  await expect(result).toHaveCount(0);

  await page.getByRole("log").getByRole("button", { name: "Ann" }).last().click();
  await expect(result).toContainText("Hello, Ann!");
  await page.getByRole("button", { name: "Dismiss link result" }).click();
  await expect(result).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("an output link shows the proxy's full command line as its tooltip", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.links");
  const ann = page.getByRole("log").getByRole("button", { name: "Ann" }).first();
  await expect(ann).toHaveAttribute("title", "#bp.test.cookbook.greet Ann");
  await expect(ann).toHaveAttribute("aria-description", "#bp.test.cookbook.greet Ann");
  expect(problems).toEqual([]);
});

test("a click on a link with a menu open closes the menu and keeps typing in the input", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  // Run it a few times so the newest link sits below the menu, which opens over the log's top.
  for (let i = 0; i < 4; i++) await runCommand(page, "#bp.test.cookbook.links");
  await expect(page.getByRole("log")).toContainText("Click to greet Ann");
  await page.getByRole("button", { name: "View" }).click();
  await expect(page.getByRole("menu")).toHaveCount(1);
  await page.getByRole("log").getByRole("button", { name: "Ann" }).last().click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByLabel("Command")).toBeFocused();
  await page.keyboard.type("abc");
  await expect(page.getByLabel("Command")).toHaveValue("abc");
  expect(problems).toEqual([]);
});

test("a click on a link keeps the caret in the input so typing continues", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.links");
  // The log is pinned to its end: lines that arrive after the link shift it, and the box taken
  // below would be stale when the mouse presses.
  await expect(page.getByRole("log")).toContainText("End Command: #bp.test.cookbook.links");
  const input = page.getByLabel("Command");
  await input.focus();
  await page.keyboard.type("ab");
  const box = await page
    .getByRole("log")
    .getByRole("button", { name: "Ann" })
    .first()
    .boundingBox();
  if (box === null) throw new Error("the link has no box");
  await page.mouse.move(box.x + 3, box.y + 3);
  await page.mouse.down();
  // Between the press and the release the input must still have its caret.
  const caret = await input.evaluate(
    (el: {
      selectionStart: number | null;
      ownerDocument: { getSelection(): { rangeCount: number } | null };
    }) => ({ ranges: el.ownerDocument.getSelection()?.rangeCount, start: el.selectionStart }),
  );
  expect(caret).toEqual({ ranges: 1, start: 2 });
  await page.mouse.up();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("Hello, Ann!");
  await page.keyboard.type("cd");
  await expect(input).toHaveValue("abcd");
  expect(problems).toEqual([]);
});

test("Escape in the input clears a link's result and keeps the typed text", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.links");
  const result = page.getByRole("status", { name: "Link result" });
  await page.getByRole("log").getByRole("button", { name: "Ann" }).first().click();
  await expect(result).toContainText("Hello, Ann!");
  const input = page.getByLabel("Command");
  await input.focus();
  await page.keyboard.type("abc");
  await page.keyboard.press("Escape");
  await expect(result).toHaveCount(0);
  await expect(input).toHaveValue("abc");
  await expect(input).toBeFocused();
  expect(problems).toEqual([]);
});
