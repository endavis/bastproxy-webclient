import { expect, test, type Page } from "@playwright/test";

import { pluginProxy } from "./socket";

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

test("the Plugins menu groups the plugins by package", async ({ page }) => {
  await pluginProxy(page);
  await ready(page);
  await page.getByRole("button", { name: "Plugins" }).click();
  await expect(page.getByRole("menuitem", { name: "plugins.core ▸", exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "plugins.test ▸", exact: true })).toBeVisible();
  await page.getByRole("menuitem", { name: "plugins.core ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Layouts" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Web" })).toBeVisible();
});

test("a plugin window shows its settings, commands and help", async ({ page }) => {
  await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await expect(box.getByLabel("port", { exact: true })).toHaveValue("80");
  await expect(box.getByLabel("enabled", { exact: true })).toBeChecked();
  await box.getByRole("tab", { name: "Commands" }).click();
  await expect(box).toContainText("#bp.plugins.core.web.status");
  await expect(box.getByRole("button", { name: "Run #bp.plugins.core.web.status" })).toBeVisible();
  await expect(box.getByRole("button", { name: "Run #bp.plugins.core.web.kick" })).toHaveCount(0);
  await box.getByRole("tab", { name: "Help" }).click();
  await expect(box).toContainText("The web plugin serves the web client.");
});

test("changes a number and a toggle, and restores a default", async ({ page }) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);

  await box.getByLabel("port", { exact: true }).fill("81");
  await box.getByRole("button", { name: "Set" }).first().click();
  await expect.poll(() => proxy.values["port"]).toBe(81);
  await expect(box).toContainText("port is now 81");

  await box.getByLabel("enabled", { exact: true }).uncheck();
  await expect.poll(() => proxy.values["enabled"]).toBe(false);

  await box.getByRole("button", { name: "Restore default of port" }).click();
  await expect.poll(() => proxy.values["port"]).toBe(8080);
  await expect(box.getByLabel("port", { exact: true })).toHaveValue("8080");
  await expect(box.getByRole("button", { name: "Restore default of port" })).toBeDisabled();
});

test("shows the proxy's message when it refuses a value", async ({ page }) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByLabel("port", { exact: true }).fill("99999");
  await box.getByRole("button", { name: "Set" }).first().click();
  await expect(box.getByRole("alert")).toHaveText("port must be 1 to 65535");
  expect(proxy.values["port"]).toBe(80);
});

test("Run sends the command as typed input and its output shows in the main output", async ({
  page,
}) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByRole("tab", { name: "Commands" }).click();
  await box.getByRole("button", { name: "Run #bp.plugins.core.web.status" }).click();
  await expect(page.getByRole("log", { name: "MUD output" })).toContainText(
    "The web plugin is serving",
  );
  await expect(box).not.toContainText("The web plugin is serving");
  await expect(box.getByRole("status")).toHaveCount(0);
  expect(proxy.inputs).toEqual(["#bp.plugins.core.web.status"]);
  expect(proxy.calls).toEqual([]);
});

test("Run is disabled in a view-only session", async ({ page }) => {
  const proxy = await pluginProxy(page, { viewOnly: true });
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByRole("tab", { name: "Commands" }).click();
  await expect(box.getByRole("button", { name: "Run #bp.plugins.core.web.status" })).toBeDisabled();
  expect(proxy.inputs).toEqual([]);
});

test("a view-only session sees the settings but cannot change them", async ({ page }) => {
  const proxy = await pluginProxy(page, { viewOnly: true });
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await expect(box.getByLabel("port", { exact: true })).toBeDisabled();
  await expect(box.getByRole("button", { name: "Set" }).first()).toBeDisabled();
  // A disabled input looks inactive, not like an editable one.
  const port = box.getByLabel("port", { exact: true });
  await expect(port).toHaveCSS("opacity", "0.5");
  await expect(port).toHaveCSS("border-top-style", "dashed");
  expect(proxy.requests.filter((r) => r["name"] === "web.plugins.set")).toEqual([]);
});

test("the window follows an unload and a reload of the plugin", async ({ page }) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await expect(box.getByLabel("port", { exact: true })).toHaveValue("80");
  proxy.unload();
  await expect(box).toContainText("This plugin is not loaded.");
  proxy.load();
  await expect(box.getByLabel("port", { exact: true })).toHaveValue("80");
  expect(proxy.requests.filter((r) => r["name"] === "web.plugins.get")).toHaveLength(2);
});

test("closes the window", async ({ page }) => {
  await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  await page.getByRole("button", { name: "Close Web plugin" }).click();
  await expect(windowOf(page)).toBeHidden();
});
