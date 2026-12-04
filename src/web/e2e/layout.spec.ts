import { expect, test, type Page } from "@playwright/test";
import { hello, output, snapshot } from "./socket";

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
  "the Help menu is open": async (page) => {
    await page.routeWebSocket(/\/ws$/, (ws) => {
      ws.send(hello());
      for (let index = 0; index < 200; index += 1) {
        ws.send(output(`line ${index}`, { record: `r${index}` }));
      }
    });
    await page.goto("/");
    await expect(page.getByRole("log")).toContainText("line 199");
    await page.getByRole("button", { name: "Help" }).click();
    await expect(page.getByRole("menu")).toBeVisible();
  },
  "the About dialog is open": async (page) => {
    await page.routeWebSocket(/\/ws$/, (ws) => {
      ws.send(hello());
      for (let index = 0; index < 200; index += 1) {
        ws.send(output(`line ${index}`, { record: `r${index}` }));
      }
    });
    await page.goto("/");
    await expect(page.getByRole("log")).toContainText("line 199");
    await page.getByRole("button", { name: "Help" }).click();
    await page.getByRole("menuitem", { name: "About" }).click();
    await expect(page.getByRole("dialog", { name: "About" })).toBeVisible();
  },
  "a data window is open": async (page) => {
    await page.routeWebSocket(/\/ws$/, (ws) => {
      ws.onMessage((data) => {
        const message = JSON.parse(String(data)) as { type: string; topic?: string };
        if (message.type === "subscribe" && message.topic !== undefined) {
          ws.send(snapshot(message.topic, { hp: 10 }));
        }
      });
      ws.send(hello("9.9", ["test.alpha"]));
      for (let index = 0; index < 200; index += 1) {
        ws.send(output(`line ${index}`, { record: `r${index}` }));
      }
    });
    await page.goto("/");
    await expect(page.getByRole("log")).toContainText("line 199");
    await page.getByRole("button", { name: "Window" }).click();
    await page.getByRole("menuitemcheckbox", { name: "test.alpha" }).click();
    const window_ = page.getByRole("region", { name: "test.alpha" });
    await expect(window_).toContainText("hp");
    const box = await window_.boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (box === null || viewport === null) return;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  },
  "not logged in": async (page) => {
    await page.routeWebSocket(/\/ws$/, (ws) => {
      ws.close({ code: 4001 });
    });
    await page.goto("/");
    await expect(page.getByText("Not logged in?")).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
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
        const status = await page.locator("div.status").boundingBox();
        expect(status).not.toBeNull();
        if (status === null) return;
        expect(Math.abs(status.y - (input.y + input.height))).toBeLessThanOrEqual(1);
        expect(Math.abs(status.y + status.height - page_.innerHeight)).toBeLessThanOrEqual(1);

        const bar = await page.locator("header").boundingBox();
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

test("the menu bar has its own background colour", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(output("a line", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("a line");
  await expect(page.locator("header")).toHaveCSS("background-color", "rgb(30, 36, 51)");
  await expect(page.getByRole("log")).not.toHaveCSS("background-color", "rgb(30, 36, 51)");
});
