import { expect, test, type WebSocketRoute } from "@playwright/test";

const span = (text: string, fg: number | null = null, bold = false) => ({
  text,
  fg,
  bg: null,
  bold,
});

test("shows output, sends input and the window size, and breaks no CSP", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });

  const received: Record<string, unknown>[] = [];
  let route: WebSocketRoute | undefined;
  await page.routeWebSocket(/\/ws$/, (ws) => {
    route = ws;
    ws.onMessage((data) => {
      received.push(JSON.parse(String(data)) as Record<string, unknown>);
    });
    ws.send(
      JSON.stringify({
        v: 1,
        type: "hello",
        protocol: 1,
        proxy: "9.9",
        connection: "c",
        topics: [],
        view_only: false,
      }),
    );
    ws.send(
      JSON.stringify({
        v: 1,
        type: "output",
        spans: [span("hello ", 2, true), span("<b>world</b>")],
        prompt: false,
        record: "r1",
      }),
    );
    ws.send(
      JSON.stringify({
        v: 1,
        type: "output",
        spans: [span("HP 10> ")],
        prompt: true,
        record: "r2",
      }),
    );
  });

  await page.goto("/");

  await expect(page.getByRole("log")).toContainText("hello <b>world</b>");
  await expect(page.locator(".line b")).toHaveCount(0);
  await expect(page.locator(".fg-2.bold")).toHaveText("hello ");
  await expect(page.locator(".prompt")).toBeVisible();
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();

  await page.getByLabel("Command").fill("look");
  await page.getByLabel("Command").press("Enter");
  await expect
    .poll(() => received.some((m) => m["type"] === "input" && m["text"] === "look"))
    .toBe(true);
  expect(received).toContainEqual({ v: 1, type: "input", text: "look" });

  const sizes = (): number[] =>
    received.filter((m) => m["type"] === "cols").map((m) => Number(m["cols"]));
  await expect.poll(() => sizes().length).toBeGreaterThan(0);
  const wide = sizes()[sizes().length - 1] ?? 0;
  expect(wide).toBeGreaterThan(0);

  await page.setViewportSize({ width: 400, height: 600 });
  await expect.poll(() => sizes()[sizes().length - 1] ?? wide).toBeLessThan(wide);

  expect(route).toBeDefined();
  expect(problems).toEqual([]);
});
