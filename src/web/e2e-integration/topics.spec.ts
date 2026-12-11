import { expect, test } from "@playwright/test";

import { PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Cookbook status";
const COOKBOOK = ["Cookbook status", "Cookbook header", "Cookbook tabs"];

test("a plugin that unloads takes its windows from the Window menu and a reload brings them back", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  const box = page.getByRole("region", { name: TITLE });
  await expect(box).toBeVisible();

  // a. move the window off its default place
  const title = page.getByRole("group", { name: new RegExp(`${TITLE} window`) });
  await title.hover();
  const grip = await title.boundingBox();
  if (grip === null) throw new Error("no title bar");
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 - 60, grip.y + grip.height / 2 + 60, { steps: 5 });
  await page.mouse.up();
  const before = await box.boundingBox();
  if (before === null) throw new Error("no window");

  const entries = async (): Promise<string[]> => {
    await page.getByRole("button", { name: "Window" }).click();
    await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
    const names = await page
      .getByRole("menuitem")
      .evaluateAll((nodes) => nodes.map((node) => node.textContent.trim()));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    return names;
  };
  const has = (names: string[], title: string): boolean =>
    names.some((name) => name.startsWith(title));

  try {
    // b. unload: the window and the three entries go, the other providers stay
    await runCommand(page, "#bp.core.pluginm.unload plugins.test.cookbook");
    await expect(box).toHaveCount(0);
    await expect
      .poll(async () => {
        const names = await entries();
        return COOKBOOK.filter((name) => has(names, name));
      })
      .toEqual([]);
    expect(has(await entries(), "Integration menu")).toBe(true);
  } finally {
    // c. load it again, whatever happened above
    await runCommand(page, "#bp.core.pluginm.load plugins.test.cookbook");
  }

  // d. the entries come back and the window reopens at the same place
  await expect
    .poll(async () => {
      const names = await entries();
      return COOKBOOK.filter((name) => has(names, name));
    })
    .toEqual(COOKBOOK);
  await expect(box).toBeVisible();
  const after = await box.boundingBox();
  if (after === null) throw new Error("no window after the reload");
  expect(Math.round(after.x)).toBe(Math.round(before.x));
  expect(Math.round(after.y)).toBe(Math.round(before.y));
  expect(problems).toEqual([]);
});
