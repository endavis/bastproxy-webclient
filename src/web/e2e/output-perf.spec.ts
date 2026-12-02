import { expect, test } from "@playwright/test";

import { colouredOutput, hello, replay } from "./socket";

const REPLAY_LINES = 5000;
const STREAMED_LINES = 300;
const BURST = 10;

function percentile(sorted: number[], fraction: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
}

test("streaming into a full output panel is batched per frame and stays pinned", async ({
  page,
}) => {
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
    const state = { gaps: [], sampling: true, updates: 0, added: 0, scrolls: 0 };
    window.__frames = state;
    const logEl = document.querySelector('[role="log"]');
    new MutationObserver((records) => {
      const added = records.reduce((sum, record) => sum + record.addedNodes.length, 0);
      if (added > 0) state.updates += 1;
      state.added += added;
    }).observe(logEl, { childList: true });
    const scrollTop = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
    Object.defineProperty(logEl, 'scrollTop', {
      get() { return scrollTop.get.call(this); },
      set(value) { state.scrolls += 1; scrollTop.set.call(this, value); },
    });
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

  const result = (await page.evaluate(
    "(() => { window.__frames.sampling = false; return window.__frames; })()",
  )) as { gaps: number[]; updates: number; added: number; scrolls: number };
  const sorted = [...result.gaps].sort((a, b) => a - b);
  const p50 = percentile(sorted, 0.5);
  const p95 = percentile(sorted, 0.95);
  const max = sorted[sorted.length - 1] ?? 0;
  // Frame times are logged for the record, not asserted: they depend on the machine.
  console.log(
    `output-perf frames=${sorted.length} p50=${p50.toFixed(1)}ms p95=${p95.toFixed(1)}ms max=${max.toFixed(1)}ms updates=${result.updates} scrolls=${result.scrolls}`,
  );
  expect(sorted.length).toBeGreaterThan(5);
  // All 300 streamed lines reached the DOM ...
  expect(result.added).toBe(STREAMED_LINES);
  // ... in at most one DOM update per frame (one per line before batching, 300 updates).
  expect(result.updates).toBeLessThanOrEqual(sorted.length + 1);
  expect(result.updates).toBeLessThan(STREAMED_LINES / 2);
  // ... with at most one scroll to the end per frame.
  expect(result.scrolls).toBeLessThanOrEqual(sorted.length + 1);

  // Pinned at the bottom: the newest line is in view and there is no jump button.
  await expect(page.getByRole("button", { name: "Jump to newest" })).toHaveCount(0);
  const gap = await log.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);
  expect(gap).toBeLessThanOrEqual(4);
  // The cap holds: 5000 replayed plus 300 streamed leaves the newest 5000.
  await expect(log.locator(".line")).toHaveCount(REPLAY_LINES);
  expect(errors).toEqual([]);
});
