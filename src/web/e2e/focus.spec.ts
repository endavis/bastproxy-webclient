import { expect, test, type Page } from "@playwright/test";

import { hello, output } from "./socket";

async function open(page: Page, options: { viewOnly?: boolean } = {}): Promise<string[]> {
  const received: string[] = [];
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((message) => {
      received.push(String(message));
    });
    ws.send(hello());
    ws.send(output("first line of output", { record: "r1" }));
    if (options.viewOnly) {
      ws.send(JSON.stringify({ v: 1, type: "error", code: "view_only", message: "view only" }));
    }
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("first line of output");
  return received;
}

test("the input has the focus on load", async ({ page }) => {
  await open(page);
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("a plain click on the output returns focus to the input", async ({ page }) => {
  await open(page);
  await page.getByRole("log").focus();
  await expect(page.getByRole("log")).toBeFocused();
  await page.getByRole("log").click({ position: { x: 5, y: 150 } });
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("a selection survives and can be copied", async ({ page }) => {
  await open(page);
  await page.getByText("first line of output").dblclick();
  await expect(page.getByLabel("Command")).not.toBeFocused();
  const selected = await page.evaluate("window.getSelection()?.toString() ?? ''");
  expect(selected).not.toBe("");
  await page.keyboard.press("ControlOrMeta+c");
  await expect(page.getByLabel("Command")).not.toBeFocused();
  expect(await page.evaluate("window.getSelection()?.toString() ?? ''")).toBe(selected);
});

test("typing while the output has the focus lands in the input", async ({ page }) => {
  await open(page);
  await page.getByRole("log").focus();
  await page.keyboard.type("look");
  await expect(page.getByLabel("Command")).toHaveValue("look");
});

test("Jump to newest scrolls and then focuses the input", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    for (let index = 0; index < 200; index += 1) {
      ws.send(output(`line ${index}`, { record: `r${index}` }));
    }
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("line 199");
  await page.getByRole("log").evaluate((element) => {
    element.scrollTop = 0;
  });
  const jump = page.getByRole("button", { name: "Jump to newest" });
  await expect(jump).toBeVisible();
  await jump.click();
  await expect(jump).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("a view-only session forces no focus", async ({ page }) => {
  await open(page, { viewOnly: true });
  await expect(page.getByLabel("Command")).toBeDisabled();
  await page.getByRole("log").click({ position: { x: 5, y: 150 } });
  await expect(page.getByLabel("Command")).not.toBeFocused();
});

test("a typed key with output selected moves the focus to the input", async ({ page }) => {
  await open(page);
  await page.getByText("first line of output").dblclick();
  await expect(page.getByLabel("Command")).not.toBeFocused();
  await page.keyboard.type("look");
  await expect(page.getByLabel("Command")).toHaveValue("look");
});

test("the window regaining focus returns it to the input despite a selection", async ({ page }) => {
  await open(page);
  await page.getByText("first line of output").dblclick();
  await expect(page.getByLabel("Command")).not.toBeFocused();
  await page.evaluate(
    'window.dispatchEvent(new Event("blur")); window.dispatchEvent(new Event("focus"));',
  );
  await expect(page.getByLabel("Command")).toBeFocused();
  await page.keyboard.type("n");
  await expect(page.getByLabel("Command")).toHaveValue("n");
});

test("a view-only session keeps no focus when the window regains it", async ({ page }) => {
  await open(page, { viewOnly: true });
  await page.evaluate('window.dispatchEvent(new Event("focus"))');
  await expect(page.getByLabel("Command")).not.toBeFocused();
});
