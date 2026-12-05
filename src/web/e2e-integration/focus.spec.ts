import { expect, test } from "@playwright/test";

import { PASSWORD, login, runCommand, trackProblems } from "./proxy";

test("the input regains the focus after a tab switch, with output text selected", async ({
  page,
  context,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.client.list");
  const log = page.getByRole("log");
  await expect(log).not.toHaveText("");
  await log.evaluate((element) => {
    element.ownerDocument.defaultView?.getSelection()?.selectAllChildren(element);
  });
  await log.focus();
  const selected = await page.evaluate("window.getSelection()?.toString() ?? ''");
  expect(selected).not.toBe("");
  const other = await context.newPage();
  await other.goto("about:blank");
  await other.bringToFront();
  await page.bringToFront();
  await page.evaluate('globalThis.dispatchEvent(new Event("focus"))');
  await expect(page.getByLabel("Command")).toBeFocused();
  await page.keyboard.type("look");
  await expect(page.getByLabel("Command")).toHaveValue("look");
  await other.close();
  expect(problems).toEqual([]);
});

test("a typed letter with output text selected lands in the input", async ({ page }) => {
  await login(page, PASSWORD);
  const log = page.getByRole("log");
  await runCommand(page, "#bp.client.list");
  await expect(log).not.toHaveText("");
  await log.focus();
  await log.evaluate((element) => {
    element.ownerDocument.defaultView?.getSelection()?.selectAllChildren(element);
  });
  await page.keyboard.press("ControlOrMeta+c");
  await expect(page.getByLabel("Command")).not.toBeFocused();
  await page.keyboard.type("x");
  await expect(page.getByLabel("Command")).toHaveValue("x");
});
