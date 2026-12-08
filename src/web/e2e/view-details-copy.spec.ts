import { expect, test, type Page } from "@playwright/test";

import { hello, snapshot, viewOnlyError } from "./socket";
import { toggleWindow } from "./windowMenu";

const span = (text: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  text,
  fg: null,
  bg: null,
  bold: false,
  ...extra,
});

const lines = (...rows: Record<string, unknown>[][]): Record<string, unknown> => ({
  type: "text",
  lines: rows.map((spans) => ({ spans })),
});

const VIEW = {
  v: 1,
  type: "view",
  title: "Sections",
  body: [
    {
      type: "details",
      summary: { spans: [span("Server status", { bold: true })] },
      body: [
        lines([span("Uptime: 3 days")]),
        {
          type: "details",
          summary: { spans: [span("Inner section")] },
          body: [lines([span("deep text")])],
        },
      ],
    },
    {
      type: "details",
      summary: { spans: [span("Already open")] },
      body: [lines([span("open text")])],
      open: true,
    },
    lines(
      [span("Address: "), span("localhost:9999", { copy: "localhost:9999" })],
      [span("Sample config", { copy: "host = localhost\nport = 9999" })],
    ),
  ],
};

async function open(page: Page, options: { viewOnly?: boolean } = {}): Promise<void> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, VIEW));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
    if (options.viewOnly === true) ws.send(viewOnlyError());
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "Sections" })).toContainText("Server status");
}

const windowOf = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: "Sections" });

test("a details section is collapsed unless open, and Enter and Space toggle it", async ({
  page,
}) => {
  await open(page);
  const box = windowOf(page);
  const status = box.locator("details", { hasText: "Server status" }).first();
  const already = box.locator("details", { hasText: "Already open" });
  await expect(status).not.toHaveAttribute("open", "");
  await expect(already).toHaveAttribute("open", "");
  await expect(box.getByText("Uptime: 3 days")).toBeHidden();
  await expect(box.getByText("open text")).toBeVisible();

  const summary = status.locator("> summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(status).toHaveAttribute("open", "");
  await expect(box.getByText("Uptime: 3 days")).toBeVisible();
  await expect(box.getByText("deep text")).toBeHidden();
  await page.keyboard.press("Space");
  await expect(status).not.toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(status).toHaveAttribute("open", "");
  await expect(summary).toBeFocused();

  await box.getByText("Inner section").click();
  await expect(box.getByText("deep text")).toBeVisible();
});

test("clicking a copy span puts its text on the clipboard and shows Copied", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  const box = windowOf(page);
  await box.getByRole("button", { name: "Sample config" }).click();
  await expect(box.getByText("Copied")).toBeVisible();
  expect(await page.evaluate<string>("navigator.clipboard.readText()")).toBe(
    "host = localhost\nport = 9999",
  );
  await expect(box.getByText("Copied")).toBeHidden({ timeout: 5000 });
  await box.getByRole("button", { name: "localhost:9999" }).click();
  expect(await page.evaluate<string>("navigator.clipboard.readText()")).toBe("localhost:9999");
});

test("a copy span works in a view-only session", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, { viewOnly: true });
  const box = windowOf(page);
  await box.getByRole("button", { name: "localhost:9999" }).click();
  await expect(box.getByText("Copied")).toBeVisible();
  expect(await page.evaluate<string>("navigator.clipboard.readText()")).toBe("localhost:9999");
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
  await box.getByRole("button", { name: "Sample config" }).click();
  const area = box.getByRole("textbox", { name: "Text to copy" });
  await expect(area).toBeFocused();
  await expect(area).toHaveValue("host = localhost\nport = 9999");
  expect(
    await area.evaluate((node) => {
      const field = node as unknown as {
        value: string;
        selectionStart: number;
        selectionEnd: number;
      };
      return field.value.slice(field.selectionStart, field.selectionEnd);
    }),
  ).toBe("host = localhost\nport = 9999");
  await expect(box.getByText("Copied")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(area).toHaveCount(0);
});
