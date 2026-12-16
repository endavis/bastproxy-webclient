import { expect, test, type Page, type WebSocketRoute } from "@playwright/test";

import { hello, output, pingRefused, pong } from "./socket";

const START = Date.UTC(2030, 0, 1);
const CONNECTED = "Connected to proxy 9.9";
const NOT_SENT = "Not sent: the connection is not open.";

interface Harness {
  routes: WebSocketRoute[];
  /** The ping frames each socket received, in order, by socket index. */
  pings: Record<string, unknown>[][];
  inputs: string[];
  problems: string[];
  /** Hold every socket after the current ones with no hello, as a reconnect that has not finished. */
  hold: () => void;
  /** Let the held socket say hello. */
  restore: () => void;
}

type Mode = "silent" | "answer" | "refuse";

/** Route `/ws` to a proxy that says hello and answers a ping as `mode` says. */
async function start(page: Page, mode: Mode): Promise<Harness> {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  await page.clock.install({ time: START });
  const routes: WebSocketRoute[] = [];
  const pings: Record<string, unknown>[][] = [];
  const inputs: string[] = [];
  let holding = false;
  let held: WebSocketRoute | null = null;
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    routes.push(ws);
    const mine: Record<string, unknown>[] = [];
    pings.push(mine);
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "input") inputs.push(String(message["text"]));
      if (message["type"] !== "ping") return;
      mine.push(message);
      if (mode === "answer") ws.send(pong(message["id"]));
      if (mode === "refuse") ws.send(pingRefused());
    });
    if (holding) held = ws;
    else ws.send(hello());
  });
  return {
    routes,
    pings,
    inputs,
    problems,
    hold: () => {
      holding = true;
    },
    restore: () => {
      holding = false;
      held?.send(hello());
      held = null;
    },
  };
}

/** The page's clock, which is the fake one once installed. */
const fakeNow = (page: Page): Promise<number> => page.evaluate(() => Date.now());

/** Load the page, wait for the hello, pause the clock, and return the page time of the hello. */
async function ready(page: Page): Promise<number> {
  await page.goto("/");
  await expect(page.getByText(CONNECTED)).toBeVisible();
  const heardAt = await fakeNow(page);
  await page.clock.pauseAt(new Date(heardAt + 1000));
  return heardAt;
}

/**
 * Run the page's clock in steps (1 s unless given), pausing in real time after each so an answer the mocked proxy
 * sent reaches the page before its next timer fires.
 */
async function advance(page: Page, ms: number, step = 1000): Promise<void> {
  for (let elapsed = 0; elapsed < ms; elapsed += step) {
    await page.clock.runFor(step);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

const count = (harness: Harness, index = 0): number => harness.pings[index]?.length ?? 0;

test("a silent socket is pinged at 15 s, dropped by 20 s, refuses a command and recovers", async ({
  page,
}) => {
  const harness = await start(page, "silent");
  const heardAt = await ready(page);
  harness.hold();

  // The ping goes 15 s after the last frame, the hello; the 1 s allows for the page's own lag.
  await advance(page, 13000);
  expect(count(harness)).toBe(0);
  for (let steps = 0; count(harness) === 0 && steps < 8; steps += 1) await advance(page, 500, 500);
  await expect.poll(() => count(harness)).toBe(1);
  const pingAt = await fakeNow(page);
  expect(pingAt - heardAt).toBeGreaterThanOrEqual(14000);
  expect(pingAt - heardAt).toBeLessThanOrEqual(16500);
  expect(harness.pings[0]?.[0]).toMatchObject({ v: 1, type: "ping" });

  // The drop comes 5 s after the ping: still open at 4 s, reconnecting at 5 s.
  await advance(page, 4000);
  await expect(page.getByText(CONNECTED)).toBeVisible();
  await advance(page, 1000);
  await expect(page.getByRole("status").filter({ hasText: /^Reconnecting/ })).toBeVisible();
  await advance(page, 1000);
  await expect.poll(() => harness.routes.length).toBe(2);

  const input = page.getByLabel("Command");
  await input.fill("look");
  await input.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: NOT_SENT })).toBeVisible();
  await expect(input).toHaveValue("look");
  expect(harness.inputs).toEqual([]);

  harness.restore();
  await expect(page.getByText(CONNECTED)).toBeVisible();
  expect(harness.inputs).toEqual([]);
  await input.press("Enter");
  await expect.poll(() => harness.inputs).toEqual(["look"]);
  await expect(input).toHaveValue("");
  expect(harness.problems).toEqual([]);
});

test("answered pings keep the connection open", async ({ page }) => {
  const harness = await start(page, "answer");
  await ready(page);
  await advance(page, 60000);
  await expect.poll(() => count(harness)).toBeGreaterThanOrEqual(3);
  await expect(page.getByText(CONNECTED)).toBeVisible();
  expect(harness.routes).toHaveLength(1);
  expect(harness.problems).toEqual([]);
});

test("traffic every 5 s means no ping at all", async ({ page }) => {
  const harness = await start(page, "silent");
  await ready(page);
  for (let index = 0; index < 12; index += 1) {
    await page.clock.runFor(5000);
    harness.routes[0]?.send(output(`line ${index}`, { record: `r${index}` }));
    // The page's clock is paused, so it cannot render; give the frame time to arrive.
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  expect(count(harness)).toBe(0);
  await expect(page.getByText(CONNECTED)).toBeVisible();
  expect(harness.routes).toHaveLength(1);
});

test("an old proxy that refuses ping keeps the connection open", async ({ page }) => {
  const harness = await start(page, "refuse");
  await ready(page);
  await advance(page, 60000);
  await expect.poll(() => count(harness)).toBeGreaterThanOrEqual(3);
  await expect(page.getByText(CONNECTED)).toBeVisible();
  expect(harness.routes).toHaveLength(1);
  expect(harness.problems).toEqual([]);
});

test("a command typed 4 s after the link went silent is held, refused and kept", async ({
  page,
}) => {
  const harness = await start(page, "silent");
  await ready(page);
  harness.hold();
  await advance(page, 3000);
  const input = page.getByLabel("Command");
  await input.fill("look");
  await input.press("Enter");

  // Held for a probe: a ping went out at once, the command did not, the text stays.
  await expect.poll(() => count(harness)).toBe(1);
  expect(harness.inputs).toEqual([]);
  await expect(input).toHaveValue("look");

  // The pong never comes: 5 s later the command is refused, the text is still there.
  await advance(page, 5000);
  await expect(page.getByRole("status").filter({ hasText: NOT_SENT })).toBeVisible();
  await expect(input).toHaveValue("look");
  expect(harness.inputs).toEqual([]);
  await advance(page, 1000);
  await expect.poll(() => harness.routes.length).toBe(2);

  harness.restore();
  await expect(page.getByText(CONNECTED)).toBeVisible();
  expect(harness.inputs).toEqual([]);
  await input.press("Enter");
  await expect.poll(() => harness.inputs).toEqual(["look"]);
  await expect(input).toHaveValue("");
  expect(harness.problems).toEqual([]);
});

test("a command after a long idle is sent once the pong comes, with the text cleared then", async ({
  page,
}) => {
  const harness = await start(page, "answer");
  await ready(page);
  await advance(page, 5000);
  const input = page.getByLabel("Command");
  await input.fill("look");
  await input.press("Enter");
  await expect.poll(() => harness.inputs).toEqual(["look"]);
  await expect(input).toHaveValue("");
  expect(count(harness)).toBe(1);
  expect(harness.problems).toEqual([]);
});

test("a command sent soon after something was heard goes with no ping", async ({ page }) => {
  const harness = await start(page, "silent");
  await ready(page);
  harness.routes[0]?.send(output("hi", { record: "r1" }));
  await new Promise((resolve) => setTimeout(resolve, 100));
  const input = page.getByLabel("Command");
  await input.fill("look");
  await input.press("Enter");
  await expect.poll(() => harness.inputs).toEqual(["look"]);
  expect(count(harness)).toBe(0);
});
