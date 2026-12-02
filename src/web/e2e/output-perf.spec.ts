import { expect, test } from "@playwright/test";

import { colouredOutput, hello, replay } from "./socket";

const REPLAY_LINES = 5000;
const STREAMED_LINES = 300;
const BURST = 10;
const P95_BUDGET_MS = 50;

function percentile(sorted: number[], fraction: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
}

test("streaming into a full output panel stays smooth and pinned", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(replay(REPLAY_LINES));
    // Stream once the page asks for it, so the replay has rendered and the panel is full.
    ws.onMessage((data) => {
      if (typeof data === "string" && data.includes('"look"')) {
        // Bursts 25 ms apart, like a busy MUD, so the sample covers many frames.
        for (let burst = 0; burst < STREAMED_LINES / BURST; burst += 1) {
          setTimeout(() => {
            for (let index = burst * BURST; index < (burst + 1) * BURST; index += 1) {
              ws.send(colouredOutput(index));
            }
          }, burst * 25);
        }
      }
    });
  });

  await page.goto("/");
  const log = page.getByRole("log");
  await expect(log).toContainText(`old ${REPLAY_LINES - 1} `);
  await expect(log.locator(".line")).toHaveCount(REPLAY_LINES);

  // Let the replay's own rendering finish, so only the stream is measured: wait for ten calm frames.
  await page.evaluate(`new Promise((resolve) => {
    let calm = 0;
    let last = performance.now();
    const tick = (now) => {
      calm = now - last < 30 ? calm + 1 : 0;
      last = now;
      if (calm >= 10) resolve(true);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })`);

  // Record the gap between animation frames while the stream arrives.
  await page.evaluate(`(() => {
    const state = { gaps: [], sampling: true };
    window.__frames = state;
    let last = performance.now();
    const tick = (now) => {
      state.gaps.push(now - last);
      last = now;
      if (state.sampling) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })()`);

  await page.getByLabel("Command").fill("look");
  await page.getByLabel("Command").press("Enter");
  // textContent does not force layout; toContainText (innerText) would, and skew the frame times.
  await page.evaluate(`new Promise((resolve, reject) => {
    const started = performance.now();
    const poll = () => {
      const last = [...document.querySelectorAll('.line')].at(-1);
      if (last?.textContent?.startsWith('line ${STREAMED_LINES - 1} ')) resolve(true);
      else if (performance.now() - started > 15000) reject(new Error('the stream never finished'));
      else setTimeout(poll, 100);
    };
    poll();
  })`);
  await page.waitForTimeout(200);

  const gaps = (await page.evaluate(
    "(() => { window.__frames.sampling = false; return window.__frames.gaps; })()",
  )) as number[];
  const sorted = [...gaps].sort((a, b) => a - b);
  const p50 = percentile(sorted, 0.5);
  const p95 = percentile(sorted, 0.95);
  const max = sorted[sorted.length - 1] ?? 0;
  console.log(
    `output-perf frames=${sorted.length} p50=${p50.toFixed(1)}ms p95=${p95.toFixed(1)}ms max=${max.toFixed(1)}ms`,
  );
  expect(sorted.length).toBeGreaterThan(5);
  expect(p95).toBeLessThan(P95_BUDGET_MS);

  // Pinned at the bottom: the newest line is in view and there is no jump button.
  await expect(page.getByRole("button", { name: "Jump to newest" })).toHaveCount(0);
  const gap = await log.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);
  expect(gap).toBeLessThanOrEqual(4);
  // The cap holds: 5000 replayed plus 300 streamed leaves the newest 5000.
  await expect(log.locator(".line")).toHaveCount(REPLAY_LINES);
  expect(errors).toEqual([]);
});
