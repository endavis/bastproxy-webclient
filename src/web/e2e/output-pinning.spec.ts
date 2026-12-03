import { expect, test, type Page } from "@playwright/test";

import { hello, output, replay } from "./socket";

const REPLAY_LINES = 300;
const BURSTS = 30;
const PER_BURST = 5;
const FILLER = "wrapping words ".repeat(40);

/** Open the page with a mocked socket that streams wrapping lines when "look" is sent. */
async function open(page: Page, errors: string[]): Promise<void> {
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(replay(REPLAY_LINES));
    ws.onMessage((data) => {
      if (typeof data === "string" && data.includes('"look"')) {
        for (let burst = 0; burst < BURSTS; burst += 1) {
          setTimeout(() => {
            for (let n = 0; n < PER_BURST; n += 1) {
              const index = burst * PER_BURST + n;
              ws.send(output(`line ${index} ${FILLER}`, { record: `s${index}` }));
            }
          }, burst * 25);
        }
      }
    });
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText(`old ${REPLAY_LINES - 1} `);
}

const lastIndex = BURSTS * PER_BURST - 1;

async function streamAndWait(page: Page): Promise<void> {
  await page.getByLabel("Command").fill("look");
  await page.getByLabel("Command").press("Enter");
  await expect(page.getByRole("log")).toContainText(`line ${lastIndex} `);
  await page.waitForTimeout(200);
}

const gapOf = (page: Page): Promise<number> =>
  page.getByRole("log").evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);

test("a fast stream of wrapping lines never unpins the panel", async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  await page.evaluate(`(() => {
    window.__jump = 0;
    new MutationObserver(() => {
      for (const button of document.querySelectorAll('button')) {
        if (button.textContent?.includes('Jump to newest')) window.__jump += 1;
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  })()`);
  await streamAndWait(page);
  expect(await page.evaluate("window.__jump")).toBe(0);
  await expect(page.getByRole("button", { name: "Jump to newest" })).toHaveCount(0);
  expect(await gapOf(page)).toBeLessThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("a wheel scroll up unpins and Jump to newest re-pins", async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  await streamAndWait(page);
  const log = page.getByRole("log");
  await log.hover();
  await page.mouse.wheel(0, -600);
  await expect(page.getByRole("button", { name: "Jump to newest" })).toBeVisible();
  await page.getByRole("button", { name: "Jump to newest" }).click();
  await expect(page.getByRole("button", { name: "Jump to newest" })).toHaveCount(0);
  expect(await gapOf(page)).toBeLessThanOrEqual(4);
  await page.getByLabel("Command").fill("look");
  await page.getByLabel("Command").press("Enter");
  await page.waitForTimeout(1200);
  await expect(page.getByRole("button", { name: "Jump to newest" })).toHaveCount(0);
  expect(await gapOf(page)).toBeLessThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("PageUp in the focused log unpins", async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  await streamAndWait(page);
  await page.getByRole("log").focus();
  await page.keyboard.press("PageUp");
  await expect(page.getByRole("button", { name: "Jump to newest" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("resizing the viewport while pinned keeps the newest line in view", async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  await streamAndWait(page);
  await page.setViewportSize({ width: 600, height: 500 });
  await expect.poll(() => gapOf(page)).toBeLessThanOrEqual(4);
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect.poll(() => gapOf(page)).toBeLessThanOrEqual(4);
  await expect(page.getByRole("button", { name: "Jump to newest" })).toHaveCount(0);
  expect(errors).toEqual([]);
});
