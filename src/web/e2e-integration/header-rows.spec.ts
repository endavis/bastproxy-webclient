import type { Locator } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Cookbook header";

async function height(band: Locator): Promise<number> {
  const rect = await band.boundingBox();
  if (rect === null) throw new Error("no band");
  return rect.height;
}

test("a view's header_rows keeps the header band the same height for every header text", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  const band = box.locator(".headerband");
  await expect(box).toContainText("The header text is short.");
  await expect(band).toContainText("Room");
  const fixed = await height(band);
  const body = await box.getByText(/^The header text is/).boundingBox();

  await runCommand(page, "#bp.test.cookbook.header empty");
  await expect(box).toContainText("The header text is empty.");
  await expect(band).toBeVisible();
  await expect(band.locator(".line")).toHaveCount(0);
  expect(await height(band)).toBeCloseTo(fixed, 1);

  await runCommand(page, "#bp.test.cookbook.header long");
  await expect(box).toContainText("The header text is long.");
  await expect(band).toContainText("A very long room name");
  expect(await height(band)).toBeCloseTo(fixed, 1);
  const clipped = await band.evaluate((node) => {
    const line = node.querySelector(".line");
    return line !== null && line.scrollHeight > line.clientHeight;
  });
  expect(clipped).toBe(true);
  expect((await box.getByText(/^The header text is/).boundingBox())?.y).toBeCloseTo(
    body?.y ?? 0,
    1,
  );

  await runCommand(page, "#bp.test.cookbook.header short");
  await expect(box).toContainText("The header text is short.");
  expect(await height(band)).toBeCloseTo(fixed, 1);
  expect(problems).toEqual([]);
});
