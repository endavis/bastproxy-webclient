import { expect, test, type Page } from "@playwright/test";

import { PASSWORD, login, trackProblems } from "./proxy";

const PLUGIN = "Plugin cookbook";

/** Plugins > <the package that holds it> > Plugin cookbook. */
async function openCookbook(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Plugins" }).click();
  const groups = page.getByRole("menuitem", { name: /▸$/ });
  const count = await groups.count();
  for (let index = 0; index < count; index += 1) {
    await groups.nth(index).click();
    const item = page.getByRole("menuitem", { name: PLUGIN, exact: true });
    if (await item.isVisible()) {
      await item.click();
      return;
    }
  }
  throw new Error(`no plugin named ${PLUGIN} in the Plugins menu`);
}

test.beforeEach(async ({ page }) => {
  await login(page, PASSWORD);
  // The proxy needs bastproxy#919 (the plugins.web.plugins plugin) for this menu; core main
  // gains it when that merges, and until then this suite has nothing to test.
  const index = await page.request.get("/data/");
  test.skip(
    !(await index.text()).includes("web.plugins.state"),
    "the proxy has no web.plugins.state topic (bastproxy#919 is not in this core checkout)",
  );
});

test("changes a plugin's setting from its window and puts the default back", async ({ page }) => {
  const problems = trackProblems(page);
  await page.reload();
  await expect(page.getByLabel("Command")).toBeVisible();
  await openCookbook(page);
  const box = page.getByRole("region", { name: `${PLUGIN} plugin` });
  const greeting = box.getByLabel("greeting", { exact: true });
  await expect(greeting).toBeVisible();
  const original = await greeting.inputValue();

  try {
    await greeting.fill("Howdy");
    await box
      .locator(".setting")
      .filter({ has: page.getByLabel("greeting", { exact: true }) })
      .getByRole("button", { name: "Set", exact: true })
      .click();
    await expect(greeting).toHaveValue("Howdy");

    // A fresh page reads the stored value through web.plugins.get.
    await page.reload();
    await expect(page.getByLabel("Command")).toBeVisible();
    await openCookbook(page);
    await expect(
      page
        .getByRole("region", { name: `${PLUGIN} plugin` })
        .getByLabel("greeting", { exact: true }),
    ).toHaveValue("Howdy");
  } finally {
    const again = page.getByRole("region", { name: `${PLUGIN} plugin` });
    await again.getByRole("button", { name: "Restore default of greeting" }).click();
    await expect(again.getByLabel("greeting", { exact: true })).toHaveValue(
      original === "Howdy" ? "Hello" : original,
    );
  }
  expect(problems).toEqual([]);
});

test("lists the plugin's commands and help", async ({ page }) => {
  const problems = trackProblems(page);
  await openCookbook(page);
  const box = page.getByRole("region", { name: `${PLUGIN} plugin` });
  await box.getByRole("tab", { name: "Commands" }).click();
  await expect(box).toContainText("greet");
  await box.getByRole("tab", { name: "Help" }).click();
  await expect(box.locator("pre, .note")).toBeVisible();
  expect(problems).toEqual([]);
});
