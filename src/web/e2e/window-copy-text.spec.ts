import { expect, test, type Page } from "@playwright/test";

import { hello, snapshot } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

const span = (text: string): Record<string, unknown> => ({
  text,
  fg: null,
  bg: null,
  bold: false,
});

const lines = (...rows: string[]): Record<string, unknown> => ({
  type: "text",
  lines: rows.map((row) => ({ spans: [span(row)] })),
});

const VIEW = {
  v: 1,
  type: "view",
  title: "Copy view",
  body: [
    {
      type: "tabs",
      tabs: [
        { type: "tab", id: "one", label: "One", body: [lines("first tab text")] },
        {
          type: "tab",
          id: "two",
          label: "Two",
          body: [lines("second\ttab", "", "  indented line")],
        },
      ],
    },
  ],
};

async function open(page: Page): Promise<void> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, VIEW));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "Copy view" })).toContainText("first tab text");
}

const windowOf = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: "Copy view" });

test("Copy text copies the current tab's text exactly and shows Copied", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  const box = windowOf(page);
  await box.getByRole("tab", { name: "Two" }).click();
  await expect(box).toContainText("indented line");
  await openWindowMenu(page, "Copy view");
  await page.getByRole("menuitem", { name: "Copy text", exact: true }).click();
  await expect(box.getByText("Copied", { exact: true })).toBeVisible();
  expect(await page.evaluate<string>("navigator.clipboard.readText()")).toBe(
    "second\ttab\n\n  indented line",
  );
  await expect(box.getByText("Copied", { exact: true })).toBeHidden({ timeout: 5000 });
});

test("when the clipboard refuses, the text shows selected and Escape removes it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("denied")) },
    });
  });
  await open(page);
  const box = windowOf(page);
  await openWindowMenu(page, "Copy view");
  await page.getByRole("menuitem", { name: "Copy text", exact: true }).click();
  const area = box.getByRole("textbox", { name: "Text to copy" });
  await expect(area).toBeFocused();
  await expect(area).toHaveValue("first tab text");
  expect(
    await area.evaluate((node) => {
      const field = node as unknown as {
        value: string;
        selectionStart: number;
        selectionEnd: number;
      };
      return field.value.slice(field.selectionStart, field.selectionEnd);
    }),
  ).toBe("first tab text");
  await expect(box.getByText("Copied", { exact: true })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(area).toHaveCount(0);
});

test("Copy text is the last top-level entry of the window menu", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "M: Menu for Copy view" }).click();
  const entries = await page
    .getByRole("menu", { name: "M: Menu for Copy view" })
    .locator(":scope > li > button")
    .allTextContents();
  expect(entries.at(-1)?.trim()).toBe("Copy text");
});
