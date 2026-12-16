import { expect, test, type WebSocketRoute } from "@playwright/test";

import { PASSWORD, login, runCommand, trackProblems } from "./proxy";

// These run in real time: the heartbeat waits 15 s of silence, then 5 s for an answer.
test.setTimeout(90_000);

/** Frames the page's socket sent and received, as parsed JSON, in order. */
interface Tap {
  /** Frames to the proxy and frames from it. */
  sent: Record<string, unknown>[];
  received: Record<string, unknown>[];
  /** While true, no frame passes in either direction, as on a half-open link. */
  blackhole: boolean;
  /** Sockets the page opened after the first, held with no hello until released. */
  held: WebSocketRoute[];
  first: WebSocketRoute[];
}

async function tap(page: import("@playwright/test").Page): Promise<Tap> {
  const state: Tap = { sent: [], received: [], blackhole: false, held: [], first: [] };
  const parse = (frame: string | Buffer): Record<string, unknown> =>
    JSON.parse(String(frame)) as Record<string, unknown>;
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    if (state.first.length > 0) {
      state.held.push(ws);
      return;
    }
    state.first.push(ws);
    const server = ws.connectToServer();
    ws.onMessage((frame) => {
      state.sent.push(parse(frame));
      if (!state.blackhole) server.send(frame);
    });
    server.onMessage((frame) => {
      state.received.push(parse(frame));
      if (!state.blackhole) ws.send(frame);
    });
    ws.onClose(() => {
      void server.close();
    });
  });
  return state;
}

test("a quiet link is pinged, the proxy answers, and the connection stays open", async ({
  page,
}) => {
  const problems = trackProblems(page);
  const link = await tap(page);
  await login(page, PASSWORD);
  await expect
    .poll(() => link.received.filter((frame) => frame["type"] === "pong").length, {
      timeout: 40_000,
    })
    .toBeGreaterThan(0);
  const ping = link.sent.find((frame) => frame["type"] === "ping");
  const pong = link.received.find((frame) => frame["type"] === "pong");
  expect(ping).toBeDefined();
  expect(pong?.["id"]).toBe(ping?.["id"]);
  await expect(page.getByRole("status").filter({ hasText: /^Connected/ })).toBeVisible();
  expect(link.held).toHaveLength(0);
  expect(problems).toEqual([]);
});

test("a half-open link is dropped, a command is refused and kept, and sends once back", async ({
  page,
}) => {
  const link = await tap(page);
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.links");
  const log = page.getByRole("log");
  await expect(log).toContainText("Click to greet Ann");
  const before = await log.getByText("Click to greet Ann").count();

  // Nothing passes in either direction: the socket looks open to the page, as a half-open
  // link does after a sleeping laptop or a dropped NAT entry.
  link.blackhole = true;
  await expect(page.getByRole("status").filter({ hasText: /Reconnecting|Connecting/ })).toBeVisible(
    { timeout: 30_000 },
  );
  await expect.poll(() => link.held.length, { timeout: 10_000 }).toBeGreaterThan(0);

  const input = page.getByLabel("Command");
  await runCommand(page, "#bp.test.cookbook.links");
  await expect(input).toHaveValue("#bp.test.cookbook.links");
  await expect(page.getByText("Not sent: the connection is not open.")).toBeVisible();

  link.held[link.held.length - 1]?.connectToServer();
  await expect(page.getByRole("status").filter({ hasText: /^Connected/ })).toBeVisible();
  await expect(log.getByText("Click to greet Ann")).toHaveCount(before);
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(log.getByText("Click to greet Ann")).toHaveCount(before + 1);
});
