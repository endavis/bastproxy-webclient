import { expect, test, type Page } from "@playwright/test";

import { pluginProxy } from "./socket";

const NOT_SENT = "Not sent: the connection is not open.";

async function ready(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
}

async function openWeb(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Plugins" }).click();
  await page.getByRole("menuitem", { name: "plugins.core ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Web" }).click();
}

const windowOf = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: "Web plugin" });

test("a command typed while reconnecting is refused visibly, kept, and resent once", async ({
  page,
}) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  proxy.drop();
  await expect(page.getByText("Connected to proxy 9.9")).toHaveCount(0);

  const input = page.getByLabel("Command");
  await input.fill("#bp.plugins.core.web.status");
  await input.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: NOT_SENT })).toBeVisible();
  await expect(input).toHaveValue("#bp.plugins.core.web.status");
  expect(proxy.inputs).toEqual([]);

  proxy.restore();
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  expect(proxy.inputs).toEqual([]);
  await input.press("Enter");
  await expect.poll(() => proxy.inputs).toEqual(["#bp.plugins.core.web.status"]);
  await expect(input).toHaveValue("");
});

test("a link in a plugin tab says it was not sent while disconnected", async ({ page }) => {
  const proxy = await pluginProxy(page, { tabs: true });
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByRole("tab", { name: "API" }).click();
  proxy.drop();
  await expect(page.getByText("Connected to proxy 9.9")).toHaveCount(0);
  await box.getByRole("button", { name: "Show the API" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(NOT_SENT);
  expect(proxy.calls).toEqual([]);
});

test("Run, Reload and Unload in a plugin window say they were not sent while disconnected", async ({
  page,
}) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByRole("tab", { name: "Commands" }).click();
  proxy.drop();
  await expect(page.getByText("Connected to proxy 9.9")).toHaveCount(0);
  const result = page.getByRole("status", { name: "Link result" });

  await box.getByRole("button", { name: "Run #bp.plugins.core.web.status" }).click();
  await expect(result).toContainText(NOT_SENT);

  await box.getByRole("button", { name: "Reload" }).click();
  await expect(result).toContainText(NOT_SENT);

  await box.getByRole("button", { name: "Unload" }).click();
  await box.getByRole("button", { name: "Yes" }).click();
  await expect(result).toContainText(NOT_SENT);
  expect(proxy.inputs).toEqual([]);
});
