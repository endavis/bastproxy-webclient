import type { Locator } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Integration follow";

/** True when the scroller is at its end, give or take a few pixels. */
function atBottom(body: Locator): Promise<boolean> {
  return body.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight <= 4);
}

test("a view with follow_end keeps its window at the bottom until the reader scrolls up", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  const body = box.locator(".body");

  // a. the first render is at the bottom
  await expect(box).toContainText("main line 40");
  await expect.poll(() => atBottom(body)).toBe(true);

  // b. an update keeps a reader at the bottom there
  await runCommand(page, "#bp.bpwce2e.followview.add main 5");
  await expect(box).toContainText("main line 45");
  await expect.poll(() => atBottom(body)).toBe(true);

  // c. an update leaves a reader who scrolled up where they are
  await body.evaluate((el) => {
    el.scrollTop = 0;
  });
  await runCommand(page, "#bp.bpwce2e.followview.add main 5");
  await expect(box).toContainText("main line 50");
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBe(0);

  // d. another tab opens at the bottom
  await box.getByRole("tab", { name: "Other" }).click();
  await expect(box).toContainText("other line 40");
  await expect.poll(() => atBottom(body)).toBe(true);

  // e. put the provider back as it was
  await runCommand(page, "#bp.bpwce2e.followview.reset");
  expect(problems).toEqual([]);
});
