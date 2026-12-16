import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

// #181: with less output than its panel holds, the main output and a follow_end view sit at the
// bottom edge, and a longer one still sticks to it.

const FOLLOW_TITLE = "Integration follow";
const MENU_TITLE = "Integration menu";

/** The distance from the last line's bottom edge to the scroller's content bottom edge. */
function gapBelow(scroller: Locator, lineSelector: string): Promise<number> {
  return scroller.evaluate((el, selector) => {
    const lines = el.querySelectorAll(selector);
    const last = lines[lines.length - 1];
    if (last === undefined) throw new Error("no line");
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    const content = el.getBoundingClientRect().bottom - parseFloat(style?.paddingBottom ?? "0");
    return content - last.getBoundingClientRect().bottom;
  }, lineSelector);
}

function atBottom(el: Locator): Promise<boolean> {
  return el.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight <= 4);
}

async function shot(page: Page, name: string): Promise<void> {
  const dir = process.env["BPWC_SHOT_DIR"];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

test("the main output fills from the bottom while short and sticks to it when it grows", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  const log = page.getByRole("log", { name: "MUD output" });
  const lines = log.locator(".line");
  const before = await lines.count();
  const overflow = await log.evaluate((el) => el.scrollHeight - el.clientHeight);
  console.log(`main output: ${before} lines, overflow ${overflow}px`);
  expect(overflow).toBeLessThanOrEqual(0);
  const gap = await gapBelow(log, ".line");
  console.log(`main output short: gap below the last line ${gap}px`);
  await shot(page, "main-short");
  expect(Math.abs(gap)).toBeLessThanOrEqual(1);

  for (let n = 0; n < 60; n += 1) {
    await runCommand(page, "#bp.bpwce2e.followview.add main 1");
  }
  await expect(log).toContainText("The main tab has 100 lines");
  await expect.poll(() => atBottom(log)).toBe(true);
  const grown = await log.evaluate((el) => el.scrollHeight - el.clientHeight);
  console.log(`main output grown: overflow ${grown}px, at bottom ${await atBottom(log)}`);
  await shot(page, "main-long");
  expect(grown).toBeGreaterThan(0);
  await runCommand(page, "#bp.bpwce2e.followview.reset");
  expect(problems).toEqual([]);
});

test("a follow_end view with few lines fills from the bottom and still follows when it grows", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.bpwce2e.followview.resize main 3");
  await expect(page.getByRole("log", { name: "MUD output" })).toContainText(
    "The main tab has 3 lines",
  );
  await openWindow(page, FOLLOW_TITLE);
  const box = page.getByRole("region", { name: FOLLOW_TITLE });
  const body = box.locator(".body");
  await expect(box).toContainText("main line 3");
  const line = box.getByText(/^main line \d+$/);
  const bodyBox = await body.boundingBox();
  const last = await line.last().boundingBox();
  const first = await line.first().boundingBox();
  if (bodyBox === null || last === null || first === null) throw new Error("no box");
  const gap = bodyBox.y + bodyBox.height - (last.y + last.height);
  console.log(
    `follow view short: body ${bodyBox.height}px, first line top at +${first.y - bodyBox.y}px, ` +
      `gap below the last line ${gap}px`,
  );
  await shot(page, "follow-short");
  expect(first.y - bodyBox.y).toBeGreaterThan(bodyBox.height / 2);
  expect(gap).toBeLessThan(40);

  await runCommand(page, "#bp.bpwce2e.followview.resize main 80");
  await expect(box).toContainText("main line 80");
  await expect.poll(() => atBottom(body)).toBe(true);
  await shot(page, "follow-long");
  await body.evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(box).toContainText("main line 1");
  await runCommand(page, "#bp.bpwce2e.followview.reset");
  expect(problems).toEqual([]);
});

test("a view without follow_end still starts at the top", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, MENU_TITLE);
  const box = page.getByRole("region", { name: MENU_TITLE });
  const body = box.locator(".body");
  const text = box.getByText("Use the window menu");
  await expect(text).toBeVisible();
  const bodyBox = await body.boundingBox();
  const at = await text.boundingBox();
  if (bodyBox === null || at === null) throw new Error("no box");
  console.log(`menu view: text top at +${at.y - bodyBox.y}px of ${bodyBox.height}px`);
  await shot(page, "menu-top");
  expect(at.y - bodyBox.y).toBeLessThan(bodyBox.height / 3);
  expect(problems).toEqual([]);
});
