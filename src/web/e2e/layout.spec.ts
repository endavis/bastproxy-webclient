import { expect, test, type Page } from "@playwright/test";
import { hello, output } from "./socket";

const states: Record<string, (page: Page) => Promise<void>> = {
  connected: async (page) => {
    await page.routeWebSocket(/\/ws$/, (ws) => {
      ws.send(hello());
      for (let index = 0; index < 200; index += 1) {
        ws.send(output(`line ${index}`, { record: `r${index}` }));
      }
    });
    await page.goto("/");
    await expect(page.getByRole("log")).toContainText("line 199");
  },
  "not logged in": async (page) => {
    await page.routeWebSocket(/\/ws$/, (ws) => {
      ws.close({ code: 4001 });
    });
    await page.goto("/");
    await expect(page.getByText("Not logged in?")).toBeVisible();
  },
};

const sizes = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 375, height: 667 },
];

for (const size of sizes) {
  test.describe(`${size.name} ${size.width}x${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    for (const [name, setup] of Object.entries(states)) {
      test(`the page fills the window exactly when ${name}`, async ({ page }) => {
        await setup(page);

        const page_ = (await page.evaluate(`({
          scrollHeight: document.documentElement.scrollHeight,
          scrollWidth: document.documentElement.scrollWidth,
          innerHeight: window.innerHeight,
          innerWidth: window.innerWidth,
        })`)) as {
          scrollHeight: number;
          scrollWidth: number;
          innerHeight: number;
          innerWidth: number;
        };
        expect(page_.scrollHeight).toBeLessThanOrEqual(page_.innerHeight);
        expect(page_.scrollWidth).toBeLessThanOrEqual(page_.innerWidth);

        const input = await page.locator(".input-line").boundingBox();
        expect(input).not.toBeNull();
        if (input === null) return;
        expect(input.y).toBeGreaterThanOrEqual(0);
        expect(input.x).toBeGreaterThanOrEqual(0);
        expect(input.x + input.width).toBeLessThanOrEqual(page_.innerWidth);
        expect(Math.abs(input.y + input.height - page_.innerHeight)).toBeLessThanOrEqual(1);

        const above = (await page.locator("div.status").count()) > 0 ? "div.status" : "header";
        const bar = await page.locator(above).boundingBox();
        const log = await page.getByRole("log").boundingBox();
        expect(bar).not.toBeNull();
        expect(log).not.toBeNull();
        if (bar === null || log === null) return;
        expect(Math.abs(log.y - (bar.y + bar.height))).toBeLessThanOrEqual(1);
        expect(Math.abs(log.y + log.height - input.y)).toBeLessThanOrEqual(1);
      });
    }
  });
}
