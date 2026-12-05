import { expect, test, type Page } from "@playwright/test";

import { hello, output } from "./socket";

async function open(page: Page): Promise<void> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(output("first line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect(page.getByLabel("Command")).toBeFocused();
}

async function openAbout(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  await expect(page.getByRole("dialog", { name: "About" })).toBeVisible();
}

test("About shows both versions and both repository links", async ({ page }) => {
  await open(page);
  await openAbout(page);
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog).toContainText("Web client");
  await expect(dialog).toContainText("9.9");
  const links = dialog.getByRole("link");
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute(
    "href",
    "https://github.com/endavis/bastproxy-webclient",
  );
  await expect(links.nth(1)).toHaveAttribute("href", "https://github.com/endavis/bastproxy");
  for (const index of [0, 1]) {
    await expect(links.nth(index)).toHaveAttribute("target", "_blank");
    await expect(links.nth(index)).toHaveAttribute("rel", "noopener noreferrer");
  }
});

test("the x button closes About and the focus returns to the input", async ({ page }) => {
  await open(page);
  await openAbout(page);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("Escape closes About and the focus returns to the input", async ({ page }) => {
  await open(page);
  await openAbout(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("a click on the backdrop closes About and the focus returns to the input", async ({
  page,
}) => {
  await open(page);
  await openAbout(page);
  await page.mouse.click(2, 2);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("the menu and About work with the keyboard alone", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("log")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Help" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "About" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "About" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("typing while About is open is not sent to the input", async ({ page }) => {
  await open(page);
  await openAbout(page);
  await page.keyboard.type("look");
  await expect(page.getByLabel("Command")).toHaveValue("");
  await expect(page.getByLabel("Command")).not.toBeFocused();
});

test("Escape in the menu closes it and the focus goes to Help", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Help" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(page.getByRole("button", { name: "Help" })).toBeFocused();
});

test("a click inside the dialog does not move the focus to the input", async ({ page }) => {
  await open(page);
  await openAbout(page);
  await page.getByRole("heading", { name: "About" }).click();
  await expect(page.getByLabel("Command")).not.toBeFocused();
  await expect(page.getByRole("dialog", { name: "About" })).toBeVisible();
});

test("a click on the output with the menu open closes the menu and focuses the input", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Help" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.getByRole("log").click({ position: { x: 5, y: 150 } });
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
});

for (const [name, path] of [
  ["Proxy pages", "/"],
  ["Data index", "/data/"],
] as const) {
  test(`${name} opens ${path} on the same origin in a new tab`, async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Help" }).click();
    const popup = page.waitForEvent("popup");
    await page.getByRole("menuitem", { name }).click();
    const opened = await popup;
    await expect(opened).toHaveURL(`${new URL(page.url()).origin}${path}`);
  });
}

const PACKAGES = [
  { name: "aardwolf", version: "1.4.0", url: "https://github.com/endavis/bastproxy-aardwolf" },
  { name: "cookbook", version: "0.2.0.dev3+gabc1234", url: "https://example.org/cookbook" },
  { name: "tools", version: "2.0.0", url: "https://example.org/tools" },
  { name: "nolink", version: "1.0.0" },
];

test("About lists the packages with their links and two dev tags", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello("9.9", [], undefined, false, PACKAGES));
  });
  await page.goto("/");
  await openAbout(page);
  const dialog = page.getByRole("dialog", { name: "About" });
  for (const pkg of PACKAGES) {
    await expect(dialog).toContainText(pkg.name);
    await expect(dialog).toContainText(pkg.version);
  }
  const links = dialog.getByRole("link", { name: /home page$/ });
  await expect(links).toHaveCount(3);
  await expect(links.nth(1)).toHaveAttribute("href", "https://example.org/cookbook");
  for (const index of [0, 1, 2]) {
    await expect(links.nth(index)).toHaveAttribute("target", "_blank");
    await expect(links.nth(index)).toHaveAttribute("rel", "noopener noreferrer");
  }
  await expect(dialog.locator(".dev")).toHaveCount(2);
});

test("a bad packages value still connects and About shows no packages", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello("9.9", [], undefined, false, "bad"));
  });
  await page.goto("/");
  await expect(page.getByLabel("Command")).toBeEnabled();
  await openAbout(page);
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog.locator("tbody tr")).toHaveCount(2);
  await expect(dialog.getByRole("link")).toHaveCount(2);
});

test("About is one table with column headers and each link in its component's row", async ({
  page,
}) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello("9.9", [], undefined, false, PACKAGES));
  });
  await page.goto("/");
  await openAbout(page);
  const dialog = page.getByRole("dialog", { name: "About" });
  const table = dialog.getByRole("table");
  await expect(table).toHaveCount(1);
  await expect(table.getByRole("columnheader")).toHaveText(["Component", "Version", "Link"]);
  await expect(table.getByRole("row")).toHaveCount(PACKAGES.length + 3);
  const proxyRow = table.getByRole("row", { name: /^Proxy/ });
  await expect(proxyRow.getByRole("link")).toHaveAttribute(
    "href",
    "https://github.com/endavis/bastproxy",
  );
  const cookbook = table.getByRole("row", { name: /^cookbook/ });
  await expect(cookbook.getByRole("link", { name: "cookbook home page" })).toHaveAttribute(
    "href",
    "https://example.org/cookbook",
  );
  const nolink = table.getByRole("row", { name: /^nolink/ });
  await expect(nolink.getByRole("link")).toHaveCount(0);
  // The name cell is a rowheader, so the version and the empty link cell are the two cells.
  await expect(nolink.getByRole("cell")).toHaveCount(2);
});
