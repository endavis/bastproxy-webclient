import { expect, test, type Locator, type Page } from "@playwright/test";

import { hello, output, replay, snapshot, update } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

// #181: output that is shorter than its panel sits at the bottom edge; a long one still scrolls.

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function rect(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("no box");
  return box;
}

/** The distance from the last line's bottom edge to the panel's content bottom edge. */
async function gapBelowLastLine(log: Locator): Promise<number> {
  return log.evaluate((el) => {
    const lines = el.querySelectorAll(".line");
    const last = lines[lines.length - 1];
    if (last === undefined) throw new Error("no line");
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    const content = el.getBoundingClientRect().bottom - parseFloat(style?.paddingBottom ?? "0");
    return content - last.getBoundingClientRect().bottom;
  });
}

async function openOutput(page: Page, count: number): Promise<Locator> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(replay(count));
    ws.onMessage((data) => {
      if (typeof data === "string" && data.includes('"look"')) {
        for (let n = 0; n < 80; n += 1) ws.send(output(`new ${n}`, { record: `n${n}` }));
      }
    });
  });
  await page.goto("/");
  const log = page.getByRole("log");
  await expect(log).toContainText(`old ${count - 1} `);
  return log;
}

test("a short output sits at the bottom of the panel and the first line is below the top", async ({
  page,
}) => {
  const log = await openOutput(page, 3);
  expect(Math.abs(await gapBelowLastLine(log))).toBeLessThanOrEqual(1);
  const panel = await rect(log);
  const first = await rect(log.locator(".line").first());
  expect(first.y).toBeGreaterThan(panel.y + panel.height / 2);
  expect(await log.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
});

test("an output that grows past the panel keeps the newest line at the bottom and scrolls back", async ({
  page,
}) => {
  const log = await openOutput(page, 3);
  await page.getByLabel("Command").fill("look");
  await page.getByLabel("Command").press("Enter");
  await expect(log).toContainText("new 79");
  await expect
    .poll(() => log.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight))
    .toBeLessThanOrEqual(4);
  expect(Math.abs(await gapBelowLastLine(log))).toBeLessThanOrEqual(1);
  // The oldest line is still reachable at the start of the scroll range.
  await log.evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(page.getByRole("button", { name: "Jump to newest" })).toBeVisible();
  const panel = await rect(log);
  const first = await rect(log.locator(".line").first());
  expect(first.y).toBeGreaterThanOrEqual(panel.y);
  expect(first.y).toBeLessThan(panel.y + 30);
});

const spans = (text: string): Record<string, unknown>[] => [
  { text, fg: null, bg: null, bold: false },
];

const lines = (prefix: string, count: number): Record<string, unknown>[] =>
  Array.from({ length: count }, (_, n) => ({ spans: spans(`${prefix} ${n}`) }));

const TITLE = "Fill view";

const table = {
  type: "table",
  columns: [{ id: "a", header: spans("A") }],
  rows: [{ type: "row", cells: [spans("cell")] }],
};

const view = (count: number, followEnd: boolean, withTable = false): Record<string, unknown> => ({
  v: 1,
  type: "view",
  title: TITLE,
  header: lines("head", 1),
  body: [{ type: "text", lines: lines("row", count) }, ...(withTable ? [table] : [])],
  footer: [],
  ...(followEnd ? { follow_end: true } : {}),
});

async function openView(
  page: Page,
  followEnd: boolean,
  count: number,
  withTable = false,
): Promise<{ box: Locator; send: (count: number) => void }> {
  let current: { send: (data: string) => void } | undefined;
  await page.routeWebSocket(/\/ws$/, (ws) => {
    current = ws;
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, view(count, followEnd, withTable)));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  const box = page.getByRole("region", { name: TITLE });
  await expect(box).toContainText("head 0");
  return { box, send: (n) => current?.send(update("test.alpha", view(n, followEnd))) };
}

test("a follow_end view shorter than its window fills from the bottom", async ({ page }) => {
  const { box, send } = await openView(page, true, 3);
  const body = box.locator(".body");
  const gap = async (): Promise<number> =>
    body.evaluate((el) => {
      const last = el.querySelector(".follow")?.lastElementChild;
      if (last === null || last === undefined) throw new Error("no last");
      const style = el.ownerDocument.defaultView?.getComputedStyle(el);
      const bottom = el.getBoundingClientRect().bottom - parseFloat(style?.paddingBottom ?? "0");
      return bottom - last.getBoundingClientRect().bottom;
    });
  await expect.poll(gap).toBeLessThanOrEqual(1);
  expect(Math.abs(await gap())).toBeLessThanOrEqual(1);
  const panel = await rect(body);
  expect((await rect(box.getByText("head 0"))).y).toBeGreaterThan(panel.y + panel.height / 3);
  // Grown past the window it is pinned to the end, and scrolled back it reaches the start.
  send(80);
  await expect(box).toContainText("row 79");
  await expect
    .poll(() => body.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight))
    .toBeLessThanOrEqual(4);
  await body.evaluate((el) => {
    el.scrollTop = 0;
  });
  const top = await rect(box.getByText("head 0"));
  expect(top.y).toBeLessThan(panel.y + 40);
  expect(top.y).toBeGreaterThanOrEqual(panel.y);
});

test("a view without follow_end still starts at the top", async ({ page }) => {
  const { box } = await openView(page, false, 3);
  const body = box.locator(".body");
  const panel = await rect(body);
  expect((await rect(box.getByText("head 0"))).y).toBeLessThan(panel.y + 40);
});

test("an auto-sized follow_end window does not grow because of the fill", async ({ page }) => {
  const { box, send } = await openView(page, true, 3);
  await openWindowMenu(page, TITLE, "Auto");
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  const height = async (): Promise<number> => (await rect(box)).height;
  const small = await height();
  send(12);
  await expect.poll(height).toBeGreaterThan(small);
  send(3);
  await expect.poll(height).toBeCloseTo(small, 0);
  // The content of the window still ends at its bottom edge.
  const body = box.locator(".body");
  expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

test("a table in a follow_end view keeps the width it has without follow_end", async ({
  browser,
}) => {
  const width = async (followEnd: boolean): Promise<number> => {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      const { box } = await openView(page, followEnd, 2, true);
      await expect(box).toContainText("cell");
      return (await rect(box.locator("table"))).width;
    } finally {
      await context.close();
    }
  };
  const plain = await width(false);
  expect(Math.abs((await width(true)) - plain)).toBeLessThanOrEqual(1);
});
