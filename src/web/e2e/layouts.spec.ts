import { expect, test, type Page } from "@playwright/test";

import { layoutProxy } from "./socket";
import { toggleWindow } from "./windowMenu";

const rect = { x: 40, y: 60, width: 300, height: 200 };

async function ready(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
}

async function openLayouts(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Layouts" }).click();
}

test("saves the open windows under a name and loads them back", async ({ page }) => {
  const proxy = await layoutProxy(page);
  await ready(page);
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");

  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Save as..." }).click();
  const dialog = page.getByRole("dialog", { name: "Save layout" });
  await expect(dialog.getByLabel("Layout name")).toBeFocused();
  await dialog.getByLabel("Layout name").fill("Combat");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".notice")).toContainText("Combat");
  expect([...proxy.layouts.keys()]).toEqual(["Combat"]);
  const saved = proxy.layouts.get("Combat") as {
    version: number;
    windows: Record<string, unknown>;
  };
  expect(saved.version).toBe(1);
  expect(Object.keys(saved.windows)).toEqual(["test.alpha"]);

  await page.getByRole("button", { name: "Close test.alpha" }).click();
  await expect(page.getByRole("region", { name: "test.alpha" })).toBeHidden();
  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Load" }).click();
  await page.getByRole("menuitem", { name: "Combat" }).click();
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
});

test("a saved layout restores a window's colours and transparency", async ({ page }) => {
  await layoutProxy(page, {
    layouts: {
      Pretty: {
        version: 1,
        windows: {
          "test.alpha": {
            open: true,
            ...rect,
            colors: { background: "#336699", text: "#ffaa00" },
            transparency: 25,
          },
        },
      },
    },
  });
  await ready(page);
  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Load" }).click();
  await page.getByRole("menuitem", { name: "Pretty" }).click();
  const box = page.getByRole("region", { name: "test.alpha" });
  await expect(box).toContainText("hp");
  await expect(box).toHaveCSS("background-color", "rgba(51, 102, 153, 0.75)");
  await expect(box).toHaveCSS("color", "rgb(255, 170, 0)");
});

test("loading a layout closes the windows it does not have", async ({ page }) => {
  await layoutProxy(page, {
    layouts: { Solo: { version: 1, windows: { "test.beta": { open: true, ...rect } } } },
  });
  await ready(page);
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "test.alpha" })).toBeVisible();
  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Load" }).click();
  await page.getByRole("menuitem", { name: "Solo" }).click();
  await expect(page.getByRole("region", { name: "test.beta" })).toBeVisible();
  await expect(page.getByRole("region", { name: "test.alpha" })).toBeHidden();
});

test("renames, makes default and deletes a layout", async ({ page }) => {
  const proxy = await layoutProxy(page, {
    layouts: { Old: { version: 1, windows: {} } },
  });
  await ready(page);

  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("menuitem", { name: "Old" }).click();
  const rename = page.getByRole("dialog", { name: "Rename layout" });
  await rename.getByLabel("New name").fill("Fresh");
  await rename.getByRole("button", { name: "Rename" }).click();
  await expect(rename).toBeHidden();
  expect([...proxy.layouts.keys()]).toEqual(["Fresh"]);

  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Set as default" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Fresh" }).click();
  await expect.poll(() => proxy.defaultName()).toBe("Fresh");

  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Clear default" }).click();
  await expect.poll(() => proxy.defaultName()).toBeNull();

  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("menuitem", { name: "Fresh" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete layout" });
  await expect(confirm).toContainText("Fresh");
  expect(proxy.layouts.size).toBe(1);
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  expect(proxy.layouts.size).toBe(0);
});

test("a save the proxy refuses shows its error in the dialog", async ({ page }) => {
  await layoutProxy(page, { layouts: { Taken: { version: 1, windows: {} } } });
  await ready(page);
  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("menuitem", { name: "Taken" }).click();
  const dialog = page.getByRole("dialog", { name: "Rename layout" });
  await dialog.getByLabel("New name").fill("Taken");
  await dialog.getByRole("button", { name: "Rename" }).click();
  await expect(dialog.getByRole("alert")).toContainText("already exists");
  await expect(dialog).toBeVisible();
});

test("a browser with no saved windows starts with the default layout", async ({ page }) => {
  await layoutProxy(page, {
    layouts: { Home: { version: 1, windows: { "test.beta": { open: true, ...rect } } } },
    defaultName: "Home",
  });
  await ready(page);
  await expect(page.getByRole("region", { name: "test.beta" })).toContainText("hp");
  await expect(page.getByRole("region", { name: "test.alpha" })).toBeHidden();
});

test("a browser with saved windows keeps them and does not load the default", async ({ page }) => {
  const proxy = await layoutProxy(page, {
    layouts: { Home: { version: 1, windows: { "test.beta": { open: true, ...rect } } } },
    defaultName: "Home",
  });
  await page.addInitScript(
    `window.localStorage.setItem("bastproxy-webclient.window.test.alpha", ${JSON.stringify(
      JSON.stringify({ open: true, ...rect }),
    )});`,
  );
  await ready(page);
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
  await expect(page.getByRole("region", { name: "test.beta" })).toBeHidden();
  expect(proxy.requests.map((r) => r["name"])).not.toContain("web.layouts.load");
});

test("a view-only session can load layouts but not change them", async ({ page }) => {
  const proxy = await layoutProxy(page, {
    access: "view-only",
    layouts: { Solo: { version: 1, windows: { "test.beta": { open: true, ...rect } } } },
  });
  await ready(page);
  await openLayouts(page);
  await expect(page.getByRole("menuitem", { name: "Save as..." })).toBeHidden();
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeHidden();
  await page.getByRole("menuitem", { name: "Load" }).click();
  await page.getByRole("menuitem", { name: "Solo" }).click();
  await expect(page.getByRole("region", { name: "test.beta" })).toBeVisible();
  // The hello says view only, so nothing asks the proxy by trying a write.
  expect(proxy.requests.filter((request) => request["name"] === "web.layouts.save")).toEqual([]);
});

test("a proxy without the layouts plugin has no Layouts entry", async ({ page }) => {
  const proxy = await layoutProxy(page, { access: "missing" });
  await ready(page);
  await page.getByRole("button", { name: "Window" }).click();
  await expect(page.getByRole("menuitem", { name: "Windows ▸", exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Layouts" })).toBeHidden();
  expect(proxy.requests.map((request) => request["name"])).toEqual(["web.layouts.list"]);
});

test("every row of the Layouts menu stays on one line", async ({ page }) => {
  await layoutProxy(page, {
    layouts: { Home: { version: 1, windows: {} } },
    defaultName: "Home",
  });
  await ready(page);
  await openLayouts(page);
  const rows = page.locator("li > button[role^='menuitem']:visible");
  const heights = await rows.evaluateAll((buttons) =>
    buttons.map((button) => Math.round(button.getBoundingClientRect().height)),
  );
  expect(heights.length).toBeGreaterThan(3);
  expect(new Set(heights).size).toBe(1);
});

test("a layout's global appearance recolours windows, and a layout without one clears it", async ({
  page,
}) => {
  await layoutProxy(page, {
    layouts: {
      Warm: {
        version: 1,
        windows: { "test.alpha": { open: true, ...rect } },
        appearance: { colors: { text: "#ffaa00" } },
      },
      Plain: { version: 1, windows: { "test.alpha": { open: true, ...rect } } },
    },
  });
  await ready(page);
  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Load" }).click();
  await page.getByRole("menuitem", { name: "Warm" }).click();
  const box = page.getByRole("region", { name: "test.alpha" });
  await expect(box).toContainText("hp");
  await expect(box).toHaveCSS("color", "rgb(255, 170, 0)");

  await openLayouts(page);
  await page.getByRole("menuitem", { name: "Load" }).click();
  await page.getByRole("menuitem", { name: "Plain" }).click();
  await expect(box).toHaveCSS("color", "rgb(229, 229, 229)");
});
