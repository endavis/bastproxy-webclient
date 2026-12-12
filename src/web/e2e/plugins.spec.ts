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
  const kick = box.getByRole("button", { name: "Run #bp.plugins.core.web.kick" });
  await expect(kick).toBeVisible();
  await expect(kick).toBeDisabled();
  await box.getByRole("tab", { name: "Help" }).click();
  await expect(box).toContainText("The web plugin serves the web client.");
});

test("changes a number and a toggle, and restores a default", async ({ page }) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);

  await box.getByLabel("port", { exact: true }).fill("81");
  await box.getByLabel("port", { exact: true }).press("Enter");
  await expect.poll(() => proxy.values["port"]).toBe(81);
  await expect(box).toContainText("port is now 81");

  await box.getByLabel("enabled", { exact: true }).uncheck();
  await expect.poll(() => proxy.values["enabled"]).toBe(false);

  await box.getByRole("button", { name: "Restore default of port" }).click();
  await expect.poll(() => proxy.values["port"]).toBe(8080);
  await expect(box.getByLabel("port", { exact: true })).toHaveValue("8080");
  await expect(box.getByRole("button", { name: "Restore default of port" })).toHaveCount(0);
});

test("shows the proxy's message when it refuses a value", async ({ page }) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByLabel("port", { exact: true }).fill("99999");
  await box.getByLabel("port", { exact: true }).press("Enter");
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
  await expect(box.getByRole("button", { name: "Reload" })).toBeDisabled();
  await expect(
    box.getByRole("button", { name: "Insert #bp.plugins.core.web.status" }),
  ).toBeEnabled();
  expect(proxy.inputs).toEqual([]);
});

test("a view-only session sees the settings but cannot change them", async ({ page }) => {
  const proxy = await pluginProxy(page, { viewOnly: true });
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await expect(box.getByLabel("port", { exact: true })).toBeDisabled();
  await expect(box.getByRole("button", { name: "Set", exact: true })).toHaveCount(0);
  await expect(box.getByRole("button", { name: "Restore all defaults" })).toBeDisabled();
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

test("a changed setting is marked and Restore all defaults puts it back after a confirmation", async ({
  page,
}) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await expect(box.getByText("modified")).toHaveCount(1);
  await box.getByRole("button", { name: "Restore all defaults" }).click();
  expect(proxy.values["port"]).toBe(80);
  await box.getByRole("button", { name: "No" }).click();
  expect(proxy.values["port"]).toBe(80);
  await box.getByRole("button", { name: "Restore all defaults" }).click();
  await box.getByRole("button", { name: "Yes" }).click();
  await expect.poll(() => proxy.values["port"]).toBe(8080);
  await expect(box.getByText("modified")).toHaveCount(0);
  await expect(box.getByRole("button", { name: "Restore all defaults" })).toBeDisabled();
});

test("a command form builds the line, and Insert puts it in the input bar without sending it", async ({
  page,
}) => {
  const proxy = await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByRole("tab", { name: "Commands" }).click();
  await expect(box.getByRole("heading", { name: "info", level: 3 })).toBeVisible();
  await box.getByLabel("client", { exact: true }).fill("bob smith");
  await box.getByLabel("how", { exact: true }).selectOption("hard");
  await box.getByRole("button", { name: "Insert #bp.plugins.core.web.kick" }).click();
  await expect(page.getByRole("textbox", { name: "Command", exact: true })).toHaveValue(
    '#bp.plugins.core.web.kick "bob smith" --how hard',
  );
  expect(proxy.inputs).toEqual([]);
});

test("names, types, help, defaults, argument names and the header have colours of their own", async ({
  page,
}) => {
  await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  const colourOf = (locator: ReturnType<typeof box.locator>): Promise<string> =>
    locator.evaluate((node) => node.ownerDocument.defaultView?.getComputedStyle(node).color ?? "");

  const port = box.locator(".setting").filter({ has: page.getByLabel("port", { exact: true }) });
  const colours: Record<string, string> = {
    name: await colourOf(port.locator("label")),
    type: await colourOf(port.locator(".type")),
    help: await colourOf(port.locator(".help")),
    default: await colourOf(port.locator(".default")),
    header: await colourOf(box.locator("h2")),
  };
  await box.getByRole("tab", { name: "Commands" }).click();
  colours["argument"] = await colourOf(box.locator("label", { hasText: "client" }));
  const values = Object.values(colours);
  expect(new Set(values).size, JSON.stringify(colours)).toBe(values.length);
});

test("each command has a collapsed Help section that Enter and Space open, without the -h switch", async ({
  page,
}) => {
  await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await box.getByRole("tab", { name: "Commands" }).click();
  const kick = box.locator(".command").filter({ hasText: "#bp.plugins.core.web.kick" });
  const more = kick.locator("details.more");
  await expect(more).not.toHaveAttribute("open", "");
  const summary = more.locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(more).toHaveAttribute("open", "");
  await expect(more).toContainText("Which client");
  await expect(more).toContainText("--how");
  await expect(more).toContainText("choices: soft, hard");
  await page.keyboard.press("Space");
  await expect(more).not.toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(more).toHaveAttribute("open", "");
  await expect(summary).toBeFocused();
  await expect(box.getByLabel("help", { exact: true })).toHaveCount(0);
  await expect(more).not.toContainText("show this help message");
});

test("an extra tab shows after Help and a link in it runs as a call", async ({ page }) => {
  const proxy = await pluginProxy(page, { tabs: true });
  await ready(page);
  await openWeb(page);
  const box = windowOf(page);
  await expect(box.getByRole("tab")).toHaveText(["Settings", "Commands", "Help", "API"]);
  await box.getByRole("tab", { name: "API" }).click();
  await expect(box).toContainText("Functions of the web plugin");
  await expect(box.getByRole("searchbox")).toHaveCount(0);
  await box.getByRole("button", { name: "Show the API" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "The API listing ran",
  );
  await expect(box.getByRole("status")).toHaveCount(0);
  expect(proxy.calls).toEqual(["#bp.plugins.core.web.api"]);
});

test("a proxy that sends no tabs leaves the window with its three tabs", async ({ page }) => {
  await pluginProxy(page);
  await ready(page);
  await openWeb(page);
  await expect(windowOf(page).getByRole("tab")).toHaveText(["Settings", "Commands", "Help"]);
});
