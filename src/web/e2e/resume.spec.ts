import { expect, test, type WebSocketRoute } from "@playwright/test";

import { hello, output, resumedReplay } from "./socket";

const record = (index: number): string => index.toString(16).padStart(32, "0");
const FIRST = 150;

test("a dropped socket resumes after the last line and keeps the scroll position", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const urls: string[] = [];
  const routes: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    routes.push(ws);
    urls.push(ws.url());
    ws.send(hello());
    if (routes.length === 1) {
      for (let index = 0; index < FIRST; index += 1) {
        ws.send(output(`old ${index}`, { record: record(index) }));
      }
    } else {
      ws.send(
        resumedReplay(
          [
            { text: "new 0", record: record(FIRST) },
            { text: "new 1", record: record(FIRST + 1) },
          ],
          true,
        ),
      );
    }
  });

  await page.goto("/");
  const log = page.getByRole("log");
  await expect(log).toContainText(`old ${FIRST - 1}`);
  expect(urls[0]).not.toContain("resume=");

  // Scroll up, away from the newest line, and remember where.
  const scrolled = await log.evaluate((element) => {
    element.scrollTop = 40;
    return element.scrollTop;
  });
  expect(scrolled).toBeGreaterThan(0);

  routes[0]?.close({ code: 1001 });
  await expect.poll(() => urls.length).toBe(2);
  expect(new URL(urls[1] ?? "").searchParams.get("resume")).toBe(record(FIRST - 1));

  await expect(log).toContainText("new 1");
  await expect(log.locator(".line")).toHaveCount(FIRST + 2);
  await expect(log.getByText("old 0", { exact: true })).toHaveCount(1);
  await expect(log.getByText("new 0", { exact: true })).toHaveCount(1);
  expect(await log.evaluate((element) => element.scrollTop)).toBe(scrolled);
  expect(errors).toEqual([]);
});
