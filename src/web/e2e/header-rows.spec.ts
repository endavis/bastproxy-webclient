import { expect, test, type Locator, type Page } from "@playwright/test";

import { hello, snapshot, update } from "./socket";
import { toggleWindow } from "./windowMenu";

const TITLE = "Header band";

const header = (...texts: string[]): Record<string, unknown>[] =>
  texts.map((text) => ({ spans: [{ text, fg: null, bg: null, bold: false }] }));

const view = (lines: string[]): Record<string, unknown> => ({
  v: 1,
  type: "view",
  title: TITLE,
  header: header(...lines),
  header_rows: 2,
  body: [
    {
      type: "text",
      lines: [{ spans: [{ text: "Body text", fg: null, bg: null, bold: false }] }],
    },
  ],
});

const SIZES: Record<string, string[]> = {
  empty: [],
  short: ["Room"],
  long: ["A very long room name, ".repeat(40)],
};

interface Open {
  band: Locator;
  box: Locator;
  send: (size: string) => void;
}

async function open(page: Page): Promise<Open> {
  let current: { send: (data: string) => void } | undefined;
  await page.routeWebSocket(/\/ws$/, (ws) => {
    current = ws;
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, view(SIZES["short"] ?? [])));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  const box = page.getByRole("region", { name: TITLE });
  await expect(box).toContainText("Body text");
  return {
    box,
    band: box.locator(".headerband"),
    send: (size) => current?.send(update("test.alpha", view(SIZES[size] ?? []))),
  };
}

async function height(band: Locator): Promise<number> {
  const rect = await band.boundingBox();
  if (rect === null) throw new Error("no band");
  return rect.height;
}

test("the band keeps its height whatever the header text, and clips long text", async ({
  page,
}) => {
  const { band, box, send } = await open(page);
  await expect(band).toBeVisible();
  const fixed = await height(band);
  const body = await box.getByText("Body text").boundingBox();
  for (const size of ["empty", "long", "short"]) {
    send(size);
    if (size === "empty") await expect(band.locator(".line")).toHaveCount(0);
    else await expect(band.locator(".line")).toHaveCount(1);
    expect(await height(band)).toBeCloseTo(fixed, 1);
    expect((await box.getByText("Body text").boundingBox())?.y).toBeCloseTo(body?.y ?? 0, 1);
  }
  send("long");
  await expect(band.locator(".line")).toContainText("A very long room name");
  const clipped = await band.evaluate((node) => {
    const line = node.querySelector(".line");
    return line !== null && line.scrollHeight > line.clientHeight;
  });
  expect(clipped).toBe(true);
  expect(await height(band)).toBeCloseTo(fixed, 1);
});

test("the band differs from the body in a dark and in a light window", async ({ page }) => {
  const { box } = await open(page);
  for (const [bg, text] of [
    ["#1a1a1a", "#e5e5e5"],
    ["#f5f5f5", "#111111"],
  ] as const) {
    await box.evaluate(
      (node, colours) => {
        node.style.setProperty("--window-bg", colours[0]);
        node.style.setProperty("--window-text", colours[1]);
      },
      [bg, text],
    );
    const bands = await page.evaluate<string>(
      "getComputedStyle(document.querySelector('.headerband')).backgroundColor",
    );
    expect(bands).not.toBe("");
    await expect(box).not.toHaveCSS("background-color", bands);
  }
});

test("a long header does not widen the window", async ({ page }) => {
  const { box, send } = await open(page);
  const before = (await box.boundingBox())?.width ?? 0;
  send("long");
  await expect(box).toContainText("A very long room name");
  const after = (await box.boundingBox())?.width ?? 0;
  expect(after).toBeCloseTo(before, 1);
});
