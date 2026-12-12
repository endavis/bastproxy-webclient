import { expect, test, type Page } from "@playwright/test";

import { hello, snapshot } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

const span = (text: string): Record<string, unknown> => ({
  text,
  fg: null,
  bg: null,
  bold: false,
});

const lines = (...rows: string[]): Record<string, unknown> => ({
  type: "text",
  lines: rows.map((row) => ({ spans: [span(row)] })),
});

const details = (
  summary: string,
  body: unknown[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  type: "details",
  summary: { spans: [span(summary)] },
  body,
  ...extra,
});

// #161: a summary's text lines up with a plain line, at the top level and nested.
const VIEW = {
  v: 1,
  type: "view",
  title: "Aligned",
  header: [{ spans: [span("Lvl  Date")] }],
  body: [
    lines("  1  today"),
    details("  2  later", [lines("  3  body")]),
    details("  4  open", [lines("  5  plain"), details("Inner", [lines("deep")])], { open: true }),
  ],
};

async function open(page: Page): Promise<void> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, VIEW));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "Aligned" })).toContainText("Lvl  Date");
}

const box = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: "Aligned" });

/** The left edge of the first text node under the element matched by `selector` and `text`. */
async function textLeft(page: Page, selector: string, text: string): Promise<number> {
  return page.evaluate<number>(`(() => {
    const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find(
      (candidate) => candidate.textContent === ${JSON.stringify(text)},
    );
    if (element === undefined) throw new Error("no element");
    const node = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode();
    if (node === null) throw new Error("no text node");
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect().left;
  })()`);
}

test("a summary's text lines up with a plain line, top level and nested", async ({ page }) => {
  await open(page);
  const plain = await textLeft(page, ".line", "  1  today");
  expect(await textLeft(page, "summary", "  2  later")).toBeCloseTo(plain, 0);
  expect(await textLeft(page, "summary", "  4  open")).toBeCloseTo(plain, 0);
  expect(Math.abs((await textLeft(page, ".line", "Lvl  Date")) - plain)).toBeLessThan(0.5);

  // A nested summary lines up with the plain line beside it in the same body.
  const bodyPlain = await textLeft(page, ".line", "  5  plain");
  expect(Math.abs((await textLeft(page, "summary", "Inner")) - bodyPlain)).toBeLessThan(0.5);
});

test("the marker shows, a click on it toggles, and the accessible name is the text", async ({
  page,
}) => {
  await open(page);
  const section = box(page).locator("details", { hasText: "  2  later" }).first();
  const summary = section.locator("> summary");
  const marker = await summary.evaluate((node) => {
    const style = (
      globalThis as unknown as {
        getComputedStyle: (element: unknown, pseudo: string) => { content: string };
      }
    ).getComputedStyle(node, "::before");
    return style.content;
  });
  expect(marker).not.toBe("none");
  expect(marker).toContain("▶");
  await expect(section).not.toHaveAttribute("open", "");

  const at = await summary.boundingBox();
  if (at === null) throw new Error("no summary box");
  const textX = await textLeft(page, "summary", "  2  later");
  // The marker hangs left of the text, inside the gutter.
  await page.mouse.click((at.x + textX) / 2, at.y + at.height / 2);
  await expect(section).toHaveAttribute("open", "");
  await page.mouse.click((at.x + textX) / 2, at.y + at.height / 2);
  await expect(section).not.toHaveAttribute("open", "");

  await expect(box(page).getByRole("group").first()).toBeVisible();
  const name = await summary.evaluate((node) => node.textContent);
  expect(name).toBe("  2  later");
});

test("under Auto size the marker is not clipped and the window does not scroll sideways", async ({
  page,
}) => {
  await open(page);
  await openWindowMenu(page, "Aligned", "Auto");
  await page.getByRole("menuitemcheckbox", { name: "Auto size", exact: true }).click();
  const state = (): Promise<{ markerLeft: number; bodyLeft: number; fits: boolean }> =>
    box(page)
      .locator(".body")
      .first()
      .evaluate((body) => {
        const dom = globalThis as unknown as {
          document: {
            createRange: () => {
              selectNodeContents: (node: unknown) => void;
              getBoundingClientRect: () => { left: number };
            };
            createTreeWalker: (root: unknown, what: number) => { nextNode: () => unknown };
          };
          getComputedStyle: (element: unknown) => { fontSize: string };
        };
        const found = body.querySelector("summary");
        if (found === null) throw new Error("no summary");
        const text = dom.document.createTreeWalker(found, 4).nextNode();
        if (text === null) throw new Error("no summary text");
        const range = dom.document.createRange();
        range.selectNodeContents(text);
        const em = parseFloat(dom.getComputedStyle(found).fontSize);
        return {
          markerLeft: range.getBoundingClientRect().left - 1.25 * em,
          bodyLeft: body.getBoundingClientRect().left,
          fits: body.scrollWidth <= body.clientWidth,
        };
      });
  await expect.poll(async () => (await state()).fits).toBe(true);
  const before = await state();
  expect(before.markerLeft).toBeGreaterThanOrEqual(before.bodyLeft - 0.5);

  await box(page)
    .locator("details", { hasText: "  2  later" })
    .first()
    .locator("> summary")
    .click();
  await expect.poll(async () => (await state()).fits).toBe(true);
  const after = await state();
  expect(after.markerLeft).toBeGreaterThanOrEqual(after.bodyLeft - 0.5);
});
