import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Locator, type Page } from "@playwright/test";

import { hello, output, snapshot } from "./socket";
import { toggleWindow } from "./windowMenu";

const KEY = "bastproxy-webclient.output-font";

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
  await toggleWindow(page, "test.alpha");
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
  expect(await family(page.getByRole("menuitem", { name: "Windows ▸", exact: true }))).toBe(
    interfaceFont,
  );
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog).toBeVisible();
  expect(await family(dialog)).toBe(interfaceFont);
});

const size = (locator: Locator): Promise<string> =>
  locator.evaluate(
    (element) => element.ownerDocument.defaultView?.getComputedStyle(element).fontSize ?? "",
  );

async function chooseFont(page: Page, group: "Type" | "Size", name: string): Promise<void> {
  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("menuitem", { name: "Font" }).click();
  await page.getByRole("menuitem", { name: group }).click();
  await page
    .getByRole(group === "Type" ? "menuitemcheckbox" : "menuitem", { name, exact: true })
    .click();
}

test("the View menu changes the font of the output and the input, and it survives a reload", async ({
  page,
}) => {
  await open(page, { hp: 10 });
  const log = page.getByRole("log");
  const input = page.getByLabel("Command");
  const before = { family: await family(log), size: await size(log) };
  await chooseFont(page, "Type", "Sans-serif");
  await expect(input).toBeFocused();
  const interfaceFont = await role(page, "--font-interface");
  expect(await family(log)).toBe(interfaceFont);
  expect(await family(input)).toBe(interfaceFont);
  await chooseFont(page, "Size", "Larger");
  expect(parseFloat(await size(log))).toBeGreaterThan(parseFloat(before.size));
  expect(await size(input)).toBe(await size(log));
  const chosen = { family: await family(log), size: await size(log) };

  await page.reload();
  await expect(log).toContainText("first line of output");
  expect({ family: await family(log), size: await size(log) }).toEqual(chosen);

  await chooseFont(page, "Size", "Default");
  await chooseFont(page, "Type", "Default");
  expect({ family: await family(log), size: await size(log) }).toEqual(before);
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
});

test("the menu bar keeps the interface font after the output font changes", async ({ page }) => {
  await open(page, { hp: 10 });
  const interfaceFont = await role(page, "--font-interface");
  await chooseFont(page, "Type", "Courier New");
  expect(await family(page.getByRole("button", { name: "View" }))).toBe(interfaceFont);
});

test("a tampered stored font is ignored per half", async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ fontFamily: "comic", fontSize: 120 }));
  }, KEY);
  await open(page, { hp: 10 });
  const log = page.getByRole("log");
  expect(await family(log)).toBe(await role(page, "--font-content"));
  expect(await size(log)).toBe("16.8px");
});

test("a font size change sends a new cols message", async ({ page }) => {
  const cols: unknown[] = [];
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "cols") cols.push(message["cols"]);
    });
    ws.send(hello("9.9", []));
    ws.send(output("first line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("first line of output");
  await expect.poll(() => cols.length).toBeGreaterThan(0);
  const first = cols.length;
  await chooseFont(page, "Size", "Larger");
  await expect.poll(() => cols.length).toBeGreaterThan(first);
  expect(Number(cols.at(-1))).toBeLessThan(Number(cols[0]));
});

test("the Appearance dialog's Main output scope changes the output font", async ({ page }) => {
  await open(page, { hp: 10 });
  const log = page.getByRole("log");
  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("menuitem", { name: "Appearance..." }).click();
  const dialog = page.getByRole("dialog", { name: "Appearance" });
  await dialog.getByLabel("Scope").selectOption("output");
  await expect(dialog.getByRole("group", { name: "Colours" })).toHaveCount(0);
  await dialog.getByLabel("Font type").selectOption("courier");
  await expect.poll(() => family(log)).toContain("Courier New");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(
    JSON.stringify({ fontFamily: "courier" }),
  );

  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("menuitem", { name: "Font" }).click();
  await page.getByRole("menuitem", { name: "Type" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: /Courier New$/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});
