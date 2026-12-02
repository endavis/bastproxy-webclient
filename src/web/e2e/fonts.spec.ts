import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Locator, type Page } from "@playwright/test";

import { hello, output, snapshot } from "./socket";

async function open(page: Page, data: unknown): Promise<void> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), data));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
    ws.send(output("first line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("first line of output");
}

const family = (locator: Locator): Promise<string> =>
  locator.evaluate(
    (element) => element.ownerDocument.defaultView?.getComputedStyle(element).fontFamily ?? "",
  );

const role = (page: Page, name: "--font-content" | "--font-interface"): Promise<string> =>
  page.locator("body").evaluate((body, property) => {
    const probe = body.ownerDocument.createElement("span");
    probe.style.fontFamily = `var(${property})`;
    body.append(probe);
    const resolved = body.ownerDocument.defaultView?.getComputedStyle(probe).fontFamily ?? "";
    probe.remove();
    return resolved;
  }, name);

async function openWindow(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitemcheckbox", { name: "test.alpha" }).click();
}

test("the output panel, the input line and raw data content use the content font", async ({
  page,
}) => {
  await open(page, { hp: 10, items: ["a", "b"] });
  await openWindow(page);
  const content = await role(page, "--font-content");
  const interfaceFont = await role(page, "--font-interface");
  expect(content).not.toBe(interfaceFont);
  expect(content).toContain("monospace");
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
  expect(await family(page.getByRole("log"))).toBe(content);
  expect(await family(page.getByLabel("Command"))).toBe(content);
  expect(await family(page.getByRole("region", { name: "test.alpha" }).getByText("hp"))).toBe(
    content,
  );
});

test("a view's content is monospace and its tab strip and window tabs are not", async ({
  page,
}) => {
  const full = JSON.parse(
    readFileSync(join(process.cwd(), "src", "lib", "protocol", "views", "full.json"), "utf8"),
  ) as unknown;
  await open(page, full);
  await openWindow(page);
  const window = page.getByRole("region", { name: "Build service" });
  const content = await role(page, "--font-content");
  const interfaceFont = await role(page, "--font-interface");
  await expect(window.getByRole("tab", { name: "Overview" })).toBeVisible();
  expect(await family(window.getByRole("tabpanel"))).toBe(content);
  expect(await family(window.getByRole("columnheader", { name: "Job" }))).toBe(content);
  expect(await family(window.getByRole("tab", { name: "Overview" }))).toBe(interfaceFont);
});

test("menus, About, and window titlebars use the interface font", async ({ page }) => {
  await open(page, { hp: 10 });
  await openWindow(page);
  const content = await role(page, "--font-content");
  const interfaceFont = await role(page, "--font-interface");
  expect(interfaceFont).toContain("sans-serif");
  expect(interfaceFont).not.toBe(content);

  const menuButton = page.getByRole("button", { name: "Window" });
  expect(await family(menuButton)).toBe(interfaceFont);
  const title = page.getByRole("group", { name: /test\.alpha window/ });
  expect(await family(title)).toBe(interfaceFont);

  await menuButton.click();
  expect(await family(page.getByRole("menuitemcheckbox", { name: "test.alpha" }))).toBe(
    interfaceFont,
  );
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog).toBeVisible();
  expect(await family(dialog)).toBe(interfaceFont);
});
